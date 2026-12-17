import React, { useMemo, useState } from "react";
import { AlertTriangle, RefreshCw, Sparkles } from "lucide-react";
import { TradingViewCandles } from "../components/TradingViewCandles";
import { useVenom } from "../context/VenomContext";
import {
  analyzeMarketSnapshot,
  buildSampleCandles,
  FOREX_WATCHLIST,
  instrumentsForCategory,
  MODEL_VERSION,
  validateCandles,
} from "../lib/quantEngine";
import { explainEvidenceServerSide } from "../lib/supabase";
import type { InstrumentCategory, SignalDirection, TimeframeCode } from "../types/venom";

function directionBadgeClass(dir: SignalDirection): string {
  if (dir === "UP") return "pill pill-emerald";
  if (dir === "DOWN") return "pill pill-crimson";
  return "pill pill-amber";
}

export const LiveIntelligencePage: React.FC = () => {
  const { accessToken } = useVenom();
  const [category, setCategory] = useState<InstrumentCategory>("FOREX");
  const [instrument, setInstrument] = useState<string>(FOREX_WATCHLIST[0]);
  const [timeframe, setTimeframe] = useState<TimeframeCode>("15m");
  const [refreshTick, setRefreshTick] = useState(0);
  const [aiStatus, setAiStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [aiText, setAiText] = useState("");
  const [aiSource, setAiSource] = useState("");

  const instruments = instrumentsForCategory(category);

  const candles = useMemo(
    () => buildSampleCandles(instrument, category, timeframe, 64),
    [instrument, category, timeframe, refreshTick],
  );
  const htfCandles = useMemo(
    () => buildSampleCandles(instrument, category, "1h", 48),
    [instrument, category, refreshTick],
  );
  const validationStatus = validateCandles(candles, timeframe);
  const snapshot = useMemo(
    () => analyzeMarketSnapshot(instrument, category, timeframe, candles, htfCandles),
    [instrument, category, timeframe, candles, htfCandles],
  );

  const scannerRows = useMemo(
    () =>
      FOREX_WATCHLIST.map((pair) => {
        const series = buildSampleCandles(pair, "FOREX", timeframe, 48);
        return analyzeMarketSnapshot(pair, "FOREX", timeframe, series);
      }).filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [timeframe, refreshTick],
  );

  const handleCategoryChange = (cat: InstrumentCategory) => {
    setCategory(cat);
    setInstrument(instrumentsForCategory(cat)[0]);
    setAiStatus("idle");
  };

  const handleExplain = async () => {
    if (!snapshot) return;
    setAiStatus("loading");
    try {
      const res = await explainEvidenceServerSide(snapshot, accessToken);
      setAiText(res.narrative);
      setAiSource(res.sourceLabel);
      setAiStatus("ready");
    } catch (err) {
      setAiText(err instanceof Error ? err.message : "Server-side Gemini call failed.");
      setAiStatus("error");
    }
  };

  return (
    <div className="venom-container page-section">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        <div>
          <div className="eyebrow">VENOM QUANT ENGINE • {MODEL_VERSION}</div>
          <h1 className="section-title">Live Intelligence & Signal Center</h1>
        </div>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setRefreshTick((t) => t + 1)}
        >
          <RefreshCw size={16} /> Recompute Scan
        </button>
      </div>

      {category === "OTC" ? (
        <div className="banner banner-warn">
          <AlertTriangle size={20} color="#ffb300" style={{ flexShrink: 0 }} />
          <div>
            <strong style={{ color: "var(--amber)" }}>OTC DATA SOURCE NOT CONFIGURED.</strong>
            <div style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginTop: "4px" }}>
              Broker-specific OTC feeds are strictly separated from standard Forex prices. VENOM
              AGENT never substitutes ordinary Forex quotes for Quotex or Pocket OTC.
            </div>
          </div>
        </div>
      ) : (
        <div className="banner banner-warn">
          <AlertTriangle size={18} color="#ffb300" style={{ flexShrink: 0 }} />
          <div style={{ fontSize: "0.88rem", color: "var(--text-secondary)" }}>
            <strong style={{ color: "var(--amber)" }}>DEMO / HISTORICAL SANDBOX FEED ({validationStatus}):</strong>{" "}
            Live market data provider keys are not configured. Displaying deterministic historical
            price-action series—never fabricated live broker activity.
          </div>
        </div>
      )}

      {/* Controls */}
      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
        {(["FOREX", "SYNTHETIC", "OTC"] as InstrumentCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            className={`btn ${category === cat ? "btn-primary" : "btn-outline"}`}
            style={{ minHeight: "38px", padding: "0 14px" }}
            onClick={() => handleCategoryChange(cat)}
          >
            {cat}
          </button>
        ))}

        <select
          className="field"
          style={{ width: "auto", minWidth: "180px" }}
          aria-label="Instrument selector"
          value={instrument}
          onChange={(e) => {
            setInstrument(e.target.value);
            setAiStatus("idle");
          }}
        >
          {instruments.map((pair) => (
            <option key={pair} value={pair}>{pair}</option>
          ))}
        </select>

        {(["1m", "5m", "15m", "1h"] as TimeframeCode[]).map((tf) => (
          <button
            key={tf}
            type="button"
            className={`btn ${timeframe === tf ? "btn-emerald" : "btn-outline"}`}
            style={{ minHeight: "38px", padding: "0 12px" }}
            onClick={() => {
              setTimeframe(tf);
              setAiStatus("idle");
            }}
          >
            {tf}
          </button>
        ))}
      </div>

      {category !== "OTC" && snapshot && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px", gap: "8px", flexWrap: "wrap" }}>
              <div>
                <strong style={{ fontSize: "1.1rem" }}>{snapshot.instrument} • {snapshot.timeframe}</strong>
                <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                  TradingView Lightweight Charts • S/R Overlay
                </div>
              </div>
              <span className={directionBadgeClass(snapshot.direction)}>
                {snapshot.direction} • {snapshot.strength}
              </span>
            </div>
            <TradingViewCandles
              candles={candles}
              supportLevel={snapshot.supportLevel}
              resistanceLevel={snapshot.resistanceLevel}
            />
          </div>

          <div className="card card-accent" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <h3 style={{ margin: 0, fontFamily: "var(--font-display)" }}>Computed Structural Evidence</h3>
            <div className="grid-2">
              <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
                <div className="eyebrow">Confluence Score</div>
                <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 700, color: "var(--electric-blue-light)" }}>
                  {snapshot.structureScore} / 100
                </div>
              </div>
              <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
                <div className="eyebrow">ATR (14)</div>
                <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 700 }}>
                  {snapshot.atr14.toFixed(5)}
                </div>
              </div>
              <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
                <div className="eyebrow">MTF Confluence</div>
                <div style={{ fontWeight: 600, color: "var(--venom-emerald)" }}>{snapshot.htfConfluence}</div>
              </div>
              <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
                <div className="eyebrow">Historical Matches</div>
                <div className="mono" style={{ fontWeight: 600 }}>{snapshot.historicalMatches} bars</div>
              </div>
            </div>

            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {[...snapshot.candlestickPatterns, ...snapshot.marketStructureTags].map((tag) => (
                <span key={tag} className="pill pill-neutral">{tag}</span>
              ))}
            </div>

            <button type="button" className="btn btn-primary" onClick={handleExplain} disabled={aiStatus === "loading"}>
              <Sparkles size={16} />
              {aiStatus === "loading" ? "Calling Server-Side Gemini..." : "Explain Evidence (Server-Side Gemini)"}
            </button>

            {aiStatus !== "idle" && (
              <div style={{ background: "var(--bg-obsidian)", border: "1px solid var(--border-strong)", borderRadius: "12px", padding: "14px" }}>
                <div className="eyebrow" style={{ marginBottom: "6px" }}>{aiSource || "AI Evidence Output"}</div>
                <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontFamily: "var(--font-body)", fontSize: "0.88rem", color: "var(--text-primary)", lineHeight: 1.55 }}>
                  {aiText}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 20-Pair Forex Scanner */}
      <div className="card">
        <div className="eyebrow">20-PAIR CONFIGURABLE WATCHLIST</div>
        <h2 className="section-title">Forex Multi-Pair Scanner ({timeframe})</h2>
        <div className="table-wrap">
          <table className="venom-table">
            <thead>
              <tr>
                <th>Pair</th>
                <th>Signal</th>
                <th>Structure</th>
                <th>Pattern</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              {scannerRows.map((row) => (
                <tr
                  key={row.instrument}
                  onClick={() => {
                    setCategory("FOREX");
                    setInstrument(row.instrument);
                    setAiStatus("idle");
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <td className="mono" style={{ fontWeight: 600 }}>{row.instrument}</td>
                  <td><span className={directionBadgeClass(row.direction)}>{row.direction} • {row.strength}</span></td>
                  <td>{row.trendDirection}</td>
                  <td style={{ color: "var(--text-secondary)" }}>{row.candlestickPatterns[0]}</td>
                  <td className="mono">{row.structureScore}/100</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
