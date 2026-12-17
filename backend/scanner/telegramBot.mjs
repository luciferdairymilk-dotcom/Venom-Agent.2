/**
 * VENOM AGENT — Single Official Telegram Bot Router & Founder Command Center
 *
 * Founder Commands:
 * - /scan        : Background full scan of all discovered Forex & OTC instruments
 * - /scan forex  : Background scan of discovered Forex instruments only
 * - /scan otc    : Background scan of authorized OTC instruments only (DATA_UNAVAILABLE if unconfigured)
 * - /markets     : Dynamically discovers & lists supported Forex and OTC instruments
 * - /status      : Scanner status, Forex/OTC feed health, counts, last & next scan
 * - /signals     : Latest emitted M1 signals
 * - /performance : Live/paper signal counts & settled win/loss metrics
 * - /settings    : View or toggle tier preferences (EXCEPTIONAL/STRONG ON, NORMAL/WEAK OFF default)
 * - /pause       : Pause autonomous continuous scanning
 * - /resume      : Resume autonomous continuous scanning
 * - /help        : Command reference
 */
import crypto from "node:crypto";
import {
  DEFAULT_TELEGRAM_PREFS,
  dispatchTelegramNotification,
  getTelegramAdapterStatus,
} from "./telegramAdapter.mjs";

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
    this.verifiedFounderIds = new Set();
    if ((env.FOUNDER_TELEGRAM_ID || "").trim()) {
      this.verifiedFounderIds.add(String(env.FOUNDER_TELEGRAM_ID).trim());
    }
    this.founderPrefs = { ...DEFAULT_TELEGRAM_PREFS };
  }

  isFounderChat(chatId) {
    const idStr = String(chatId || "").trim();
    if (!idStr) return false;
    const configured = (this.env.FOUNDER_TELEGRAM_ID || "").trim();
    if (configured && idStr === configured) return true;
    return this.verifiedFounderIds.has(idStr);
  }

  getFounderSubscriberRecord() {
    const founderId =
      (this.env.FOUNDER_TELEGRAM_ID || "").trim() ||
      Array.from(this.verifiedFounderIds)[0] ||
      null;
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

  async syncFounderPrefsToSupabase(chatId) {
    if (!this.supabaseRequest) return;
    try {
      await this.supabaseRequest("telegram_accounts", {
        method: "PATCH",
        query: `telegram_numeric_id=eq.${encodeURIComponent(String(chatId))}`,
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

  async processCommand(chatId, rawText) {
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
        this.verifiedFounderIds.add(String(chatId));
        return [
          "VENOM AGENT — Founder Session Verified",
          `Chat ID ${chatId} authorized for founder-only control.`,
          "Use /scan, /markets, /status, /signals, /performance, /settings, /pause, /resume, or /help.",
        ].join("\n");
      }

      if (rawArg1.startsWith("VNM-TG-")) {
        const res = await this.tryLinkCustomerToken(chatId, rawArg1);
        if (res.linked) {
          const founderOnly = this.env.FOUNDER_ONLY_MODE !== "false";
          return founderOnly
            ? "Telegram linked cleanly. VENOM AGENT is currently locked to founder-only testing mode."
            : "Telegram linked cleanly. Defaults: EXCEPTIONAL & STRONG ON; NORMAL & WEAK OFF.";
        }
        return `Link token rejected (${res.reason}). Generate a fresh link token from your account.`;
      }

      if (!this.isFounderChat(chatId)) {
        return "VENOM AGENT by CANDLE MIND AI is currently in private founder-only testing mode. Access is restricted.";
      }

      return [
        "VENOM AGENT — Autonomous M1 Trading Intelligence",
        "Founder channel connected.",
        "Commands: /scan | /scan forex | /scan otc | /markets | /status | /pause | /resume | /help",
      ].join("\n");
    }

    // Strict Founder Gate for all operational / intelligence commands
    if (!this.isFounderChat(chatId)) {
      return "Unauthorized: VENOM AGENT operational commands are restricted to the verified founder account.";
    }

    if (cmd === "/help") {
      return [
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
      ].join("\n");
    }

    if (cmd === "/scan") {
      let scope = "ALL";
      if (arg1 === "forex") scope = "FOREX";
      else if (arg1 === "otc") scope = "OTC";
      else if (arg1 && arg1 !== "all") {
        return "Invalid /scan scope. Use: /scan, /scan forex, or /scan otc";
      }

      const job = await this.worker.startManualScanJob({
        scope,
        triggerType: "MANUAL_TELEGRAM",
        requestedBy: `TELEGRAM_FOUNDER:${chatId}`,
        notifyChatId: String(chatId),
      });

      if (job.alreadyRunning) {
        return `Scan job ${job.scanCode} (Scope: ${job.scope}) is already running in background. Completion report will be sent automatically when finished.`;
      }

      return [
        "VENOM AGENT — MANUAL SCAN STARTED",
        `Scan ID: ${job.scanCode}`,
        `Scope: ${job.scope}`,
        `Status: ${job.status}`,
        "Running asynchronously in background; a complete scan report will be delivered automatically upon completion.",
      ].join("\n");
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

      return [
        "VENOM AGENT — DISCOVERED SUPPORTED MARKETS",
        `Discovered At (UTC): ${discovery.discoveredAtUtc}`,
        `Total Supported Count: ${discovery.totalDiscoveredCount}`,
        "",
        `FOREX (${discovery.forex.discoveredCount}) — Provider: ${discovery.forex.providerCode} [${discovery.forex.status}]`,
        fxList,
        "",
        `QUOTEX / BROKER OTC (${discovery.otc.discoveredCount}) — Provider: ${discovery.otc.providerCode} [${discovery.otc.status}]`,
        otcList,
      ].join("\n");
    }

    if (cmd === "/status") {
      const snap = this.worker.getSnapshot();
      const tg = getTelegramAdapterStatus(this.env);
      const activeJob = snap.activeManualJobs?.[0];
      return [
        "VENOM AGENT — SCANNER STATUS",
        `Worker ID: ${snap.workerInstanceId}`,
        `Continuous Scanner: ${snap.status}${snap.pausedByFounder ? " (PAUSED BY FOUNDER)" : ""}`,
        `Active Manual Job: ${activeJob ? `${activeJob.scanCode} (${activeJob.scope})` : "Idle"}`,
        `Active Strategy: ${snap.activeStrategyId} | TF: M1 (HTF: M5 + M15)`,
        `Discovered Markets: ${snap.discoveredForexCount} Forex | ${snap.discoveredOtcCount} OTC`,
        `Forex Feed: ${snap.providerStatus.forex.providerCode} (${snap.providerStatus.forex.status})`,
        `OTC Feed: ${snap.providerStatus.otc.providerCode} (${snap.providerStatus.otc.status})`,
        `Telegram: ${tg.status} | Mode: ${tg.founderOnlyMode ? "FOUNDER_ONLY" : "MULTI_USER"}`,
        `Last Scan: ${snap.lastSuccessfulScanAt || "None yet"}`,
        `Next Scheduled Scan: ${snap.nextScheduledScanAt || "Not scheduled"}`,
        `Worker Heartbeat: ${snap.workerHeartbeatAt}`,
      ].join("\n");
    }

    if (cmd === "/signals") {
      const recent = this.worker.storedSignals.slice(0, 5);
      if (recent.length === 0) {
        return "VENOM AGENT — RECENT SIGNALS\nNo M1 signals emitted yet in current worker session.";
      }
      const lines = ["VENOM AGENT — LATEST SIGNALS (M1)"];
      for (const s of recent) {
        lines.push(
          `• [${s.marketType}] ${s.instrument} | ${s.direction} (${s.strength}) | M5:${s.htfM5Bias} M15:${s.htfM15Bias} | Entry: ${s.entryReference ?? "Wait"} | ${s.analysisTimestampUtc}`,
        );
      }
      return lines.join("\n");
    }

    if (cmd === "/performance") {
      const perf = this.worker.getPerformanceSummary();
      const settled = perf.wins + perf.losses + perf.neutral;
      return [
        "VENOM AGENT — LIVE / PAPER PERFORMANCE",
        `Scans Completed: ${perf.scansCompleted}`,
        `Total Signals Logged: ${perf.totalSignals} (EXCEPTIONAL: ${perf.byStrength.EXCEPTIONAL}, STRONG: ${perf.byStrength.STRONG}, NORMAL: ${perf.byStrength.NORMAL}, WEAK: ${perf.byStrength.WEAK}, WAIT: ${perf.byStrength.WAIT})`,
        `Settled Outcomes: ${settled} (Wins: ${perf.wins}, Losses: ${perf.losses}, Neutral: ${perf.neutral}, Pending: ${perf.pending})`,
        `Settled Win Rate: ${settled > 0 ? `${perf.winRatePercent}%` : "N/A (0 settled signals)"}`,
        `Active Strategy: ${perf.activeStrategyId}`,
        `Last Scan: ${perf.lastSuccessfulScanAt || "Pending live provider"}`,
      ].join("\n");
    }

    if (cmd === "/settings") {
      if (arg1 && (arg2 === "on" || arg2 === "off")) {
        const val = arg2 === "on";
        if (arg1 === "normal") this.founderPrefs.notify_normal = val;
        else if (arg1 === "weak") this.founderPrefs.notify_weak = val;
        else if (arg1 === "strong") this.founderPrefs.notify_strong = val;
        else if (arg1 === "exceptional") this.founderPrefs.notify_exceptional = val;
        else return "Unknown tier. Use: /settings normal on|off or /settings weak on|off";

        await this.syncFounderPrefsToSupabase(chatId);
      }

      return [
        "VENOM AGENT — FOUNDER ALERT PREFERENCES",
        `EXCEPTIONAL: ${this.founderPrefs.notify_exceptional ? "ON" : "OFF"}`,
        `STRONG: ${this.founderPrefs.notify_strong ? "ON" : "OFF"}`,
        `NORMAL: ${this.founderPrefs.notify_normal ? "ON" : "OFF"}`,
        `WEAK: ${this.founderPrefs.notify_weak ? "ON" : "OFF"}`,
        "WAIT: OFF (Invalidation / standby only)",
        "Update with: /settings normal on | /settings weak on",
      ].join("\n");
    }

    if (cmd === "/pause") {
      await this.worker.pause(`TELEGRAM_FOUNDER:${chatId}`);
      return "VENOM AGENT continuous scanner PAUSED. Use /resume to restart autonomous scanning.";
    }

    if (cmd === "/resume") {
      await this.worker.resume(`TELEGRAM_FOUNDER:${chatId}`);
      return "VENOM AGENT continuous scanner RESUMED. Autonomous 24/7 scanning is active.";
    }

    return "Unknown command. Send /help for available founder commands.";
  }

  async handleTelegramUpdate(update) {
    const msg = update?.message;
    if (!msg || !msg.chat?.id || !msg.text) {
      return { handled: false };
    }
    const chatId = String(msg.chat.id);
    const senderUserId = msg.from?.id ? String(msg.from.id) : chatId;
    const reply = await this.processCommand(senderUserId, msg.text);
    if (!reply) return { handled: false };

    const dispatch = await dispatchTelegramNotification({
      chatId,
      text: reply,
      env: this.env,
      fetchImpl: this.fetchImpl,
    });
    return { handled: true, chatId, senderUserId, reply, dispatch };
  }

  async pollOnce() {
    const token = (this.env.TELEGRAM_BOT_TOKEN || "").trim();
    if (!token) return;
    try {
      const url = `https://api.telegram.org/bot${token}/getUpdates?offset=${this.pollOffset}&timeout=15&allowed_updates=${encodeURIComponent(JSON.stringify(["message"]))}`;
      const resp = await this.fetchImpl(url);
      if (!resp.ok) return;
      const data = await resp.json();
      const updates = Array.isArray(data?.result) ? data.result : [];
      for (const u of updates) {
        if (typeof u.update_id === "number") {
          this.pollOffset = Math.max(this.pollOffset, u.update_id + 1);
        }
        await this.handleTelegramUpdate(u);
      }
    } catch {
      // Transient polling errors swallowed safely to keep 24/7 loop alive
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
