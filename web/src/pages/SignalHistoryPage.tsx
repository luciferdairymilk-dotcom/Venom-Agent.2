import React, { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { SignalCard } from "../components/SignalCard";
import { useVenom } from "../context/VenomContext";
import { buildDemoSignalHistory } from "../lib/quantEngine";
import type { SignalDirection, TimeframeCode } from "../types/venom";

export const SignalHistoryPage: React.FC = () => {
  const { watchlist } = useVenom();
  const [timeframe, setTimeframe] = useState<TimeframeCode>("15m");
  const [directionFilter, setDirectionFilter] = useState<"ALL" | SignalDirection>("ALL");

  const records = useMemo(() => {
    const all = buildDemoSignalHistory(watchlist, timeframe);
    return all.filter((r) => (directionFilter === "ALL" ? true : r.snapshot.direction === directionFilter));
  }, [watchlist, timeframe, directionFilter]);

  return (
    <div className="venom-container page-section">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <div className="eyebrow">PRE-OUTCOME LOGGED SIGNAL LEDGER</div>
          <h1 className="section-title">Signal History</h1>
          <p className="lead" style={{ margin: 0 }}>
            Every VENOM prediction records timestamp, technical evidence, entry reference, and
            analysis horizon prior to candle settlement.
          </p>
        </div>
        <span className="pill pill-amber">DEMO MODE • SIMULATED SAMPLE LOG</span>
      </div>

      <div className="banner banner-warn">
        <AlertTriangle size={18} color="#f59e0b" style={{ flexShrink: 0 }} />
        <div style={{ fontSize: "0.86rem", color: "var(--text-secondary)" }}>
          <strong style={{ color: "var(--amber)" }}>No Live Market Provider Connected:</strong>{" "}
          Records below are generated from deterministic simulated FX sample series to demonstrate
          pre-outcome signal logging anatomy. Live historical settlement populates once Supabase and
          an authorized market-data feed are enabled.
        </div>
      </div>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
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

        {(["ALL", "UP", "DOWN", "WAIT"] as const).map((d) => (
          <button
            key={d}
            type="button"
            className={`btn ${directionFilter === d ? "btn-emerald" : "btn-outline"}`}
            style={{ minHeight: "34px", padding: "0 12px" }}
            onClick={() => setDirectionFilter(d)}
          >
            {d}
          </button>
        ))}
      </div>

      <div className="grid-2">
        {records.map((rec) => (
          <SignalCard key={rec.id} snapshot={rec.snapshot} />
        ))}
      </div>
    </div>
  );
};

export default SignalHistoryPage;
