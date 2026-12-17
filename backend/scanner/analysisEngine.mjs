/**
 * VENOM AGENT — Server-Side Quantitative Price-Action & M1 Structure Engine
 * Integrates the M1 Strategy Engine + M5/M15 Higher-Timeframe Confirmation
 * and builds complete immutable signal payloads with deduplication keys.
 */
import crypto from "node:crypto";
import { timeframeSeconds } from "./marketDataAdapter.mjs";
import {
  computeAtr14,
  computeRsi14,
  evaluateM1Strategy,
  STRATEGY_VERSION,
} from "./strategies.mjs";

export const ENGINE_MODEL_VERSION = STRATEGY_VERSION;

export function evaluateMarketStructure({
  instrument,
  assetClass = "FOREX",
  timeframe = "1m",
  strategyId = process.env.ACTIVE_STRATEGY_ID || "M1_LIQUIDITY_SWEEP",
  candles,
  m5Candles = [],
  m15Candles = [],
  htfCandles = [],
  dataProvider = "UNCONFIGURED",
  marketDataTimestampUtc = null,
  analysisTimestampUtc = new Date().toISOString(),
}) {
  if (!Array.isArray(candles) || candles.length < 24) {
    return null;
  }

  const last = candles[candles.length - 1];
  const m5Ctx = m5Candles.length >= 24 ? m5Candles : htfCandles;
  const m15Ctx = m15Candles.length >= 24 ? m15Candles : htfCandles;

  // Use the full M1 Strategy Engine when >=55 closed bars exist; gracefully evaluate shorter series too
  let stratEval = null;
  if (candles.length >= 55) {
    stratEval = evaluateM1Strategy({
      strategyId,
      m1Candles: candles,
      m5Candles: m5Ctx,
      m15Candles: m15Ctx,
    });
  }

  const atr14 = stratEval ? stratEval.atr14 : computeAtr14(candles);
  const rsi14 = stratEval ? stratEval.rsi14 : computeRsi14(candles);
  const direction = stratEval ? stratEval.direction : "WAIT";
  const strength = stratEval ? stratEval.strength : "WAIT";
  const score = stratEval ? stratEval.evidenceScore : 0;

  const tfSec = timeframeSeconds(timeframe);
  const candleCloseMs = last.time * 1000;
  const targetCloseAtUtc = new Date(candleCloseMs + tfSec * 1000).toISOString();
  const dataTs = marketDataTimestampUtc || new Date(candleCloseMs).toISOString();
  const ageSec = Math.max(0, Math.floor((Date.now() - candleCloseMs) / 1000));

  const dedupKey = crypto
    .createHash("sha256")
    .update(`${instrument}|${assetClass}|${timeframe}|${strategyId}|${last.time}|${ENGINE_MODEL_VERSION}`)
    .digest("hex");

  const signalCode = `VNM-${instrument.replace(/[^A-Z0-9]/gi, "")}-${timeframe.toUpperCase()}-${last.time}`;

  const volatilityRegime = stratEval?.volatilityRegime || "NORMAL";
  const riskWarnings = [
    "Confluence classification reflects measurable technical evidence only, not calibrated win probability.",
    "Standard 1-minute OHLC bars do not capture intraminute tick-order execution slippage.",
  ];
  if (volatilityRegime === "EXPANDING") {
    riskWarnings.push("ATR volatility is expanding; elevated spread and wick slippage risk.");
  }
  if (strength === "WEAK" || strength === "WAIT") {
    riskWarnings.push("Setup does not clear entry thresholds; WAIT/Watchlist discipline enforced.");
  }

  return {
    signalCode,
    dedupKey,
    strategyId,
    instrument,
    marketType: assetClass,
    timeframe: timeframe === "1m" ? "M1" : timeframe,
    rawTimeframe: timeframe,
    direction,
    strength,
    confluenceScore: Math.min(96, score * 11 + 8),
    analysisTimestampUtc,
    targetCloseAtUtc,
    validUntilUtc: targetCloseAtUtc,
    entryReference: direction === "WAIT" ? null : last.close,
    analysisHorizon:
      direction === "WAIT"
        ? "Standby — Signal Invalidated / No Entry"
        : `M1 Scalping Horizon (Valid until ${targetCloseAtUtc.slice(11, 19)} UTC)`,
    htfM5Bias: stratEval?.htfM5Bias || "UNAVAILABLE",
    htfM15Bias: stratEval?.htfM15Bias || "UNAVAILABLE",
    htfConfirmation: stratEval?.htfConfirmationSummary || "M5:UNAVAILABLE | M15:UNAVAILABLE",
    sessionName: stratEval?.sessionName || "UNKNOWN",
    technicalEvidence: {
      trendDirection: stratEval?.trendDirection || "RANGING",
      marketStructure: stratEval?.marketStructure || "RANGE",
      htfConfluence: stratEval?.htfConfirmationSummary || "UNAVAILABLE",
      candlestickPatterns: stratEval?.candlestickPatterns || ["Standard Candle Close"],
      structureTags: stratEval?.evidence || [],
      momentumState: stratEval?.momentumState || "NEUTRAL",
      bodyToRangeRatio: stratEval?.bodyToRangeRatio || 0,
      upperWickRatio: stratEval?.upperWickRatio || 0,
      lowerWickRatio: stratEval?.lowerWickRatio || 0,
      supportLevel: stratEval?.supportLevel || last.low,
      resistanceLevel: stratEval?.resistanceLevel || last.high,
      supplyZone: stratEval?.supplyZone || null,
      demandZone: stratEval?.demandZone || null,
      falseBreakoutDetected: stratEval?.falseBreakoutDetected || "NONE",
      spreadFilterStatus: stratEval?.spreadFilterStatus || "UNKNOWN",
      ema20: stratEval?.ema20 || last.close,
      ema50: stratEval?.ema50 || last.close,
      atr14,
      rsi14,
      volatilityRegime,
      historicalMatches: stratEval?.historicalMatches || 0,
    },
    invalidationConditions: stratEval?.invalidationConditions || [
      "Invalidated if candle closes beyond structure boundary or analysis horizon expires.",
    ],
    riskWarnings,
    dataProvider,
    dataFreshness: ageSec <= tfSec * 2 ? `FRESH (${ageSec}s)` : `DELAYED (${ageSec}s)`,
    marketDataTimestampUtc: dataTs,
    modelVersion: ENGINE_MODEL_VERSION,
  };
}
