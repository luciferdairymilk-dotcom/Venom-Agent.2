/**
 * VENOM AGENT — Server-Side API & Gemini Intelligence Proxy (Node.js)
 * Primary Database & Auth: Supabase PostgreSQL + Supabase Auth (GoTrue).
 * Keep GEMINI_API_KEY, SUPABASE_SERVICE_ROLE_KEY, and TELEGRAM_BOT_TOKEN strictly server-side.
 */
import crypto from "node:crypto";
import http from "node:http";

const PORT = Number(process.env.PORT || 8787);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

function json(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "X-Content-Type-Options": "nosniff",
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

async function supabaseRequest(path, { method = "GET", body = null, query = "" } = {}) {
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
      Prefer: "return=representation",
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
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) {
    throw new Error("Missing Supabase Bearer JWT.");
  }
  const resp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!resp.ok) {
    throw new Error("Invalid or expired Supabase session.");
  }
  return resp.json();
}

async function isOwnerUser(userId) {
  const rows = await supabaseRequest("roles", {
    query: `user_id=eq.${encodeURIComponent(userId)}&role=eq.OWNER&select=role`,
  });
  return Array.isArray(rows) && rows.length > 0;
}

async function callGeminiEvidenceExplainer(evidence) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured on the backend server.");
  }
  const systemPrompt = [
    "You are VENOM AGENT's quantitative evidence explainer operated by CANDLE MIND AI.",
    "Strictly explain ONLY the computed price-action, candlestick, ATR, and structure metrics provided.",
    "Do NOT invent prices, candles, or market conditions. Do NOT promise guaranteed profits.",
    "Remind clearly that confidence is structural confluence, not proven win probability, and WAIT is valid.",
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

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/health") {
      return json(res, 200, {
        status: "ok",
        database: "supabase-postgres",
        supabaseConfigured: Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY),
        geminiConfigured: Boolean(GEMINI_API_KEY),
      });
    }

    if (req.method === "POST" && req.url === "/api/v1/intelligence/explain") {
      if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
        await verifySupabaseCaller(req);
      }
      const body = await readBody(req);
      const narrative = await callGeminiEvidenceExplainer(body);
      return json(res, 200, { narrative, model: `server-gemini-${GEMINI_MODEL}` });
    }

    if (req.method === "POST" && req.url === "/api/v1/payments/nayapay/approve") {
      const caller = await verifySupabaseCaller(req);
      if (!(await isOwnerUser(caller.id))) {
        return json(res, 403, { error: "OWNER role required." });
      }
      const { paymentId } = await readBody(req);
      const rows = await supabaseRequest("payments", {
        query: `id=eq.${encodeURIComponent(paymentId)}&select=*`,
      });
      const payment = rows[0];
      if (!payment) return json(res, 404, { error: "Payment not found." });
      if (payment.status !== "PENDING_APPROVAL") {
        return json(res, 409, { error: "Duplicate approval blocked." });
      }

      const planRows = await supabaseRequest("plans", {
        query: `id=eq.${encodeURIComponent(payment.plan_id)}&select=*`,
      });
      const plan = planRows[0];
      if (!plan) return json(res, 404, { error: "Plan not found." });

      const rawKey = `VNM-${crypto.randomBytes(4).toString("hex").toUpperCase()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
      const keyHash = hashCredential(rawKey);
      const now = new Date();
      const expires = new Date(now.getTime() + Math.max(1, plan.duration_days) * 86_400_000);

      await supabaseRequest("payments", {
        method: "PATCH",
        query: `id=eq.${encodeURIComponent(paymentId)}`,
        body: {
          status: "APPROVED",
          reviewed_by: caller.id,
          reviewed_at: now.toISOString(),
        },
      });

      const [keyRow] = await supabaseRequest("activation_keys", {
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

      await supabaseRequest("subscriptions", {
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

      await supabaseRequest("audit_logs", {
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

    if (req.method === "POST" && req.url === "/api/v1/keys/activate") {
      const caller = await verifySupabaseCaller(req);
      const { rawKey } = await readBody(req);
      const keyHash = hashCredential(String(rawKey || "").trim().toUpperCase());
      const rows = await supabaseRequest("activation_keys", {
        query: `key_hash=eq.${encodeURIComponent(keyHash)}&select=*`,
      });
      const key = rows[0];
      if (!key || key.status !== "ISSUED") {
        return json(res, 400, { error: "Invalid or already used activation key." });
      }
      const now = new Date();
      const expires = new Date(now.getTime() + key.duration_days * 86_400_000);
      await supabaseRequest("activation_keys", {
        method: "PATCH",
        query: `id=eq.${encodeURIComponent(key.id)}`,
        body: {
          status: "ACTIVATED",
          issued_to_user_id: caller.id,
          activated_at: now.toISOString(),
          expires_at: expires.toISOString(),
        },
      });
      await supabaseRequest("subscriptions", {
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

    if (req.method === "POST" && req.url === "/api/v1/telegram/link-token") {
      const caller = await verifySupabaseCaller(req);
      const token = `VNM-TG-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const expires = new Date(Date.now() + 15 * 60_000).toISOString();
      await supabaseRequest("telegram_accounts", {
        method: "POST",
        body: {
          user_id: caller.id,
          link_token_hash: hashCredential(token),
          link_token_expires_at: expires,
          is_verified: false,
        },
      });
      return json(res, 200, { token, expiresAt: expires });
    }

    if (req.method === "POST" && req.url === "/api/v1/jobs/expire-subscriptions") {
      const nowIso = new Date().toISOString();
      const expired = await supabaseRequest("subscriptions", {
        method: "PATCH",
        query: `status=eq.ACTIVE&expires_at=lte.${encodeURIComponent(nowIso)}`,
        body: { status: "EXPIRED", updated_at: nowIso },
      });
      return json(res, 200, { expiredCount: expired.length, checkedAt: nowIso });
    }

    return json(res, 404, { error: "Endpoint not found" });
  } catch (err) {
    return json(res, 500, { error: err.message || "Internal server error" });
  }
});

if (process.argv[1] && process.argv[1].endsWith("server.mjs")) {
  server.listen(PORT, () => {
    console.log(`VENOM AGENT server listening on :${PORT}`);
  });
}

export { hashCredential, callGeminiEvidenceExplainer };
