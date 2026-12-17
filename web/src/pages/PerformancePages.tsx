import React, { useState } from "react";
import { Play, ShieldCheck } from "lucide-react";
import { useVenom } from "../context/VenomContext";
import { FOREX_WATCHLIST, runWalkForwardBacktest } from "../lib/quantEngine";
import type { BacktestResult, TimeframeCode } from "../types/venom";

export const PerformanceCenterPage: React.FC = () => {
  const { reports } = useVenom();
  return (
    <div className="venom-container page-section">
      <div>
        <div className="eyebrow">TRANSPARENT PROOF</div>
        <h1 className="section-title">Performance Center</h1>
        <p className="lead">
          Historical backtests, forward paper trading, and independently verified live results are
          strictly separated. Zero fabricated customer reviews or synthetic accuracy claims.
        </p>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        {reports.map((rep) => (
          <div key={rep.id} className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <span className="pill pill-blue">{rep.track}</span>
              <span className="mono" style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                {rep.modelVersion}
              </span>
            </div>
            <h3 style={{ margin: "12px 0 10px", fontFamily: "var(--font-display)" }}>{rep.reportingPeriod}</h3>
            {rep.sampleSize === 0 ? (
              <div className="banner banner-warn">
                <div>
                  <strong style={{ color: "var(--amber)" }}>Insufficient Sample Size (0 Verified Trades)</strong>
                  <div style={{ color: "var(--text-secondary)", fontSize: "0.88rem", marginTop: "4px" }}>
                    VENOM AGENT displays an honest empty state until authorized live or paper trades
                    complete settlement.
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid-4">
                <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
                  <div className="eyebrow">Sample Size</div>
                  <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 700 }}>{rep.sampleSize}</div>
                </div>
                <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
                  <div className="eyebrow">Win Rate</div>
                  <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 700, color: "var(--venom-emerald)" }}>
                    {rep.winRatePercent}%
                  </div>
                </div>
                <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
                  <div className="eyebrow">Payout Expectancy</div>
                  <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 700 }}>
                    {rep.payoutAdjustedExpectancy}R
                  </div>
                </div>
                <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
                  <div className="eyebrow">Max Drawdown</div>
                  <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 700 }}>
                    {rep.maxDrawdownPercent}% (Streak {rep.maxLosingStreak})
                  </div>
                </div>
              </div>
            )}
            <div style={{ marginTop: "14px", color: "var(--text-secondary)", fontSize: "0.86rem", lineHeight: 1.6 }}>
              <div><strong>Data Source:</strong> {rep.dataSource}</div>
              <div><strong>Methodology:</strong> {rep.methodology}</div>
              <div><strong>Outcome Rules:</strong> {rep.outcomeRules}</div>
            </div>
          </div>
        ))}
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
          <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
            <div className="eyebrow">Total Signals</div>
            <div className="mono" style={{ fontSize: "1.2rem", fontWeight: 700 }}>{result.totalSignals}</div>
          </div>
          <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
            <div className="eyebrow">WAIT Filtered</div>
            <div className="mono" style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--amber)" }}>{result.waitDecisions}</div>
          </div>
          <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
            <div className="eyebrow">Win Rate</div>
            <div className="mono" style={{ fontSize: "1.2rem", fontWeight: 700, color: "var(--venom-emerald)" }}>{result.winRatePercent}%</div>
          </div>
          <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
            <div className="eyebrow">Payout Expectancy</div>
            <div className="mono" style={{ fontSize: "1.2rem", fontWeight: 700 }}>{result.payoutAdjustedExpectancy}R</div>
          </div>
        </div>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.86rem", marginTop: "14px", marginBottom: 0 }}>
          Max Drawdown: {result.maxDrawdownPercent}% • Max Losing Streak: {result.maxLosingStreak} • Source: {result.dataSource}
        </p>
      </div>
    </div>
  );
};
