/**
 * VENOM AGENT — Server-Side API, Gemini Intelligence Proxy, Telegram Bot Webhook & Autonomous Scanner Host
 * Primary Database & Auth: Supabase PostgreSQL + Supabase Auth (GoTrue).
 * Keep GEMINI_API_KEY, SUPABASE_SERVICE_ROLE_KEY, CRON_SECRET, and TELEGRAM_BOT_TOKEN strictly server-side.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import { getConfiguredProviderSummary } from "./scanner/marketDataAdapter.mjs";
import { STRATEGY_CATALOG } from "./scanner/strategies.mjs";
import {
  DEFAULT_TELEGRAM_PREFS,
  getTelegramAdapterStatus,
} from "./scanner/telegramAdapter.mjs";
import { AutonomousScannerWorker } from "./scanner/worker.mjs";

if (fs.existsSync(".env") && typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(".env");
  } catch {
    // Ignore malformed or unreadable optional local .env
  }
}

const PORT = Number(process.env.PORT || 8787);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const ALLOWED_ORIGIN = process.env.VENOM_ALLOWED_ORIGIN || "*";

class AuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.status = status;
  }
}

function json(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-cron-secret",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end(JSON.stringify(payload));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function hashCredential(rawKey) {
  return crypto.createHash("sha256").update(rawKey).digest("hex");
}

async function supabaseRequest(
  path,
  { method = "GET", body = null, query = "", prefer = "return=representation" } = {},
) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Supabase server credentials are not configured.");
  }
  const url = `${SUPABASE_URL}/rest/v1/${path}${query ? `?${query}` : ""}`;
  const resp = await fetch(url, {
    method,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: prefer,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await resp.text();
  if (!resp.ok) {
    throw new Error(`Supabase REST ${method} ${path} failed (${resp.status}): ${text}`);
  }
  return text ? JSON.parse(text) : [];
}

async function verifySupabaseCaller(req) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new AuthError("Supabase server credentials required for authentication.", 503);
  }
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) {
    throw new AuthError("Missing Supabase Bearer JWT.", 401);
  }
  const resp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!resp.ok) {
    throw new AuthError("Invalid or expired Supabase session.", 401);
  }
  return resp.json();
}

async function isOwnerUser(userId) {
  const rows = await supabaseRequest("roles", {
    query: `user_id=eq.${encodeURIComponent(userId)}&role=eq.OWNER&select=role`,
  });
  return Array.isArray(rows) && rows.length > 0;
}

async function hasActiveSubscription(userId) {
  const nowIso = new Date().toISOString();
  const rows = await supabaseRequest("subscriptions", {
    query: `user_id=eq.${encodeURIComponent(userId)}&status=eq.ACTIVE&expires_at=gt.${encodeURIComponent(nowIso)}&select=id`,
  });
  return Array.isArray(rows) && rows.length > 0;
}

async function callGeminiEvidenceExplainer(evidence) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured on the backend server.");
  }
  const systemPrompt = [
    "You are VENOM AGENT's quantitative evidence explainer operated by CANDLE MIND AI.",
    "Strictly explain ONLY the computed price-action, candlestick, ATR, RSI, supply/demand, and structure metrics provided.",
    "Do NOT invent prices, candles, or market conditions. Do NOT claim literal psychological insight or promise guaranteed profits.",
    "Remind clearly that confluence classification is not proven win probability, and WAIT/WEAK states reflect insufficient alignment.",
  ].join(" ");

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: JSON.stringify(evidence) }] }],
      }),
    },
  );
  if (!resp.ok) {
    throw new Error(`Gemini server call failed with status ${resp.status}`);
  }
  const data = await resp.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "No narrative generated.";
}

const scannerWorker = new AutonomousScannerWorker({
  env: process.env,
  supabaseRequest: SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY ? supabaseRequest : null,
});

export function createVenomServer({
  worker = scannerWorker,
  env = process.env,
  verifyCallerFn = verifySupabaseCaller,
  isOwnerFn = isOwnerUser,
  hasSubscriptionFn = hasActiveSubscription,
  supabaseFn = supabaseRequest,
} = {}) {
  const ipBuckets = new Map();
  const maxReqPerMin = Math.max(20, Number(env.API_RATE_LIMIT_PER_MIN || 120));

  function checkRateLimit(req) {
    const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
    const now = Date.now();
    const entry = ipBuckets.get(ip);
    if (!entry || now - entry.windowStart > 60_000) {
      ipBuckets.set(ip, { windowStart: now, count: 1 });
      return true;
    }
    entry.count++;
    return entry.count <= maxReqPerMin;
  }

  return http.createServer(async (req, res) => {
    try {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
          "Access-Control-Allow-Headers": "Content-Type, Authorization, x-cron-secret",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        });
        return res.end();
      }

      const urlPath = (req.url || "/").split("?")[0];

      if (urlPath.startsWith("/api/") && !checkRateLimit(req)) {
        return json(res, 429, { error: "Rate limit exceeded. Retry shortly." });
      }

      if (req.method === "GET" && urlPath === "/health") {
        return json(res, 200, {
          status: "ok",
          database: "supabase-postgres",
          supabaseConfigured: Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY),
          geminiConfigured: Boolean(GEMINI_API_KEY),
          providerStatus: getConfiguredProviderSummary(env),
          telegramStatus: getTelegramAdapterStatus(env),
          scannerStatus: worker.state.status,
          activeStrategyId: worker.state.activeStrategyId,
          founderOnlyMode: worker.state.founderOnlyMode,
          discoveredForexCount: worker.state.discoveredForexCount,
          discoveredOtcCount: worker.state.discoveredOtcCount,
          workerHeartbeatAt: worker.state.workerHeartbeatAt,
        });
      }

      // Telegram Bot Webhook (secured by X-Telegram-Bot-Api-Secret-Token)
      if (req.method === "POST" && urlPath === "/api/v1/telegram/webhook") {
        const expectedSecret = (env.TELEGRAM_WEBHOOK_SECRET || "").trim();
        if (!expectedSecret) {
          return json(res, 503, { error: "TELEGRAM_WEBHOOK_SECRET is not configured on server." });
        }
        const providedSecret = String(req.headers["x-telegram-bot-api-secret-token"] || "");
        if (providedSecret !== expectedSecret) {
          return json(res, 401, { error: "Invalid Telegram webhook secret." });
        }
        const update = await readBody(req);
        const result = await worker.telegramBot.handleTelegramUpdate(update);
        return json(res, 200, { ok: true, result });
      }

      // Founder-Only Autonomous Scanner Control Panel Endpoints
      if (urlPath.startsWith("/api/v1/admin/scanner/")) {
        const caller = await verifyCallerFn(req);
        if (!(await isOwnerFn(caller.id))) {
          return json(res, 403, { error: "OWNER role required." });
        }

        if (req.method === "GET" && urlPath === "/api/v1/admin/scanner/status") {
          return json(res, 200, worker.getSnapshot());
        }
        if (req.method === "GET" && urlPath === "/api/v1/admin/scanner/markets") {
          const discovery = await worker.refreshMarketDiscovery({ forceRefresh: true });
          return json(res, 200, discovery);
        }
        if (req.method === "GET" && urlPath === "/api/v1/admin/scanner/scan-jobs") {
          return json(res, 200, {
            activeJobs: Array.from(worker.activeManualJobs.values()),
            recentJobs: worker.scanJobHistory.slice(0, 30),
          });
        }
        if (req.method === "GET" && urlPath === "/api/v1/admin/scanner/performance") {
          return json(res, 200, {
            performance: worker.getPerformanceSummary(),
            strategyCatalog: STRATEGY_CATALOG,
            recentSettledOutcomes: worker.settledOutcomes.slice(0, 50),
          });
        }
        if (req.method === "POST" && urlPath === "/api/v1/admin/scanner/pause") {
          const result = await worker.pause(caller.email || caller.id);
          return json(res, 200, result);
        }
        if (req.method === "POST" && urlPath === "/api/v1/admin/scanner/resume") {
          const result = await worker.resume(caller.email || caller.id);
          return json(res, 200, result);
        }
        if (req.method === "POST" && urlPath === "/api/v1/admin/scanner/scan-now") {
          const run = await worker.runScanCycle({ force: true });
          return json(res, 200, { run, snapshot: worker.getSnapshot() });
        }
        if (req.method === "POST" && urlPath === "/api/v1/admin/scanner/full-scan") {
          const body = await readBody(req);
          const job = await worker.startManualScanJob({
            scope: String(body.scope || "ALL"),
            triggerType: "MANUAL_API",
            requestedBy: caller.email || caller.id,
            awaitCompletion: Boolean(body.awaitCompletion),
          });
          return json(res, 202, job);
        }
        if (req.method === "POST" && urlPath === "/api/v1/admin/scanner/config") {
          const body = await readBody(req);
          const snapshot = worker.configure(body);
          await worker.persistScannerConfig();
          return json(res, 200, snapshot);
        }
      }

      // Authenticated & Entitled Live Signal Feed (Founder-Only or Paid Subscription)
      if (req.method === "GET" && urlPath === "/api/v1/scanner/signals") {
        const caller = await verifyCallerFn(req);
        const owner = await isOwnerFn(caller.id);
        if (!owner) {
          if (worker.state.founderOnlyMode) {
            return json(res, 403, { error: "VENOM AGENT is currently locked to founder-only mode." });
          }
          if (!(await hasSubscriptionFn(caller.id))) {
            return json(res, 403, { error: "Active subscription required for live scanner signals." });
          }
        }
        return json(res, 200, {
          signals: worker.storedSignals.slice(0, 50),
          providerStatus: getConfiguredProviderSummary(env),
          telegramStatus: getTelegramAdapterStatus(env),
        });
      }

      if (req.method === "POST" && urlPath === "/api/v1/intelligence/explain") {
        await verifyCallerFn(req);
        const body = await readBody(req);
        const narrative = await callGeminiEvidenceExplainer(body);
        return json(res, 200, { narrative, model: `server-gemini-${GEMINI_MODEL}` });
      }

      if (req.method === "POST" && urlPath === "/api/v1/payments/nayapay/approve") {
        const caller = await verifyCallerFn(req);
        if (!(await isOwnerFn(caller.id))) {
          return json(res, 403, { error: "OWNER role required." });
        }
        const { paymentId } = await readBody(req);
        const rows = await supabaseFn("payments", {
          query: `id=eq.${encodeURIComponent(paymentId)}&select=*`,
        });
        const payment = rows[0];
        if (!payment) return json(res, 404, { error: "Payment not found." });
        if (payment.status !== "PENDING_APPROVAL") {
          return json(res, 409, { error: "Duplicate approval blocked." });
        }

        const planRows = await supabaseFn("plans", {
          query: `id=eq.${encodeURIComponent(payment.plan_id)}&select=*`,
        });
        const plan = planRows[0];
        if (!plan) return json(res, 404, { error: "Plan not found." });

        const rawKey = `VNM-${crypto.randomBytes(4).toString("hex").toUpperCase()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
        const keyHash = hashCredential(rawKey);
        const now = new Date();
        const expires = new Date(now.getTime() + Math.max(1, plan.duration_days) * 86_400_000);

        await supabaseFn("payments", {
          method: "PATCH",
          query: `id=eq.${encodeURIComponent(paymentId)}`,
          body: {
            status: "APPROVED",
            reviewed_by: caller.id,
            reviewed_at: now.toISOString(),
          },
        });

        const [keyRow] = await supabaseFn("activation_keys", {
          method: "POST",
          body: {
            key_hash: keyHash,
            key_prefix: rawKey.slice(0, 8),
            plan_id: plan.id,
            issued_to_user_id: payment.user_id,
            payment_id: payment.id,
            duration_days: Math.max(1, plan.duration_days),
            status: "ACTIVATED",
            activated_at: now.toISOString(),
            expires_at: expires.toISOString(),
          },
        });

        await supabaseFn("subscriptions", {
          method: "POST",
          body: {
            user_id: payment.user_id,
            plan_id: plan.id,
            payment_id: payment.id,
            activation_key_id: keyRow.id,
            status: "ACTIVE",
            starts_at: now.toISOString(),
            expires_at: expires.toISOString(),
          },
        });

        await supabaseFn("audit_logs", {
          method: "POST",
          body: {
            actor_id: caller.id,
            action: "PAYMENT_APPROVED_KEY_ISSUED",
            target_type: "payment",
            target_id: payment.id,
            metadata: { key_prefix: rawKey.slice(0, 8), expires_at: expires.toISOString() },
          },
        });

        return json(res, 200, {
          status: "APPROVED",
          rawKey,
          keyPrefix: rawKey.slice(0, 8),
          expiresAt: expires.toISOString(),
        });
      }

      if (req.method === "POST" && urlPath === "/api/v1/keys/activate") {
        const caller = await verifyCallerFn(req);
        const { rawKey } = await readBody(req);
        const keyHash = hashCredential(String(rawKey || "").trim().toUpperCase());
        const rows = await supabaseFn("activation_keys", {
          query: `key_hash=eq.${encodeURIComponent(keyHash)}&select=*`,
        });
        const key = rows[0];
        if (!key || key.status !== "ISSUED") {
          return json(res, 400, { error: "Invalid or already used activation key." });
        }
        const now = new Date();
        const expires = new Date(now.getTime() + key.duration_days * 86_400_000);
        await supabaseFn("activation_keys", {
          method: "PATCH",
          query: `id=eq.${encodeURIComponent(key.id)}`,
          body: {
            status: "ACTIVATED",
            issued_to_user_id: caller.id,
            activated_at: now.toISOString(),
            expires_at: expires.toISOString(),
          },
        });
        await supabaseFn("subscriptions", {
          method: "POST",
          body: {
            user_id: caller.id,
            plan_id: key.plan_id,
            activation_key_id: key.id,
            status: "ACTIVE",
            starts_at: now.toISOString(),
            expires_at: expires.toISOString(),
          },
        });
        return json(res, 200, { status: "ACTIVE", expiresAt: expires.toISOString() });
      }

      if (req.method === "POST" && urlPath === "/api/v1/telegram/link-token") {
        const caller = await verifyCallerFn(req);
        const token = `VNM-TG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
        const expires = new Date(Date.now() + 15 * 60_000).toISOString();
        await supabaseFn("telegram_accounts", {
          method: "POST",
          query: "on_conflict=user_id",
          prefer: "resolution=merge-duplicates,return=representation",
          body: {
            user_id: caller.id,
            link_token_hash: hashCredential(token),
            link_token_expires_at: expires,
            is_verified: false,
            notify_exceptional: DEFAULT_TELEGRAM_PREFS.notify_exceptional,
            notify_strong: DEFAULT_TELEGRAM_PREFS.notify_strong,
            notify_normal: DEFAULT_TELEGRAM_PREFS.notify_normal,
            notify_weak: DEFAULT_TELEGRAM_PREFS.notify_weak,
            updated_at: new Date().toISOString(),
          },
        });
        return json(res, 200, {
          token,
          expiresAt: expires,
          telegramStatus: getTelegramAdapterStatus(env),
        });
      }

      if (req.method === "POST" && urlPath === "/api/v1/telegram/preferences") {
        const caller = await verifyCallerFn(req);
        const body = await readBody(req);
        await supabaseFn("telegram_accounts", {
          method: "POST",
          query: "on_conflict=user_id",
          prefer: "resolution=merge-duplicates,return=representation",
          body: {
            user_id: caller.id,
            notify_exceptional:
              typeof body.notifyExceptional === "boolean"
                ? body.notifyExceptional
                : DEFAULT_TELEGRAM_PREFS.notify_exceptional,
            notify_strong:
              typeof body.notifyStrong === "boolean"
                ? body.notifyStrong
                : DEFAULT_TELEGRAM_PREFS.notify_strong,
            notify_normal:
              typeof body.notifyNormal === "boolean"
                ? body.notifyNormal
                : DEFAULT_TELEGRAM_PREFS.notify_normal,
            notify_weak:
              typeof body.notifyWeak === "boolean"
                ? body.notifyWeak
                : DEFAULT_TELEGRAM_PREFS.notify_weak,
            updated_at: new Date().toISOString(),
          },
        });
        return json(res, 200, { status: "UPDATED", telegramStatus: getTelegramAdapterStatus(env) });
      }

      // Protected Cron / Admin Subscription Expiration Job
      if (req.method === "POST" && urlPath === "/api/v1/jobs/expire-subscriptions") {
        const cronSecret = (env.CRON_SECRET || "").trim();
        const headerSecret = String(req.headers["x-cron-secret"] || "");
        const cronAuthorized = Boolean(cronSecret && headerSecret && headerSecret === cronSecret);

        if (!cronAuthorized) {
          const caller = await verifyCallerFn(req);
          if (!(await isOwnerFn(caller.id))) {
            return json(res, 403, { error: "OWNER role or valid CRON_SECRET required." });
          }
        }

        const nowIso = new Date().toISOString();
        const expired = await supabaseFn("subscriptions", {
          method: "PATCH",
          query: `status=eq.ACTIVE&expires_at=lte.${encodeURIComponent(nowIso)}`,
          body: { status: "EXPIRED", updated_at: nowIso },
        });
        return json(res, 200, { expiredCount: expired.length, checkedAt: nowIso });
      }

      return json(res, 404, { error: "Endpoint not found" });
    } catch (err) {
      const status = err?.status || 500;
      return json(res, status, { error: err?.message || "Internal server error" });
    }
  });
}

if (process.argv[1] && process.argv[1].endsWith("server.mjs")) {
  const server = createVenomServer();
  if (process.env.ENABLE_AUTONOMOUS_WORKER === "true") {
    scannerWorker.startLoop();
  }
  scannerWorker.telegramBot.startPolling();
  server.listen(PORT, () => {
    console.log(`VENOM AGENT server listening on :${PORT}`);
  });
}

export { hashCredential, callGeminiEvidenceExplainer, scannerWorker };
