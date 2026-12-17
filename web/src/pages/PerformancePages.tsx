import React, { useMemo, useState } from "react";
import { Play, ShieldCheck } from "lucide-react";
import { useVenom } from "../context/VenomContext";
import {
  buildPerformanceBreakdown,
  FOREX_WATCHLIST,
  runWalkForwardBacktest,
} from "../lib/quantEngine";
import type { BacktestResult, TimeframeCode } from "../types/venom";

export const PerformanceCenterPage: React.FC = () => {
  const { reports } = useVenom();
  const breakdown = useMemo(() => buildPerformanceBreakdown(), []);

  return (
    <div className="venom-container page-section">
      <div>
        <div className="eyebrow">TRANSPARENT PROOF &amp; ATTRIBUTION</div>
        <h1 className="section-title">Performance Center</h1>
        <p className="lead">
          Historical backtests, forward paper trading, and independently verified live results are
          strictly separated. Confidence scores are never presented as proven win probabilities.
        </p>
      </div>

      {/* Separated Reporting Tracks */}
      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        {reports.map((rep) => (
          <div key={rep.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <span className="pill pill-blue">{rep.track}</span>
              <span className="mono" style={{ fontSize: "0.76rem", color: "var(--text-secondary)" }}>
                {rep.modelVersion}
              </span>
            </div>
            <h3 style={{ margin: "10px 0 10px", fontFamily: "var(--font-display)" }}>{rep.reportingPeriod}</h3>
            {rep.sampleSize === 0 ? (
              <div className="banner banner-warn">
                <div>
                  <strong style={{ color: "var(--amber)" }}>Insufficient Sample Size (0 Verified Trades)</strong>
                  <div style={{ color: "var(--text-secondary)", fontSize: "0.86rem", marginTop: "4px" }}>
                    VENOM AGENT displays an honest empty state until authorized backend feeds and
                    cloud settlement workers record verified outcomes.
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid-4" style={{ gap: "10px" }}>
                <div className="metric-box">
                  <div className="eyebrow">Total / W-L</div>
                  <div className="mono" style={{ fontSize: "1.08rem", fontWeight: 700, marginTop: "3px" }}>
                    {rep.totalSignals} ({rep.winsCount}W / {rep.lossesCount}L)
                  </div>
                </div>
                <div className="metric-box">
                  <div className="eyebrow">Strong vs Weak</div>
                  <div className="mono" style={{ fontSize: "1.08rem", fontWeight: 700, marginTop: "3px" }}>
                    {rep.strongCount} Strong / {rep.weakCount} Weak
                  </div>
                </div>
                <div className="metric-box">
                  <div className="eyebrow">Win Rate &amp; Expectancy</div>
                  <div className="mono" style={{ fontSize: "1.08rem", fontWeight: 700, color: "var(--venom-emerald)", marginTop: "3px" }}>
                    {rep.winRatePercent}% • {rep.payoutAdjustedExpectancy}R
                  </div>
                </div>
                <div className="metric-box">
                  <div className="eyebrow">Max Drawdown / Streak</div>
                  <div className="mono" style={{ fontSize: "1.08rem", fontWeight: 700, marginTop: "3px" }}>
                    {rep.maxDrawdownPercent}% (Streak {rep.maxLosingStreak})
                  </div>
                </div>
              </div>
            )}
            <div style={{ marginTop: "12px", color: "var(--text-secondary)", fontSize: "0.84rem", lineHeight: 1.55 }}>
              <div><strong>Data Source:</strong> {rep.dataSource}</div>
              <div><strong>Methodology:</strong> {rep.methodology}</div>
              <div><strong>Outcome Rules:</strong> {rep.outcomeRules}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Multi-Dimensional Attribution (Historical Sample) */}
      <div className="grid-2">
        <div className="card">
          <div className="eyebrow">BY INSTRUMENT (CAUSAL SAMPLE)</div>
          <h3 style={{ margin: "6px 0 10px", fontFamily: "var(--font-display)" }}>Instrument Attribution</h3>
          <div className="table-wrap">
            <table className="venom-table">
              <thead>
                <tr>
                  <th>Pair</th>
                  <th>Signals</th>
                  <th>Strong / Weak</th>
                  <th>Win Rate</th>
                  <th>Expectancy</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.byInstrument.map((r) => (
                  <tr key={r.instrument}>
                    <td className="mono" style={{ fontWeight: 700 }}>{r.instrument}</td>
                    <td className="mono">{r.totalSignals}</td>
                    <td className="mono">{r.strongSignals} / {r.weakObservations}</td>
                    <td className="mono" style={{ color: "var(--venom-emerald)" }}>{r.winRatePercent}%</td>
                    <td className="mono">{r.payoutAdjustedExpectancy}R</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="eyebrow">BY TIMEFRAME (EUR/USD SAMPLE)</div>
          <h3 style={{ margin: "6px 0 10px", fontFamily: "var(--font-display)" }}>Timeframe Attribution</h3>
          <div className="table-wrap">
            <table className="venom-table">
              <thead>
                <tr>
                  <th>Timeframe</th>
                  <th>Signals</th>
                  <th>WAIT</th>
                  <th>Win Rate</th>
                  <th>Max DD</th>
                </tr>
              </thead>
              <tbody>
                {breakdown.byTimeframe.map((r) => (
                  <tr key={r.timeframe}>
                    <td className="mono" style={{ fontWeight: 700 }}>{r.timeframe}</td>
                    <td className="mono">{r.totalSignals}</td>
                    <td className="mono">{r.waitDecisions}</td>
                    <td className="mono" style={{ color: "var(--venom-emerald)" }}>{r.winRatePercent}%</td>
                    <td className="mono">{r.maxDrawdownPercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="eyebrow">BY MARKET CONDITION (SAMPLE)</div>
        <h3 style={{ margin: "6px 0 10px", fontFamily: "var(--font-display)" }}>Regime Condition Breakdown</h3>
        <div className="grid-3">
          {breakdown.byCondition.map((c) => (
            <div key={c.condition} className="metric-box">
              <div style={{ fontWeight: 700, fontSize: "0.9rem" }}>{c.condition}</div>
              <div className="mono" style={{ color: "var(--electric-blue-light)", fontSize: "0.95rem", marginTop: "4px" }}>
                {c.sampleSignals} signals • {c.winRatePercent}%
              </div>
              <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: "4px" }}>{c.note}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const BacktestingLabPage: React.FC = () => {
  const [pair, setPair] = useState(FOREX_WATCHLIST[0]);
  const [timeframe, setTimeframe] = useState<TimeframeCode>("15m");
  const [result, setResult] = useState<BacktestResult>(() => runWalkForwardBacktest(FOREX_WATCHLIST[0], "15m"));

  return (
    <div className="venom-container page-section">
      <div>
        <div className="eyebrow">CAUSAL QUANT LAB</div>
        <h1 className="section-title">Walk-Forward Backtesting Lab</h1>
        <p className="lead">
          Evaluates historical price-action samples strictly causally (candles[0..i] -&gt; close[i+1])
          to eliminate lookahead bias.
        </p>
      </div>

      <div className="card card-accent" style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
        <select className="field" style={{ width: "auto", minWidth: "180px" }} value={pair} onChange={(e) => setPair(e.target.value)}>
          {FOREX_WATCHLIST.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        {(["1m", "5m", "15m", "1h"] as TimeframeCode[]).map((tf) => (
          <button
            key={tf}
            type="button"
            className={`btn ${timeframe === tf ? "btn-emerald" : "btn-outline"}`}
            onClick={() => setTimeframe(tf)}
          >
            {tf}
          </button>
        ))}
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setResult(runWalkForwardBacktest(pair, timeframe))}
        >
          <Play size={16} /> Run Walk-Forward Backtest
        </button>
      </div>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "14px" }}>
          <strong style={{ fontSize: "1.15rem" }}>{result.instrument} • {result.timeframe}</strong>
          <span className="pill pill-emerald"><ShieldCheck size={14} /> {result.lookaheadBiasCheck}</span>
        </div>
        <div className="grid-4">
          <div className="metric-box">
            <div className="eyebrow">Actionable (W/L)</div>
            <div className="mono" style={{ fontSize: "1.12rem", fontWeight: 700, marginTop: "3px" }}>
              {result.totalSignals} ({result.wins}W/{result.losses}L)
            </div>
          </div>
          <div className="metric-box">
            <div className="eyebrow">Strong / Weak / WAIT</div>
            <div className="mono" style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--amber)", marginTop: "3px" }}>
              {result.strongSignals}S / {result.weakObservations}W / {result.waitDecisions}
            </div>
          </div>
          <div className="metric-box">
            <div className="eyebrow">Win Rate</div>
            <div className="mono" style={{ fontSize: "1.12rem", fontWeight: 700, color: "var(--venom-emerald)", marginTop: "3px" }}>
              {result.winRatePercent}%
            </div>
          </div>
          <div className="metric-box">
            <div className="eyebrow">Payout Expectancy</div>
            <div className="mono" style={{ fontSize: "1.12rem", fontWeight: 700, marginTop: "3px" }}>
              {result.payoutAdjustedExpectancy}R
            </div>
          </div>
        </div>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.84rem", marginTop: "14px", marginBottom: 0 }}>
          Max Drawdown: {result.maxDrawdownPercent}% • Max Losing Streak: {result.maxLosingStreak} • Source: {result.dataSource}
        </p>
      </div>
    </div>
  );
};
