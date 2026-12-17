/**
 * VENOM AGENT — Persistent 24/7 Cloud Autonomous M1 Scanner & Manual Full-Scan Worker
 *
 * Modes:
 * 1. Continuous Autonomous Scanning (M1 candle-close cycles + M5/M15 HTF confirmation)
 * 2. Background Manual Full-Market Scans (/scan, /scan forex, /scan otc + API trigger)
 *
 * Guarantees:
 * - Dynamic market discovery from configured providers (never hardcodes fake feeds).
 * - Strict FOREX vs OTC isolation (OTC requires separate authorized OTC_PROVIDER_URL).
 * - Restart recovery via Supabase scanner_config & recent dedup keys.
 * - Outbox retry & backoff for transient Telegram delivery failures.
 */
import crypto from "node:crypto";
import { evaluateMarketStructure } from "./analysisEngine.mjs";
import {
  discoverSupportedMarkets,
  fetchAuthorizedCandles,
  getConfiguredProviderSummary,
  timeframeSeconds,
} from "./marketDataAdapter.mjs";
import {
  dispatchTelegramNotification,
  formatFounderAlertMessage,
  formatScanCompletionReport,
  formatTelegramSignalMessage,
  getTelegramAdapterStatus,
  shouldDeliverSignalToCustomer,
} from "./telegramAdapter.mjs";
import { VenomTelegramBot } from "./telegramBot.mjs";

function redactSecrets(text) {
  if (!text) return null;
  return String(text)
    .replace(/([?&](?:apikey|api_key|token|key)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/(bot)\d+:[A-Za-z0-9_-]+/gi, "$1[REDACTED]");
}

export class AutonomousScannerWorker {
  constructor({
    env = process.env,
    supabaseRequest = null,
    fetchImpl = fetch,
  } = {}) {
    this.env = env;
    this.supabaseRequest = supabaseRequest;
    this.fetchImpl = fetchImpl;
    this.startedAt = new Date().toISOString();
    this.timer = null;
    this.isScanning = false;
    this.seenDedupKeys = new Set();
    this.storedSignals = [];
    this.pendingSignals = new Map();
    this.settledOutcomes = [];
    this.outbox = [];
    this.instrumentStatuses = new Map();
    this.recentRuns = [];
    this.activeManualJobs = new Map(); // scanCode -> job summary
    this.scanJobHistory = [];
    this.lastOutageAlertAtMs = 0;
    this.explicitInstrumentsOverride = null;
    this.timeframeFreshness = {
      FOREX: { "1m": null, "5m": null, "15m": null },
      OTC: { "1m": null, "5m": null, "15m": null },
    };
    this.lastErrors = {
      discovery: null,
      supabase: null,
      worker: null,
      telegram: null,
    };
    this.discoveredMarkets = {
      discoveredAtUtc: null,
      forex: { assetClass: "FOREX", providerCode: "NOT_CONFIGURED", status: "NOT_CONFIGURED", instruments: [], discoveredCount: 0 },
      otc: { assetClass: "OTC", providerCode: "OTC_NOT_CONFIGURED", status: "DATA_UNAVAILABLE", instruments: [], discoveredCount: 0 },
      totalDiscoveredCount: 0,
    };

    this.state = {
      workerInstanceId: `vnm-worker-${crypto.randomBytes(3).toString("hex")}`,
      status: "STOPPED", // RUNNING | STOPPED | DEGRADED
      pausedByFounder: false,
      founderOnlyMode: env.FOUNDER_ONLY_MODE !== "false",
      activeStrategyId: env.ACTIVE_STRATEGY_ID || "M1_LIQUIDITY_SWEEP",
      scanIntervalSeconds: Math.max(15, Number(env.SCAN_INTERVAL_SECONDS || 60)),
      activeInstruments: [],
      activeTimeframes: ["1m"],
      otcEnabled: Boolean((env.OTC_PROVIDER_URL || "").trim()),
      discoveredForexCount: 0,
      discoveredOtcCount: 0,
      lastDiscoveryAt: null,
      lastSuccessfulScanAt: null,
      nextScheduledScanAt: null,
      workerHeartbeatAt: new Date().toISOString(),
      totals: {
        scansCompleted: 0,
        opportunitiesDetected: 0,
        exceptionalSignalsDetected: 0,
        strongSignalsDetected: 0,
        normalSignalsDetected: 0,
        weakObservationsDetected: 0,
        waitDecisions: 0,
        failedDataRequests: 0,
        duplicatesPrevented: 0,
        dataUnavailableCount: 0,
        wins: 0,
        losses: 0,
        neutral: 0,
      },
    };

    this.telegramBot = new VenomTelegramBot({
      worker: this,
      env,
      supabaseRequest,
      fetchImpl,
    });
  }

  getSnapshot() {
    const provider = getConfiguredProviderSummary(this.env);
    const telegram = getTelegramAdapterStatus(this.env);
    return {
      ...this.state,
      startedAt: this.startedAt,
      supabaseConfigured: Boolean(this.supabaseRequest),
      telegramPollingActive: Boolean(this.telegramBot?.pollingActive),
      providerStatus: provider,
      telegramStatus: telegram,
      discoveredMarkets: this.discoveredMarkets,
      timeframeFreshness: {
        FOREX: { ...this.timeframeFreshness.FOREX },
        OTC: { ...this.timeframeFreshness.OTC },
      },
      lastErrors: {
        ...this.lastErrors,
        telegram: this.telegramBot?.lastPollError || this.lastErrors.telegram,
      },
      instrumentStatuses: Array.from(this.instrumentStatuses.values()),
      recentRuns: this.recentRuns.slice(0, 15),
      activeManualJobs: Array.from(this.activeManualJobs.values()),
      recentManualJobs: this.scanJobHistory.slice(0, 15),
      recentSignalsCount: this.storedSignals.length,
      settledOutcomesCount: this.settledOutcomes.length,
    };
  }

  async getRecentPersistedSignals(limit = 15) {
    if (this.storedSignals.length > 0) {
      return this.storedSignals.slice(0, limit);
    }
    if (!this.supabaseRequest) {
      return [];
    }
    try {
      const rows = await this.supabaseRequest("signals", {
        query: `select=signal_code,instrument,asset_class,market_type,timeframe,strategy_id,htf_m5_bias,htf_m15_bias,direction,tier,entry_reference,analysis_horizon,data_provider,market_data_timestamp,predicted_at,is_stale&order=predicted_at.desc&limit=${Math.max(1, Number(limit) || 15)}`,
      });
      this.lastErrors.supabase = null;
      return (Array.isArray(rows) ? rows : []).map((r) => ({
        signalCode: r.signal_code,
        instrument: r.instrument,
        marketType: r.market_type || r.asset_class || "FOREX",
        timeframe: r.timeframe === "1m" ? "M1" : String(r.timeframe || "M1").toUpperCase(),
        rawTimeframe: r.timeframe || "1m",
        strategyId: r.strategy_id,
        htfM5Bias: r.htf_m5_bias || "UNAVAILABLE",
        htfM15Bias: r.htf_m15_bias || "UNAVAILABLE",
        direction: r.direction,
        strength: r.tier,
        entryReference: r.entry_reference,
        analysisHorizon: r.analysis_horizon,
        dataProvider: r.data_provider,
        marketDataTimestampUtc: r.market_data_timestamp,
        analysisTimestampUtc: r.predicted_at,
        isStale: Boolean(r.is_stale),
      }));
    } catch (err) {
      this.lastErrors.supabase = redactSecrets(err instanceof Error ? err.message : "Failed to load signals.");
      return [];
    }
  }

  getPerformanceSummary() {
    const byStrength = { EXCEPTIONAL: 0, STRONG: 0, NORMAL: 0, WEAK: 0, WAIT: 0 };
    const byPair = {};
    const byStrategy = {};
    for (const s of this.storedSignals) {
      byStrength[s.strength] = (byStrength[s.strength] || 0) + 1;
      byPair[s.instrument] = (byPair[s.instrument] || 0) + 1;
      byStrategy[s.strategyId] = (byStrategy[s.strategyId] || 0) + 1;
    }
    const wins = this.state.totals.wins;
    const losses = this.state.totals.losses;
    const neutral = this.state.totals.neutral;
    const settled = wins + losses + neutral;
    const decisive = wins + losses;

    return {
      scansCompleted: this.state.totals.scansCompleted,
      totalSignals: this.storedSignals.length,
      byStrength,
      byPair,
      byStrategy,
      wins,
      losses,
      neutral,
      pending: this.pendingSignals.size,
      winRatePercent: decisive > 0 ? Number(((wins / decisive) * 100).toFixed(2)) : null,
      settledCount: settled,
      activeStrategyId: this.state.activeStrategyId,
      lastSuccessfulScanAt: this.state.lastSuccessfulScanAt,
      providerStatus: getConfiguredProviderSummary(this.env),
    };
  }

  async refreshMarketDiscovery({ forceRefresh = false } = {}) {
    const discovery = await discoverSupportedMarkets({
      env: this.env,
      fetchImpl: this.fetchImpl,
      forceRefresh,
    });
    this.discoveredMarkets = discovery;
    this.state.discoveredForexCount = discovery.forex.discoveredCount;
    this.state.discoveredOtcCount = discovery.otc.discoveredCount;
    this.state.lastDiscoveryAt = discovery.discoveredAtUtc;
    this.state.otcEnabled = discovery.otc.discoveredCount > 0;

    const discErrors = [];
    if (discovery.forex.status === "PROVIDER_ERROR" && discovery.forex.reason) {
      discErrors.push(`FOREX: ${redactSecrets(discovery.forex.reason)}`);
    }
    if (discovery.otc.status === "PROVIDER_ERROR" && discovery.otc.reason) {
      discErrors.push(`OTC: ${redactSecrets(discovery.otc.reason)}`);
    }
    this.lastErrors.discovery = discErrors.length > 0 ? discErrors.join(" | ") : null;

    if (!this.explicitInstrumentsOverride) {
      this.state.activeInstruments = [
        ...discovery.forex.instruments,
        ...discovery.otc.instruments,
      ];
    }

    if (this.supabaseRequest) {
      try {
        const rows = [
          ...discovery.forex.instruments.map((inst) => ({
            instrument: inst,
            asset_class: "FOREX",
            provider_code: discovery.forex.providerCode,
            is_supported: true,
            status: "ACTIVE",
            last_verified_at: discovery.discoveredAtUtc,
            last_error: null,
          })),
          ...discovery.otc.instruments.map((inst) => ({
            instrument: inst,
            asset_class: "OTC",
            provider_code: discovery.otc.providerCode,
            is_supported: true,
            status: "ACTIVE",
            last_verified_at: discovery.discoveredAtUtc,
            last_error: null,
          })),
        ];
        if (rows.length > 0) {
          await this.supabaseRequest("discovered_instruments", {
            method: "POST",
            query: "on_conflict=instrument,asset_class,provider_code",
            prefer: "resolution=merge-duplicates,return=representation",
            body: rows,
          });
        }
        this.lastErrors.supabase = null;
      } catch (err) {
        this.lastErrors.supabase = redactSecrets(err instanceof Error ? err.message : "Supabase discovery write error");
      }
    }

    return discovery;
  }

  async recoverFromSupabase() {
    if (!this.supabaseRequest) return { recovered: false, reason: "NO_SUPABASE" };
    try {
      const cfgRows = await this.supabaseRequest("scanner_config", {
        query: "id=eq.primary&select=*",
      });
      const cfg = cfgRows?.[0];
      if (cfg) {
        this.state.pausedByFounder = cfg.status === "STOPPED" && Boolean(cfg.paused_by_founder);
        if (cfg.scan_interval_seconds >= 15) {
          this.state.scanIntervalSeconds = cfg.scan_interval_seconds;
        }
        if (cfg.active_strategy_id) {
          this.state.activeStrategyId = cfg.active_strategy_id;
        }
        if (typeof cfg.founder_only_mode === "boolean") {
          this.state.founderOnlyMode = cfg.founder_only_mode;
        }
        if (cfg.last_successful_scan_at) {
          this.state.lastSuccessfulScanAt = cfg.last_successful_scan_at;
        }
      }

      const recentSigRows = await this.supabaseRequest("signals", {
        query: "select=dedup_key&order=predicted_at.desc&limit=500",
      });
      for (const r of recentSigRows || []) {
        if (r?.dedup_key) this.seenDedupKeys.add(r.dedup_key);
      }

      // Mark orphaned RUNNING scan_jobs from previous worker crash as FAILED (INTERRUPTED_RESTART)
      await this.supabaseRequest("scan_jobs", {
        method: "PATCH",
        query: "status=eq.RUNNING",
        body: {
          status: "FAILED",
          finished_at: new Date().toISOString(),
          error_summary: "Interrupted by worker restart; recovered cleanly.",
        },
      });

      return {
        recovered: true,
        dedupKeysLoaded: this.seenDedupKeys.size,
        pausedByFounder: this.state.pausedByFounder,
      };
    } catch {
      return { recovered: false, reason: "SUPABASE_READ_ERROR" };
    }
  }

  async persistScannerConfig() {
    if (!this.supabaseRequest) return;
    const provider = getConfiguredProviderSummary(this.env);
    try {
      await this.supabaseRequest("scanner_config", {
        method: "POST",
        query: "on_conflict=id",
        prefer: "resolution=merge-duplicates,return=representation",
        body: {
          id: "primary",
          status: this.state.status,
          paused_by_founder: this.state.pausedByFounder,
          scan_interval_seconds: this.state.scanIntervalSeconds,
          active_instruments: this.state.activeInstruments,
          active_timeframes: this.state.activeTimeframes,
          otc_enabled: this.state.otcEnabled,
          data_provider_code: provider.forex.providerCode,
          active_strategy_id: this.state.activeStrategyId,
          founder_only_mode: this.state.founderOnlyMode,
          last_discovery_at: this.state.lastDiscoveryAt,
          discovered_forex_count: this.state.discoveredForexCount,
          discovered_otc_count: this.state.discoveredOtcCount,
          last_successful_scan_at: this.state.lastSuccessfulScanAt,
          next_scheduled_scan_at: this.state.nextScheduledScanAt,
          worker_heartbeat_at: this.state.workerHeartbeatAt,
          worker_instance_id: this.state.workerInstanceId,
          updated_at: new Date().toISOString(),
        },
      });
    } catch {
      // Resilient to transient Supabase outages
    }
  }

  async persistScannerRun(runSummary) {
    if (!this.supabaseRequest) return;
    try {
      await this.supabaseRequest("scanner_runs", {
        method: "POST",
        body: {
          started_at: runSummary.startedAt,
          finished_at: runSummary.finishedAt,
          status: runSummary.status,
          provider_status: runSummary.providerStatus,
          instruments_scanned: runSummary.instrumentsScanned,
          opportunities_detected: runSummary.opportunitiesDetected,
          strong_signals_count: runSummary.strongSignalsCount,
          weak_observations_count: runSummary.weakObservationsCount,
          wait_decisions_count: runSummary.waitDecisionsCount,
          failed_data_requests: runSummary.failedDataRequests,
          duplicates_prevented: runSummary.duplicatesPrevented,
          data_unavailable_count: runSummary.dataUnavailableCount,
          error_summary: runSummary.errorSummary,
        },
      });
    } catch {
      // Ignore transient write failures
    }
  }

  async persistScanJob(job) {
    if (!this.supabaseRequest) return;
    try {
      await this.supabaseRequest("scan_jobs", {
        method: "POST",
        query: "on_conflict=scan_code",
        prefer: "resolution=merge-duplicates,return=representation",
        body: {
          scan_code: job.scanCode,
          scope: job.scope,
          trigger_type: job.triggerType,
          requested_by: job.requestedBy,
          status: job.status,
          started_at: job.startedAt,
          finished_at: job.finishedAt,
          total_discovered: job.totalDiscovered,
          analyzed_count: job.analyzedCount,
          unavailable_count: job.unavailableCount,
          rejected_count: job.rejectedCount,
          exceptional_count: job.counts.EXCEPTIONAL,
          strong_count: job.counts.STRONG,
          normal_count: job.counts.NORMAL,
          weak_count: job.counts.WEAK,
          wait_count: job.counts.WAIT,
          forex_provider_health: job.forexProviderHealth,
          otc_provider_health: job.otcProviderHealth,
          data_freshness_summary: job.dataFreshnessSummary,
          unavailable_details: job.unavailableInstruments,
          rejected_details: job.rejectedInstruments,
          error_summary: job.errorSummary || null,
        },
      });
    } catch {
      // Ignore transient DB write failures
    }
  }

  async persistInstrumentStatus(statusObj) {
    if (!this.supabaseRequest) return;
    try {
      await this.supabaseRequest("scanner_instrument_status", {
        method: "POST",
        query: "on_conflict=instrument,asset_class,timeframe",
        prefer: "resolution=merge-duplicates,return=representation",
        body: {
          instrument: statusObj.instrument,
          asset_class: statusObj.assetClass,
          timeframe: statusObj.timeframe,
          data_status: statusObj.dataStatus,
          provider_code: statusObj.providerCode,
          last_candle_at: statusObj.lastCandleAt,
          last_checked_at: statusObj.lastCheckedAt,
          last_signal_id: statusObj.lastSignalId || null,
          last_direction: statusObj.lastDirection,
          last_strength: statusObj.lastStrength,
          error_message: statusObj.errorMessage,
        },
      });
    } catch {
      // Ignore transient write failures
    }
  }

  async pause(actorEmail = "OWNER") {
    this.state.pausedByFounder = true;
    this.state.status = "STOPPED";
    this.state.nextScheduledScanAt = null;
    this.state.workerHeartbeatAt = new Date().toISOString();
    await this.persistScannerConfig();
    return { status: this.state.status, pausedBy: actorEmail };
  }

  async resume(actorEmail = "OWNER") {
    this.state.pausedByFounder = false;
    this.state.status = "RUNNING";
    this.state.nextScheduledScanAt = new Date(
      Date.now() + this.state.scanIntervalSeconds * 1000,
    ).toISOString();
    this.state.workerHeartbeatAt = new Date().toISOString();
    await this.persistScannerConfig();
    return { status: this.state.status, resumedBy: actorEmail };
  }

  configure({
    activeInstruments,
    activeTimeframes,
    scanIntervalSeconds,
    activeStrategyId,
    founderOnlyMode,
  }) {
    if (Array.isArray(activeInstruments)) {
      const cleaned = activeInstruments.map((s) => String(s).trim()).filter(Boolean);
      this.explicitInstrumentsOverride = cleaned.length > 0 ? cleaned : null;
      this.state.activeInstruments = cleaned;
    }
    if (Array.isArray(activeTimeframes) && activeTimeframes.length > 0) {
      const validTfs = new Set(["1m", "5m", "15m", "1h"]);
      const filtered = activeTimeframes.filter((t) => validTfs.has(t));
      if (filtered.length > 0) this.state.activeTimeframes = filtered;
    }
    if (Number.isFinite(Number(scanIntervalSeconds)) && Number(scanIntervalSeconds) >= 15) {
      this.state.scanIntervalSeconds = Number(scanIntervalSeconds);
    }
    if (typeof activeStrategyId === "string" && activeStrategyId.trim()) {
      this.state.activeStrategyId = activeStrategyId.trim();
    }
    if (typeof founderOnlyMode === "boolean") {
      this.state.founderOnlyMode = founderOnlyMode;
    }
    this.state.workerHeartbeatAt = new Date().toISOString();
    return this.getSnapshot();
  }

  async persistSignalToSupabase(signal) {
    if (!this.supabaseRequest) return null;
    try {
      const dbTimeframe = signal.rawTimeframe || (signal.timeframe === "M1" ? "1m" : signal.timeframe);
      const rows = await this.supabaseRequest("signals", {
        method: "POST",
        query: "on_conflict=dedup_key",
        prefer: "resolution=merge-duplicates,return=representation",
        body: {
          signal_code: signal.signalCode,
          instrument: signal.instrument,
          asset_class: signal.marketType,
          market_type: signal.marketType,
          timeframe: dbTimeframe,
          strategy_id: signal.strategyId,
          htf_m5_bias: signal.htfM5Bias,
          htf_m15_bias: signal.htfM15Bias,
          session_name: signal.sessionName,
          volatility_regime: signal.technicalEvidence?.volatilityRegime || "NORMAL",
          is_stale: false,
          direction: signal.direction,
          tier: signal.strength,
          entry_reference: signal.entryReference,
          analysis_horizon: signal.analysisHorizon,
          evidence_summary: `${signal.technicalEvidence.trendDirection} | ${(signal.technicalEvidence.candlestickPatterns || []).join(", ")}`,
          technical_evidence: signal.technicalEvidence,
          risk_warnings: signal.riskWarnings,
          data_provider: signal.dataProvider,
          market_data_timestamp: signal.marketDataTimestampUtc,
          model_version: signal.modelVersion,
          predicted_at: signal.analysisTimestampUtc,
          target_close_at: signal.targetCloseAtUtc,
          dedup_key: signal.dedupKey,
        },
      });
      const inserted = Array.isArray(rows) ? rows[0] : rows;
      if (inserted?.id && signal.direction !== "WAIT") {
        await this.supabaseRequest("signal_outcomes", {
          method: "POST",
          query: "on_conflict=signal_id",
          prefer: "resolution=merge-duplicates,return=representation",
          body: {
            signal_id: inserted.id,
            verification_type: "PAPER_TRADING",
            outcome: "PENDING",
            payout_adjusted_return: 0,
            instrument: signal.instrument,
            timeframe: dbTimeframe,
            tier: signal.strength,
            market_condition: signal.technicalEvidence?.volatilityRegime || "NORMAL",
          },
        });
      }
      return inserted;
    } catch {
      return null;
    }
  }

  async settlePendingOutcomes(instrument, rawTimeframe, candles) {
    if (!Array.isArray(candles) || candles.length === 0) return [];
    const settledNow = [];
    const stepSec = timeframeSeconds(rawTimeframe);

    for (const [dedupKey, entry] of this.pendingSignals.entries()) {
      const { signal, dbSignalId } = entry;
      if (signal.instrument !== instrument || signal.rawTimeframe !== rawTimeframe) continue;

      const targetSec = Math.floor(new Date(signal.targetCloseAtUtc).getTime() / 1000);
      const evalBar = candles.find(
        (c) =>
          c.time >= targetSec - Math.floor(stepSec / 2) &&
          c.time > Math.floor(new Date(signal.marketDataTimestampUtc).getTime() / 1000),
      );
      if (!evalBar || signal.entryReference === null || signal.entryReference === undefined) continue;

      const priceDiff = evalBar.close - signal.entryReference;
      let outcome = "NEUTRAL";
      let returnR = 0;
      if (signal.direction === "UP") {
        if (priceDiff > 0) {
          outcome = "WIN";
          returnR = 1.0;
          this.state.totals.wins++;
        } else if (priceDiff < 0) {
          outcome = "LOSS";
          returnR = -1.0;
          this.state.totals.losses++;
        } else {
          this.state.totals.neutral++;
        }
      } else if (signal.direction === "DOWN") {
        if (priceDiff < 0) {
          outcome = "WIN";
          returnR = 1.0;
          this.state.totals.wins++;
        } else if (priceDiff > 0) {
          outcome = "LOSS";
          returnR = -1.0;
          this.state.totals.losses++;
        } else {
          this.state.totals.neutral++;
        }
      }

      const record = {
        signalCode: signal.signalCode,
        instrument,
        timeframe: rawTimeframe,
        strength: signal.strength,
        outcome,
        returnR,
        evaluatedAt: new Date().toISOString(),
      };
      this.settledOutcomes.unshift(record);
      if (this.settledOutcomes.length > 500) this.settledOutcomes.pop();
      this.pendingSignals.delete(dedupKey);
      settledNow.push(record);

      if (this.supabaseRequest && dbSignalId) {
        try {
          await this.supabaseRequest("signal_outcomes", {
            method: "POST",
            query: "on_conflict=signal_id",
            prefer: "resolution=merge-duplicates,return=representation",
            body: {
              signal_id: dbSignalId,
              verification_type: "PAPER_TRADING",
              outcome,
              payout_adjusted_return: returnR,
              evaluated_at: record.evaluatedAt,
              instrument,
              timeframe: rawTimeframe,
              tier: signal.strength,
              market_condition: signal.technicalEvidence?.volatilityRegime || "NORMAL",
            },
          });
        } catch {
          // Ignore transient DB write failure
        }
      }
    }

    return settledNow;
  }

  async loadSubscribers(explicitSubscribers = null) {
    if (Array.isArray(explicitSubscribers)) {
      return explicitSubscribers;
    }

    const recipients = [];
    const seenChatIds = new Set();

    const founderSub = this.telegramBot.getFounderSubscriberRecord();
    if (founderSub?.telegram_numeric_id) {
      recipients.push(founderSub);
      seenChatIds.add(String(founderSub.telegram_numeric_id));
    }

    if (!this.supabaseRequest || this.state.founderOnlyMode) {
      return recipients;
    }

    try {
      const rows = await this.supabaseRequest("telegram_accounts", {
        query: "is_verified=eq.true&telegram_numeric_id=not.is.null&select=*",
      });
      const activeSubs = await this.supabaseRequest("subscriptions", {
        query: `status=eq.ACTIVE&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=user_id`,
      });
      const activeUserSet = new Set((activeSubs || []).map((s) => s.user_id));

      for (const row of rows || []) {
        const chatKey = String(row.telegram_numeric_id);
        if (seenChatIds.has(chatKey)) continue;
        seenChatIds.add(chatKey);
        recipients.push({
          ...row,
          has_active_subscription: activeUserSet.has(row.user_id),
        });
      }
    } catch {
      // Fall back to founder recipient on transient DB error
    }
    return recipients;
  }

  async persistOutboxEntry(entry) {
    const existingIdx = this.outbox.findIndex((o) => o.dedupKey === entry.dedupKey);
    if (existingIdx >= 0) {
      this.outbox[existingIdx] = entry;
    } else {
      this.outbox.unshift(entry);
      if (this.outbox.length > 500) this.outbox.pop();
    }

    if (!this.supabaseRequest) return;
    try {
      await this.supabaseRequest("notification_outbox", {
        method: "POST",
        query: "on_conflict=dedup_key",
        prefer: "resolution=merge-duplicates,return=representation",
        body: {
          signal_id: entry.dbSignalId || null,
          user_id: entry.userId || null,
          channel: "TELEGRAM",
          signal_strength: entry.signalStrength || null,
          delivery_status: entry.deliveryStatus,
          dedup_key: entry.dedupKey,
          payload: {
            signalCode: entry.signalCode,
            instrument: entry.instrument,
            chatId: entry.chatId || null,
            text: entry.text || null,
            reason: entry.reason || null,
          },
          attempt_count: entry.attemptCount || 1,
          last_error: entry.lastError || null,
          sent_at: entry.deliveryStatus === "SENT" ? new Date().toISOString() : null,
        },
      });
    } catch {
      // Ignore transient outbox DB error
    }
  }

  async retryPendingOutbox() {
    if (!getTelegramAdapterStatus(this.env).connected) return 0;
    let retried = 0;
    for (const item of this.outbox) {
      if (
        (item.deliveryStatus === "FAILED" || item.deliveryStatus === "DISCONNECTED_HOLD") &&
        (item.attemptCount || 0) < 3 &&
        item.chatId &&
        item.text
      ) {
        const dispatch = await dispatchTelegramNotification({
          chatId: item.chatId,
          text: item.text,
          env: this.env,
          fetchImpl: this.fetchImpl,
        });
        await this.persistOutboxEntry({
          ...item,
          deliveryStatus: dispatch.deliveryStatus,
          lastError: dispatch.error,
          attemptCount: (item.attemptCount || 0) + 1,
        });
        retried++;
      }
    }
    return retried;
  }

  async queueTelegramOutbox(signal, dbSignalId = null, explicitSubscribers = null) {
    const subscribers = await this.loadSubscribers(explicitSubscribers);
    for (const sub of subscribers) {
      const check = shouldDeliverSignalToCustomer(sub, signal, this.env);
      const outboxDedup = `${signal.dedupKey}:${sub.telegram_numeric_id || sub.user_id || "unknown"}`;
      if (!check.allowed) {
        await this.persistOutboxEntry({
          dedupKey: outboxDedup,
          dbSignalId,
          userId: sub.user_id || null,
          signalCode: signal.signalCode,
          instrument: signal.instrument,
          signalStrength: signal.strength,
          deliveryStatus: "SKIPPED_ENTITLEMENT",
          reason: check.reason,
          attemptCount: 0,
        });
        continue;
      }

      const ageMs = Date.now() - new Date(signal.marketDataTimestampUtc).getTime();
      const maxFreshMs = timeframeSeconds(signal.rawTimeframe || "1m") * 2500;
      const isStale = Number.isFinite(ageMs) && ageMs > maxFreshMs;
      const message = formatTelegramSignalMessage(signal, {
        isStale,
        invalidReason: isStale ? "Market candle delayed past entry window; wait for next candle." : null,
      });

      const dispatch = await dispatchTelegramNotification({
        chatId: sub.telegram_numeric_id,
        text: message,
        env: this.env,
        fetchImpl: this.fetchImpl,
      });

      await this.persistOutboxEntry({
        dedupKey: outboxDedup,
        dbSignalId,
        userId: sub.user_id || null,
        chatId: String(sub.telegram_numeric_id),
        text: message,
        signalCode: signal.signalCode,
        instrument: signal.instrument,
        signalStrength: signal.strength,
        deliveryStatus: dispatch.deliveryStatus,
        lastError: dispatch.error,
        attemptCount: 1,
        createdAt: new Date().toISOString(),
      });
    }
  }

  async notifyFounderOutageIfNeeded(provider, errorSummary) {
    const founderSub = this.telegramBot.getFounderSubscriberRecord();
    if (!founderSub?.telegram_numeric_id) return;
    if (Date.now() - this.lastOutageAlertAtMs < 15 * 60_000) return;

    this.lastOutageAlertAtMs = Date.now();
    const text = formatFounderAlertMessage({
      title: "Market Data Feed Degraded / Unavailable",
      detail: errorSummary,
      providerStatus: provider,
    });
    await dispatchTelegramNotification({
      chatId: founderSub.telegram_numeric_id,
      text,
      env: this.env,
      fetchImpl: this.fetchImpl,
    });
  }

  /**
   * Scans a single instrument on its target timeframe with strict asset-class separation
   * and returns structured classification/rejection telemetry.
   */
  async scanSingleInstrument({
    instrument,
    assetClass,
    tf,
    subscribers = null,
    allowDuplicateForReport = false,
  }) {
    // Strictly isolated M5 & M15 context within the SAME assetClass
    const m5Feed = await fetchAuthorizedCandles({
      instrument,
      assetClass,
      timeframe: "5m",
      outputSize: 60,
      env: this.env,
      fetchImpl: this.fetchImpl,
    });
    const m15Feed = await fetchAuthorizedCandles({
      instrument,
      assetClass,
      timeframe: "15m",
      outputSize: 60,
      env: this.env,
      fetchImpl: this.fetchImpl,
    });

    const feed =
      tf === "5m"
        ? m5Feed
        : tf === "15m"
          ? m15Feed
          : await fetchAuthorizedCandles({
              instrument,
              assetClass,
              timeframe: tf,
              outputSize: 90,
              env: this.env,
              fetchImpl: this.fetchImpl,
            });

    const recordTfFreshness = (tfKey, feedObj) => {
      if (!feedObj || !["1m", "5m", "15m"].includes(tfKey)) return;
      const bucket = assetClass === "OTC" ? this.timeframeFreshness.OTC : this.timeframeFreshness.FOREX;
      const label = tfKey === "1m" ? "M1" : tfKey === "5m" ? "M5" : "M15";
      bucket[tfKey] = {
        timeframe: tfKey,
        label,
        assetClass,
        status: feedObj.status,
        ageSec: feedObj.ageSec ?? null,
        lastCandleAt: feedObj.marketDataTimestampUtc || null,
        checkedAt: new Date().toISOString(),
        providerCode: feedObj.providerCode,
        instrument,
        reason: redactSecrets(feedObj.reason),
      };
    };

    recordTfFreshness("5m", m5Feed);
    recordTfFreshness("15m", m15Feed);
    recordTfFreshness(tf, feed);

    const statusKey = `${instrument}:${assetClass}:${tf}`;
    if (feed.status !== "VALID") {
      const dbStatus = feed.status === "STALE" ? "STALE" : feed.status === "DATA_UNAVAILABLE" ? "DATA_UNAVAILABLE" : "PROVIDER_ERROR";
      const errStatus = {
        instrument,
        assetClass,
        timeframe: tf,
        dataStatus: dbStatus,
        rawStatus: feed.status,
        providerCode: feed.providerCode,
        lastCandleAt: null,
        lastCheckedAt: new Date().toISOString(),
        lastSignalId: null,
        lastDirection: null,
        lastStrength: null,
        errorMessage: feed.reason,
      };
      this.instrumentStatuses.set(statusKey, errStatus);
      await this.persistInstrumentStatus(errStatus);
      return {
        outcome: feed.status === "DATA_UNAVAILABLE" ? "UNAVAILABLE" : "REJECTED",
        status: feed.status,
        reason: feed.reason,
        instrument,
        assetClass,
        providerCode: feed.providerCode,
      };
    }

    const settled = await this.settlePendingOutcomes(instrument, tf, feed.candles);

    const signal = evaluateMarketStructure({
      instrument,
      assetClass,
      timeframe: tf,
      strategyId: this.state.activeStrategyId,
      candles: feed.candles,
      m5Candles: m5Feed.status === "VALID" ? m5Feed.candles : [],
      m15Candles: m15Feed.status === "VALID" ? m15Feed.candles : [],
      dataProvider: feed.providerCode,
      marketDataTimestampUtc: feed.marketDataTimestampUtc,
    });

    if (!signal) {
      return {
        outcome: "REJECTED",
        status: "INSUFFICIENT_HISTORY",
        reason: "Analysis engine rejected incomplete series.",
        instrument,
        assetClass,
        providerCode: feed.providerCode,
      };
    }

    const isDup = this.seenDedupKeys.has(signal.dedupKey);
    if (!isDup) {
      this.seenDedupKeys.add(signal.dedupKey);
      this.storedSignals.unshift(signal);
      if (this.storedSignals.length > 500) this.storedSignals.pop();

      const dbRow = await this.persistSignalToSupabase(signal);
      if (signal.direction !== "WAIT") {
        this.pendingSignals.set(signal.dedupKey, {
          signal,
          dbSignalId: dbRow?.id || null,
        });
      }

      const okStatus = {
        instrument,
        assetClass,
        timeframe: tf,
        dataStatus: "VALID",
        rawStatus: "VALID",
        providerCode: feed.providerCode,
        lastCandleAt: feed.marketDataTimestampUtc,
        lastCheckedAt: new Date().toISOString(),
        lastSignalId: dbRow?.id || null,
        lastDirection: signal.direction,
        lastStrength: signal.strength,
        errorMessage: null,
      };
      this.instrumentStatuses.set(statusKey, okStatus);
      await this.persistInstrumentStatus(okStatus);
      await this.queueTelegramOutbox(signal, dbRow?.id || null, subscribers);
    }

    return {
      outcome: "ANALYZED",
      duplicatePrevented: isDup && !allowDuplicateForReport ? true : isDup,
      signal,
      settledCount: settled.length,
      ageSec: feed.ageSec ?? 0,
      providerCode: feed.providerCode,
    };
  }

  /**
   * Starts a background Manual Full-Market Scan (/scan, /scan forex, /scan otc, or API).
   */
  async startManualScanJob({
    scope = "ALL",
    triggerType = "MANUAL_TELEGRAM",
    requestedBy = "OWNER",
    notifyChatId = null,
    awaitCompletion = false,
  } = {}) {
    const normalizedScope = ["ALL", "FOREX", "OTC"].includes(scope.toUpperCase())
      ? scope.toUpperCase()
      : "ALL";

    for (const active of this.activeManualJobs.values()) {
      if (active.scope === normalizedScope && active.status === "RUNNING") {
        return { ...active, alreadyRunning: true };
      }
    }

    const scanCode = `VNM-SCAN-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const job = {
      scanCode,
      scope: normalizedScope,
      triggerType,
      requestedBy,
      status: "RUNNING",
      startedAt: new Date().toISOString(),
      finishedAt: null,
      totalDiscovered: 0,
      processedCount: 0,
      progressPercent: 0,
      currentInstrument: null,
      discoveredForexCount: 0,
      discoveredOtcCount: 0,
      analyzedCount: 0,
      unavailableCount: 0,
      rejectedCount: 0,
      unavailableInstruments: [],
      rejectedInstruments: [],
      counts: { EXCEPTIONAL: 0, STRONG: 0, NORMAL: 0, WEAK: 0, WAIT: 0 },
      forexProviderHealth: "NOT_CONFIGURED",
      otcProviderHealth: "DATA_UNAVAILABLE",
      dataFreshnessSummary: "PENDING",
      errorSummary: null,
    };

    this.activeManualJobs.set(scanCode, job);
    await this.persistScanJob(job);

    const execPromise = this.executeManualScanJob(job, { notifyChatId });
    if (awaitCompletion) {
      return execPromise;
    }

    // Background execution without blocking Telegram webhook / API acknowledgment
    setImmediate(() => {
      execPromise.catch(() => {});
    });
    return job;
  }

  async executeManualScanJob(job, { notifyChatId = null } = {}) {
    try {
      const discovery = await this.refreshMarketDiscovery({ forceRefresh: true });
      job.forexProviderHealth = `${discovery.forex.providerCode} (${discovery.forex.status})`;
      job.otcProviderHealth = `${discovery.otc.providerCode} (${discovery.otc.status})`;

      const targets = [];
      if (job.scope === "ALL" || job.scope === "FOREX") {
        job.discoveredForexCount = discovery.forex.discoveredCount;
        for (const inst of discovery.forex.instruments) {
          targets.push({ instrument: inst, assetClass: "FOREX" });
        }
        if (discovery.forex.instruments.length === 0) {
          job.unavailableCount++;
          job.unavailableInstruments.push({
            instrument: "FOREX_MARKET_CATALOG",
            assetClass: "FOREX",
            reason: discovery.forex.reason,
          });
        }
      }

      if (job.scope === "ALL" || job.scope === "OTC") {
        job.discoveredOtcCount = discovery.otc.discoveredCount;
        for (const inst of discovery.otc.instruments) {
          targets.push({ instrument: inst, assetClass: "OTC" });
        }
        if (discovery.otc.instruments.length === 0) {
          job.unavailableCount++;
          job.unavailableInstruments.push({
            instrument: "QUOTEX_OTC_FEED",
            assetClass: "OTC",
            reason: discovery.otc.reason,
          });
        }
      }

      job.totalDiscovered = targets.length;
      if (job.totalDiscovered === 0) {
        job.progressPercent = 100;
      }

      let freshCount = 0;
      let staleCount = 0;
      for (const target of targets) {
        job.currentInstrument = `${target.instrument} (${target.assetClass})`;
        const res = await this.scanSingleInstrument({
          instrument: target.instrument,
          assetClass: target.assetClass,
          tf: "1m",
          allowDuplicateForReport: true,
        });

        job.processedCount++;
        job.progressPercent =
          job.totalDiscovered > 0
            ? Math.round((job.processedCount / job.totalDiscovered) * 100)
            : 100;

        if (res.outcome === "ANALYZED") {
          job.analyzedCount++;
          freshCount++;
          const st = res.signal.strength;
          job.counts[st] = (job.counts[st] || 0) + 1;
        } else if (res.outcome === "UNAVAILABLE") {
          job.unavailableCount++;
          job.unavailableInstruments.push({
            instrument: res.instrument,
            assetClass: res.assetClass,
            reason: res.reason,
          });
        } else {
          job.rejectedCount++;
          if (res.status === "STALE") staleCount++;
          job.rejectedInstruments.push({
            instrument: res.instrument,
            assetClass: res.assetClass,
            status: res.status,
            reason: res.reason,
          });
        }
      }

      job.currentInstrument = null;
      job.progressPercent = 100;
      job.dataFreshnessSummary = `Fresh: ${freshCount} | Stale: ${staleCount} | Unavailable/Rejected: ${job.unavailableCount + job.rejectedCount}`;
      job.status = job.analyzedCount > 0 ? "COMPLETED" : "DEGRADED";
      this.lastErrors.worker = null;
    } catch (err) {
      job.status = "FAILED";
      job.currentInstrument = null;
      job.errorSummary = redactSecrets(err instanceof Error ? err.message : "Manual scan job failed");
      this.lastErrors.worker = job.errorSummary;
    } finally {
      job.finishedAt = new Date().toISOString();
      this.activeManualJobs.delete(job.scanCode);
      this.scanJobHistory.unshift(job);
      if (this.scanJobHistory.length > 30) this.scanJobHistory.pop();
      await this.persistScanJob(job);

      const targetChat =
        notifyChatId || this.telegramBot.getFounderSubscriberRecord()?.telegram_numeric_id;
      if (targetChat) {
        const reportText = formatScanCompletionReport(job);
        await dispatchTelegramNotification({
          chatId: targetChat,
          text: reportText,
          env: this.env,
          fetchImpl: this.fetchImpl,
        });
      }
    }

    return job;
  }

  async runScanCycle({ force = false, subscribers = null } = {}) {
    if (this.state.pausedByFounder && !force) {
      return { status: "PAUSED", skipped: true };
    }
    if (this.isScanning) {
      return { status: "BUSY", skipped: true };
    }

    this.isScanning = true;
    const startedAt = new Date().toISOString();
    this.state.workerHeartbeatAt = startedAt;
    const provider = getConfiguredProviderSummary(this.env);

    const runSummary = {
      id: `run_${Date.now()}`,
      startedAt,
      finishedAt: null,
      status: "RUNNING",
      providerStatus: provider.forex.status,
      instrumentsScanned: 0,
      opportunitiesDetected: 0,
      strongSignalsCount: 0,
      weakObservationsCount: 0,
      waitDecisionsCount: 0,
      failedDataRequests: 0,
      duplicatesPrevented: 0,
      dataUnavailableCount: 0,
      outcomesSettled: 0,
      errorSummary: null,
    };

    try {
      await this.retryPendingOutbox();

      let scanTargets = [];
      if (this.explicitInstrumentsOverride && this.explicitInstrumentsOverride.length > 0) {
        scanTargets = this.explicitInstrumentsOverride.map((inst) => ({
          instrument: inst,
          assetClass: inst.includes("OTC") ? "OTC" : "FOREX",
        }));
      } else {
        const discovery = await this.refreshMarketDiscovery({ forceRefresh: false });
        scanTargets = [
          ...discovery.forex.instruments.map((inst) => ({ instrument: inst, assetClass: "FOREX" })),
          ...discovery.otc.instruments.map((inst) => ({ instrument: inst, assetClass: "OTC" })),
        ];
      }

      if (scanTargets.length === 0) {
        runSummary.dataUnavailableCount++;
      }

      for (const target of scanTargets) {
        for (const tf of this.state.activeTimeframes) {
          runSummary.instrumentsScanned++;
          const res = await this.scanSingleInstrument({
            instrument: target.instrument,
            assetClass: target.assetClass,
            tf,
            subscribers,
          });

          if (res.outcome === "UNAVAILABLE") {
            runSummary.dataUnavailableCount++;
            continue;
          }
          if (res.outcome === "REJECTED") {
            runSummary.failedDataRequests++;
            continue;
          }

          runSummary.outcomesSettled += res.settledCount || 0;
          if (res.duplicatePrevented) {
            runSummary.duplicatesPrevented++;
            this.state.totals.duplicatesPrevented++;
            continue;
          }

          const s = res.signal;
          if (s.strength === "EXCEPTIONAL") {
            runSummary.opportunitiesDetected++;
            runSummary.strongSignalsCount++;
            this.state.totals.exceptionalSignalsDetected++;
          } else if (s.strength === "STRONG") {
            runSummary.opportunitiesDetected++;
            runSummary.strongSignalsCount++;
            this.state.totals.strongSignalsDetected++;
          } else if (s.strength === "NORMAL") {
            runSummary.opportunitiesDetected++;
            this.state.totals.normalSignalsDetected++;
          } else if (s.strength === "WEAK") {
            runSummary.weakObservationsDetected++;
          } else {
            runSummary.waitDecisionsCount++;
          }
        }
      }

      const hasFailures = runSummary.failedDataRequests > 0 || runSummary.dataUnavailableCount > 0;
      runSummary.status = !provider.forex.configured || hasFailures ? "DEGRADED" : "COMPLETED";
      if (!provider.forex.configured) {
        runSummary.errorSummary = "Authorized Forex market data provider not configured; zero live signals emitted.";
      } else if (hasFailures) {
        runSummary.errorSummary = `${runSummary.failedDataRequests} rejected/error feeds, ${runSummary.dataUnavailableCount} unavailable.`;
        await this.notifyFounderOutageIfNeeded(provider, runSummary.errorSummary);
      }

      this.state.totals.scansCompleted++;
      this.state.totals.opportunitiesDetected += runSummary.opportunitiesDetected;
      this.state.totals.weakObservationsDetected += runSummary.weakObservationsCount;
      this.state.totals.waitDecisions += runSummary.waitDecisionsCount;
      this.state.totals.failedDataRequests += runSummary.failedDataRequests;
      this.state.totals.dataUnavailableCount += runSummary.dataUnavailableCount;

      if (!this.state.pausedByFounder) {
        this.state.status = runSummary.status === "COMPLETED" ? "RUNNING" : "DEGRADED";
        this.state.nextScheduledScanAt = new Date(
          Date.now() + this.state.scanIntervalSeconds * 1000,
        ).toISOString();
      }
      if (runSummary.failedDataRequests === 0 && provider.forex.configured && scanTargets.length > 0) {
        this.state.lastSuccessfulScanAt = new Date().toISOString();
        this.lastErrors.worker = null;
      } else if (runSummary.errorSummary) {
        this.lastErrors.worker = redactSecrets(runSummary.errorSummary);
      }
    } catch (err) {
      runSummary.status = "FAILED";
      runSummary.errorSummary = redactSecrets(err instanceof Error ? err.message : "Worker scan failure");
      this.state.status = "DEGRADED";
      this.lastErrors.worker = runSummary.errorSummary;
      this.state.totals.failedDataRequests++;
      await this.notifyFounderOutageIfNeeded(provider, runSummary.errorSummary);
    } finally {
      runSummary.finishedAt = new Date().toISOString();
      this.state.workerHeartbeatAt = runSummary.finishedAt;
      this.recentRuns.unshift(runSummary);
      if (this.recentRuns.length > 30) this.recentRuns.pop();
      this.isScanning = false;
      await this.persistScannerRun(runSummary);
      await this.persistScannerConfig();
    }

    return runSummary;
  }

  async startLoop() {
    if (this.timer) return;
    await this.recoverFromSupabase();
    if (!this.state.pausedByFounder) {
      this.state.status = "RUNNING";
      this.state.nextScheduledScanAt = new Date(
        Date.now() + this.state.scanIntervalSeconds * 1000,
      ).toISOString();
      await this.persistScannerConfig();
      this.runScanCycle();
    } else {
      this.state.status = "STOPPED";
      this.state.nextScheduledScanAt = null;
      await this.persistScannerConfig();
    }

    this.timer = setInterval(() => {
      this.runScanCycle();
    }, this.state.scanIntervalSeconds * 1000);
  }

  stopLoop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.telegramBot.stopPolling();
    this.state.status = "STOPPED";
    this.state.nextScheduledScanAt = null;
    this.persistScannerConfig();
  }
}

if (process.argv[1] && process.argv[1].endsWith("worker.mjs")) {
  const worker = new AutonomousScannerWorker();
  console.log(`VENOM Autonomous M1 24/7 Worker booted (${worker.state.workerInstanceId})`);
  worker.startLoop();
  worker.telegramBot.startPolling();

  const shutdown = () => {
    worker.stopLoop();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
