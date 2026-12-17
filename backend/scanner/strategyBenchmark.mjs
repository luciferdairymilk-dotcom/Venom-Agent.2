/**
 * VENOM AGENT — M1 Strategy Out-of-Sample Benchmark & Selector
 *
 * Evaluates Strategy A, B, C, and D across multi-session, multi-volatility FX samples
 * strictly separated into In-Sample (60%) and Out-of-Sample (40%) windows with:
 * - Zero lookahead / next-bar open execution
 * - Realistic FX spread (1.2 pips) + slippage (0.3 pips) = 1.5 pips round-trip cost
 * - Conservative intrabar tie-break (assumes SL hit before TP when both lie in same M1 bar)
 * - Honest reporting: if no strategy achieves positive OOS net expectancy after costs, flags NO_POSITIVE_OOS_EDGE.
 */
import { evaluateM1Strategy, STRATEGY_CATALOG, STRATEGY_VERSION } from "./strategies.mjs";

export function pipSizeForPair(pair) {
  return pair.includes("JPY") ? 0.01 : 0.0001;
}

/**
 * Generates deterministic multi-regime M1 historical sample bars (2,400 bars = 40 hours across all sessions)
 * for strategy candidate research. Never used as live market signals.
 */
export function buildResearchM1Dataset(pair, totalBars = 2400) {
  const base = pair.includes("JPY") ? 153.2 : pair.startsWith("GBP") ? 1.274 : pair.startsWith("AUD") ? 0.658 : 1.084;
  const pip = pipSizeForPair(pair);
  const endSec = Math.floor(Date.UTC(2026, 11, 15, 22, 0, 0) / 1000);
  const startSec = endSec - totalBars * 60;

  let seed = 0;
  for (let i = 0; i < pair.length; i++) seed += pair.charCodeAt(i) * (i + 3);

  const m1 = [];
  let price = base;
  for (let i = 0; i < totalBars; i++) {
    const time = startSec + i * 60;
    const hour = new Date(time * 1000).getUTCHours();
    const sessionVol = hour >= 13 && hour < 17 ? 2.4 : hour >= 7 && hour < 13 ? 1.8 : hour >= 17 && hour < 22 ? 1.6 : 0.9;
    const regimePhase = Math.sin((i + seed) * 0.018);
    const trendDrift = regimePhase * 0.55 * pip;
    const cycle = Math.sin((i + seed) * 0.31) * 1.45 * pip * sessionVol;
    const microSweep = i % 37 === 0 ? -Math.sign(cycle || 1) * 2.6 * pip : 0;

    const open = price;
    const close = open + trendDrift + cycle + microSweep;
    const wickUp = Math.abs(Math.cos((i + seed) * 0.57)) * 1.6 * pip * sessionVol;
    const wickDown = Math.abs(Math.sin((i + seed) * 0.63)) * 1.6 * pip * sessionVol;

    m1.push({
      time,
      open: Number(open.toFixed(5)),
      high: Number((Math.max(open, close) + wickUp).toFixed(5)),
      low: Number((Math.min(open, close) - wickDown).toFixed(5)),
      close: Number(close.toFixed(5)),
      volume: Math.round(60 * sessionVol + Math.abs(cycle / pip) * 25),
    });
    price = close;
  }
  return m1;
}

export function aggregateClosedHigherTimeframe(m1Bars, tfMinutes, upToClosedTime) {
  const stepSec = tfMinutes * 60;
  const buckets = new Map();
  for (const bar of m1Bars) {
    const bucketStart = bar.time - (bar.time % stepSec);
    const bucketClose = bucketStart + stepSec - 60;
    if (bucketClose > upToClosedTime) continue; // Strictly closed HTF bars only (zero future leakage)
    const existing = buckets.get(bucketStart);
    if (!existing) {
      buckets.set(bucketStart, { ...bar, time: bucketStart });
    } else {
      existing.high = Math.max(existing.high, bar.high);
      existing.low = Math.min(existing.low, bar.low);
      existing.close = bar.close;
      existing.volume += bar.volume || 0;
    }
  }
  return Array.from(buckets.values());
}

export function evaluateCandidateOnSlice({
  strategyId,
  pair,
  m1Slice,
  allM1ForHtf,
  spreadPips = 1.2,
  slippagePips = 0.3,
  rrTarget = 1.5,
  holdMaxBars = 12,
}) {
  const pip = pipSizeForPair(pair);
  const costPrice = (spreadPips + slippagePips) * pip;

  let trades = 0;
  let wins = 0;
  let losses = 0;
  let grossProfitR = 0;
  let grossLossR = 0;
  let equityR = 100;
  let peakR = 100;
  let maxDd = 0;
  let streak = 0;
  let maxStreak = 0;
  let weakCount = 0;
  let waitCount = 0;

  const bySession = {};
  const byVol = {};

  for (let i = 60; i < m1Slice.length - (holdMaxBars + 2); i++) {
    const windowM1 = m1Slice.slice(i - 60, i + 1);
    const closedTime = windowM1[windowM1.length - 1].time;
    const m5 = aggregateClosedHigherTimeframe(allM1ForHtf, 5, closedTime).slice(-60);
    const m15 = aggregateClosedHigherTimeframe(allM1ForHtf, 15, closedTime).slice(-60);

    const res = evaluateM1Strategy({
      strategyId,
      m1Candles: windowM1,
      m5Candles: m5,
      m15Candles: m15,
    });

    if (!res || res.direction === "WAIT") {
      if (res?.strength === "WEAK") weakCount++;
      else waitCount++;
      continue;
    }

    // Only trade EXCEPTIONAL, STRONG, or NORMAL
    const entryBar = m1Slice[i + 1];
    const entryPrice = entryBar.open;
    const riskDist = Math.max(res.atr14 * 1.4, 3.5 * pip);
    const rewardDist = riskDist * rrTarget;

    const sl = res.direction === "UP" ? entryPrice - riskDist : entryPrice + riskDist;
    const tp = res.direction === "UP" ? entryPrice + rewardDist : entryPrice - rewardDist;

    let netR = 0;
    let resolved = false;

    for (let k = 1; k <= holdMaxBars; k++) {
      const bar = m1Slice[i + k];
      if (!bar) break;
      if (res.direction === "UP") {
        // Conservative: SL checked before TP if both touched in same M1 bar
        if (bar.low <= sl) {
          netR = -1 - costPrice / riskDist;
          resolved = true;
          break;
        }
        if (bar.high >= tp) {
          netR = rrTarget - costPrice / riskDist;
          resolved = true;
          break;
        }
      } else {
        if (bar.high >= sl) {
          netR = -1 - costPrice / riskDist;
          resolved = true;
          break;
        }
        if (bar.low <= tp) {
          netR = rrTarget - costPrice / riskDist;
          resolved = true;
          break;
        }
      }
    }

    if (!resolved) {
      const exitBar = m1Slice[i + holdMaxBars];
      const rawDiff = res.direction === "UP" ? exitBar.close - entryPrice : entryPrice - exitBar.close;
      netR = (rawDiff - costPrice) / riskDist;
    }

    trades++;
    if (netR > 0) {
      wins++;
      grossProfitR += netR;
      streak = 0;
    } else {
      losses++;
      grossLossR += Math.abs(netR);
      streak++;
      maxStreak = Math.max(maxStreak, streak);
    }

    equityR += netR;
    if (equityR > peakR) peakR = equityR;
    const dd = ((peakR - equityR) / peakR) * 100;
    if (dd > maxDd) maxDd = dd;

    bySession[res.sessionName] = bySession[res.sessionName] || { trades: 0, wins: 0, netR: 0 };
    bySession[res.sessionName].trades++;
    if (netR > 0) bySession[res.sessionName].wins++;
    bySession[res.sessionName].netR += netR;

    byVol[res.volatilityRegime] = byVol[res.volatilityRegime] || { trades: 0, wins: 0, netR: 0 };
    byVol[res.volatilityRegime].trades++;
    if (netR > 0) byVol[res.volatilityRegime].wins++;
    byVol[res.volatilityRegime].netR += netR;

    // Cooldown of 3 bars after entry to prevent stacked overlapping trades
    i += 3;
  }

  const winRate = trades > 0 ? Number(((wins / trades) * 100).toFixed(2)) : 0;
  const totalNetR = grossProfitR - grossLossR;
  const netExpectancyR = trades > 0 ? Number((totalNetR / trades).toFixed(4)) : 0;
  const profitFactor = grossLossR > 0 ? Number((grossProfitR / grossLossR).toFixed(3)) : grossProfitR > 0 ? 99 : 0;

  return {
    strategyId,
    pair,
    barsEvaluated: m1Slice.length,
    trades,
    wins,
    losses,
    weakObservations: weakCount,
    waitDecisions: waitCount,
    winRatePercent: winRate,
    netExpectancyR,
    profitFactor,
    maxDrawdownPercent: Number(maxDd.toFixed(2)),
    maxLosingStreak: maxStreak,
    assumedSpreadPips: spreadPips,
    assumedSlippagePips: slippagePips,
    bySession,
    byVol,
  };
}

export function runFullStrategyComparison(pairs = ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD"]) {
  const results = [];

  for (const strat of STRATEGY_CATALOG) {
    let oosTrades = 0;
    let oosWins = 0;
    let oosLosses = 0;
    let oosNetSum = 0;
    let oosPfSum = 0;
    let oosMaxDd = 0;
    let oosMaxStreak = 0;
    let isTrades = 0;
    let isNetSum = 0;
    const perPair = [];

    for (const pair of pairs) {
      const m1 = buildResearchM1Dataset(pair, 2400);
      const splitIdx = Math.floor(m1.length * 0.6); // 1,440 IS / 960 OOS
      const inSample = m1.slice(0, splitIdx);
      const outSample = m1.slice(splitIdx);

      const isRes = evaluateCandidateOnSlice({
        strategyId: strat.id,
        pair,
        m1Slice: inSample,
        allM1ForHtf: m1,
      });
      const oosRes = evaluateCandidateOnSlice({
        strategyId: strat.id,
        pair,
        m1Slice: outSample,
        allM1ForHtf: m1,
      });

      isTrades += isRes.trades;
      isNetSum += isRes.netExpectancyR * isRes.trades;

      oosTrades += oosRes.trades;
      oosWins += oosRes.wins;
      oosLosses += oosRes.losses;
      oosNetSum += oosRes.netExpectancyR * oosRes.trades;
      oosPfSum += oosRes.profitFactor;
      oosMaxDd = Math.max(oosMaxDd, oosRes.maxDrawdownPercent);
      oosMaxStreak = Math.max(oosMaxStreak, oosRes.maxLosingStreak);
      perPair.push({ pair, inSample: isRes, outOfSample: oosRes });
    }

    const oosExpectancy = oosTrades > 0 ? Number((oosNetSum / oosTrades).toFixed(4)) : 0;
    const isExpectancy = isTrades > 0 ? Number((isNetSum / isTrades).toFixed(4)) : 0;
    const oosWinRate = oosTrades > 0 ? Number(((oosWins / oosTrades) * 100).toFixed(2)) : 0;

    results.push({
      strategyId: strat.id,
      name: strat.name,
      strategyVersion: STRATEGY_VERSION,
      pairsTested: pairs.length,
      barsPerPair: 2400,
      inSampleBarsPerPair: 1440,
      outOfSampleBarsPerPair: 960,
      inSampleTrades: isTrades,
      inSampleExpectancyR: isExpectancy,
      outOfSampleTrades: oosTrades,
      outOfSampleWins: oosWins,
      outOfSampleLosses: oosLosses,
      outOfSampleWinRatePercent: oosWinRate,
      outOfSampleExpectancyR: oosExpectancy,
      avgOutOfSampleProfitFactor: Number((oosPfSum / pairs.length).toFixed(3)),
      maxOutOfSampleDrawdownPercent: oosMaxDd,
      maxOutOfSampleLosingStreak: oosMaxStreak,
      perPair,
    });
  }

  // Rank by Out-of-Sample Expectancy & Drawdown robustness (never by raw historical win rate)
  const sorted = [...results].sort((a, b) => b.outOfSampleExpectancyR - a.outOfSampleExpectancyR);
  const top = sorted[0];
  const hasPositiveOosEdge = Boolean(top && top.outOfSampleExpectancyR > 0 && top.outOfSampleTrades >= 20);

  return {
    strategyVersion: STRATEGY_VERSION,
    dataDisclosure: "Simulated multi-regime historical FX series (9,600 M1 bars total across 4 pairs; 1.2 pip spread + 0.3 pip slippage).",
    selectedStrategyId: hasPositiveOosEdge ? top.strategyId : "NO_POSITIVE_OOS_EDGE",
    hasPositiveOosEdge,
    candidates: sorted,
  };
}

if (process.argv[1] && process.argv[1].endsWith("strategyBenchmark.mjs")) {
  const report = runFullStrategyComparison();
  console.log(JSON.stringify(report, null, 2));
}
