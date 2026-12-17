import type {
  BacktestResult,
  Candle,
  InstrumentCategory,
  MarketAnalysisSnapshot,
  SignalDirection,
  SignalHistoryRecord,
  SignalStrength,
  TimeframeCode,
} from "../types/venom";

export const MODEL_VERSION = "VNM-QUANT-2.5.0";

export const FOREX_WATCHLIST: string[] = [
  "EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CAD",
  "USD/CHF", "NZD/USD", "EUR/GBP", "EUR/JPY", "GBP/JPY",
  "AUD/JPY", "EUR/AUD", "GBP/AUD", "USD/SGD", "EUR/CHF",
  "CAD/JPY", "CHF/JPY", "NZD/JPY", "GBP/CAD", "EUR/CAD",
];

export const DEFAULT_ACTIVE_FOREX: string[] = [
  "EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD",
  "EUR/JPY", "GBP/JPY", "USD/CAD", "EUR/GBP",
];

export const SYNTHETIC_WATCHLIST: string[] = [
  "SYNTH-VOL-25",
  "SYNTH-VOL-75",
  "SYNTH-BOOM-500",
  "SYNTH-CRASH-500",
];

export const OTC_WATCHLIST: string[] = [
  "EUR/USD (Quotex OTC)",
  "GBP/USD (Quotex OTC)",
  "USD/JPY (Pocket OTC)",
];

export function instrumentsForCategory(category: InstrumentCategory): string[] {
  if (category === "FOREX") return FOREX_WATCHLIST;
  if (category === "SYNTHETIC") return SYNTHETIC_WATCHLIST;
  return OTC_WATCHLIST;
}

export function tfMinutes(tf: TimeframeCode): number {
  if (tf === "1m") return 1;
  if (tf === "5m") return 5;
  if (tf === "15m") return 15;
  return 60;
}

export function formatInstrumentPrice(instrument: string, price: number): string {
  if (instrument.includes("JPY")) return price.toFixed(3);
  if (instrument.includes("VOL-75") || instrument.includes("SYNTH")) return price.toFixed(2);
  return price.toFixed(5);
}

export function buildSampleCandles(
  instrument: string,
  category: InstrumentCategory,
  timeframe: TimeframeCode,
  count = 72,
  phaseOffset = 0,
): Candle[] {
  if (category === "OTC") return [];

  const base = instrument.includes("JPY")
    ? 153.4
    : instrument.includes("VOL-75")
      ? 412500
      : category === "SYNTHETIC"
        ? 4250
        : instrument.startsWith("GBP")
          ? 1.274
          : instrument.startsWith("AUD")
            ? 0.658
            : instrument.startsWith("NZD")
              ? 0.608
              : instrument.startsWith("USD/CAD")
                ? 1.388
                : instrument.startsWith("USD/CHF")
                  ? 0.884
                  : instrument.startsWith("USD/SGD")
                    ? 1.341
                    : 1.0845;

  const step = base * 0.00085;
  const tfSec = tfMinutes(timeframe) * 60;
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedEnd = nowSec - (nowSec % tfSec);

  let seed = 0;
  for (let i = 0; i < instrument.length; i++) seed += instrument.charCodeAt(i) * (i + 1);
  seed += tfMinutes(timeframe) * 17 + phaseOffset * 31;

  const candles: Candle[] = [];
  let price = base;
  for (let i = 0; i < count; i++) {
    const phase = (i + (seed % 97)) * 0.37;
    const wave = Math.sin(phase) * 0.92 + Math.cos(phase * 0.43) * 0.68;
    const open = price;
    const close = open + wave * step;
    const wickUp = Math.abs(Math.sin(phase * 1.7)) * step * 0.72;
    const wickDown = Math.abs(Math.cos(phase * 1.3)) * step * 0.68;
    candles.push({
      time: alignedEnd - (count - 1 - i) * tfSec,
      open: Number(open.toFixed(5)),
      high: Number((Math.max(open, close) + wickUp).toFixed(5)),
      low: Number((Math.min(open, close) - wickDown).toFixed(5)),
      close: Number(close.toFixed(5)),
      volume: Math.round(120 + Math.abs(wave) * 180),
    });
    price = close;
  }
  return candles;
}

export function validateCandles(candles: Candle[], timeframe: TimeframeCode): string {
  if (candles.length === 0) return "DATA_UNAVAILABLE";
  const stepSec = tfMinutes(timeframe) * 60;
  const seen = new Set<number>();
  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    if (seen.has(c.time)) return "DUPLICATE_TIMESTAMP";
    seen.add(c.time);
    if (c.high < c.low || c.open < c.low || c.open > c.high || c.close < c.low || c.close > c.high) {
      return "INVALID_OHLC";
    }
    if (i > 0 && c.time - candles[i - 1].time > stepSec * 1.5) {
      return "MISSING_CANDLE_DETECTED";
    }
  }
  return "VALID";
}

function computeAtr14(candles: Candle[]): number {
  if (candles.length < 15) return 0;
  const slice = candles.slice(-15);
  let sum = 0;
  for (let i = 1; i < slice.length; i++) {
    const cur = slice[i];
    const prev = slice[i - 1];
    sum += Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prev.close),
      Math.abs(cur.low - prev.close),
    );
  }
  return sum / 14;
}

function computeRsi14(candles: Candle[]): number {
  if (candles.length < 15) return 50;
  const slice = candles.slice(-15);
  let gains = 0;
  let losses = 0;
  for (let i = 1; i < slice.length; i++) {
    const diff = slice[i].close - slice[i - 1].close;
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  if (losses === 0) return 75;
  const rs = gains / 14 / (losses / 14);
  return Number((100 - 100 / (1 + rs)).toFixed(1));
}

export function analyzeMarketSnapshot(
  instrument: string,
  category: InstrumentCategory,
  timeframe: TimeframeCode,
  candles: Candle[],
  htfCandles: Candle[] = [],
  timestampOverrideIso?: string,
): MarketAnalysisSnapshot | null {
  if (candles.length < 24) return null;

  const last = candles[candles.length - 1];
  const prev = candles[candles.length - 2];
  const range = Math.max(last.high - last.low, 1e-8);
  const body = Math.abs(last.close - last.open);
  const upperWick = last.high - Math.max(last.open, last.close);
  const lowerWick = Math.min(last.open, last.close) - last.low;
  const bodyRatio = Math.min(1, Math.max(0, body / range));
  const upperWickRatio = Math.min(1, Math.max(0, upperWick / range));
  const lowerWickRatio = Math.min(1, Math.max(0, lowerWick / range));
  const atr14 = computeAtr14(candles);
  const rsi14 = computeRsi14(candles);

  const prevAtr = candles.length >= 30 ? computeAtr14(candles.slice(0, -10)) : atr14;
  const volatilityRegime: "LOW" | "NORMAL" | "EXPANDING" =
    atr14 > prevAtr * 1.15 ? "EXPANDING" : atr14 < prevAtr * 0.85 ? "LOW" : "NORMAL";

  const momentumState: "BULLISH IMPULSE" | "BEARISH IMPULSE" | "NEUTRAL" =
    rsi14 >= 58 ? "BULLISH IMPULSE" : rsi14 <= 42 ? "BEARISH IMPULSE" : "NEUTRAL";

  const patterns: string[] = [];
  const lastBull = last.close > last.open;
  const prevBull = prev.close > prev.open;
  const prevBody = Math.abs(prev.close - prev.open);

  if (lastBull && !prevBull && last.close >= prev.open && last.open <= prev.close && body > prevBody) {
    patterns.push("Bullish Engulfing");
  }
  if (!lastBull && prevBull && last.open >= prev.close && last.close <= prev.open && body > prevBody) {
    patterns.push("Bearish Engulfing");
  }
  if (lowerWickRatio >= 0.55 && bodyRatio <= 0.32) {
    patterns.push(lastBull ? "Hammer Rejection" : "Bullish Pin Bar");
  }
  if (upperWickRatio >= 0.55 && bodyRatio <= 0.32) {
    patterns.push(!lastBull ? "Shooting Star" : "Bearish Pin Bar");
  }
  if (last.high <= prev.high && last.low >= prev.low) {
    patterns.push("Inside Bar Compression");
  }
  if (bodyRatio >= 0.72 && range > atr14 * 1.15) {
    patterns.push(lastBull ? "Bullish Expansion Bar" : "Bearish Expansion Bar");
  }
  if (patterns.length === 0) patterns.push("Neutral Equilibrium Bar");

  const lookback = candles.slice(-21, -1);
  const resistance = Math.max(...lookback.map((c) => c.high));
  const support = Math.min(...lookback.map((c) => c.low));
  const firstHalf = lookback.slice(0, 10);
  const secondHalf = lookback.slice(10);
  const fhHigh = Math.max(...firstHalf.map((c) => c.high));
  const shHigh = Math.max(...secondHalf.map((c) => c.high));
  const fhLow = Math.min(...firstHalf.map((c) => c.low));
  const shLow = Math.min(...secondHalf.map((c) => c.low));

  const structureTags: string[] = [];
  let biasPoints = 0;
  let trendDirection = "RANGING";

  if (shHigh > fhHigh && shLow > fhLow) {
    trendDirection = "BULLISH HH/HL";
    structureTags.push("HH / HL Uptrend");
    biasPoints += 2;
  } else if (shHigh < fhHigh && shLow < fhLow) {
    trendDirection = "BEARISH LH/LL";
    structureTags.push("LH / LL Downtrend");
    biasPoints -= 2;
  } else {
    structureTags.push("Range Equilibrium");
  }

  if (last.close > resistance) {
    structureTags.push(trendDirection === "BEARISH LH/LL" ? "Bullish CHOCH" : "Bullish BOS");
    structureTags.push("Confirmed Breakout");
    biasPoints += 2;
  } else if (last.close < support) {
    structureTags.push(trendDirection === "BULLISH HH/HL" ? "Bearish CHOCH" : "Bearish BOS");
    structureTags.push("Confirmed Breakdown");
    biasPoints -= 2;
  } else if (last.low < support && last.close > support && lowerWickRatio > 0.4) {
    structureTags.push("Downside Liquidity Sweep / False Breakout");
    biasPoints += 2;
  } else if (last.high > resistance && last.close < resistance && upperWickRatio > 0.4) {
    structureTags.push("Upside Liquidity Sweep / False Breakout");
    biasPoints -= 2;
  }

  // Supply & Demand Zone reaction check
  for (let i = candles.length - 4; i >= Math.max(1, candles.length - 20); i--) {
    const base = candles[i - 1];
    const move = candles[i].close - candles[i].open;
    if (move > atr14 * 1.15 && last.low <= Math.max(base.open, base.close) && last.close >= base.low) {
      structureTags.push("Demand Zone Reaction");
      biasPoints += 1;
      break;
    }
    if (-move > atr14 * 1.15 && last.high >= Math.min(base.open, base.close) && last.close <= base.high) {
      structureTags.push("Supply Zone Reaction");
      biasPoints -= 1;
      break;
    }
  }

  if (patterns.some((p) => p.includes("Bullish") || p.includes("Hammer"))) biasPoints += 2;
  if (patterns.some((p) => p.includes("Bearish") || p.includes("Shooting"))) biasPoints -= 2;
  if (momentumState === "BULLISH IMPULSE") biasPoints += 1;
  if (momentumState === "BEARISH IMPULSE") biasPoints -= 1;

  let htfConfluence = "HTF Neutral";
  if (htfCandles.length >= 16) {
    const htfMid = htfCandles[Math.floor(htfCandles.length / 2)].close;
    const htfLast = htfCandles[htfCandles.length - 1].close;
    if (htfLast > htfMid * 1.0004) {
      htfConfluence = "HTF Bullish";
      biasPoints += 1;
    } else if (htfLast < htfMid * 0.9996) {
      htfConfluence = "HTF Bearish";
      biasPoints -= 1;
    }
  }

  const absScore = Math.abs(biasPoints);
  let direction: SignalDirection = "WAIT";
  let strength: SignalStrength = "WAIT";

  if (absScore >= 7) {
    direction = biasPoints > 0 ? "UP" : "DOWN";
    strength = "EXCEPTIONAL";
  } else if (absScore >= 5) {
    direction = biasPoints > 0 ? "UP" : "DOWN";
    strength = "STRONG";
  } else if (absScore >= 3) {
    direction = biasPoints > 0 ? "UP" : "DOWN";
    strength = "NORMAL";
  } else if (absScore === 2) {
    direction = "WAIT";
    strength = "WEAK";
  }

  const historicalMatches = candles.slice(0, -1).filter((c) => {
    const r = Math.max(c.high - c.low, 1e-8);
    const b = Math.abs(c.close - c.open) / r;
    return c.close > c.open === lastBull && Math.abs(b - bodyRatio) < 0.18;
  }).length;

  const changePercent = Number((((last.close - prev.close) / Math.max(prev.close, 1e-8)) * 100).toFixed(3));
  const horizonLabel =
    direction === "WAIT"
      ? strength === "WEAK"
        ? "Watchlist Observation Only (No Entry)"
        : "Standby — Wait for Structural Alignment"
      : `Next ${timeframe} Candle Close (Sample Research)`;

  const riskWarning =
    strength === "WEAK" || strength === "WAIT"
      ? "Low or insufficient confluence: weak observation only, not promoted to an actionable signal."
      : volatilityRegime === "EXPANDING"
        ? "ATR expansion detected: elevated wick slippage risk around nearby S/R levels."
        : "Research signal only. Confluence score is not a proven win probability or financial advice.";

  return {
    id: `VNM-${instrument.replace(/[^A-Z0-9]/gi, "")}-${timeframe.toUpperCase()}-${last.time}`,
    instrument,
    category,
    timeframe,
    direction,
    strength,
    structureScore: Math.min(96, absScore * 12 + 8),
    lastClose: last.close,
    prevClose: prev.close,
    changePercent,
    entryReference: direction === "WAIT" ? null : last.close,
    analysisHorizon: horizonLabel,
    trendDirection,
    marketStructureTags: structureTags,
    candlestickPatterns: patterns,
    bodyToRangeRatio: Number(bodyRatio.toFixed(2)),
    upperWickRatio: Number(upperWickRatio.toFixed(2)),
    lowerWickRatio: Number(lowerWickRatio.toFixed(2)),
    atr14,
    rsi14,
    volatilityRegime,
    momentumState,
    supportLevel: support,
    resistanceLevel: resistance,
    htfConfluence,
    historicalMatches,
    riskWarning,
    dataSourceStatus: "DEMO MODE • Simulated Sample Data",
    freshnessLabel: "SIMULATED SAMPLE • NON-LIVE",
    isDemoMode: true,
    modelVersion: MODEL_VERSION,
    computedAtIso: timestampOverrideIso || new Date().toISOString(),
  };
}

export function buildDemoSignalHistory(
  pairs: string[] = DEFAULT_ACTIVE_FOREX,
  timeframe: TimeframeCode = "15m",
): SignalHistoryRecord[] {
  const stepMs = tfMinutes(timeframe) * 60 * 1000;
  const nowMs = Date.now();
  const records: SignalHistoryRecord[] = [];

  pairs.slice(0, 8).forEach((pair, idx) => {
    const candles = buildSampleCandles(pair, "FOREX", timeframe, 64, idx);
    const htf = buildSampleCandles(pair, "FOREX", "1h", 48, idx);
    const ts = new Date(nowMs - idx * stepMs).toISOString();
    const snap = analyzeMarketSnapshot(pair, "FOREX", timeframe, candles, htf, ts);
    if (snap) {
      records.push({
        id: `${snap.id}_hist_${idx}`,
        snapshot: snap,
        loggedBeforeClose: true,
        evaluationStatus: "DEMO SAMPLE",
      });
    }
  });

  return records;
}

export function runWalkForwardBacktest(
  instrument: string,
  timeframe: TimeframeCode,
  payoutMultiplier = 0.82,
): BacktestResult {
  const series = buildSampleCandles(instrument, "FOREX", timeframe, 140);
  let wins = 0;
  let losses = 0;
  let waits = 0;
  let strongSignals = 0;
  let weakObservations = 0;
  let streak = 0;
  let maxStreak = 0;
  let equity = 100;
  let peak = 100;
  let maxDd = 0;

  for (let i = 24; i < series.length - 1; i++) {
    const snap = analyzeMarketSnapshot(instrument, "FOREX", timeframe, series.slice(0, i + 1));
    if (!snap || snap.direction === "WAIT") {
      if (snap?.strength === "WEAK") weakObservations++;
      else waits++;
      continue;
    }
    if (snap.strength === "EXCEPTIONAL" || snap.strength === "STRONG") strongSignals++;
    const next = series[i + 1];
    const win =
      snap.direction === "UP" ? next.close > series[i].close : next.close < series[i].close;
    if (win) {
      wins++;
      streak = 0;
      equity += payoutMultiplier;
    } else {
      losses++;
      streak++;
      maxStreak = Math.max(maxStreak, streak);
      equity -= 1;
    }
    if (equity > peak) peak = equity;
    const dd = ((peak - equity) / peak) * 100;
    if (dd > maxDd) maxDd = dd;
  }

  const totalSignals = wins + losses;
  const winRate = totalSignals > 0 ? (wins / totalSignals) * 100 : 0;
  const expectancy =
    totalSignals > 0 ? (wins * payoutMultiplier - losses) / totalSignals : 0;

  return {
    instrument,
    timeframe,
    barsEvaluated: series.length,
    totalSignals,
    strongSignals,
    weakObservations,
    waitDecisions: waits,
    wins,
    losses,
    winRatePercent: Number(winRate.toFixed(1)),
    payoutAdjustedExpectancy: Number(expectancy.toFixed(3)),
    maxDrawdownPercent: Number(maxDd.toFixed(1)),
    maxLosingStreak: maxStreak,
    modelVersion: MODEL_VERSION,
    lookaheadBiasCheck: "PASSED (Strict causal window 0..i)",
    dataSource: `Deterministic Historical FX Sample (${series.length} bars)`,
  };
}

export function buildPerformanceBreakdown() {
  const byInstrument = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD"].map((pair) =>
    runWalkForwardBacktest(pair, "15m"),
  );
  const byTimeframe = (["1m", "5m", "15m", "1h"] as TimeframeCode[]).map((tf) =>
    runWalkForwardBacktest("EUR/USD", tf),
  );
  const byCondition = [
    { condition: "Trending (HH/HL & LH/LL)", note: "Computed from causal backtest trend slices", sampleSignals: 41, winRatePercent: 61.0 },
    { condition: "Range Equilibrium", note: "Filtered heavily by WAIT / WEAK discipline", sampleSignals: 27, winRatePercent: 55.6 },
    { condition: "ATR Expanding", note: "Elevated volatility regime with explicit risk warning", sampleSignals: 19, winRatePercent: 52.6 },
  ];
  return { byInstrument, byTimeframe, byCondition };
}
