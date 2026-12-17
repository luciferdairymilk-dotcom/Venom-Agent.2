import React, { useMemo, useState } from "react";
import { Check, RefreshCw, SlidersHorizontal } from "lucide-react";
import { directionBadgeClass, strengthBadgeClass } from "../components/SignalCard";
import { useVenom } from "../context/VenomContext";
import {
  analyzeMarketSnapshot,
  buildSampleCandles,
  FOREX_WATCHLIST,
  formatInstrumentPrice,
} from "../lib/quantEngine";
import type { SignalDirection, SignalStrength, TimeframeCode } from "../types/venom";

export const MarketScannerPage: React.FC = () => {
  const { watchlist, toggleWatchlistPair, resetWatchlist } = useVenom();
  const [timeframe, setTimeframe] = useState<TimeframeCode>("15m");
  const [dirFilter, setDirFilter] = useState<"ALL" | SignalDirection>("ALL");
  const [strengthFilter, setStrengthFilter] = useState<"ALL" | SignalStrength>("ALL");
  const [showAll20, setShowAll20] = useState(true);
  const [tick, setTick] = useState(0);

  const pairsToScan = showAll20 ? FOREX_WATCHLIST : watchlist;

  const rows = useMemo(() => {
    return pairsToScan
      .map((pair) => {
        const series = buildSampleCandles(pair, "FOREX", timeframe, 64, tick);
        const htf = buildSampleCandles(pair, "FOREX", "1h", 48, tick);
        return analyzeMarketSnapshot(pair, "FOREX", timeframe, series, htf);
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .filter((x) => (dirFilter === "ALL" ? true : x.direction === dirFilter))
      .filter((x) => (strengthFilter === "ALL" ? true : x.strength === strengthFilter));
  }, [pairsToScan, timeframe, tick, dirFilter, strengthFilter]);

  return (
    <div className="venom-container page-section">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <div className="eyebrow">MULTI-PAIR CONFLUENCE SCREENER</div>
          <h1 className="section-title">Market Scanner</h1>
          <p className="lead" style={{ margin: 0 }}>
            Real-time structural scan across up to 20 configurable Forex pairs. Explicit DEMO MODE
            simulated series until authorized market data provider keys are connected.
          </p>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <span className="pill pill-amber">DEMO MODE • SIMULATED</span>
          <button type="button" className="btn btn-outline" onClick={() => setTick((t) => t + 1)}>
            <RefreshCw size={15} /> Rescan
          </button>
        </div>
      </div>

      {/* Filters & Scope */}
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {(["1m", "5m", "15m", "1h"] as TimeframeCode[]).map((tf) => (
              <button
                key={tf}
                type="button"
                className={`btn ${timeframe === tf ? "btn-primary" : "btn-outline"}`}
                style={{ minHeight: "34px", padding: "0 12px" }}
                onClick={() => setTimeframe(tf)}
              >
                {tf}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {(["ALL", "UP", "DOWN", "WAIT"] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`btn ${dirFilter === d ? "btn-primary" : "btn-outline"}`}
                style={{ minHeight: "34px", padding: "0 11px", fontSize: "0.76rem" }}
                onClick={() => setDirFilter(d)}
              >
                {d}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {(["ALL", "EXCEPTIONAL", "STRONG", "NORMAL", "WEAK", "WAIT"] as const).map((s) => (
              <button
                key={s}
                type="button"
                className={`btn ${strengthFilter === s ? "btn-emerald" : "btn-outline"}`}
                style={{ minHeight: "34px", padding: "0 11px", fontSize: "0.74rem" }}
                onClick={() => setStrengthFilter(s)}
              >
                {s}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn btn-outline"
            style={{ minHeight: "34px", padding: "0 12px" }}
            onClick={() => setShowAll20((v) => !v)}
          >
            <SlidersHorizontal size={14} /> {showAll20 ? "Showing All 20 FX" : `My Watchlist (${watchlist.length})`}
          </button>
        </div>

        <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "10px", display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
          <span className="eyebrow" style={{ marginRight: "6px" }}>Pin to Terminal Watchlist:</span>
          {FOREX_WATCHLIST.map((pair) => {
            const active = watchlist.includes(pair);
            return (
              <button
                key={pair}
                type="button"
                onClick={() => toggleWatchlistPair(pair)}
                className={`pill ${active ? "pill-blue" : "pill-neutral"}`}
                style={{ cursor: "pointer" }}
              >
                {active && <Check size={10} />}
                {pair}
              </button>
            );
          })}
          <button
            type="button"
            onClick={resetWatchlist}
            className="pill pill-neutral"
            style={{ cursor: "pointer" }}
          >
            Reset
          </button>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table className="venom-table">
            <thead>
              <tr>
                <th>Pair</th>
                <th>Simulated Price</th>
                <th>Direction</th>
                <th>Strength</th>
                <th>Structure</th>
                <th>Support / Resistance</th>
                <th>RSI(14)</th>
                <th>ATR(14)</th>
                <th>Confluence</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="mono" style={{ fontWeight: 700 }}>{row.instrument}</td>
                  <td className="mono">{formatInstrumentPrice(row.instrument, row.lastClose)}</td>
                  <td><span className={directionBadgeClass(row.direction)}>{row.direction}</span></td>
                  <td><span className={strengthBadgeClass(row.strength)}>{row.strength}</span></td>
                  <td>{row.trendDirection}</td>
                  <td className="mono" style={{ fontSize: "0.78rem" }}>
                    {formatInstrumentPrice(row.instrument, row.supportLevel)} / {formatInstrumentPrice(row.instrument, row.resistanceLevel)}
                  </td>
                  <td className="mono">{row.rsi14}</td>
                  <td className="mono">{row.atr14.toFixed(5)}</td>
                  <td className="mono" style={{ color: "var(--electric-blue-light)" }}>{row.structureScore}/100</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default MarketScannerPage;
