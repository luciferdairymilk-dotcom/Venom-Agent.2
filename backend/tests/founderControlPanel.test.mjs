import assert from "node:assert/strict";
import test from "node:test";
import { clearDiscoveryCache } from "../scanner/marketDataAdapter.mjs";
import {
  FOUNDER_PANEL_BUTTONS,
  FOUNDER_REPLY_KEYBOARD,
} from "../scanner/telegramBot.mjs";
import { AutonomousScannerWorker } from "../scanner/worker.mjs";

function makeRecentCandles(count = 70, { stepSec = 60, ageOffsetSec = 0, trend = "UP", base = 1.09 } = {}) {
  const nowSec = Math.floor(Date.now() / 1000) - ageOffsetSec;
  const start = nowSec - (nowSec % stepSec) - (count - 1) * stepSec;
  const list = [];
  let p = base;
  for (let i = 0; i < count; i++) {
    const open = p;
    const close = open + (trend === "UP" ? 0.0004 : -0.0004);
    list.push({
      time: start + i * stepSec,
      open,
      high: Math.max(open, close) + 0.0002,
      low: Math.min(open, close) - 0.0002,
      close,
      volume: 200,
    });
    p = close;
  }
  return list;
}

function toTwelveDataValues(candles) {
  return [...candles].reverse().map((c) => ({
    datetime: new Date(c.time * 1000).toISOString().replace("T", " ").slice(0, 19),
    open: String(c.open),
    high: String(c.high),
    low: String(c.low),
    close: String(c.close),
    volume: String(c.volume),
  }));
}

function createPanelHarness({ envOverrides = {}, supabaseFn = null } = {}) {
  clearDiscoveryCache();
  const telegramPayloads = [];
  const callbackAnswers = [];
  const m1 = makeRecentCandles(70, { stepSec: 60, trend: "UP" });
  const m5 = makeRecentCandles(40, { stepSec: 300, trend: "UP" });
  const m15 = makeRecentCandles(40, { stepSec: 900, trend: "UP" });

  const env = {
    FOUNDER_TELEGRAM_ID: "777000",
    FOUNDER_ONLY_MODE: "true",
    TELEGRAM_BOT_TOKEN: "test-bot-token",
    TELEGRAM_POLLING_ENABLED: "true",
    TWELVE_DATA_API_KEY: "test-td-key",
    ACTIVE_STRATEGY_ID: "M1_LIQUIDITY_SWEEP",
    SCAN_INTERVAL_SECONDS: "60",
    ...envOverrides,
  };

  const fakeFetch = async (url, opts = {}) => {
    if (url.includes("api.telegram.org") && url.includes("/sendMessage")) {
      telegramPayloads.push(JSON.parse(opts.body));
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    if (url.includes("api.telegram.org") && url.includes("/answerCallbackQuery")) {
      callbackAnswers.push(JSON.parse(opts.body));
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    if (url.includes("api.twelvedata.com/forex_pairs")) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: [
            { symbol: "EUR/USD", currency_group: "Major" },
            { symbol: "GBP/USD", currency_group: "Major" },
          ],
        }),
      };
    }
    if (url.includes("api.twelvedata.com/time_series")) {
      const values = url.includes("interval=5min")
        ? toTwelveDataValues(m5)
        : url.includes("interval=15min")
          ? toTwelveDataValues(m15)
          : toTwelveDataValues(m1);
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: "ok", values }),
      };
    }
    throw new Error(`Unexpected fetch URL: ${url}`);
  };

  const mockSupabase =
    supabaseFn ||
    (async (table) => {
      if (table === "signals") return [{ id: "sig-panel-1" }];
      return [];
    });

  const worker = new AutonomousScannerWorker({
    env,
    supabaseRequest: mockSupabase,
    fetchImpl: fakeFetch,
  });

  return { worker, telegramPayloads, callbackAnswers, env };
}

test("Founder authorization blocks all 6 panel buttons and callback queries from non-founder IDs (including chat spoofing)", async () => {
  const { worker, telegramPayloads, callbackAnswers } = createPanelHarness();

  // Attempt all 6 buttons from unauthorized user (even if chat.id matches founder ID)
  for (const label of Object.values(FOUNDER_PANEL_BUTTONS)) {
    const res = await worker.telegramBot.handleTelegramUpdate({
      message: {
        chat: { id: 777000 },
        from: { id: 999888 },
        text: label,
      },
    });
    assert.equal(res.handled, true);
    assert.equal(res.authorized, false);
    assert.ok(res.reply.includes("Unauthorized"));
    assert.equal(res.replyMarkup, null);
  }

  // Ensure zero jobs started and zero state mutations occurred
  assert.equal(worker.activeManualJobs.size, 0);
  assert.equal(worker.scanJobHistory.length, 0);
  assert.equal(worker.state.pausedByFounder, false);

  // Verify no founder reply keyboard leaked to unauthorized payloads
  assert.ok(telegramPayloads.every((p) => p.reply_markup === undefined));

  // Attempt unauthorized callback queries
  for (const cbData of [
    "founder:confirm_pause",
    "founder:confirm_resume",
    "founder:cancel_action",
    "founder:toggle_pref:normal",
  ]) {
    const res = await worker.telegramBot.handleTelegramUpdate({
      callback_query: {
        id: `cb-${cbData}`,
        from: { id: 999888 },
        message: { chat: { id: 777000 } },
        data: cbData,
      },
    });
    assert.equal(res.authorized, false);
    assert.ok(res.reply.includes("Unauthorized"));
  }
  assert.equal(callbackAnswers.length, 4);
  assert.ok(callbackAnswers.every((a) => a.show_alert === true));
  assert.equal(worker.telegramBot.founderPrefs.notify_normal, false);
});

test("Persistent Reply Keyboard is attached on /start and all panel actions for FOUNDER_TELEGRAM_ID", async () => {
  const { worker, telegramPayloads } = createPanelHarness();

  const res = await worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: "/start",
    },
  });

  assert.equal(res.authorized, true);
  assert.deepEqual(res.replyMarkup, FOUNDER_REPLY_KEYBOARD);
  const sent = telegramPayloads[0];
  assert.equal(sent.reply_markup.is_persistent, true);
  assert.equal(sent.reply_markup.resize_keyboard, true);
  const buttonTexts = sent.reply_markup.keyboard.flat().map((b) => b.text);
  assert.deepEqual(buttonTexts, [
    "🔍 SCAN MARKET",
    "📊 CHECK STATUS",
    "⏸ PAUSE SCANNER",
    "▶️ RESUME SCANNER",
    "📈 LAST SIGNALS",
    "⚙️ SETTINGS",
  ]);
});

test("🔍 SCAN MARKET executes full scan job, reports Scan ID & progress, separates OTC, and blocks duplicate overlap", async () => {
  const { worker, telegramPayloads } = createPanelHarness();

  const res1 = await worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: FOUNDER_PANEL_BUTTONS.SCAN_MARKET,
    },
  });

  assert.equal(res1.authorized, true);
  assert.ok(res1.reply.includes("Scan ID: VNM-SCAN-"));
  assert.ok(res1.reply.includes("Progress:"));
  assert.ok(res1.reply.includes("Quotex OTC Feed: NOT CONFIGURED"));
  assert.deepEqual(res1.replyMarkup, FOUNDER_REPLY_KEYBOARD);

  // Second press while still running returns progress without starting second job
  const res2 = await worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: FOUNDER_PANEL_BUTTONS.SCAN_MARKET,
    },
  });
  assert.ok(res2.reply.includes("SCAN ALREADY RUNNING"));
  assert.equal(worker.activeManualJobs.size, 1);

  // Wait for background job completion report
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(worker.scanJobHistory.length, 1);
  assert.equal(worker.scanJobHistory[0].analyzedCount, 2);
  assert.equal(worker.scanJobHistory[0].progressPercent, 100);
  assert.ok(telegramPayloads.some((p) => p.text.includes("FULL-MARKET SCAN REPORT")));
});

test("📊 CHECK STATUS reports honest NO_SCAN_YET before scanning and real M1/M5/M15 freshness, Twelve Data, pairs & errors after scanning", async () => {
  const { worker } = createPanelHarness();

  // Before any scan runs: must not fabricate freshness or scan timestamps
  const preStatus = await worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: FOUNDER_PANEL_BUTTONS.CHECK_STATUS,
    },
  });
  assert.ok(preStatus.reply.includes("Backend: ONLINE"));
  assert.ok(preStatus.reply.includes("Twelve Data Forex API: CONFIGURED (TWELVE_DATA"));
  assert.ok(preStatus.reply.includes("Quotex OTC Feed: NOT CONFIGURED"));
  assert.ok(preStatus.reply.includes("M1: NO_SCAN_YET"));
  assert.ok(preStatus.reply.includes("M5: NO_SCAN_YET"));
  assert.ok(preStatus.reply.includes("M15: NO_SCAN_YET"));
  assert.ok(preStatus.reply.includes("No scans completed yet"));

  // Run real scan cycle (with active polling flag)
  worker.telegramBot.pollingActive = true;
  await worker.runScanCycle();
  worker.lastErrors.discovery = "Simulated provider timeout on pair X";

  const postStatus = await worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: FOUNDER_PANEL_BUTTONS.CHECK_STATUS,
    },
  });
  assert.ok(postStatus.reply.includes("Telegram: CONNECTED | Polling: ACTIVE"));
  assert.ok(postStatus.reply.includes("M1: VALID"));
  assert.ok(postStatus.reply.includes("M5: VALID"));
  assert.ok(postStatus.reply.includes("M15: VALID"));
  assert.ok(postStatus.reply.includes("Discovered Forex Pairs (2): EUR/USD, GBP/USD"));
  assert.ok(postStatus.reply.includes("Discovered Quotex OTC Pairs: NOT CONFIGURED"));
  assert.ok(postStatus.reply.includes("Simulated provider timeout on pair X"));
});

test("⏸ PAUSE SCANNER and ▶️ RESUME SCANNER require confirmation, support cancel, keep bot online, and reject unprompted callbacks", async () => {
  const { worker, callbackAnswers } = createPanelHarness();
  await worker.resume("founder");
  worker.telegramBot.pollingActive = true;

  // 1. Unprompted confirm_pause callback must NOT pause
  const unprompted = await worker.telegramBot.handleTelegramUpdate({
    callback_query: {
      id: "cb-unprompted",
      from: { id: 777000 },
      message: { chat: { id: 777000 } },
      data: "founder:confirm_pause",
    },
  });
  assert.ok(unprompted.reply.includes("No active PAUSE confirmation pending"));
  assert.equal(worker.state.status, "RUNNING");
  assert.equal(worker.state.pausedByFounder, false);

  // 2. Press ⏸ PAUSE SCANNER -> asks confirmation without pausing yet
  const pausePrompt = await worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: FOUNDER_PANEL_BUTTONS.PAUSE_SCANNER,
    },
  });
  assert.ok(pausePrompt.reply.includes("CONFIRM PAUSE SCANNER"));
  assert.equal(pausePrompt.replyMarkup.inline_keyboard[0][0].callback_data, "founder:confirm_pause");
  assert.equal(worker.state.pausedByFounder, false);

  // 3. Cancel keeps running
  const cancelled = await worker.telegramBot.handleTelegramUpdate({
    callback_query: {
      id: "cb-cancel",
      from: { id: 777000 },
      message: { chat: { id: 777000 } },
      data: "founder:cancel_action",
    },
  });
  assert.ok(cancelled.reply.includes("Action cancelled"));
  assert.equal(worker.state.status, "RUNNING");

  // 4. Press ⏸ PAUSE SCANNER then confirm -> pauses worker while keeping polling active
  await worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: FOUNDER_PANEL_BUTTONS.PAUSE_SCANNER,
    },
  });
  const pauseConfirmed = await worker.telegramBot.handleTelegramUpdate({
    callback_query: {
      id: "cb-pause-yes",
      from: { id: 777000 },
      message: { chat: { id: 777000 } },
      data: "founder:confirm_pause",
    },
  });
  assert.ok(pauseConfirmed.reply.includes("CONTINUOUS SCANNER PAUSED"));
  assert.equal(worker.state.status, "STOPPED");
  assert.equal(worker.state.pausedByFounder, true);
  assert.equal(worker.telegramBot.pollingActive, true);
  assert.deepEqual(pauseConfirmed.replyMarkup, FOUNDER_REPLY_KEYBOARD);

  // 5. Press ▶️ RESUME SCANNER -> asks confirmation without resuming yet
  const resumePrompt = await worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: FOUNDER_PANEL_BUTTONS.RESUME_SCANNER,
    },
  });
  assert.ok(resumePrompt.reply.includes("CONFIRM RESUME SCANNER"));
  assert.equal(resumePrompt.replyMarkup.inline_keyboard[0][0].callback_data, "founder:confirm_resume");
  assert.equal(worker.state.status, "STOPPED");

  // 6. Confirm resume -> resumes safely
  const resumeConfirmed = await worker.telegramBot.handleTelegramUpdate({
    callback_query: {
      id: "cb-resume-yes",
      from: { id: 777000 },
      message: { chat: { id: 777000 } },
      data: "founder:confirm_resume",
    },
  });
  assert.ok(resumeConfirmed.reply.includes("CONTINUOUS SCANNER RESUMED"));
  assert.equal(worker.state.status, "RUNNING");
  assert.equal(worker.state.pausedByFounder, false);
  assert.ok(callbackAnswers.length >= 4);
});

test("📈 LAST SIGNALS displays only real eligible signals with market type and timestamps (plus Supabase fallback)", async () => {
  // 1. Empty memory + Wait/Normal filtered out -> honest 0 eligible
  const { worker } = createPanelHarness();
  worker.storedSignals = [
    {
      signalCode: "SIG-WAIT-1",
      instrument: "EUR/USD",
      marketType: "FOREX",
      direction: "WAIT",
      strength: "WAIT",
      analysisTimestampUtc: "2026-12-17T23:00:00.000Z",
      marketDataTimestampUtc: "2026-12-17T23:00:00.000Z",
    },
    {
      signalCode: "SIG-ELIGIBLE-1",
      instrument: "GBP/USD",
      marketType: "FOREX",
      timeframe: "M1",
      htfM5Bias: "BULLISH",
      htfM15Bias: "BULLISH",
      direction: "UP",
      strength: "STRONG",
      entryReference: 1.2754,
      dataProvider: "TWELVE_DATA",
      analysisTimestampUtc: "2026-12-17T23:05:00.000Z",
      marketDataTimestampUtc: "2026-12-17T23:04:00.000Z",
      isStale: false,
    },
  ];

  const sigRes = await worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: FOUNDER_PANEL_BUTTONS.LAST_SIGNALS,
    },
  });

  assert.ok(sigRes.reply.includes("Quotex OTC Feed: NOT CONFIGURED"));
  assert.ok(sigRes.reply.includes("[FOREX] GBP/USD | UP (STRONG)"));
  assert.ok(sigRes.reply.includes("2026-12-17T23:05:00.000Z"));
  assert.ok(!sigRes.reply.includes("SIG-WAIT-1"));
  assert.ok(!sigRes.reply.includes("EUR/USD | WAIT"));

  // 2. Supabase fallback when storedSignals is empty after restart
  const dbHarness = createPanelHarness({
    supabaseFn: async (table, opts = {}) => {
      if (table === "signals" && (!opts.method || opts.method === "GET")) {
        return [
          {
            signal_code: "SIG-DB-1",
            instrument: "USD/JPY",
            asset_class: "FOREX",
            market_type: "FOREX",
            timeframe: "1m",
            strategy_id: "M1_LIQUIDITY_SWEEP",
            htf_m5_bias: "BEARISH",
            htf_m15_bias: "BEARISH",
            direction: "DOWN",
            tier: "EXCEPTIONAL",
            entry_reference: 152.45,
            data_provider: "TWELVE_DATA",
            market_data_timestamp: "2026-12-17T22:55:00.000Z",
            predicted_at: "2026-12-17T22:56:00.000Z",
            is_stale: false,
          },
        ];
      }
      return [];
    },
  });

  const dbSigRes = await dbHarness.worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: FOUNDER_PANEL_BUTTONS.LAST_SIGNALS,
    },
  });
  assert.ok(dbSigRes.reply.includes("[FOREX] USD/JPY | DOWN (EXCEPTIONAL)"));
  assert.ok(dbSigRes.reply.includes("2026-12-17T22:56:00.000Z"));
});

test("⚙️ SETTINGS displays interval, strategy, timeframe & preferences and supports inline notification toggles", async () => {
  const syncedBodies = [];
  const { worker } = createPanelHarness({
    supabaseFn: async (table, opts = {}) => {
      if (table === "telegram_accounts" && opts.method === "PATCH") {
        syncedBodies.push(opts.body);
      }
      return [];
    },
  });

  const settingsRes = await worker.telegramBot.handleTelegramUpdate({
    message: {
      chat: { id: 777000 },
      from: { id: 777000 },
      text: FOUNDER_PANEL_BUTTONS.SETTINGS,
    },
  });

  assert.ok(settingsRes.reply.includes("Scan Interval: 60s"));
  assert.ok(settingsRes.reply.includes("Active Strategy: M1_LIQUIDITY_SWEEP"));
  assert.ok(settingsRes.reply.includes("Primary Timeframe: M1"));
  assert.ok(settingsRes.reply.includes("Quotex OTC Feed: NOT CONFIGURED"));
  assert.ok(settingsRes.reply.includes("EXCEPTIONAL: ON"));
  assert.ok(settingsRes.reply.includes("STRONG: ON"));
  assert.ok(settingsRes.reply.includes("NORMAL: OFF"));
  assert.ok(settingsRes.reply.includes("WEAK: OFF"));
  assert.equal(settingsRes.replyMarkup.inline_keyboard.length, 2);

  // Toggle NORMAL via inline callback button
  const toggled = await worker.telegramBot.handleTelegramUpdate({
    callback_query: {
      id: "cb-toggle-normal",
      from: { id: 777000 },
      message: { chat: { id: 777000 } },
      data: "founder:toggle_pref:normal",
    },
  });
  assert.equal(worker.telegramBot.founderPrefs.notify_normal, true);
  assert.ok(toggled.reply.includes("NORMAL: ON"));
  assert.equal(syncedBodies.length, 1);
  assert.equal(syncedBodies[0].notify_normal, true);
});

test("Telegram pollOnce requests message + callback_query updates and dispatches founder controls", async () => {
  clearDiscoveryCache();
  let getUpdatesUrl = "";
  const sentMessages = [];
  const fakeFetch = async (url, opts = {}) => {
    if (url.includes("/getUpdates")) {
      getUpdatesUrl = url;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          result: [
            {
              update_id: 501,
              message: {
                chat: { id: 777000 },
                from: { id: 777000 },
                text: FOUNDER_PANEL_BUTTONS.CHECK_STATUS,
              },
            },
          ],
        }),
      };
    }
    if (url.includes("/sendMessage")) {
      sentMessages.push(JSON.parse(opts.body));
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    }
    return { ok: true, status: 200, json: async () => ({ ok: true }) };
  };

  const worker = new AutonomousScannerWorker({
    env: {
      FOUNDER_TELEGRAM_ID: "777000",
      TELEGRAM_BOT_TOKEN: "test-bot-token",
      TELEGRAM_POLLING_ENABLED: "true",
    },
    fetchImpl: fakeFetch,
  });

  await worker.telegramBot.pollOnce();
  assert.ok(decodeURIComponent(getUpdatesUrl).includes("callback_query"));
  assert.equal(worker.telegramBot.pollOffset, 502);
  assert.equal(sentMessages.length, 1);
  assert.ok(sentMessages[0].text.includes("LIVE SYSTEM STATUS"));
  assert.deepEqual(sentMessages[0].reply_markup, FOUNDER_REPLY_KEYBOARD);
});
