import React from "react";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Clock, Eye, PauseCircle } from "lucide-react";
import { formatInstrumentPrice } from "../lib/quantEngine";
import type { MarketAnalysisSnapshot, SignalDirection, SignalStrength } from "../types/venom";

export function directionBadgeClass(dir: SignalDirection): string {
  if (dir === "UP") return "pill pill-emerald";
  if (dir === "DOWN") return "pill pill-crimson";
  return "pill pill-amber";
}

export function strengthBadgeClass(strength: SignalStrength): string {
  if (strength === "EXCEPTIONAL") return "pill pill-emerald";
  if (strength === "STRONG") return "pill pill-blue";
  if (strength === "NORMAL") return "pill pill-neutral";
  return "pill pill-amber";
}

interface Props {
  snapshot: MarketAnalysisSnapshot;
  compact?: boolean;
  onSelectPair?: (pair: string) => void;
}

export const SignalCard: React.FC<Props> = ({ snapshot, compact = false, onSelectPair }) => {
  const formattedTs = new Date(snapshot.computedAtIso).toISOString().replace("T", " ").slice(0, 19) + " UTC";

  return (
    <article
      className={`card ${snapshot.direction !== "WAIT" ? "card-accent" : ""}`}
      style={{ display: "flex", flexDirection: "column", gap: "12px", padding: compact ? "14px" : "18px" }}
    >
      {/* Top Row: Unique Signal ID, Pair, Market Type, Direction, 5-Tier Strength */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", flexWrap: "wrap" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => onSelectPair?.(snapshot.instrument)}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                color: "var(--text-primary)",
                fontFamily: "var(--font-mono)",
                fontWeight: 700,
                fontSize: "1.02rem",
                cursor: onSelectPair ? "pointer" : "default",
              }}
            >
              {snapshot.instrument}
            </button>
            <span className="pill pill-neutral">{snapshot.category}</span>
            <span className="pill pill-blue">{snapshot.timeframe}</span>
          </div>
          <div className="mono" style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginTop: "4px", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
              <Clock size={11} /> {formattedTs}
            </span>
            <span>• ID: {snapshot.id}</span>
          </div>
        </div>

        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          <span className={directionBadgeClass(snapshot.direction)}>
            {snapshot.direction === "UP" && <ArrowUpRight size={13} />}
            {snapshot.direction === "DOWN" && <ArrowDownRight size={13} />}
            {snapshot.direction === "WAIT" && (snapshot.strength === "WEAK" ? <Eye size={13} /> : <PauseCircle size={13} />)}
            {snapshot.direction}
          </span>
          <span className={strengthBadgeClass(snapshot.strength)}>
            {snapshot.strength === "WEAK" ? "WEAK (WATCHLIST)" : snapshot.strength}
          </span>
        </div>
      </div>

      {/* Key Coordinates: Entry Reference, Horizon, Confluence */}
      <div className="grid-3" style={{ gap: "8px" }}>
        <div className="metric-box">
          <div className="eyebrow" style={{ fontSize: "0.62rem" }}>Entry Reference</div>
          <div className="mono" style={{ fontSize: "0.86rem", fontWeight: 700, marginTop: "3px" }}>
            {snapshot.entryReference !== null
              ? formatInstrumentPrice(snapshot.instrument, snapshot.entryReference)
              : snapshot.strength === "WEAK"
                ? "Watchlist Only"
                : "No Entry (WAIT)"}
          </div>
        </div>
        <div className="metric-box">
          <div className="eyebrow" style={{ fontSize: "0.62rem" }}>Analysis Horizon</div>
          <div style={{ fontSize: "0.78rem", fontWeight: 600, marginTop: "3px", color: "var(--text-primary)" }}>
            {snapshot.analysisHorizon}
          </div>
        </div>
        <div className="metric-box">
          <div className="eyebrow" style={{ fontSize: "0.62rem" }}>Model &amp; Confluence</div>
          <div className="mono" style={{ fontSize: "0.82rem", fontWeight: 700, marginTop: "3px", color: "var(--electric-blue-light)" }}>
            {snapshot.structureScore}/100 • {snapshot.modelVersion}
          </div>
        </div>
      </div>

      {/* Technical Evidence */}
      <div>
        <div className="eyebrow" style={{ fontSize: "0.62rem", marginBottom: "6px" }}>Supporting Technical Evidence</div>
        <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
          <span className="pill pill-neutral">{snapshot.trendDirection}</span>
          <span className="pill pill-neutral">{snapshot.htfConfluence}</span>
          <span className="pill pill-neutral">RSI {snapshot.rsi14}</span>
          <span className="pill pill-neutral">ATR {snapshot.volatilityRegime}</span>
          {snapshot.candlestickPatterns.slice(0, 2).map((p) => (
            <span key={p} className="pill pill-blue">{p}</span>
          ))}
          {snapshot.marketStructureTags.slice(0, 3).map((t) => (
            <span key={t} className="pill pill-neutral">{t}</span>
          ))}
        </div>
      </div>

      {/* Risk Warning */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          alignItems: "flex-start",
          padding: "8px 10px",
          borderRadius: "7px",
          background: "rgba(245, 158, 11, 0.08)",
          border: "1px solid rgba(245, 158, 11, 0.25)",
          fontSize: "0.76rem",
          color: "var(--text-secondary)",
          lineHeight: 1.45,
        }}
      >
        <AlertTriangle size={14} color="#f59e0b" style={{ flexShrink: 0, marginTop: "2px" }} />
        <span>{snapshot.riskWarning}</span>
      </div>

      {/* Data Provider & Freshness Status */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "8px",
          flexWrap: "wrap",
          paddingTop: "8px",
          borderTop: "1px solid var(--border-subtle)",
          fontSize: "0.72rem",
        }}
      >
        <span className="pill pill-amber">{snapshot.dataSourceStatus}</span>
        <span className="mono" style={{ color: "var(--text-muted)" }}>{snapshot.freshnessLabel}</span>
      </div>
    </article>
  );
};
