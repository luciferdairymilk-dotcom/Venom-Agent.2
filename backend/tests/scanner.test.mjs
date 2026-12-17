import assert from "node:assert/strict";
import test from "node:test";
import { evaluateMarketStructure } from "../scanner/analysisEngine.mjs";
import { fetchAuthorizedCandles, validateCandleSeries } from "../scanner/marketDataAdapter.mjs";
import {
  dispatchTelegramNotification,
  formatTelegramSignalMessage,
  getTelegramAdapterStatus,
  shouldDeliverSignalToCustomer,
} from "../scanner/telegramAdapter.mjs";
import { AutonomousScannerWorker } from "../scanner/worker.mjs";

function makeCandles(count = 65, { trend = "UP", base = 1.08, stepSec = 60 } = {}) {
  const nowSec = Math.floor(Date.now() / 1000);
  const start = nowSec - (nowSec % stepSec) - count * stepSec;
  const list = [];
  let p = base;
  for (let i = 0; i < count; i++) {
    const delta =
      trend === "UP" ? 0.00045 : trend === "DOWN" ? -0.00045 : i % 2 === 0 ? 0.00015 : -0.00015;
    const open = p;
    const close = open + delta;
    list.push({
      time: start + i * stepSec,
      open,
      high: Math.max(open, close) + 0.0002,
      low: Math.min(open, close) - 0.0002,
      close,
      volume: 220,
    });
    p = close;
  }
  return list;
}

test("Data Integrity: unconfigured provider & OTC isolation strictly return DATA_UNAVAILABLE", async () => {
  const fx = await fetchAuthorizedCandles({
    instrument: "EUR/USD",
    assetClass: "FOREX",
    timeframe: "1m",
    env: {},
  });
  assert.equal(fx.status, "DATA_UNAVAILABLE");
  assert.equal(fx.candles.length, 0);

  const otc = await fetchAuthorizedCandles({
    instrument: "EUR/USD (Quotex OTC)",
    assetClass: "OTC",
    timeframe: "1m",
    env: { TWELVE_DATA_API_KEY: "dummy-fx-key-must-never-leak-to-otc" },
  });
  assert.equal(otc.status, "DATA_UNAVAILABLE");
  assert.equal(otc.providerCode, "OTC_NOT_CONFIGURED");
});

test("Validation catches invalid OHLC bounds", () => {
  const bad = [{ time: Math.floor(Date.now() / 1000), open: 1.1, high: 1.0, low: 1.05, close: 1.08 }];
  const res = validateCandleSeries(bad, "1m");
  assert.equal(res.status, "PROVIDER_ERROR");
});

test("Analysis Engine computes M1+M5/M15 evidence and 5-tier classification", () => {
  const candles = makeCandles(65, { trend: "UP", stepSec: 60 });
  const m5 = makeCandles(40, { trend: "UP", stepSec: 300 });
  const m15 = makeCandles(40, { trend: "UP", stepSec: 900 });
  const signal = evaluateMarketStructure({
    instrument: "EUR/USD",
    assetClass: "FOREX",
    timeframe: "1m",
    strategyId: "M1_STRUCTURE_PA",
    candles,
    m5Candles: m5,
    m15Candles: m15,
    dataProvider: "TWELVE_DATA",
  });

  assert.ok(signal);
  assert.equal(signal.timeframe, "M1");
  assert.equal(signal.rawTimeframe, "1m");
  assert.equal(signal.direction, "UP");
  assert.ok(["EXCEPTIONAL", "STRONG", "NORMAL", "WEAK", "WAIT"].includes(signal.strength));
  assert.equal(signal.htfM5Bias, "BULLISH");
  assert.equal(signal.htfM15Bias, "BULLISH");
  assert.equal(signal.dedupKey.length, 64);
  assert.ok(signal.technicalEvidence.atr14 > 0);
  assert.ok(signal.riskWarnings.length >= 1);
  assert.equal(signal.dataProvider, "TWELVE_DATA");
});

test("Telegram Adapter enforces DISCONNECTED safety, default prefs, and founder-only lock", async () => {
  const status = getTelegramAdapterStatus({});
  assert.equal(status.connected, false);
  assert.equal(status.status, "DISCONNECTED");
  assert.equal(status.founderOnlyMode, true);

  const dispatch = await dispatchTelegramNotification({
    chatId: "123456789",
    text: "Test",
    env: {},
  });
  assert.equal(dispatch.delivered, false);
  assert.equal(dispatch.deliveryStatus, "DISCONNECTED_HOLD");

  // Founder-only mode blocks regular subscribers even if paid
  const lockedCustomer = shouldDeliverSignalToCustomer(
    { is_verified: true, telegram_numeric_id: "111", has_active_subscription: true },
    { direction: "UP", strength: "STRONG" },
    { FOUNDER_ONLY_MODE: "true", FOUNDER_TELEGRAM_ID: "999" },
  );
  assert.equal(lockedCustomer.allowed, false);
  assert.equal(lockedCustomer.reason, "FOUNDER_ONLY_LOCKED");

  // Multi-user mode gates unpaid users & defaults NORMAL=OFF
  const freeDenied = shouldDeliverSignalToCustomer(
    { is_verified: true, telegram_numeric_id: "123456", has_active_subscription: false },
    { direction: "UP", strength: "STRONG" },
    { FOUNDER_ONLY_MODE: "false" },
  );
  assert.equal(freeDenied.allowed, false);
  assert.equal(freeDenied.reason, "SUBSCRIPTION_REQUIRED");

  const normalDefaultOff = shouldDeliverSignalToCustomer(
    { is_verified: true, telegram_numeric_id: "999", is_founder: true, notify_normal: false },
    { direction: "UP", strength: "NORMAL" },
    { FOUNDER_ONLY_MODE: "true", FOUNDER_TELEGRAM_ID: "999" },
  );
  assert.equal(normalDefaultOff.allowed, false);
  assert.equal(normalDefaultOff.reason, "PREF_NORMAL_OFF");
});

test("AutonomousScannerWorker persists full DB lifecycle, deduplicates, and settles matured outcomes", async () => {
  const m1Initial = makeCandles(65, { trend: "UP", stepSec: 60 });
  const m5 = makeCandles(40, { trend: "UP", stepSec: 300 });
  const m15 = makeCandles(40, { trend: "UP", stepSec: 900 });

  let currentM1 = m1Initial;
  const dbCalls = [];
  const mockSupabase = async (table, opts = {}) => {
    dbCalls.push({ table, method: opts.method || "GET", body: opts.body });
    if (table === "signals") return [{ id: "sig-uuid-1" }];
    return [];
  };

  const fakeFetch = async (url) => {
    const candles = url.includes("timeframe=5m")
      ? m5
      : url.includes("timeframe=15m")
        ? m15
        : currentM1;
    return {
      ok: true,
      json: async () => ({ providerCode: "AUTHORIZED_PROXY", candles }),
    };
  };

  const worker = new AutonomousScannerWorker({
    env: {
      MARKET_DATA_PROXY_URL: "https://mock.local",
      FOUNDER_ONLY_MODE: "true",
      FOUNDER_TELEGRAM_ID: "998877",
    },
    supabaseRequest: mockSupabase,
    fetchImpl: fakeFetch,
  });
  worker.configure({
    activeInstruments: ["EUR/USD"],
    activeTimeframes: ["1m"],
    scanIntervalSeconds: 60,
    activeStrategyId: "M1_STRUCTURE_PA",
  });

  const run1 = await worker.runScanCycle({
    subscribers: [
      {
        user_id: "founder-1",
        role: "OWNER",
        is_founder: true,
        is_verified: true,
        telegram_numeric_id: "998877",
        has_active_subscription: true,
        notify_exceptional: true,
        notify_strong: true,
        notify_normal: true,
        notify_weak: false,
      },
    ],
  });
  assert.equal(run1.status, "COMPLETED");
  assert.equal(worker.storedSignals.length, 1);
  assert.equal(worker.outbox[0].deliveryStatus, "DISCONNECTED_HOLD");

  // Confirm DB writes used valid schema values ('1m' not 'M1') and persisted all tables
  const signalInsert = dbCalls.find((c) => c.table === "signals");
  assert.equal(signalInsert.body.timeframe, "1m");
  assert.ok(dbCalls.some((c) => c.table === "scanner_config"));
  assert.ok(dbCalls.some((c) => c.table === "scanner_runs"));
  assert.ok(dbCalls.some((c) => c.table === "scanner_instrument_status"));
  assert.ok(dbCalls.some((c) => c.table === "notification_outbox"));

  // Second run on exact same candle prevents duplicate
  const run2 = await worker.runScanCycle();
  assert.equal(run2.duplicatesPrevented, 1);
  assert.equal(worker.storedSignals.length, 1);

  // Append closed higher candle past targetCloseAtUtc to verify automated outcome settlement
  const lastBar = m1Initial[m1Initial.length - 1];
  currentM1 = [
    ...m1Initial,
    {
      time: lastBar.time + 60,
      open: lastBar.close,
      high: lastBar.close + 0.0008,
      low: lastBar.close - 0.0001,
      close: lastBar.close + 0.0006,
      volume: 250,
    },
  ];
  const run3 = await worker.runScanCycle();
  assert.equal(run3.outcomesSettled, 1);
  assert.equal(worker.settledOutcomes[0].outcome, "WIN");

  await worker.pause("founder");
  const pausedRun = await worker.runScanCycle();
  assert.equal(pausedRun.status, "PAUSED");
  assert.equal(worker.state.status, "STOPPED");

  await worker.resume("founder");
  assert.equal(worker.state.status, "RUNNING");

  const formatted = formatTelegramSignalMessage(worker.storedSignals[0]);
  assert.ok(formatted.includes("VENOM AGENT"));
  assert.ok(formatted.includes("M5 confirmation:"));
});
