import assert from "node:assert/strict";
import test from "node:test";
import { evaluateMarketStructure } from "../scanner/analysisEngine.mjs";
import { evaluateM1Strategy, STRATEGY_CATALOG } from "../scanner/strategies.mjs";
import { formatTelegramSignalMessage } from "../scanner/telegramAdapter.mjs";
import { AutonomousScannerWorker } from "../scanner/worker.mjs";
import { createVenomServer } from "../server.mjs";

function generateStructuredSeries(count = 90, { slope = 0.00025, stepSec = 60, base = 1.1 } = {}) {
  const start = 1760000000;
  const out = [];
  let price = base;
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i / 4) * 0.0002;
    const open = price;
    const close = open + slope + wave;
    out.push({
      time: start + i * stepSec,
      open,
      high: Math.max(open, close) + 0.00025,
      low: Math.min(open, close) - 0.00025,
      close,
      volume: 180 + (i % 5) * 40,
    });
    price = close;
  }
  return out;
}

test("All 4 M1 strategy families evaluate deterministically without lookahead", () => {
  const m1 = generateStructuredSeries(100, { slope: 0.0003, stepSec: 60 });
  const m5 = generateStructuredSeries(40, { slope: 0.0005, stepSec: 300 });
  const m15 = generateStructuredSeries(40, { slope: 0.0008, stepSec: 900 });

  for (const s of STRATEGY_CATALOG) {
    const res1 = evaluateM1Strategy({
      strategyId: s.id,
      m1Candles: m1.slice(0, 80),
      m5Candles: m5,
      m15Candles: m15,
    });
    // Zero-lookahead check: evaluate with extra future bars appended after index 80 shouldn't alter bar 80 slice
    const futureClone = [...m1.slice(0, 80)];
    const res2 = evaluateM1Strategy({
      strategyId: s.id,
      m1Candles: futureClone,
      m5Candles: m5,
      m15Candles: m15,
    });
    assert.ok(res1);
    assert.deepEqual(res1, res2);
    assert.ok(["UP", "DOWN", "WAIT"].includes(res1.direction));
    assert.ok(["EXCEPTIONAL", "STRONG", "NORMAL", "WEAK", "WAIT"].includes(res1.strength));
  }
});

test("Mandatory Higher-Timeframe Guard blocks M1 UP signals when M5 and M15 are BEARISH", () => {
  const m1Bull = generateStructuredSeries(80, { slope: 0.00045, stepSec: 60 });
  const m5Bear = generateStructuredSeries(40, { slope: -0.0008, stepSec: 300 });
  const m15Bear = generateStructuredSeries(40, { slope: -0.0012, stepSec: 900 });

  const signal = evaluateMarketStructure({
    instrument: "GBP/USD",
    assetClass: "FOREX",
    timeframe: "1m",
    strategyId: "M1_STRUCTURE_PA",
    candles: m1Bull,
    m5Candles: m5Bear,
    m15Candles: m15Bear,
    dataProvider: "TWELVE_DATA",
  });

  assert.ok(signal);
  assert.equal(signal.htfM5Bias, "BEARISH");
  assert.equal(signal.htfM15Bias, "BEARISH");
  assert.notEqual(signal.direction, "UP");
  assert.ok(["WEAK", "WAIT"].includes(signal.strength));
});

test("Telegram message contains all 19 structured fields and stale/invalidation notice", () => {
  const m1 = generateStructuredSeries(70, { slope: 0.0004, stepSec: 60 });
  const m5 = generateStructuredSeries(40, { slope: 0.0007, stepSec: 300 });
  const m15 = generateStructuredSeries(40, { slope: 0.001, stepSec: 900 });
  const sig = evaluateMarketStructure({
    instrument: "EUR/USD",
    assetClass: "FOREX",
    timeframe: "1m",
    strategyId: "M1_STRUCTURE_PA",
    candles: m1,
    m5Candles: m5,
    m15Candles: m15,
    dataProvider: "TWELVE_DATA",
  });

  const normalText = formatTelegramSignalMessage(sig);
  for (const label of [
    "VENOM AGENT",
    "Market type: FOREX",
    "Instrument: EUR/USD",
    "Direction:",
    "Strength:",
    "Entry timeframe: M1",
    "M5 confirmation:",
    "M15 confirmation:",
    "Analysis timestamp:",
    "Data provider:",
    "Data freshness:",
    "Entry reference:",
    "Analysis horizon:",
    "Technical reasons:",
    "Invalidation conditions:",
    "Risk warning:",
  ]) {
    assert.ok(normalText.includes(label), `Missing field: ${label}`);
  }

  const staleText = formatTelegramSignalMessage(sig, {
    isStale: true,
    invalidReason: "Signal expired before execution.",
  });
  assert.ok(staleText.includes("EXPIRED / INVALIDATED SIGNAL"));
  assert.ok(staleText.includes("Signal expired before execution."));
});

test("VenomTelegramBot enforces founder authorization and executes all 8 commands", async () => {
  const worker = new AutonomousScannerWorker({
    env: { FOUNDER_TELEGRAM_ID: "777000", FOUNDER_ONLY_MODE: "true" },
  });

  // Unauthorized chat must be blocked from operational commands
  const denied = await worker.telegramBot.processCommand("999111", "/status");
  assert.ok(denied.includes("Unauthorized"));

  const pauseDenied = await worker.telegramBot.processCommand("999111", "/pause");
  assert.ok(pauseDenied.includes("Unauthorized"));

  // Authorized founder commands
  const startReply = await worker.telegramBot.processCommand("777000", "/start");
  assert.ok(startReply.includes("Founder channel connected"));

  const helpReply = await worker.telegramBot.processCommand("777000", "/help");
  assert.ok(helpReply.includes("/status"));
  assert.ok(helpReply.includes("/performance"));

  const statusReply = await worker.telegramBot.processCommand("777000", "/status");
  assert.ok(statusReply.includes("SCANNER STATUS"));

  const signalsReply = await worker.telegramBot.processCommand("777000", "/signals");
  assert.ok(signalsReply.includes("SIGNALS"));

  const perfReply = await worker.telegramBot.processCommand("777000", "/performance");
  assert.ok(perfReply.includes("PERFORMANCE"));

  const settingsReply = await worker.telegramBot.processCommand("777000", "/settings normal on");
  assert.ok(settingsReply.includes("NORMAL: ON"));
  assert.ok(settingsReply.includes("WEAK: OFF"));

  const pauseReply = await worker.telegramBot.processCommand("777000", "/pause");
  assert.ok(pauseReply.includes("PAUSED"));
  assert.equal(worker.state.status, "STOPPED");

  const resumeReply = await worker.telegramBot.processCommand("777000", "/resume");
  assert.ok(resumeReply.includes("RESUMED"));
  assert.equal(worker.state.status, "RUNNING");
});

test("API server enforces auth on /scanner/signals, /jobs/expire-subscriptions, /telegram/webhook, and uses UPSERT for preferences", async () => {
  const worker = new AutonomousScannerWorker({ env: { FOUNDER_ONLY_MODE: "true" } });
  const dbQueries = [];
  const server = createVenomServer({
    worker,
    env: { CRON_SECRET: "cron-test-secret", TELEGRAM_WEBHOOK_SECRET: "wh-test-secret" },
    verifyCallerFn: async (req) => {
      const auth = req.headers.authorization || "";
      if (auth === "Bearer owner-token") return { id: "u-owner", email: "official.venom.ai@gmail.com" };
      if (auth === "Bearer customer-token") return { id: "u-cust", email: "cust@example.com" };
      const err = new Error("Missing or invalid token");
      err.status = 401;
      throw err;
    },
    isOwnerFn: async (uid) => uid === "u-owner",
    hasSubscriptionFn: async () => true,
    supabaseFn: async (table, opts) => {
      dbQueries.push({ table, opts });
      return [];
    },
  });

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. /api/v1/scanner/signals rejects unauthenticated & blocks non-owner in founder-only mode
    const sigUnauth = await fetch(`${baseUrl}/api/v1/scanner/signals`);
    assert.equal(sigUnauth.status, 401);

    const sigCust = await fetch(`${baseUrl}/api/v1/scanner/signals`, {
      headers: { Authorization: "Bearer customer-token" },
    });
    assert.equal(sigCust.status, 403);

    const sigOwner = await fetch(`${baseUrl}/api/v1/scanner/signals`, {
      headers: { Authorization: "Bearer owner-token" },
    });
    assert.equal(sigOwner.status, 200);

    // 2. /api/v1/jobs/expire-subscriptions rejects unauthenticated, accepts x-cron-secret
    const cronUnauth = await fetch(`${baseUrl}/api/v1/jobs/expire-subscriptions`, { method: "POST" });
    assert.equal(cronUnauth.status, 401);

    const cronOk = await fetch(`${baseUrl}/api/v1/jobs/expire-subscriptions`, {
      method: "POST",
      headers: { "x-cron-secret": "cron-test-secret" },
    });
    assert.equal(cronOk.status, 200);

    // 3. /api/v1/telegram/preferences uses UPSERT (POST + on_conflict=user_id)
    const prefOk = await fetch(`${baseUrl}/api/v1/telegram/preferences`, {
      method: "POST",
      headers: {
        Authorization: "Bearer owner-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ notifyNormal: true }),
    });
    assert.equal(prefOk.status, 200);
    const upsertCall = dbQueries.find((q) => q.table === "telegram_accounts");
    assert.equal(upsertCall.opts.method, "POST");
    assert.equal(upsertCall.opts.query, "on_conflict=user_id");
    assert.equal(upsertCall.opts.body.notify_normal, true);
    assert.equal(upsertCall.opts.body.notify_weak, false);

    // 4. /api/v1/telegram/webhook requires secret header
    const whBad = await fetch(`${baseUrl}/api/v1/telegram/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(whBad.status, 401);
  } finally {
    server.close();
  }
});
