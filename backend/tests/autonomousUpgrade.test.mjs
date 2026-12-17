import assert from "node:assert/strict";
import test from "node:test";
import {
  clearDiscoveryCache,
  discoverSupportedMarkets,
  fetchAuthorizedCandles,
  validateCandleSeries,
} from "../scanner/marketDataAdapter.mjs";
import {
  formatScanCompletionReport,
  shouldDeliverSignalToCustomer,
} from "../scanner/telegramAdapter.mjs";
import { AutonomousScannerWorker } from "../scanner/worker.mjs";

function makeRecentCandles(count = 70, { stepSec = 60, ageOffsetSec = 0, trend = "UP", base = 1.09 } = {}) {
  const nowSec = Math.floor(Date.now() / 1000) - ageOffsetSec;
  const start = nowSec - (nowSec % stepSec) - (count - 1) * stepSec;
  const list = [];
  let p = base;
  for (let i = 0; i < count; i++) {
    const open = p;
    const close = open + (trend === "UP" ? 0.0003 : -0.0003);
    list.push({
      time: start + i * stepSec,
      open,
      high: Math.max(open, close) + 0.0002,
      low: Math.min(open, close) - 0.0002,
      close,
      volume: 180,
    });
    p = close;
  }
  return list;
}

test("Dynamic discovery separates FOREX and OTC and never fabricates OTC feed", async () => {
  clearDiscoveryCache();
  const fakeFetch = async (url) => {
    if (url.includes("/markets?assetClass=FOREX")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          providerCode: "AUTHORIZED_PROXY",
          instruments: ["EUR/USD", "GBP/USD", "BAD/PAIR"],
        }),
      };
    }
    throw new Error(`Unexpected URL: ${url}`);
  };

  const discovered = await discoverSupportedMarkets({
    env: { MARKET_DATA_PROXY_URL: "https://fx.mock.local" },
    fetchImpl: fakeFetch,
    forceRefresh: true,
  });

  assert.equal(discovered.forex.status, "ACTIVE");
  assert.equal(discovered.forex.discoveredCount, 3);
  assert.equal(discovered.otc.status, "DATA_UNAVAILABLE");
  assert.equal(discovered.otc.providerCode, "OTC_NOT_CONFIGURED");
  assert.equal(discovered.otc.discoveredCount, 0);

  // OTC fetch with Forex proxy configured MUST still return DATA_UNAVAILABLE
  const otcFeed = await fetchAuthorizedCandles({
    instrument: "EUR/USD (Quotex OTC)",
    assetClass: "OTC",
    timeframe: "1m",
    env: { MARKET_DATA_PROXY_URL: "https://fx.mock.local" },
    fetchImpl: fakeFetch,
  });
  assert.equal(otcFeed.status, "DATA_UNAVAILABLE");
  assert.equal(otcFeed.providerCode, "OTC_NOT_CONFIGURED");
});

test("Validation rejects stale M1 data, insufficient candle history, and missing provider", async () => {
  const staleM1 = makeRecentCandles(70, { stepSec: 60, ageOffsetSec: 900 }); // 15 min old (> 300s limit)
  const staleRes = validateCandleSeries(staleM1, "1m", { minBars: 55 });
  assert.equal(staleRes.status, "STALE");

  const shortM1 = makeRecentCandles(20, { stepSec: 60 });
  const shortRes = validateCandleSeries(shortM1, "1m", { minBars: 55 });
  assert.equal(shortRes.status, "INSUFFICIENT_HISTORY");

  const missingProvider = await fetchAuthorizedCandles({
    instrument: "EUR/USD",
    assetClass: "FOREX",
    timeframe: "1m",
    env: {},
  });
  assert.equal(missingProvider.status, "DATA_UNAVAILABLE");
  assert.equal(missingProvider.providerCode, "NOT_CONFIGURED");
});

test("Manual full-market scan reports analyzed, unsupported, stale, and OTC unavailable honestly", async () => {
  clearDiscoveryCache();
  const m1Fresh = makeRecentCandles(70, { stepSec: 60, trend: "UP" });
  const m1Stale = makeRecentCandles(70, { stepSec: 60, ageOffsetSec: 1200, trend: "UP" });
  const m5Fresh = makeRecentCandles(40, { stepSec: 300, trend: "UP" });
  const m15Fresh = makeRecentCandles(40, { stepSec: 900, trend: "UP" });

  const sentMessages = [];
  const fakeFetch = async (url) => {
    if (url.includes("/markets?assetClass=FOREX")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          providerCode: "AUTHORIZED_PROXY",
          instruments: ["EUR/USD", "STALE/USD", "BAD/PAIR"],
        }),
      };
    }
    if (url.includes("telegram.org")) {
      const bodyStart = url;
      sentMessages.push(bodyStart);
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    if (url.includes("BAD%2FPAIR")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: "UNSUPPORTED_INSTRUMENT", reason: "Pair delisted by provider" }),
      };
    }
    if (url.includes("STALE%2FUSD") && url.includes("timeframe=1m")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ providerCode: "AUTHORIZED_PROXY", candles: m1Stale }),
      };
    }
    const candles = url.includes("timeframe=5m")
      ? m5Fresh
      : url.includes("timeframe=15m")
        ? m15Fresh
        : m1Fresh;
    return {
      ok: true,
      status: 200,
      json: async () => ({ providerCode: "AUTHORIZED_PROXY", candles }),
    };
  };

  const scanJobsPersisted = [];
  const mockSupabase = async (table, opts = {}) => {
    if (table === "scan_jobs") scanJobsPersisted.push(opts.body);
    if (table === "signals") return [{ id: "sig-manual-1" }];
    return [];
  };

  const worker = new AutonomousScannerWorker({
    env: {
      MARKET_DATA_PROXY_URL: "https://fx.mock.local",
      FOUNDER_ONLY_MODE: "true",
      FOUNDER_TELEGRAM_ID: "777000",
      ACTIVE_STRATEGY_ID: "M1_STRUCTURE_PA",
    },
    supabaseRequest: mockSupabase,
    fetchImpl: fakeFetch,
  });

  // Trigger via Telegram /scan command (background ack) + duplicate guard check
  const ack = await worker.telegramBot.processCommand("777000", "/scan");
  assert.ok(ack.includes("MANUAL SCAN STARTED"));
  assert.ok(ack.includes("Scan ID: VNM-SCAN-"));

  const dupAck = await worker.telegramBot.processCommand("777000", "/scan");
  assert.ok(dupAck.includes("already running in background"));

  // Wait for background /scan job to finish cleanly and inspect its completion report
  await new Promise((r) => setTimeout(r, 30));
  const job = worker.scanJobHistory[0];
  assert.ok(job, "Background /scan job should be recorded in scanJobHistory");

  assert.equal(job.totalDiscovered, 3);
  assert.equal(job.analyzedCount, 1); // EUR/USD
  assert.equal(job.rejectedCount, 2); // STALE/USD + BAD/PAIR
  assert.equal(job.unavailableCount, 1); // QUOTEX_OTC_FEED unconfigured
  assert.ok(job.rejectedInstruments.some((r) => r.instrument === "STALE/USD" && r.status === "STALE"));
  assert.ok(job.rejectedInstruments.some((r) => r.instrument === "BAD/PAIR" && r.status === "UNSUPPORTED_INSTRUMENT"));
  assert.ok(scanJobsPersisted.length >= 1);

  const reportText = formatScanCompletionReport(job);
  for (const field of [
    "Scan ID:",
    "Scan started:",
    "Scan completed:",
    "Total discovered instruments:",
    "Successfully analyzed instruments:",
    "Unavailable instruments",
    "Rejected instruments & reasons",
    "EXCEPTIONAL signals found:",
    "STRONG signals found:",
    "NORMAL signals found:",
    "WEAK setups found:",
    "WAIT results:",
    "Forex provider health:",
    "OTC provider health:",
    "Data freshness status:",
  ]) {
    assert.ok(reportText.includes(field), `Completion report missing: ${field}`);
  }
});

test("Telegram /markets, /scan otc, unauthorized commands, and continuous restart recovery work reliably", async () => {
  clearDiscoveryCache();
  const m1 = makeRecentCandles(70, { stepSec: 60 });
  const m5 = makeRecentCandles(40, { stepSec: 300 });
  const m15 = makeRecentCandles(40, { stepSec: 900 });

  const patchedTables = [];
  const existingDedupKey = "already-emitted-hash-123";
  const mockSupabase = async (table, opts = {}) => {
    if (opts.method === "PATCH") patchedTables.push(table);
    if (table === "scanner_config" && (!opts.method || opts.method === "GET")) {
      return [{ status: "STOPPED", paused_by_founder: true, scan_interval_seconds: 60, active_strategy_id: "M1_STRUCTURE_PA" }];
    }
    if (table === "signals" && (!opts.method || opts.method === "GET")) {
      return [{ dedup_key: existingDedupKey }];
    }
    return [];
  };

  const fakeFetch = async (url) => {
    if (url.includes("/markets?assetClass=FOREX")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ providerCode: "AUTHORIZED_PROXY", instruments: ["EUR/USD"] }),
      };
    }
    const candles = url.includes("timeframe=5m") ? m5 : url.includes("timeframe=15m") ? m15 : m1;
    return { ok: true, status: 200, json: async () => ({ providerCode: "AUTHORIZED_PROXY", candles }) };
  };

  const worker = new AutonomousScannerWorker({
    env: {
      MARKET_DATA_PROXY_URL: "https://fx.mock.local",
      FOUNDER_ONLY_MODE: "true",
      FOUNDER_TELEGRAM_ID: "777000",
    },
    supabaseRequest: mockSupabase,
    fetchImpl: fakeFetch,
  });

  // 1. Restart recovery loads paused_by_founder, prior dedup keys, and cleans orphaned scan_jobs
  const recovery = await worker.recoverFromSupabase();
  assert.equal(recovery.recovered, true);
  assert.equal(recovery.pausedByFounder, true);
  assert.ok(worker.seenDedupKeys.has(existingDedupKey));
  assert.ok(patchedTables.includes("scan_jobs"));

  // 2. Unauthorized user blocked from /scan, /scan otc, /markets
  for (const cmd of ["/scan", "/scan forex", "/scan otc", "/markets"]) {
    const resp = await worker.telegramBot.processCommand("123456", cmd);
    assert.ok(resp.includes("Unauthorized"));
  }

  // 3. Founder /markets displays discovered FOREX vs unconfigured OTC clearly
  const marketsReply = await worker.telegramBot.processCommand("777000", "/markets");
  assert.ok(marketsReply.includes("FOREX (1)"));
  assert.ok(marketsReply.includes("EUR/USD"));
  assert.ok(marketsReply.includes("DATA_UNAVAILABLE"));

  // 4. Founder /scan otc when unconfigured completes with DATA_UNAVAILABLE and 0 signals
  const otcJob = await worker.startManualScanJob({
    scope: "OTC",
    triggerType: "MANUAL_TELEGRAM",
    requestedBy: "777000",
    awaitCompletion: true,
  });
  assert.equal(otcJob.totalDiscovered, 0);
  assert.equal(otcJob.analyzedCount, 0);
  assert.ok(otcJob.otcProviderHealth.includes("DATA_UNAVAILABLE"));

  // 5. Continuous loop skips while paused, runs cleanly once resumed, and avoids duplicates
  await worker.startLoop();
  assert.equal(worker.state.status, "STOPPED");
  worker.stopLoop();

  await worker.resume("777000");
  const c1 = await worker.runScanCycle();
  const c2 = await worker.runScanCycle();
  assert.equal(c1.status, "COMPLETED");
  assert.equal(c2.duplicatesPrevented, 1);

  // 6. Telegram default notification prefs: EXCEPTIONAL/STRONG ON, NORMAL/WEAK/WAIT OFF
  const founder = { is_verified: true, telegram_numeric_id: "777000", is_founder: true };
  assert.equal(shouldDeliverSignalToCustomer(founder, { direction: "UP", strength: "EXCEPTIONAL" }).allowed, true);
  assert.equal(shouldDeliverSignalToCustomer(founder, { direction: "DOWN", strength: "STRONG" }).allowed, true);
  assert.equal(shouldDeliverSignalToCustomer(founder, { direction: "UP", strength: "NORMAL" }).allowed, false);
  assert.equal(shouldDeliverSignalToCustomer(founder, { direction: "UP", strength: "WEAK" }).allowed, false);
  assert.equal(shouldDeliverSignalToCustomer(founder, { direction: "WAIT", strength: "WAIT" }).allowed, false);
});
