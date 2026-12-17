/**
 * VENOM AGENT — Single Official Telegram Bot Router & Founder Control Panel
 *
 * Persistent Founder Reply Keyboard Buttons:
 * 1. 🔍 SCAN MARKET   — Triggers full supported-market background scan (returns Scan ID & progress)
 * 2. 📊 CHECK STATUS  — Live Backend, Worker, Telegram, Twelve Data, M1/M5/M15 freshness, pairs & errors
 * 3. ⏸ PAUSE SCANNER  — Confirmation-gated pause of continuous autonomous scanning (keeps bot online)
 * 4. ▶️ RESUME SCANNER — Confirmation-gated safe resume of continuous autonomous scanning
 * 5. 📈 LAST SIGNALS  — Recent eligible signals strictly separated by FOREX vs OTC with timestamps
 * 6. ⚙️ SETTINGS      — Current scan interval, strategy, timeframe & notification preferences
 *
 * Existing Slash Commands Preserved:
 * /scan, /scan forex, /scan otc, /markets, /status, /signals, /performance, /settings, /pause, /resume, /help
 */
import crypto from "node:crypto";
import { STRATEGY_CATALOG } from "./strategies.mjs";
import {
  answerTelegramCallbackQuery,
  DEFAULT_TELEGRAM_PREFS,
  dispatchTelegramNotification,
  getTelegramAdapterStatus,
  shouldDeliverSignalToCustomer,
} from "./telegramAdapter.mjs";

export const FOUNDER_PANEL_BUTTONS = Object.freeze({
  SCAN_MARKET: "🔍 SCAN MARKET",
  CHECK_STATUS: "📊 CHECK STATUS",
  PAUSE_SCANNER: "⏸ PAUSE SCANNER",
  RESUME_SCANNER: "▶️ RESUME SCANNER",
  LAST_SIGNALS: "📈 LAST SIGNALS",
  SETTINGS: "⚙️ SETTINGS",
});

export const FOUNDER_REPLY_KEYBOARD = Object.freeze({
  keyboard: [
    [{ text: FOUNDER_PANEL_BUTTONS.SCAN_MARKET }, { text: FOUNDER_PANEL_BUTTONS.CHECK_STATUS }],
    [{ text: FOUNDER_PANEL_BUTTONS.PAUSE_SCANNER }, { text: FOUNDER_PANEL_BUTTONS.RESUME_SCANNER }],
    [{ text: FOUNDER_PANEL_BUTTONS.LAST_SIGNALS }, { text: FOUNDER_PANEL_BUTTONS.SETTINGS }],
  ],
  resize_keyboard: true,
  is_persistent: true,
  one_time_keyboard: false,
});

const CONFIRMATION_TTL_MS = 120_000;

function redactTokenFromError(msg) {
  if (!msg) return null;
  return String(msg).replace(/(bot)\d+:[A-Za-z0-9_-]+/gi, "$1[REDACTED]");
}

function formatUptime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m ${rem}s`;
  if (m > 0) return `${m}m ${rem}s`;
  return `${rem}s`;
}

function formatTimeframeFreshnessLine(label, entry) {
  if (!entry) {
    return `  • ${label}: NO_SCAN_YET (Awaiting first scan cycle)`;
  }
  const agePart = entry.ageSec !== null && entry.ageSec !== undefined ? `${entry.ageSec}s old` : "age N/A";
  const tsPart = entry.lastCandleAt || "timestamp N/A";
  const errPart = entry.status !== "VALID" && entry.reason ? ` — ${entry.reason}` : "";
  return `  • ${label}: ${entry.status} (${agePart} | ${tsPart})${errPart}`;
}

export class VenomTelegramBot {
  constructor({
    worker,
    env = process.env,
    supabaseRequest = null,
    fetchImpl = fetch,
  }) {
    this.worker = worker;
    this.env = env;
    this.supabaseRequest = supabaseRequest;
    this.fetchImpl = fetchImpl;
    this.pollingActive = false;
    this.pollOffset = 0;
    this.pollTimer = null;
    this.lastPollError = null;
    this.verifiedFounderIds = new Set();
    if ((env.FOUNDER_TELEGRAM_ID || "").trim()) {
      this.verifiedFounderIds.add(String(env.FOUNDER_TELEGRAM_ID).trim());
    }
    this.founderPrefs = { ...DEFAULT_TELEGRAM_PREFS };
    this.pendingConfirmations = new Map();
  }

  isFounderChat(userId) {
    const idStr = String(userId || "").trim();
    if (!idStr) return false;
    const configured = (this.env.FOUNDER_TELEGRAM_ID || "").trim();
    if (configured && idStr === configured) return true;
    return this.verifiedFounderIds.has(idStr);
  }

  getFounderSubscriberRecord(explicitId = null) {
    const founderId =
      (this.env.FOUNDER_TELEGRAM_ID || "").trim() ||
      Array.from(this.verifiedFounderIds)[0] ||
      (explicitId ? String(explicitId).trim() : null);
    if (!founderId) return null;
    return {
      user_id: null,
      role: "OWNER",
      is_founder: true,
      is_verified: true,
      telegram_numeric_id: founderId,
      has_active_subscription: true,
      notify_exceptional: this.founderPrefs.notify_exceptional,
      notify_strong: this.founderPrefs.notify_strong,
      notify_normal: this.founderPrefs.notify_normal,
      notify_weak: this.founderPrefs.notify_weak,
    };
  }

  async syncFounderPrefsToSupabase(userId) {
    if (!this.supabaseRequest) return;
    try {
      await this.supabaseRequest("telegram_accounts", {
        method: "PATCH",
        query: `telegram_numeric_id=eq.${encodeURIComponent(String(userId))}`,
        body: {
          notify_exceptional: this.founderPrefs.notify_exceptional,
          notify_strong: this.founderPrefs.notify_strong,
          notify_normal: this.founderPrefs.notify_normal,
          notify_weak: this.founderPrefs.notify_weak,
          notify_founder_health: true,
          updated_at: new Date().toISOString(),
        },
      });
    } catch {
      // Do not crash bot command handling on transient Supabase errors
    }
  }

  async tryLinkCustomerToken(chatId, rawToken) {
    if (!this.supabaseRequest || !rawToken) return { linked: false, reason: "NO_BACKEND" };
    const tokenHash = crypto
      .createHash("sha256")
      .update(rawToken.trim().toUpperCase())
      .digest("hex");
    try {
      const rows = await this.supabaseRequest("telegram_accounts", {
        query: `link_token_hash=eq.${encodeURIComponent(tokenHash)}&select=*`,
      });
      const row = rows[0];
      if (!row) return { linked: false, reason: "INVALID_TOKEN" };
      if (row.link_token_expires_at && new Date(row.link_token_expires_at).getTime() < Date.now()) {
        return { linked: false, reason: "EXPIRED_TOKEN" };
      }
      await this.supabaseRequest("telegram_accounts", {
        method: "PATCH",
        query: `id=eq.${encodeURIComponent(row.id)}`,
        body: {
          telegram_numeric_id: Number(chatId),
          is_verified: true,
          linked_at: new Date().toISOString(),
          link_token_hash: null,
          updated_at: new Date().toISOString(),
        },
      });
      return { linked: true, userId: row.user_id };
    } catch {
      return { linked: false, reason: "LINK_ERROR" };
    }
  }

  buildSettingsPayload() {
    const snap = this.worker.getSnapshot();
    const strategyMeta = STRATEGY_CATALOG.find((s) => s.id === snap.activeStrategyId);
    const strategyDisplay = strategyMeta
      ? `${snap.activeStrategyId} (${strategyMeta.name})`
      : snap.activeStrategyId;

    const fxFeed = `${snap.providerStatus.forex.providerCode} [${snap.providerStatus.forex.status}]`;
    const otcFeed = snap.providerStatus.otc.configured
      ? `${snap.providerStatus.otc.providerCode} [${snap.providerStatus.otc.status}]`
      : "NOT CONFIGURED (Strict Forex/OTC separation)";

    const text = [
      "VENOM AGENT — FOUNDER SETTINGS",
      `Scan Interval: ${snap.scanIntervalSeconds}s`,
      `Active Strategy: ${strategyDisplay}`,
      `Primary Timeframe: M1 (HTF Confirmation: M5 + M15 | Configured: ${snap.activeTimeframes.join(", ")})`,
      `Access Mode: ${snap.founderOnlyMode ? "FOUNDER_ONLY (Private)" : "MULTI_USER"}`,
      `Forex Feed: ${fxFeed}`,
      `Quotex OTC Feed: ${otcFeed}`,
      "",
      "Notification Preferences:",
      `• EXCEPTIONAL: ${this.founderPrefs.notify_exceptional ? "ON" : "OFF"}`,
      `• STRONG: ${this.founderPrefs.notify_strong ? "ON" : "OFF"}`,
      `• NORMAL: ${this.founderPrefs.notify_normal ? "ON" : "OFF"}`,
      `• WEAK: ${this.founderPrefs.notify_weak ? "ON" : "OFF"}`,
      "• WAIT: OFF (Invalidation / standby only)",
      "",
      "Tap a button below or use: /settings normal on|off",
    ].join("\n");

    const inlineMarkup = {
      inline_keyboard: [
        [
          {
            text: `EXCEPTIONAL: ${this.founderPrefs.notify_exceptional ? "ON" : "OFF"}`,
            callback_data: "founder:toggle_pref:exceptional",
          },
          {
            text: `STRONG: ${this.founderPrefs.notify_strong ? "ON" : "OFF"}`,
            callback_data: "founder:toggle_pref:strong",
          },
        ],
        [
          {
            text: `NORMAL: ${this.founderPrefs.notify_normal ? "ON" : "OFF"}`,
            callback_data: "founder:toggle_pref:normal",
          },
          {
            text: `WEAK: ${this.founderPrefs.notify_weak ? "ON" : "OFF"}`,
            callback_data: "founder:toggle_pref:weak",
          },
        ],
      ],
    };

    return { text, inlineMarkup };
  }

  buildCheckStatusText() {
    const snap = this.worker.getSnapshot();
    const tg = getTelegramAdapterStatus(this.env);
    const activeJob = snap.activeManualJobs?.[0];
    const lastRun = snap.recentRuns?.[0];
    const lastManualJob = snap.recentManualJobs?.[0];
    const twelveConfigured = Boolean((this.env.TWELVE_DATA_API_KEY || "").trim());

    const fxStatus = snap.discoveredMarkets?.forex?.status || snap.providerStatus.forex.status;
    const fxReason = snap.discoveredMarkets?.forex?.reason;
    const fxList = snap.discoveredMarkets?.forex?.instruments || [];
    const fxPreview =
      fxList.length > 0
        ? `${fxList.slice(0, 8).join(", ")}${fxList.length > 8 ? ` (+${fxList.length - 8} more)` : ""}`
        : fxReason || "None discovered yet";

    const otcConfigured = Boolean(snap.providerStatus.otc.configured);
    const otcList = snap.discoveredMarkets?.otc?.instruments || [];
    const otcLine = otcConfigured
      ? `${snap.discoveredOtcCount} pairs (${otcList.slice(0, 6).join(", ") || snap.providerStatus.otc.status})`
      : "NOT CONFIGURED (0 pairs — Forex/OTC strictly isolated)";

    const fxFresh = snap.timeframeFreshness?.FOREX || {};
    const otcFresh = snap.timeframeFreshness?.OTC || {};

    const failingInstruments = (snap.instrumentStatuses || []).filter(
      (i) => i.dataStatus && i.dataStatus !== "VALID",
    );

    const errors = [];
    if (snap.lastErrors?.discovery) errors.push(`Discovery: ${snap.lastErrors.discovery}`);
    if (snap.lastErrors?.worker) errors.push(`Worker: ${snap.lastErrors.worker}`);
    if (snap.lastErrors?.telegram) errors.push(`Telegram: ${snap.lastErrors.telegram}`);
    if (snap.lastErrors?.supabase) errors.push(`Supabase: ${snap.lastErrors.supabase}`);
    if (lastRun?.errorSummary && !errors.some((e) => e.includes(lastRun.errorSummary))) {
      errors.push(`Last Run: ${lastRun.errorSummary}`);
    }
    if (failingInstruments.length > 0) {
      errors.push(
        `Instrument Issues (${failingInstruments.length}): ${failingInstruments
          .slice(0, 4)
          .map((f) => `${f.instrument}[${f.dataStatus}]`)
          .join(", ")}`,
      );
    }

    const activeJobText = activeJob
      ? `${activeJob.scanCode} (${activeJob.scope} | ${activeJob.processedCount ?? 0}/${activeJob.totalDiscovered ?? 0}, ${activeJob.progressPercent ?? 0}%)`
      : "Idle";

    const lastScanText = lastManualJob
      ? `Manual ${lastManualJob.scanCode} [${lastManualJob.status}] @ ${lastManualJob.finishedAt || lastManualJob.startedAt} (${lastManualJob.analyzedCount} analyzed, ${lastManualJob.rejectedCount} rejected)`
      : lastRun
        ? `Cycle [${lastRun.status}] @ ${lastRun.finishedAt || lastRun.startedAt} (${lastRun.instrumentsScanned} scanned, ${lastRun.opportunitiesDetected} opps, ${lastRun.failedDataRequests} err)`
        : snap.lastSuccessfulScanAt || "No scans completed yet";

    const lines = [
      "VENOM AGENT — LIVE SYSTEM STATUS",
      "",
      `Backend: ONLINE | Uptime: ${formatUptime(process.uptime())} | Supabase: ${snap.supabaseConfigured ? "CONFIGURED" : "NOT_CONFIGURED"}`,
      `Worker: ${snap.status}${snap.pausedByFounder ? " (PAUSED BY FOUNDER)" : ""} | ID: ${snap.workerInstanceId}`,
      `Worker Heartbeat: ${snap.workerHeartbeatAt} | Interval: ${snap.scanIntervalSeconds}s`,
      `Active Manual Job: ${activeJobText}`,
      `Telegram: ${tg.status} | Polling: ${this.pollingActive ? "ACTIVE" : "INACTIVE"} | Mode: ${tg.founderOnlyMode ? "FOUNDER_ONLY" : "MULTI_USER"}`,
      "",
      `Twelve Data Forex API: ${twelveConfigured ? `CONFIGURED (${snap.providerStatus.forex.providerCode} — ${fxStatus})` : `${snap.providerStatus.forex.providerCode} (${fxStatus})`}`,
      `Quotex OTC Feed: ${otcConfigured ? `${snap.providerStatus.otc.providerCode} (${snap.providerStatus.otc.status})` : "NOT CONFIGURED (Strict separation active)"}`,
      "",
      "Forex Freshness (M1 / M5 / M15):",
      formatTimeframeFreshnessLine("M1", fxFresh["1m"]),
      formatTimeframeFreshnessLine("M5", fxFresh["5m"]),
      formatTimeframeFreshnessLine("M15", fxFresh["15m"]),
      `Quotex OTC Freshness: ${otcConfigured ? (otcFresh["1m"] ? `${otcFresh["1m"].status} (${otcFresh["1m"].ageSec ?? "N/A"}s old)` : "NO_SCAN_YET") : "NOT CONFIGURED"}`,
      "",
      `Discovered Forex Pairs (${snap.discoveredForexCount}): ${fxPreview}`,
      `Discovered Quotex OTC Pairs: ${otcLine}`,
      "",
      `Last Scan: ${lastScanText}`,
      `Next Scheduled Scan: ${snap.pausedByFounder ? "Paused by founder" : snap.nextScheduledScanAt || "Not scheduled"}`,
      `Error Statuses: ${errors.length > 0 ? errors.join(" | ") : "None"}`,
    ];

    return lines.join("\n");
  }

  async buildLastSignalsText(senderId) {
    const founderSub = this.getFounderSubscriberRecord(senderId);
    const allSignals = await this.worker.getRecentPersistedSignals(25);
    const otcConfigured = Boolean((this.env.OTC_PROVIDER_URL || "").trim());

    const eligibleSignals = allSignals.filter(
      (sig) => shouldDeliverSignalToCustomer(founderSub, sig, this.env).allowed,
    );

    const lines = [
      "VENOM AGENT — RECENT ELIGIBLE SIGNALS",
      `Quotex OTC Feed: ${otcConfigured ? "AUTHORIZED_OTC" : "NOT CONFIGURED (0 OTC signals)"}`,
    ];

    if (eligibleSignals.length === 0) {
      lines.push(
        `Eligible Signals Found: 0 (Evaluated observations in memory/ledger: ${allSignals.length})`,
        "Only verified non-stale signals matching your active tier preferences appear here.",
      );
      return lines.join("\n");
    }

    for (const s of eligibleSignals.slice(0, 8)) {
      const mType = s.marketType || "FOREX";
      const entryText =
        s.entryReference !== null && s.entryReference !== undefined ? s.entryReference : "N/A";
      lines.push(
        `• [${mType}] ${s.instrument} | ${s.direction} (${s.strength}) | ${s.timeframe || "M1"} | M5:${s.htfM5Bias || "N/A"} M15:${s.htfM15Bias || "N/A"}`,
        `  Entry: ${entryText} | Provider: ${s.dataProvider || "N/A"} | Analysis: ${s.analysisTimestampUtc || "N/A"} | Candle: ${s.marketDataTimestampUtc || "N/A"}`,
      );
    }

    return lines.join("\n");
  }

  getPendingConfirmation(senderId) {
    const key = String(senderId || "");
    const pending = this.pendingConfirmations.get(key);
    if (!pending) return null;
    if (Date.now() > pending.expiresAtMs) {
      this.pendingConfirmations.delete(key);
      return null;
    }
    return pending;
  }

  setPendingConfirmation(senderId, action) {
    this.pendingConfirmations.set(String(senderId), {
      action,
      createdAtMs: Date.now(),
      expiresAtMs: Date.now() + CONFIRMATION_TTL_MS,
    });
  }

  async executeConfirmedPause(senderId) {
    this.pendingConfirmations.delete(String(senderId));
    await this.worker.pause(`TELEGRAM_FOUNDER:${senderId}`);
    return {
      text: [
        "VENOM AGENT — CONTINUOUS SCANNER PAUSED",
        "Automatic M1 autonomous scanning is now PAUSED.",
        "Telegram Founder Control Panel & manual /scan remain ONLINE.",
        "Tap ▶️ RESUME SCANNER or send /resume when ready.",
      ].join("\n"),
      replyMarkup: FOUNDER_REPLY_KEYBOARD,
      authorized: true,
    };
  }

  async executeConfirmedResume(senderId) {
    this.pendingConfirmations.delete(String(senderId));
    const resumed = await this.worker.resume(`TELEGRAM_FOUNDER:${senderId}`);
    const snap = this.worker.getSnapshot();
    return {
      text: [
        "VENOM AGENT — CONTINUOUS SCANNER RESUMED",
        `Worker Status: ${resumed.status}`,
        `Next Scheduled Scan: ${snap.nextScheduledScanAt || "Scheduled on active loop"}`,
        `Autonomous Loop Timer: ${this.worker.timer ? "ACTIVE" : "ARMED (run startLoop to schedule ticks)"}`,
      ].join("\n"),
      replyMarkup: FOUNDER_REPLY_KEYBOARD,
      authorized: true,
    };
  }

  async executeFounderInput(senderId, rawText, { chatId = senderId } = {}) {
    const text = String(rawText || "").trim();
    if (!text) return null;

    const parts = text.split(/\s+/);
    const cmd = parts[0].toLowerCase().split("@")[0];
    const arg1 = (parts[1] || "").toLowerCase();
    const arg2 = (parts[2] || "").toLowerCase();
    const rawArg1 = parts[1] || "";

    if (cmd === "/start") {
      const founderSecret = (this.env.FOUNDER_LINK_SECRET || "").trim();
      if (founderSecret && rawArg1 === founderSecret) {
        this.verifiedFounderIds.add(String(senderId));
        return {
          text: [
            "VENOM AGENT — Founder Session Verified",
            `Founder ID ${senderId} authorized for founder-only control.`,
            "Persistent Founder Control Panel attached below.",
          ].join("\n"),
          replyMarkup: FOUNDER_REPLY_KEYBOARD,
          authorized: true,
        };
      }

      if (rawArg1.startsWith("VNM-TG-")) {
        const res = await this.tryLinkCustomerToken(chatId, rawArg1);
        if (res.linked) {
          const founderOnly = this.env.FOUNDER_ONLY_MODE !== "false";
          return {
            text: founderOnly
              ? "Telegram linked cleanly. VENOM AGENT is currently locked to founder-only testing mode."
              : "Telegram linked cleanly. Defaults: EXCEPTIONAL & STRONG ON; NORMAL & WEAK OFF.",
            replyMarkup: null,
            authorized: false,
          };
        }
        return {
          text: `Link token rejected (${res.reason}). Generate a fresh link token from your account.`,
          replyMarkup: null,
          authorized: false,
        };
      }

      if (!this.isFounderChat(senderId)) {
        return {
          text: "VENOM AGENT by CANDLE MIND AI is currently in private founder-only testing mode. Access is restricted.",
          replyMarkup: null,
          authorized: false,
        };
      }

      return {
        text: [
          "VENOM AGENT — Autonomous M1 Trading Intelligence",
          "Founder channel connected. Founder Control Panel ready.",
          "Use the persistent panel buttons below or slash commands (/scan, /markets, /status, /help).",
        ].join("\n"),
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    // Strict Founder Gate for ALL operational commands and panel buttons
    if (!this.isFounderChat(senderId)) {
      return {
        text: "Unauthorized: VENOM AGENT operational controls are restricted to the verified founder account.",
        replyMarkup: null,
        authorized: false,
      };
    }

    // Text Confirmation fallback for pending PAUSE / RESUME confirmation
    const normalizedUpper = text.toUpperCase();
    const pending = this.getPendingConfirmation(senderId);
    if (pending) {
      if (
        normalizedUpper === "CANCEL" ||
        text === "❌ Cancel"
      ) {
        this.pendingConfirmations.delete(String(senderId));
        return {
          text: `Action cancelled. Scanner remains ${this.worker.state.status}.`,
          replyMarkup: FOUNDER_REPLY_KEYBOARD,
          authorized: true,
        };
      }
      if (
        pending.action === "PAUSE" &&
        (normalizedUpper === "CONFIRM PAUSE" || text === "✅ Confirm Pause")
      ) {
        return this.executeConfirmedPause(senderId);
      }
      if (
        pending.action === "RESUME" &&
        (normalizedUpper === "CONFIRM RESUME" || text === "✅ Confirm Resume")
      ) {
        return this.executeConfirmedResume(senderId);
      }
    }

    // Founder Control Panel Button 1: 🔍 SCAN MARKET
    if (text === FOUNDER_PANEL_BUTTONS.SCAN_MARKET) {
      const job = await this.worker.startManualScanJob({
        scope: "ALL",
        triggerType: "MANUAL_TELEGRAM_PANEL",
        requestedBy: `TELEGRAM_FOUNDER:${senderId}`,
        notifyChatId: String(chatId),
      });

      const snap = this.worker.getSnapshot();
      const otcStatus = snap.providerStatus.otc.configured
        ? `${snap.providerStatus.otc.providerCode} (${snap.discoveredOtcCount} pairs)`
        : "NOT CONFIGURED (Strictly isolated — 0 OTC signals)";

      if (job.alreadyRunning) {
        return {
          text: [
            "VENOM AGENT — SCAN ALREADY RUNNING",
            `Scan ID: ${job.scanCode}`,
            `Scope: ${job.scope}`,
            `Status: ${job.status}`,
            `Progress: ${job.processedCount ?? 0}/${job.totalDiscovered ?? 0} (${job.progressPercent ?? 0}%)`,
            job.currentInstrument ? `Currently Scanning: ${job.currentInstrument}` : "Currently Discovering Markets",
            "Completion report will be delivered automatically when finished.",
          ].join("\n"),
          replyMarkup: FOUNDER_REPLY_KEYBOARD,
          authorized: true,
        };
      }

      return {
        text: [
          "VENOM AGENT — FULL-MARKET SCAN STARTED",
          `Scan ID: ${job.scanCode}`,
          `Scope: ${job.scope}`,
          `Status: ${job.status}`,
          `Progress: ${job.processedCount ?? 0}/${job.totalDiscovered || "Discovering"} (${job.progressPercent ?? 0}%)`,
          `Forex Provider: ${snap.providerStatus.forex.providerCode} [${snap.providerStatus.forex.status}]`,
          `Quotex OTC Feed: ${otcStatus}`,
          "Running asynchronously in background; a complete scan report will be delivered automatically upon completion.",
        ].join("\n"),
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    // Founder Control Panel Button 2: 📊 CHECK STATUS
    if (text === FOUNDER_PANEL_BUTTONS.CHECK_STATUS) {
      return {
        text: this.buildCheckStatusText(),
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    // Founder Control Panel Button 3: ⏸ PAUSE SCANNER (Confirmation Required)
    if (text === FOUNDER_PANEL_BUTTONS.PAUSE_SCANNER) {
      this.setPendingConfirmation(senderId, "PAUSE");
      return {
        text: [
          "VENOM AGENT — CONFIRM PAUSE SCANNER",
          `Current Worker Status: ${this.worker.state.status}${this.worker.state.pausedByFounder ? " (Already Paused)" : ""}`,
          "Pausing stops continuous autonomous M1 scanning. The Telegram bot and manual /scan remain online.",
          "Tap ✅ Confirm Pause to proceed or ❌ Cancel.",
        ].join("\n"),
        replyMarkup: {
          inline_keyboard: [
            [
              { text: "✅ Confirm Pause", callback_data: "founder:confirm_pause" },
              { text: "❌ Cancel", callback_data: "founder:cancel_action" },
            ],
          ],
        },
        authorized: true,
      };
    }

    // Founder Control Panel Button 4: ▶️ RESUME SCANNER (Confirmation Required)
    if (text === FOUNDER_PANEL_BUTTONS.RESUME_SCANNER) {
      this.setPendingConfirmation(senderId, "RESUME");
      return {
        text: [
          "VENOM AGENT — CONFIRM RESUME SCANNER",
          `Current Worker Status: ${this.worker.state.status}${this.worker.state.pausedByFounder ? " (Paused by Founder)" : ""}`,
          "Resuming activates continuous 24/7 autonomous M1 scanning across discovered markets.",
          "Tap ✅ Confirm Resume to proceed or ❌ Cancel.",
        ].join("\n"),
        replyMarkup: {
          inline_keyboard: [
            [
              { text: "✅ Confirm Resume", callback_data: "founder:confirm_resume" },
              { text: "❌ Cancel", callback_data: "founder:cancel_action" },
            ],
          ],
        },
        authorized: true,
      };
    }

    // Founder Control Panel Button 5: 📈 LAST SIGNALS
    if (text === FOUNDER_PANEL_BUTTONS.LAST_SIGNALS) {
      return {
        text: await this.buildLastSignalsText(senderId),
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    // Founder Control Panel Button 6: ⚙️ SETTINGS
    if (text === FOUNDER_PANEL_BUTTONS.SETTINGS) {
      const settings = this.buildSettingsPayload();
      return {
        text: settings.text,
        replyMarkup: settings.inlineMarkup,
        authorized: true,
      };
    }

    // Existing Slash Commands (100% preserved)
    if (cmd === "/help") {
      return {
        text: [
          "VENOM AGENT — Founder Command Reference",
          "/scan — Background full scan of all discovered Forex & OTC markets",
          "/scan forex — Background scan of supported Forex instruments only",
          "/scan otc — Background scan of authorized OTC instruments only",
          "/markets — List genuinely supported instruments (Forex vs OTC)",
          "/status — Scanner status, feed health, last scan & next scheduled scan",
          "/signals — Latest 5 M1 signals with M5/M15 confirmation",
          "/performance — Live/paper signal counts & settled win/loss metrics",
          "/settings — View or toggle tiers (/settings normal on|off, /settings weak on|off)",
          "/pause — Pause continuous autonomous scanning",
          "/resume — Resume continuous autonomous scanning",
          "",
          "Control Panel Buttons: 🔍 SCAN MARKET | 📊 CHECK STATUS | ⏸ PAUSE SCANNER | ▶️ RESUME SCANNER | 📈 LAST SIGNALS | ⚙️ SETTINGS",
        ].join("\n"),
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    if (cmd === "/scan") {
      let scope = "ALL";
      if (arg1 === "forex") scope = "FOREX";
      else if (arg1 === "otc") scope = "OTC";
      else if (arg1 && arg1 !== "all") {
        return {
          text: "Invalid /scan scope. Use: /scan, /scan forex, or /scan otc",
          replyMarkup: FOUNDER_REPLY_KEYBOARD,
          authorized: true,
        };
      }

      const job = await this.worker.startManualScanJob({
        scope,
        triggerType: "MANUAL_TELEGRAM",
        requestedBy: `TELEGRAM_FOUNDER:${senderId}`,
        notifyChatId: String(chatId),
      });

      if (job.alreadyRunning) {
        return {
          text: `Scan job ${job.scanCode} (Scope: ${job.scope}) is already running in background (${job.processedCount ?? 0}/${job.totalDiscovered ?? 0}, ${job.progressPercent ?? 0}%). Completion report will be sent automatically when finished.`,
          replyMarkup: FOUNDER_REPLY_KEYBOARD,
          authorized: true,
        };
      }

      return {
        text: [
          "VENOM AGENT — MANUAL SCAN STARTED",
          `Scan ID: ${job.scanCode}`,
          `Scope: ${job.scope}`,
          `Status: ${job.status}`,
          `Progress: ${job.processedCount ?? 0}/${job.totalDiscovered || "Discovering"} (${job.progressPercent ?? 0}%)`,
          "Running asynchronously in background; a complete scan report will be delivered automatically upon completion.",
        ].join("\n"),
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    if (cmd === "/markets") {
      const discovery = await this.worker.refreshMarketDiscovery({ forceRefresh: true });
      const fxList =
        discovery.forex.instruments.length > 0
          ? discovery.forex.instruments.join(", ")
          : `None (${discovery.forex.reason})`;
      const otcList =
        discovery.otc.instruments.length > 0
          ? discovery.otc.instruments.join(", ")
          : `None (${discovery.otc.status}: ${discovery.otc.reason})`;

      return {
        text: [
          "VENOM AGENT — DISCOVERED SUPPORTED MARKETS",
          `Discovered At (UTC): ${discovery.discoveredAtUtc}`,
          `Total Supported Count: ${discovery.totalDiscoveredCount}`,
          "",
          `FOREX (${discovery.forex.discoveredCount}) — Provider: ${discovery.forex.providerCode} [${discovery.forex.status}]`,
          fxList,
          "",
          `QUOTEX / BROKER OTC (${discovery.otc.discoveredCount}) — Provider: ${discovery.otc.providerCode} [${discovery.otc.status}]`,
          otcList,
        ].join("\n"),
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    if (cmd === "/status") {
      const snap = this.worker.getSnapshot();
      const tg = getTelegramAdapterStatus(this.env);
      const activeJob = snap.activeManualJobs?.[0];
      return {
        text: [
          "VENOM AGENT — SCANNER STATUS",
          `Worker ID: ${snap.workerInstanceId}`,
          `Continuous Scanner: ${snap.status}${snap.pausedByFounder ? " (PAUSED BY FOUNDER)" : ""}`,
          `Active Manual Job: ${activeJob ? `${activeJob.scanCode} (${activeJob.scope} | ${activeJob.progressPercent ?? 0}%)` : "Idle"}`,
          `Active Strategy: ${snap.activeStrategyId} | TF: M1 (HTF: M5 + M15)`,
          `Discovered Markets: ${snap.discoveredForexCount} Forex | ${snap.discoveredOtcCount} OTC`,
          `Forex Feed: ${snap.providerStatus.forex.providerCode} (${snap.providerStatus.forex.status})`,
          `OTC Feed: ${snap.providerStatus.otc.providerCode} (${snap.providerStatus.otc.status})`,
          `Telegram: ${tg.status} | Mode: ${tg.founderOnlyMode ? "FOUNDER_ONLY" : "MULTI_USER"}`,
          `Last Scan: ${snap.lastSuccessfulScanAt || "None yet"}`,
          `Next Scheduled Scan: ${snap.nextScheduledScanAt || "Not scheduled"}`,
          `Worker Heartbeat: ${snap.workerHeartbeatAt}`,
        ].join("\n"),
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    if (cmd === "/signals") {
      const recent = (await this.worker.getRecentPersistedSignals(5)).slice(0, 5);
      if (recent.length === 0) {
        return {
          text: "VENOM AGENT — RECENT SIGNALS\nNo M1 signals emitted yet in current worker session.",
          replyMarkup: FOUNDER_REPLY_KEYBOARD,
          authorized: true,
        };
      }
      const lines = ["VENOM AGENT — LATEST SIGNALS (M1)"];
      for (const s of recent) {
        lines.push(
          `• [${s.marketType}] ${s.instrument} | ${s.direction} (${s.strength}) | M5:${s.htfM5Bias} M15:${s.htfM15Bias} | Entry: ${s.entryReference ?? "Wait"} | ${s.analysisTimestampUtc}`,
        );
      }
      return {
        text: lines.join("\n"),
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    if (cmd === "/performance") {
      const perf = this.worker.getPerformanceSummary();
      const settled = perf.wins + perf.losses + perf.neutral;
      return {
        text: [
          "VENOM AGENT — LIVE / PAPER PERFORMANCE",
          `Scans Completed: ${perf.scansCompleted}`,
          `Total Signals Logged: ${perf.totalSignals} (EXCEPTIONAL: ${perf.byStrength.EXCEPTIONAL}, STRONG: ${perf.byStrength.STRONG}, NORMAL: ${perf.byStrength.NORMAL}, WEAK: ${perf.byStrength.WEAK}, WAIT: ${perf.byStrength.WAIT})`,
          `Settled Outcomes: ${settled} (Wins: ${perf.wins}, Losses: ${perf.losses}, Neutral: ${perf.neutral}, Pending: ${perf.pending})`,
          `Settled Win Rate: ${settled > 0 ? `${perf.winRatePercent}%` : "N/A (0 settled signals)"}`,
          `Active Strategy: ${perf.activeStrategyId}`,
          `Last Scan: ${perf.lastSuccessfulScanAt || "Pending live provider"}`,
        ].join("\n"),
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    if (cmd === "/settings") {
      if (arg1 && (arg2 === "on" || arg2 === "off")) {
        const val = arg2 === "on";
        if (arg1 === "normal") this.founderPrefs.notify_normal = val;
        else if (arg1 === "weak") this.founderPrefs.notify_weak = val;
        else if (arg1 === "strong") this.founderPrefs.notify_strong = val;
        else if (arg1 === "exceptional") this.founderPrefs.notify_exceptional = val;
        else {
          return {
            text: "Unknown tier. Use: /settings normal on|off or /settings weak on|off",
            replyMarkup: FOUNDER_REPLY_KEYBOARD,
            authorized: true,
          };
        }

        await this.syncFounderPrefsToSupabase(senderId);
      }

      const settings = this.buildSettingsPayload();
      return {
        text: settings.text,
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
        authorized: true,
      };
    }

    if (cmd === "/pause") {
      const res = await this.executeConfirmedPause(senderId);
      return {
        text: "VENOM AGENT continuous scanner PAUSED. Use /resume to restart autonomous scanning.",
        replyMarkup: res.replyMarkup,
        authorized: true,
      };
    }

    if (cmd === "/resume") {
      const res = await this.executeConfirmedResume(senderId);
      return {
        text: "VENOM AGENT continuous scanner RESUMED. Autonomous 24/7 scanning is active.",
        replyMarkup: res.replyMarkup,
        authorized: true,
      };
    }

    return {
      text: "Unknown command. Use the Founder Control Panel buttons below or send /help.",
      replyMarkup: FOUNDER_REPLY_KEYBOARD,
      authorized: true,
    };
  }

  async processCommand(senderId, rawText, context = {}) {
    const result = await this.executeFounderInput(senderId, rawText, context);
    return result ? result.text : null;
  }

  async handleCallbackQuery(cb) {
    const callbackQueryId = cb?.id;
    const senderUserId = cb?.from?.id ? String(cb.from.id) : "";
    const chatId = cb?.message?.chat?.id ? String(cb.message.chat.id) : senderUserId;
    const data = String(cb?.data || "");

    if (!this.isFounderChat(senderUserId)) {
      await answerTelegramCallbackQuery({
        callbackQueryId,
        text: "Unauthorized: Founder access required.",
        showAlert: true,
        env: this.env,
        fetchImpl: this.fetchImpl,
      });
      return {
        handled: true,
        type: "callback_query",
        authorized: false,
        senderUserId,
        chatId,
        data,
        reply: "Unauthorized: VENOM AGENT founder controls are restricted to the verified founder account.",
      };
    }

    let actionResult = null;
    let callbackToast = "Done";

    if (data === "founder:confirm_pause") {
      const pending = this.getPendingConfirmation(senderUserId);
      if (!pending || pending.action !== "PAUSE") {
        callbackToast = "Confirmation expired or not pending.";
        actionResult = {
          text: "No active PAUSE confirmation pending (or it expired). Tap ⏸ PAUSE SCANNER to request a new confirmation.",
          replyMarkup: FOUNDER_REPLY_KEYBOARD,
        };
      } else {
        callbackToast = "Scanner paused.";
        actionResult = await this.executeConfirmedPause(senderUserId);
      }
    } else if (data === "founder:confirm_resume") {
      const pending = this.getPendingConfirmation(senderUserId);
      if (!pending || pending.action !== "RESUME") {
        callbackToast = "Confirmation expired or not pending.";
        actionResult = {
          text: "No active RESUME confirmation pending (or it expired). Tap ▶️ RESUME SCANNER to request a new confirmation.",
          replyMarkup: FOUNDER_REPLY_KEYBOARD,
        };
      } else {
        callbackToast = "Scanner resumed.";
        actionResult = await this.executeConfirmedResume(senderUserId);
      }
    } else if (data === "founder:cancel_action") {
      this.pendingConfirmations.delete(String(senderUserId));
      callbackToast = "Cancelled.";
      actionResult = {
        text: `Action cancelled. Scanner remains ${this.worker.state.status}.`,
        replyMarkup: FOUNDER_REPLY_KEYBOARD,
      };
    } else if (data.startsWith("founder:toggle_pref:")) {
      const tier = data.split(":")[2];
      const key = `notify_${tier}`;
      if (Object.prototype.hasOwnProperty.call(this.founderPrefs, key)) {
        this.founderPrefs[key] = !this.founderPrefs[key];
        await this.syncFounderPrefsToSupabase(senderUserId);
        const settings = this.buildSettingsPayload();
        callbackToast = `${tier.toUpperCase()}: ${this.founderPrefs[key] ? "ON" : "OFF"}`;
        actionResult = {
          text: settings.text,
          replyMarkup: settings.inlineMarkup,
        };
      }
    }

    await answerTelegramCallbackQuery({
      callbackQueryId,
      text: callbackToast,
      showAlert: false,
      env: this.env,
      fetchImpl: this.fetchImpl,
    });

    if (!actionResult) {
      return {
        handled: false,
        type: "callback_query",
        authorized: true,
        senderUserId,
        chatId,
        data,
      };
    }

    const dispatch = await dispatchTelegramNotification({
      chatId,
      text: actionResult.text,
      replyMarkup: actionResult.replyMarkup,
      env: this.env,
      fetchImpl: this.fetchImpl,
    });

    return {
      handled: true,
      type: "callback_query",
      authorized: true,
      chatId,
      senderUserId,
      data,
      reply: actionResult.text,
      replyMarkup: actionResult.replyMarkup,
      dispatch,
    };
  }

  async handleTelegramUpdate(update) {
    if (update?.callback_query) {
      return this.handleCallbackQuery(update.callback_query);
    }

    const msg = update?.message;
    if (!msg || !msg.chat?.id || !msg.text) {
      return { handled: false };
    }
    const chatId = String(msg.chat.id);
    const senderUserId = msg.from
      ? (msg.from.id ? String(msg.from.id) : "")
      : chatId;

    const result = await this.executeFounderInput(senderUserId, msg.text, { chatId });
    if (!result) return { handled: false };

    const dispatch = await dispatchTelegramNotification({
      chatId,
      text: result.text,
      replyMarkup: result.replyMarkup,
      env: this.env,
      fetchImpl: this.fetchImpl,
    });
    return {
      handled: true,
      chatId,
      senderUserId,
      authorized: result.authorized,
      reply: result.text,
      replyMarkup: result.replyMarkup,
      dispatch,
    };
  }

  async pollOnce() {
    const token = (this.env.TELEGRAM_BOT_TOKEN || "").trim();
    if (!token) return;
    try {
      const url = `https://api.telegram.org/bot${token}/getUpdates?offset=${this.pollOffset}&timeout=15&allowed_updates=${encodeURIComponent(JSON.stringify(["message", "callback_query"]))}`;
      const resp = await this.fetchImpl(url);
      if (!resp.ok) {
        this.lastPollError = `Telegram getUpdates HTTP ${resp.status}`;
        return;
      }
      this.lastPollError = null;
      const data = await resp.json();
      const updates = Array.isArray(data?.result) ? data.result : [];
      for (const u of updates) {
        if (typeof u.update_id === "number") {
          this.pollOffset = Math.max(this.pollOffset, u.update_id + 1);
        }
        await this.handleTelegramUpdate(u);
      }
    } catch (err) {
      this.lastPollError = redactTokenFromError(
        err instanceof Error ? err.message : "Telegram polling network error",
      );
    }
  }

  startPolling() {
    const token = (this.env.TELEGRAM_BOT_TOKEN || "").trim();
    if (!token || this.env.TELEGRAM_POLLING_ENABLED !== "true") {
      return { started: false, reason: "Token unset or TELEGRAM_POLLING_ENABLED != true" };
    }
    if (this.pollingActive) return { started: true };
    this.pollingActive = true;
    const loop = async () => {
      if (!this.pollingActive) return;
      await this.pollOnce();
      if (this.pollingActive) {
        this.pollTimer = setTimeout(loop, 1500);
      }
    };
    loop();
    return { started: true };
  }

  stopPolling() {
    this.pollingActive = false;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
  }
}
