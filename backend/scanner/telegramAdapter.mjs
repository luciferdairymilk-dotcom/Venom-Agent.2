/**
 * VENOM AGENT — Modular Telegram Notification Adapter (Multi-Customer Ready + Founder-Only Mode)
 *
 * SECURITY INVARIANT:
 * - Reads bot token ONLY from process.env.TELEGRAM_BOT_TOKEN.
 * - Never hardcode tokens or secrets in code or logs.
 * - Remains DISCONNECTED until TELEGRAM_BOT_TOKEN is configured on the server.
 */

export const DEFAULT_TELEGRAM_PREFS = Object.freeze({
  notify_exceptional: true,
  notify_strong: true,
  notify_normal: false,
  notify_weak: false,
  notify_wait: false,
});

export function getTelegramAdapterStatus(env = process.env) {
  const token = (env.TELEGRAM_BOT_TOKEN || "").trim();
  const founderOnly = env.FOUNDER_ONLY_MODE !== "false";
  const founderIdConfigured = Boolean((env.FOUNDER_TELEGRAM_ID || "").trim());

  if (!token) {
    return {
      connected: false,
      status: "DISCONNECTED",
      readyForFutureConnection: true,
      founderOnlyMode: founderOnly,
      founderIdConfigured,
      message:
        "Telegram bot is DISCONNECTED and ready for server-side TELEGRAM_BOT_TOKEN.",
    };
  }
  return {
    connected: true,
    status: "CONNECTED",
    readyForFutureConnection: true,
    founderOnlyMode: founderOnly,
    founderIdConfigured,
    message: founderOnly
      ? "Official VENOM AGENT Telegram bot configured in FOUNDER-ONLY mode."
      : "Official VENOM AGENT Telegram bot configured for multi-user delivery.",
  };
}

export function shouldDeliverSignalToCustomer(subscriber, signal, env = process.env) {
  if (!subscriber || !subscriber.is_verified || !subscriber.telegram_numeric_id) {
    return { allowed: false, reason: "UNVERIFIED_TELEGRAM" };
  }

  const founderOnlyMode = env.FOUNDER_ONLY_MODE !== "false";
  const founderId = (env.FOUNDER_TELEGRAM_ID || "").trim();
  const isFounder =
    Boolean(subscriber.is_founder) ||
    subscriber.role === "OWNER" ||
    (founderId !== "" && String(subscriber.telegram_numeric_id) === founderId);

  if (founderOnlyMode && !isFounder) {
    return { allowed: false, reason: "FOUNDER_ONLY_LOCKED" };
  }

  if (!isFounder && !subscriber.has_active_subscription) {
    return { allowed: false, reason: "SUBSCRIPTION_REQUIRED" };
  }

  if (!signal || signal.direction === "WAIT" || signal.strength === "WAIT") {
    return { allowed: false, reason: "WAIT_NOT_BROADCAST" };
  }

  const s = signal.strength;
  // Default preferences: EXCEPTIONAL: ON, STRONG: ON, NORMAL: OFF, WEAK: OFF, WAIT: OFF
  if (s === "EXCEPTIONAL" && subscriber.notify_exceptional === false) {
    return { allowed: false, reason: "PREF_EXCEPTIONAL_OFF" };
  }
  if (s === "STRONG" && subscriber.notify_strong === false) {
    return { allowed: false, reason: "PREF_STRONG_OFF" };
  }
  if (s === "NORMAL" && subscriber.notify_normal !== true) {
    return { allowed: false, reason: "PREF_NORMAL_OFF" };
  }
  if (s === "WEAK" && subscriber.notify_weak !== true) {
    return { allowed: false, reason: "PREF_WEAK_OFF" };
  }

  return { allowed: true, reason: isFounder ? "FOUNDER_ELIGIBLE" : "ELIGIBLE" };
}

export function formatTelegramSignalMessage(
  signal,
  { isStale = false, isExpired = false, invalidReason = null } = {},
) {
  const ev = signal.technicalEvidence || {};
  const expiredOrInvalid =
    isStale ||
    isExpired ||
    Boolean(invalidReason) ||
    signal.direction === "WAIT" ||
    (signal.validUntilUtc && Date.now() > new Date(signal.validUntilUtc).getTime() + 60_000);

  const reasons = [
    ...(ev.structureTags || []),
    ...(ev.candlestickPatterns || []),
    `Trend: ${ev.trendDirection || "N/A"} (${ev.marketStructure || "RANGE"})`,
    `EMA20: ${ev.ema20 ?? "N/A"} | EMA50: ${ev.ema50 ?? "N/A"}`,
    `RSI(14): ${ev.rsi14 ?? "N/A"} (${ev.momentumState || "NEUTRAL"}) | ATR(14): ${Number(ev.atr14 || 0).toFixed(5)} (${ev.volatilityRegime || "NORMAL"})`,
    `S/R: ${ev.supportLevel ?? "N/A"} / ${ev.resistanceLevel ?? "N/A"} | False Breakout: ${ev.falseBreakoutDetected || "NONE"}`,
  ].join("; ");

  const invalidationList = (signal.invalidationConditions || [
    "Invalidated on adverse structure break or horizon expiration.",
  ]).join("; ");

  const lines = [
    expiredOrInvalid
      ? "VENOM AGENT — EXPIRED / INVALIDATED SIGNAL"
      : "VENOM AGENT",
  ];

  if (expiredOrInvalid) {
    lines.push(
      `⚠️ STATUS: ${invalidReason || "Signal invalidated or expired — DO NOT ENTER."}`,
    );
  }

  lines.push(
    `Market type: ${signal.marketType || "FOREX"}`,
    `Instrument: ${signal.instrument}`,
    `Direction: ${signal.direction}`,
    `Strength: ${signal.strength}`,
    `Entry timeframe: ${signal.timeframe || "M1"}`,
    `M5 confirmation: ${signal.htfM5Bias || "UNAVAILABLE"}`,
    `M15 confirmation: ${signal.htfM15Bias || "UNAVAILABLE"}`,
    `Analysis timestamp: ${signal.analysisTimestampUtc || new Date().toISOString()}`,
    `Data provider: ${signal.dataProvider || "UNCONFIGURED"}`,
    `Data freshness: ${signal.dataFreshness || "UNKNOWN"}`,
    `Entry reference: ${signal.entryReference !== null && signal.entryReference !== undefined ? signal.entryReference : "Not supported / Standby"}`,
    `Analysis horizon: ${signal.analysisHorizon || "M1 Horizon"}`,
    `Technical reasons: ${reasons}`,
    `Invalidation conditions: ${invalidationList}`,
    `Risk warning: ${(signal.riskWarnings || []).join(" ")} Confluence classification is NOT a guaranteed win probability.`,
    `Signal ID: ${signal.signalCode || "N/A"} | Strategy: ${signal.strategyId || "M1"} (${signal.modelVersion || "VNM-M1"})`,
  );

  return lines.join("\n");
}

export function formatScanCompletionReport(report) {
  const unavailableList =
    Array.isArray(report.unavailableInstruments) && report.unavailableInstruments.length > 0
      ? report.unavailableInstruments
          .slice(0, 12)
          .map((u) => `${u.instrument} (${u.assetClass}): ${u.reason}`)
          .join("; ")
      : "None";

  const rejectedList =
    Array.isArray(report.rejectedInstruments) && report.rejectedInstruments.length > 0
      ? report.rejectedInstruments
          .slice(0, 12)
          .map((r) => `${r.instrument} (${r.assetClass}): ${r.status} - ${r.reason}`)
          .join("; ")
      : "None";

  return [
    "VENOM AGENT — FULL-MARKET SCAN REPORT",
    `Scan ID: ${report.scanCode}`,
    `Scope: ${report.scope} | Status: ${report.status}`,
    `Scan started: ${report.startedAt}`,
    `Scan completed: ${report.finishedAt}`,
    `Total discovered instruments: ${report.totalDiscovered} (Forex: ${report.discoveredForexCount ?? 0} | OTC: ${report.discoveredOtcCount ?? 0})`,
    `Successfully analyzed instruments: ${report.analyzedCount}`,
    `Unavailable instruments (${report.unavailableCount}): ${unavailableList}`,
    `Rejected instruments & reasons (${report.rejectedCount}): ${rejectedList}`,
    `EXCEPTIONAL signals found: ${report.counts.EXCEPTIONAL}`,
    `STRONG signals found: ${report.counts.STRONG}`,
    `NORMAL signals found: ${report.counts.NORMAL}`,
    `WEAK setups found: ${report.counts.WEAK}`,
    `WAIT results: ${report.counts.WAIT}`,
    `Forex provider health: ${report.forexProviderHealth}`,
    `OTC provider health: ${report.otcProviderHealth}`,
    `Data freshness status: ${report.dataFreshnessSummary}`,
  ].join("\n");
}

export function formatFounderAlertMessage({ title, detail, providerStatus }) {
  return [
    "VENOM AGENT — SYSTEM ALERT",
    `Event: ${title}`,
    `Forex Provider: ${providerStatus?.forex?.providerCode || providerStatus?.providerCode || "UNKNOWN"} (${providerStatus?.forex?.status || providerStatus?.status || "UNKNOWN"})`,
    `OTC Provider: ${providerStatus?.otc?.providerCode || "OTC_NOT_CONFIGURED"} (${providerStatus?.otc?.status || "DATA_UNAVAILABLE"})`,
    `Detail: ${detail}`,
    `Timestamp (UTC): ${new Date().toISOString()}`,
  ].join("\n");
}

/**
 * Dispatches a notification through the single official bot when connected,
 * or returns DISCONNECTED_HOLD cleanly for outbox queuing when disconnected.
 */
export async function dispatchTelegramNotification({
  chatId,
  text,
  replyMarkup = null,
  env = process.env,
  fetchImpl = fetch,
}) {
  const token = (env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!token) {
    return {
      delivered: false,
      deliveryStatus: "DISCONNECTED_HOLD",
      error: "TELEGRAM_BOT_TOKEN not configured; held in outbox.",
    };
  }
  if (!chatId) {
    return {
      delivered: false,
      deliveryStatus: "FAILED",
      error: "Missing recipient Telegram numeric chat ID.",
    };
  }

  try {
    const payload = {
      chat_id: String(chatId),
      text,
      disable_web_page_preview: true,
    };
    if (replyMarkup) {
      payload.reply_markup = replyMarkup;
    }

    const resp = await fetchImpl(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!resp.ok) {
      return {
        delivered: false,
        deliveryStatus: "FAILED",
        error: `Telegram API returned HTTP ${resp.status}`,
      };
    }

    return {
      delivered: true,
      deliveryStatus: "SENT",
      error: null,
    };
  } catch (err) {
    return {
      delivered: false,
      deliveryStatus: "FAILED",
      error: err instanceof Error ? err.message : "Telegram network dispatch error",
    };
  }
}

export async function answerTelegramCallbackQuery({
  callbackQueryId,
  text = "",
  showAlert = false,
  env = process.env,
  fetchImpl = fetch,
}) {
  const token = (env.TELEGRAM_BOT_TOKEN || "").trim();
  if (!token) {
    return {
      answered: false,
      deliveryStatus: "DISCONNECTED_HOLD",
      error: "TELEGRAM_BOT_TOKEN not configured.",
    };
  }
  if (!callbackQueryId) {
    return {
      answered: false,
      deliveryStatus: "FAILED",
      error: "Missing callback_query_id.",
    };
  }

  try {
    const resp = await fetchImpl(`https://api.telegram.org/bot${token}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callback_query_id: String(callbackQueryId),
        text: text ? String(text).slice(0, 190) : undefined,
        show_alert: Boolean(showAlert),
      }),
    });

    if (!resp.ok) {
      return {
        answered: false,
        deliveryStatus: "FAILED",
        error: `Telegram answerCallbackQuery returned HTTP ${resp.status}`,
      };
    }
    return { answered: true, deliveryStatus: "SENT", error: null };
  } catch (err) {
    return {
      answered: false,
      deliveryStatus: "FAILED",
      error: err instanceof Error ? err.message : "Telegram callback answer error",
    };
  }
}
