/**
 * VENOM AGENT — M1 Strategy Research & Evaluation Engine
 *
 * Implements 4 distinct M1 strategy families with strict M5/M15 higher-timeframe confirmation:
 *   A. M1_TREND_PULLBACK  (EMA20/EMA50 + dynamic pullback + momentum recovery)
 *   B. M1_LIQUIDITY_SWEEP (Swing high/low sweep + rejection close confirmation)
 *   C. M1_BREAKOUT_RETEST (Consolidation breakout + S/R retest + failed-breakout rejection)
 *   D. M1_STRUCTURE_PA    (HH/HL, LH/LL, BOS/CHOCH, S/R, Supply/Demand, ATR regime)
 *
 * All calculations use strictly closed trailing bars [0..i] (zero lookahead / zero repainting).
 */

export const STRATEGY_VERSION = "VNM-M1-STRAT-3.0.0";

export const STRATEGY_CATALOG = [
  { id: "M1_TREND_PULLBACK", name: "A. EMA Trend Pullback", family: "Trend Pullback" },
  { id: "M1_LIQUIDITY_SWEEP", name: "B. Liquidity Sweep & Reversal", family: "Liquidity Sweep" },
  { id: "M1_BREAKOUT_RETEST", name: "C. Breakout & Retest", family: "Breakout & Retest" },
  { id: "M1_STRUCTURE_PA", name: "D. Market Structure & Price Action", family: "Market Structure" },
];

export function computeEmaSeries(values, period) {
  if (!Array.isArray(values) || values.length === 0) return [];
  const k = 2 / (period + 1);
  const out = new Array(values.length);
  out[0] = values[0];
  for (let i = 1; i < values.length; i++) {
    out[i] = values[i] * k + out[i - 1] * (1 - k);
  }
  return out;
}

export function computeAtr14(candles) {
  if (!Array.isArray(candles) || candles.length < 15) return 0;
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

export function computeRsi14(candles) {
  if (!Array.isArray(candles) || candles.length < 15) return 50;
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

export function detectTradingSession(unixSeconds) {
  const hour = new Date(unixSeconds * 1000).getUTCHours();
  if (hour >= 13 && hour < 17) return "LONDON_NY_OVERLAP";
  if (hour >= 7 && hour < 13) return "LONDON";
  if (hour >= 17 && hour < 22) return "NEW_YORK";
  return "ASIAN";
}

export function evaluateHigherTimeframeBias(candles) {
  if (!Array.isArray(candles) || candles.length < 24) {
    return { bias: "UNAVAILABLE", ema20: null, ema50: null, structure: "INSUFFICIENT_BARS" };
  }
  const closes = candles.map((c) => c.close);
  const ema20Arr = computeEmaSeries(closes, 20);
  const ema50Arr = computeEmaSeries(closes, Math.min(50, closes.length));
  const ema20 = ema20Arr[ema20Arr.length - 1];
  const ema50 = ema50Arr[ema50Arr.length - 1];
  const last = candles[candles.length - 1];
  const prevSwing = candles.slice(-10, -2);
  const half1 = prevSwing.slice(0, 4);
  const half2 = prevSwing.slice(4);
  const hh = Math.max(...half2.map((c) => c.high)) > Math.max(...half1.map((c) => c.high));
  const hl = Math.min(...half2.map((c) => c.low)) > Math.min(...half1.map((c) => c.low));
  const lh = Math.max(...half2.map((c) => c.high)) < Math.max(...half1.map((c) => c.high));
  const ll = Math.min(...half2.map((c) => c.low)) < Math.min(...half1.map((c) => c.low));

  let bias = "NEUTRAL";
  let structure = "RANGE";
  if (ema20 > ema50 && last.close > ema20 && (hh || hl)) {
    bias = "BULLISH";
    structure = "HH_HL";
  } else if (ema20 < ema50 && last.close < ema20 && (lh || ll)) {
    bias = "BEARISH";
    structure = "LH_LL";
  } else if (last.close > ema20 && ema20 >= ema50) {
    bias = "BULLISH";
    structure = "EMA_ALIGNED_UP";
  } else if (last.close < ema20 && ema20 <= ema50) {
    bias = "BEARISH";
    structure = "EMA_ALIGNED_DOWN";
  }

  return { bias, ema20, ema50, structure };
}

function classifyScore(absScore, hasHtfConflict, rawDirection) {
  if (rawDirection === "WAIT" || absScore <= 1) {
    return { direction: "WAIT", strength: "WAIT" };
  }
  if (hasHtfConflict) {
    // Never allow conflicting higher-timeframe bias to emit STRONG/EXCEPTIONAL
    return { direction: "WAIT", strength: "WEAK" };
  }
  if (absScore >= 8) return { direction: rawDirection, strength: "EXCEPTIONAL" };
  if (absScore >= 6) return { direction: rawDirection, strength: "STRONG" };
  if (absScore >= 4) return { direction: rawDirection, strength: "NORMAL" };
  if (absScore >= 2) return { direction: "WAIT", strength: "WEAK" };
  return { direction: "WAIT", strength: "WAIT" };
}

function candleGeometry(c) {
  const range = Math.max(c.high - c.low, 1e-8);
  const body = Math.abs(c.close - c.open);
  const upperWick = c.high - Math.max(c.open, c.close);
  const lowerWick = Math.min(c.open, c.close) - c.low;
  return {
    range,
    body,
    bullish: c.close > c.open,
    bearish: c.close < c.open,
    bodyRatio: Number((body / range).toFixed(3)),
    upperWickRatio: Number((upperWick / range).toFixed(3)),
    lowerWickRatio: Number((lowerWick / range).toFixed(3)),
  };
}

/**
 * Evaluates a specific M1 strategy candidate with mandatory M5 & M15 context.
 */
export function evaluateM1Strategy({
  strategyId = "M1_STRUCTURE_PA",
  m1Candles,
  m5Candles = [],
  m15Candles = [],
}) {
  if (!Array.isArray(m1Candles) || m1Candles.length < 55) {
    return null;
  }

  const last = m1Candles[m1Candles.length - 1];
  const prev = m1Candles[m1Candles.length - 2];
  const prev2 = m1Candles[m1Candles.length - 3];
  const gLast = candleGeometry(last);
  const gPrev = candleGeometry(prev);

  const closes = m1Candles.map((c) => c.close);
  const ema20Arr = computeEmaSeries(closes, 20);
  const ema50Arr = computeEmaSeries(closes, 50);
  const ema20 = ema20Arr[ema20Arr.length - 1];
  const ema50 = ema50Arr[ema50Arr.length - 1];
  const prevEma20 = ema20Arr[ema20Arr.length - 2];

  const atr14 = computeAtr14(m1Candles);
  const prevAtr14 = computeAtr14(m1Candles.slice(0, -10));
  const volatilityRegime =
    atr14 > prevAtr14 * 1.15 ? "EXPANDING" : atr14 < prevAtr14 * 0.85 ? "LOW" : "NORMAL";

  const rsi14 = computeRsi14(m1Candles);
  const prevRsi14 = computeRsi14(m1Candles.slice(0, -1));
  const rsiSlope = Number((rsi14 - prevRsi14).toFixed(1));
  const momentumState =
    rsi14 >= 56 && rsiSlope > 0
      ? "BULLISH_RECOVERY"
      : rsi14 <= 44 && rsiSlope < 0
        ? "BEARISH_RECOVERY"
        : rsi14 > 55
          ? "BULLISH_IMPULSE"
          : rsi14 < 45
            ? "BEARISH_IMPULSE"
            : "NEUTRAL";

  const m5 = evaluateHigherTimeframeBias(m5Candles);
  const m15 = evaluateHigherTimeframeBias(m15Candles);
  const sessionName = detectTradingSession(last.time);

  const lookback = m1Candles.slice(-21, -1);
  const resistanceLevel = Math.max(...lookback.map((c) => c.high));
  const supportLevel = Math.min(...lookback.map((c) => c.low));

  const candlestickPatterns = [];
  if (gLast.bullish && gPrev.bearish && last.close >= prev.open && last.open <= prev.close && gLast.body > gPrev.body) {
    candlestickPatterns.push("Bullish Engulfing");
  }
  if (gLast.bearish && gPrev.bullish && last.open >= prev.close && last.close <= prev.open && gLast.body > gPrev.body) {
    candlestickPatterns.push("Bearish Engulfing");
  }
  if (gLast.lowerWickRatio >= 0.48 && gLast.bodyRatio <= 0.36) {
    candlestickPatterns.push(gLast.bullish ? "Hammer Rejection" : "Bullish Pin Bar");
  }
  if (gLast.upperWickRatio >= 0.48 && gLast.bodyRatio <= 0.36) {
    candlestickPatterns.push(gLast.bearish ? "Shooting Star" : "Bearish Pin Bar");
  }
  if (gLast.bodyRatio >= 0.65 && gLast.range >= atr14 * 0.9) {
    candlestickPatterns.push(gLast.bullish ? "Bullish Confirmation Close" : "Bearish Confirmation Close");
  }
  if (candlestickPatterns.length === 0) candlestickPatterns.push("Standard Candle Close");

  const evidence = [];
  let rawDirection = "WAIT";
  let score = 0;
  let trendDirection = ema20 > ema50 ? "BULLISH_EMA20_50" : ema20 < ema50 ? "BEARISH_EMA20_50" : "FLAT";
  let marketStructure = "RANGE";

  if (strategyId === "M1_TREND_PULLBACK") {
    const bullTrend = ema20 > ema50 && ema20 > prevEma20;
    const bearTrend = ema20 < ema50 && ema20 < prevEma20;
    const bullPullback = (last.low <= ema20 * 1.0002 || prev.low <= ema20 * 1.0002) && last.close > ema50;
    const bearPullback = (last.high >= ema20 * 0.9998 || prev.high >= ema20 * 0.9998) && last.close < ema50;

    if (bullTrend && bullPullback && gLast.bullish && last.close > ema20) {
      rawDirection = "UP";
      score += 4;
      marketStructure = "EMA_PULLBACK_CONTINUATION";
      evidence.push("EMA20 > EMA50 aligned", "Dynamic pullback to EMA20 held above EMA50", "Bullish close confirmation");
      if (rsiSlope > 0 && rsi14 >= 45 && rsi14 <= 68) {
        score += 2;
        evidence.push(`Momentum recovery RSI(14)=${rsi14} (+${rsiSlope})`);
      }
      if (candlestickPatterns.some((p) => p.includes("Bullish") || p.includes("Hammer"))) {
        score += 1;
      }
    } else if (bearTrend && bearPullback && gLast.bearish && last.close < ema20) {
      rawDirection = "DOWN";
      score += 4;
      marketStructure = "EMA_PULLBACK_CONTINUATION";
      evidence.push("EMA20 < EMA50 aligned", "Dynamic pullback to EMA20 held below EMA50", "Bearish close confirmation");
      if (rsiSlope < 0 && rsi14 <= 55 && rsi14 >= 32) {
        score += 2;
        evidence.push(`Momentum recovery RSI(14)=${rsi14} (${rsiSlope})`);
      }
      if (candlestickPatterns.some((p) => p.includes("Bearish") || p.includes("Shooting"))) {
        score += 1;
      }
    } else {
      evidence.push("No aligned EMA20/EMA50 pullback trigger on closed M1 bar");
    }
  } else if (strategyId === "M1_LIQUIDITY_SWEEP") {
    const swingHigh = Math.max(...m1Candles.slice(-17, -1).map((c) => c.high));
    const swingLow = Math.min(...m1Candles.slice(-17, -1).map((c) => c.low));
    const downSweep = (last.low < swingLow && last.close > swingLow && gLast.lowerWickRatio >= 0.42) ||
      (prev.low < swingLow && prev.close > swingLow && gLast.bullish && last.close > prev.high);
    const upSweep = (last.high > swingHigh && last.close < swingHigh && gLast.upperWickRatio >= 0.42) ||
      (prev.high > swingHigh && prev.close < swingHigh && gLast.bearish && last.close < prev.low);

    if (downSweep && !upSweep) {
      rawDirection = "UP";
      score += 5;
      marketStructure = "DOWNSIDE_LIQUIDITY_SWEEP";
      evidence.push("Swing low swept and reclaimed on M1 close", `Rejection wick ${(gLast.lowerWickRatio * 100).toFixed(0)}%`);
      if (gLast.bullish) {
        score += 1;
        evidence.push("Confirmed bullish close after sweep");
      }
    } else if (upSweep && !downSweep) {
      rawDirection = "DOWN";
      score += 5;
      marketStructure = "UPSIDE_LIQUIDITY_SWEEP";
      evidence.push("Swing high swept and rejected on M1 close", `Rejection wick ${(gLast.upperWickRatio * 100).toFixed(0)}%`);
      if (gLast.bearish) {
        score += 1;
        evidence.push("Confirmed bearish close after sweep");
      }
    } else {
      evidence.push("No confirmed swing sweep + rejection close");
    }
  } else if (strategyId === "M1_BREAKOUT_RETEST") {
    const box = m1Candles.slice(-15, -3);
    const boxHigh = Math.max(...box.map((c) => c.high));
    const boxLow = Math.min(...box.map((c) => c.low));
    const boxRange = boxHigh - boxLow;
    const compressed = atr14 > 0 && boxRange <= atr14 * 4.5;
    const hasVolume = m1Candles.slice(-10).some((c) => (c.volume || 0) > 0);
    const avgVol = hasVolume ? m1Candles.slice(-15, -2).reduce((s, c) => s + (c.volume || 0), 0) / 13 : 0;

    // Breakout at prev2 or prev, retest at prev, continuation close at last
    const bullBreakRetest =
      compressed &&
      prev2.close > boxHigh &&
      prev.low <= boxHigh * 1.0003 &&
      prev.close >= boxHigh * 0.9998 &&
      gLast.bullish &&
      last.close > prev.high;
    const bearBreakRetest =
      compressed &&
      prev2.close < boxLow &&
      prev.high >= boxLow * 0.9997 &&
      prev.close <= boxLow * 1.0002 &&
      gLast.bearish &&
      last.close < prev.low;

    if (bullBreakRetest) {
      rawDirection = "UP";
      score += 5;
      marketStructure = "BREAKOUT_AND_RETEST_UP";
      evidence.push("Box breakout above prior resistance", "Retest held above broken ceiling", "Continuation close confirmed");
      if (hasVolume && (prev2.volume || 0) > avgVol * 1.15) {
        score += 1;
        evidence.push("Tick volume expansion on breakout bar");
      } else if (!hasVolume) {
        evidence.push("Tick volume unavailable from provider (price-only confirmation)");
      }
    } else if (bearBreakRetest) {
      rawDirection = "DOWN";
      score += 5;
      marketStructure = "BREAKOUT_AND_RETEST_DOWN";
      evidence.push("Box breakdown below prior support", "Retest rejected below broken floor", "Continuation close confirmed");
      if (hasVolume && (prev2.volume || 0) > avgVol * 1.15) {
        score += 1;
        evidence.push("Tick volume expansion on breakdown bar");
      } else if (!hasVolume) {
        evidence.push("Tick volume unavailable from provider (price-only confirmation)");
      }
    } else {
      evidence.push("No confirmed range breakout + retest continuation");
    }
  } else {
    // D. M1_STRUCTURE_PA (Market Structure & Price Action)
    const firstHalf = lookback.slice(0, 10);
    const secondHalf = lookback.slice(10);
    const fhHigh = Math.max(...firstHalf.map((c) => c.high));
    const shHigh = Math.max(...secondHalf.map((c) => c.high));
    const fhLow = Math.min(...firstHalf.map((c) => c.low));
    const shLow = Math.min(...secondHalf.map((c) => c.low));

    let signedPoints = 0;
    if (shHigh > fhHigh && shLow > fhLow) {
      trendDirection = "BULLISH_HH_HL";
      marketStructure = "HH_HL_UPTREND";
      signedPoints += 2;
      evidence.push("HH / HL bullish structure");
    } else if (shHigh < fhHigh && shLow < fhLow) {
      trendDirection = "BEARISH_LH_LL";
      marketStructure = "LH_LL_DOWNTREND";
      signedPoints -= 2;
      evidence.push("LH / LL bearish structure");
    }

    if (last.close > resistanceLevel) {
      marketStructure = trendDirection === "BEARISH_LH_LL" ? "BULLISH_CHOCH" : "BULLISH_BOS";
      signedPoints += 2;
      evidence.push(`${marketStructure} close above resistance`);
    } else if (last.close < supportLevel) {
      marketStructure = trendDirection === "BULLISH_HH_HL" ? "BEARISH_CHOCH" : "BEARISH_BOS";
      signedPoints -= 2;
      evidence.push(`${marketStructure} close below support`);
    }

    if (candlestickPatterns.some((p) => p.includes("Bullish") || p.includes("Hammer"))) {
      signedPoints += 2;
      evidence.push(`Candle pattern: ${candlestickPatterns[0]}`);
    } else if (candlestickPatterns.some((p) => p.includes("Bearish") || p.includes("Shooting"))) {
      signedPoints -= 2;
      evidence.push(`Candle pattern: ${candlestickPatterns[0]}`);
    }

    if (momentumState.startsWith("BULLISH")) signedPoints += 1;
    if (momentumState.startsWith("BEARISH")) signedPoints -= 1;

    rawDirection = signedPoints >= 2 ? "UP" : signedPoints <= -2 ? "DOWN" : "WAIT";
    score = Math.abs(signedPoints);
  }

  // Mandatory Higher-Timeframe (M5 + M15) Confirmation & Conflict Guard
  let htfConflict = false;
  let htfAlignmentLabel = `M5:${m5.bias} | M15:${m15.bias}`;

  if (rawDirection === "UP") {
    const m5Bear = m5.bias === "BEARISH";
    const m15Bear = m15.bias === "BEARISH";
    if ((m5Bear && m15Bear) || (m15Bear && m5.bias === "NEUTRAL")) {
      htfConflict = true;
      evidence.push(`HTF conflict blocked UP entry (${htfAlignmentLabel})`);
    } else {
      if (m5.bias === "BULLISH") {
        score += 1;
        evidence.push("M5 bullish trend confirmed");
      }
      if (m15.bias === "BULLISH") {
        score += 1;
        evidence.push("M15 bullish trend confirmed");
      }
    }
  } else if (rawDirection === "DOWN") {
    const m5Bull = m5.bias === "BULLISH";
    const m15Bull = m15.bias === "BULLISH";
    if ((m5Bull && m15Bull) || (m15Bull && m5.bias === "NEUTRAL")) {
      htfConflict = true;
      evidence.push(`HTF conflict blocked DOWN entry (${htfAlignmentLabel})`);
    } else {
      if (m5.bias === "BEARISH") {
        score += 1;
        evidence.push("M5 bearish trend confirmed");
      }
      if (m15.bias === "BEARISH") {
        score += 1;
        evidence.push("M15 bearish trend confirmed");
      }
    }
  }

  // Volatility extreme guard: avoid LOW dead-market compression unless score is exceptional
  if (volatilityRegime === "LOW" && score > 0) {
    score = Math.max(1, score - 1);
    evidence.push("Low ATR volatility penalty applied");
  }

  const { direction, strength } = classifyScore(score, htfConflict, rawDirection);

  // Supply / Demand Zones & False Breakout Check
  const resCandles = lookback.filter((c) => c.high >= resistanceLevel * 0.9996);
  const supCandles = lookback.filter((c) => c.low <= supportLevel * 1.0004);
  const supplyZone = {
    low: Number(Math.min(...resCandles.map((c) => Math.min(c.open, c.close))).toFixed(6)),
    high: Number(resistanceLevel.toFixed(6)),
  };
  const demandZone = {
    low: Number(supportLevel.toFixed(6)),
    high: Number(Math.max(...supCandles.map((c) => Math.max(c.open, c.close))).toFixed(6)),
  };

  const falseBreakoutUp = last.high > resistanceLevel && last.close < resistanceLevel && gLast.upperWickRatio >= 0.35;
  const falseBreakoutDown = last.low < supportLevel && last.close > supportLevel && gLast.lowerWickRatio >= 0.35;
  const falseBreakoutDetected = falseBreakoutUp ? "FALSE_BREAKOUT_UP" : falseBreakoutDown ? "FALSE_BREAKOUT_DOWN" : "NONE";

  const spreadFilterStatus =
    atr14 > 0 && atr14 >= last.close * 0.00004 ? "ADEQUATE_RANGE" : "TIGHT_LOW_ATR";

  const invalidationConditions = [];
  if (direction === "UP") {
    invalidationConditions.push(
      `Invalidated if M1 closes below support ${supportLevel.toFixed(5)}`,
      "Invalidated if M5 or M15 bias flips BEARISH",
      "Expired automatically after the current M1 analysis horizon",
    );
  } else if (direction === "DOWN") {
    invalidationConditions.push(
      `Invalidated if M1 closes above resistance ${resistanceLevel.toFixed(5)}`,
      "Invalidated if M5 or M15 bias flips BULLISH",
      "Expired automatically after the current M1 analysis horizon",
    );
  } else {
    invalidationConditions.push("No active setup: remain in WAIT until M1 structure aligns with M5/M15.");
  }

  // Historical pattern similarity across trailing M1 bars
  const historicalMatches = m1Candles.slice(0, -1).filter((c) => {
    const g = candleGeometry(c);
    return g.bullish === gLast.bullish && Math.abs(g.bodyRatio - gLast.bodyRatio) < 0.16;
  }).length;

  return {
    strategyId,
    strategyVersion: STRATEGY_VERSION,
    direction,
    strength,
    evidenceScore: score,
    htfConflict,
    htfM5Bias: m5.bias,
    htfM15Bias: m15.bias,
    htfConfirmationSummary: htfAlignmentLabel,
    trendDirection,
    marketStructure,
    candlestickPatterns,
    momentumState,
    rsi14,
    atr14,
    volatilityRegime,
    sessionName,
    supportLevel,
    resistanceLevel,
    supplyZone,
    demandZone,
    falseBreakoutDetected,
    spreadFilterStatus,
    invalidationConditions,
    ema20: Number(ema20.toFixed(6)),
    ema50: Number(ema50.toFixed(6)),
    bodyToRangeRatio: gLast.bodyRatio,
    upperWickRatio: gLast.upperWickRatio,
    lowerWickRatio: gLast.lowerWickRatio,
    historicalMatches,
    evidence,
  };
}
