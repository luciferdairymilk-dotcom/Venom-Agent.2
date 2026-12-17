import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart2,
  Check,
  Clock,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useVenom } from "../context/VenomContext";
import {
  analyzeMarketSnapshot,
  buildDemoSignalHistory,
  buildSampleCandles,
  FOREX_WATCHLIST,
  formatInstrumentPrice,
  instrumentsForCategory,
  MODEL_VERSION,
  validateCandles,
} from "../lib/quantEngine";
import { explainEvidenceServerSide, isBackendApiConfigured } from "../lib/supabase";
import type { InstrumentCategory, TimeframeCode } from "../types/venom";
import { directionBadgeClass, SignalCard, strengthBadgeClass } from "./SignalCard";
import { TradingViewCandles } from "./TradingViewCandles";

interface Props {
  compact?: boolean;
}

export const TradingTerminal: React.FC<Props> = ({ compact = false }) => {
  const { accessToken, watchlist, toggleWatchlistPair, resetWatchlist } = useVenom();
  const [category, setCategory] = useState<InstrumentCategory>("FOREX");
  const [instrument, setInstrument] = useState<string>(watchlist[0] || FOREX_WATCHLIST[0]);
  const [timeframe, setTimeframe] = useState<TimeframeCode>("15m");
  const [refreshTick, setRefreshTick] = useState(0);
  const [showWatchlistConfig, setShowWatchlistConfig] = useState(false);
  const [bottomTab, setBottomTab] = useState<"scanner" | "history" | "indicators">("scanner");
  const [aiStatus, setAiStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [aiText, setAiText] = useState("");
  const [aiSource, setAiSource] = useState("");

  const activeList = useMemo(() => {
    if (category === "FOREX") return watchlist;
    return instrumentsForCategory(category);
  }, [category, watchlist]);

  const candles = useMemo(
    () => buildSampleCandles(instrument, category, timeframe, 72, refreshTick),
    [instrument, category, timeframe, refreshTick],
  );
  const htfCandles = useMemo(
    () => buildSampleCandles(instrument, category, "1h", 48, refreshTick),
    [instrument, category, refreshTick],
  );
  const validationStatus = validateCandles(candles, timeframe);
  const snapshot = useMemo(
    () => analyzeMarketSnapshot(instrument, category, timeframe, candles, htfCandles),
    [instrument, category, timeframe, candles, htfCandles],
  );

  const watchlistSnapshots = useMemo(
    () =>
      activeList
        .map((pair) => {
          const series = buildSampleCandles(pair, category, timeframe, 56, refreshTick);
          const htf = buildSampleCandles(pair, category, "1h", 48, refreshTick);
          return analyzeMarketSnapshot(pair, category, timeframe, series, htf);
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [activeList, category, timeframe, refreshTick],
  );

  const signalHistory = useMemo(
    () => buildDemoSignalHistory(watchlist, timeframe),
    [watchlist, timeframe, refreshTick],
  );

  const lastCandle = candles[candles.length - 1];

  const handleCategoryChange = (cat: InstrumentCategory) => {
    setCategory(cat);
    const nextList = cat === "FOREX" ? watchlist : instrumentsForCategory(cat);
    setInstrument(nextList[0]);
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
    <section aria-label="VENOM Market Intelligence Terminal" className="terminal-frame">
      {/* Top Institutional Telemetry Bar */}
      <div className="terminal-topbar">
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <span className="pill pill-amber">DEMO MODE • SIMULATED SAMPLE DATA</span>
          <span className="mono" style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            ENGINE {MODEL_VERSION} • OHLC: {validationStatus}
          </span>
          {!isBackendApiConfigured && (
            <span className="pill pill-neutral">AI PROXY: LOCAL FORMATTER</span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          {(["FOREX", "SYNTHETIC", "OTC"] as InstrumentCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryChange(cat)}
              className={`btn ${category === cat ? "btn-primary" : "btn-outline"}`}
              style={{ minHeight: "34px", padding: "0 12px", fontSize: "0.75rem" }}
            >
              {cat}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowWatchlistConfig((s) => !s)}
            className="btn btn-outline"
            style={{ minHeight: "34px", padding: "0 10px", fontSize: "0.75rem" }}
          >
            <SlidersHorizontal size={14} /> Pairs ({watchlist.length})
          </button>
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            className="btn btn-outline"
            style={{ minHeight: "34px", padding: "0 10px", fontSize: "0.75rem" }}
            aria-label="Recompute market scan"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Configurable Forex Watchlist Drawer */}
      {showWatchlistConfig && (
        <div
          style={{
            padding: "12px 14px",
            background: "#070A10",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <span className="eyebrow">Configure Active Forex Watchlist (20 Institutional Pairs)</span>
            <button
              type="button"
              className="btn btn-outline"
              style={{ minHeight: "30px", padding: "0 10px", fontSize: "0.72rem" }}
              onClick={resetWatchlist}
            >
              Reset Default (8)
            </button>
          </div>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {FOREX_WATCHLIST.map((pair) => {
              const selected = watchlist.includes(pair);
              return (
                <button
                  key={pair}
                  type="button"
                  onClick={() => toggleWatchlistPair(pair)}
                  className={`pill ${selected ? "pill-blue" : "pill-neutral"}`}
                  style={{ cursor: "pointer", padding: "5px 10px" }}
                >
                  {selected && <Check size={11} />}
                  {pair}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main 3-Column Workstation */}
      <div className="terminal-grid">
        {/* Left Rail: Watchlist & Live Market Overview */}
        <aside className="terminal-left" aria-label="Market Watchlist">
          <div
            style={{
              padding: "10px 12px",
              borderBottom: "1px solid var(--border-subtle)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <span className="eyebrow">{category} WATCHLIST</span>
            <span className="mono" style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>
              {timeframe}
            </span>
          </div>

          {category === "OTC" ? (
            <div style={{ padding: "12px" }}>
              {activeList.map((pair) => (
                <div
                  key={pair}
                  style={{
                    padding: "10px 0",
                    borderBottom: "1px solid var(--border-subtle)",
                    fontSize: "0.8rem",
                  }}
                >
                  <div className="mono" style={{ fontWeight: 600 }}>{pair}</div>
                  <div style={{ color: "var(--amber)", fontSize: "0.72rem", marginTop: "2px" }}>
                    NOT CONFIGURED
                  </div>
                </div>
              ))}
            </div>
          ) : (
            watchlistSnapshots.map((row) => (
              <button
                key={row.instrument}
                type="button"
                className={`watchlist-row ${row.instrument === instrument ? "active" : ""}`}
                onClick={() => {
                  setInstrument(row.instrument);
                  setAiStatus("idle");
                }}
              >
                <div>
                  <div className="mono" style={{ fontWeight: 700, fontSize: "0.82rem" }}>
                    {row.instrument}
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: "0.72rem",
                      color: row.changePercent >= 0 ? "var(--venom-emerald)" : "var(--crimson)",
                      marginTop: "2px",
                    }}
                  >
                    {formatInstrumentPrice(row.instrument, row.lastClose)} ({row.changePercent >= 0 ? "+" : ""}
                    {row.changePercent}%)
                  </div>
                </div>
                <span className={directionBadgeClass(row.direction)}>{row.direction}</span>
              </button>
            ))
          )}
        </aside>

        {/* Center Stage: Timeframes, OHLC Readout, Candlestick Chart */}
        <div className="terminal-center">
          {category === "OTC" ? (
            <div className="banner banner-warn" style={{ margin: "12px 0" }}>
              <AlertTriangle size={20} color="#f59e0b" style={{ flexShrink: 0 }} />
              <div>
                <strong style={{ color: "var(--amber)" }}>OTC DATA SOURCE NOT CONFIGURED.</strong>
                <p style={{ margin: "6px 0 0", color: "var(--text-secondary)", fontSize: "0.88rem", lineHeight: 1.55 }}>
                  Broker-specific OTC feeds (Quotex OTC, Pocket Option OTC) are strictly isolated
                  from standard Forex prices. VENOM AGENT will never display standard FX candles
                  under an OTC ticker. Configure an authorized OTC adapter on your backend before
                  activating OTC scanning.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Instrument Header + Timeframes */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <h2
                      className="mono"
                      style={{ margin: 0, fontSize: "1.18rem", fontWeight: 700 }}
                    >
                      {instrument}
                    </h2>
                    <span className="pill pill-neutral">{category}</span>
                    {snapshot && (
                      <span className="mono" style={{ fontSize: "0.95rem", fontWeight: 700, color: "var(--electric-blue-light)" }}>
                        {formatInstrumentPrice(instrument, snapshot.lastClose)}
                      </span>
                    )}
                  </div>
                  {lastCandle && (
                    <div className="mono" style={{ fontSize: "0.71rem", color: "var(--text-muted)", marginTop: "3px" }}>
                      O {formatInstrumentPrice(instrument, lastCandle.open)} • H{" "}
                      {formatInstrumentPrice(instrument, lastCandle.high)} • L{" "}
                      {formatInstrumentPrice(instrument, lastCandle.low)} • C{" "}
                      {formatInstrumentPrice(instrument, lastCandle.close)}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", gap: "6px" }} role="group" aria-label="Timeframe selector">
                  {(["1m", "5m", "15m", "1h"] as TimeframeCode[]).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => {
                        setTimeframe(tf);
                        setAiStatus("idle");
                      }}
                      className={`btn ${timeframe === tf ? "btn-primary" : "btn-outline"}`}
                      style={{ minHeight: "34px", padding: "0 12px", fontSize: "0.76rem" }}
                    >
                      {tf}
                    </button>
                  ))}
                </div>
              </div>

              <TradingViewCandles
                candles={candles}
                supportLevel={snapshot?.supportLevel}
                resistanceLevel={snapshot?.resistanceLevel}
                height={compact ? 310 : 370}
              />

              {/* Volatility, Momentum & S/R Strip */}
              {snapshot && (
                <div className="grid-4" style={{ gap: "8px" }}>
                  <div className="metric-box">
                    <div className="eyebrow" style={{ fontSize: "0.62rem" }}>Support / Resistance</div>
                    <div className="mono" style={{ fontSize: "0.77rem", marginTop: "3px" }}>
                      S {formatInstrumentPrice(instrument, snapshot.supportLevel)} / R{" "}
                      {formatInstrumentPrice(instrument, snapshot.resistanceLevel)}
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="eyebrow" style={{ fontSize: "0.62rem" }}>Volatility ATR(14)</div>
                    <div className="mono" style={{ fontSize: "0.78rem", marginTop: "3px" }}>
                      {snapshot.atr14.toFixed(5)} ({snapshot.volatilityRegime})
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="eyebrow" style={{ fontSize: "0.62rem" }}>Momentum RSI(14)</div>
                    <div className="mono" style={{ fontSize: "0.78rem", marginTop: "3px" }}>
                      {snapshot.rsi14} • {snapshot.momentumState}
                    </div>
                  </div>
                  <div className="metric-box">
                    <div className="eyebrow" style={{ fontSize: "0.62rem" }}>Market Structure</div>
                    <div style={{ fontSize: "0.78rem", fontWeight: 600, marginTop: "3px", color: "var(--venom-emerald)" }}>
                      {snapshot.trendDirection}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Inspector: UP/DOWN/WAIT + Strength + AI Reasoning */}
        <aside className="terminal-right" aria-label="Signal Analysis and AI Reasoning">
          {category !== "OTC" && snapshot ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                <span className="eyebrow">SIGNAL CLASSIFICATION</span>
                <span className="mono" style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                  {snapshot.timeframe}
                </span>
              </div>

              <div
                style={{
                  background: "var(--bg-obsidian)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: "8px",
                  padding: "12px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <span className={directionBadgeClass(snapshot.direction)} style={{ fontSize: "0.82rem", padding: "5px 12px" }}>
                    {snapshot.direction}
                  </span>
                  <span className={strengthBadgeClass(snapshot.strength)}>{snapshot.strength}</span>
                </div>

                <div className="grid-2" style={{ gap: "8px" }}>
                  <div>
                    <div className="eyebrow" style={{ fontSize: "0.6rem" }}>Entry Reference</div>
                    <div className="mono" style={{ fontSize: "0.84rem", fontWeight: 700, marginTop: "2px" }}>
                      {snapshot.entryReference !== null
                        ? formatInstrumentPrice(instrument, snapshot.entryReference)
                        : "WAIT (No Entry)"}
                    </div>
                  </div>
                  <div>
                    <div className="eyebrow" style={{ fontSize: "0.6rem" }}>Confluence Score</div>
                    <div className="mono" style={{ fontSize: "0.84rem", fontWeight: 700, color: "var(--electric-blue-light)", marginTop: "2px" }}>
                      {snapshot.structureScore}/100
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: "0.76rem", color: "var(--text-secondary)" }}>
                  <strong style={{ color: "var(--text-primary)" }}>Horizon:</strong> {snapshot.analysisHorizon}
                </div>
                <div style={{ fontSize: "0.76rem", color: "var(--text-secondary)" }}>
                  <strong style={{ color: "var(--text-primary)" }}>HTF Bias:</strong> {snapshot.htfConfluence} ({snapshot.historicalMatches} pattern matches)
                </div>
              </div>

              <div>
                <div className="eyebrow" style={{ fontSize: "0.62rem", marginBottom: "6px" }}>
                  Detected Evidence
                </div>
                <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                  {snapshot.candlestickPatterns.map((p) => (
                    <span key={p} className="pill pill-blue">{p}</span>
                  ))}
                  {snapshot.marketStructureTags.map((t) => (
                    <span key={t} className="pill pill-neutral">{t}</span>
                  ))}
                </div>
              </div>

              {/* AI Reasoning Panel */}
              <div
                style={{
                  borderTop: "1px solid var(--border-subtle)",
                  paddingTop: "10px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div className="eyebrow" style={{ fontSize: "0.62rem" }}>AI Evidence Reasoning</div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleExplain}
                  disabled={aiStatus === "loading"}
                  style={{ width: "100%" }}
                >
                  <Sparkles size={15} />
                  {aiStatus === "loading" ? "Analyzing Computed Metrics..." : "Generate AI Reasoning"}
                </button>

                {aiStatus !== "idle" && (
                  <div
                    style={{
                      background: "var(--bg-obsidian)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "8px",
                      padding: "10px",
                    }}
                  >
                    <div className="eyebrow" style={{ fontSize: "0.6rem", marginBottom: "5px" }}>
                      {aiSource || "AI Evidence Output"}
                    </div>
                    <pre
                      style={{
                        margin: 0,
                        whiteSpace: "pre-wrap",
                        fontFamily: "var(--font-body)",
                        fontSize: "0.78rem",
                        color: "var(--text-primary)",
                        lineHeight: 1.5,
                      }}
                    >
                      {aiText}
                    </pre>
                  </div>
                )}
              </div>

              <div
                style={{
                  marginTop: "auto",
                  padding: "8px 10px",
                  borderRadius: "7px",
                  background: "rgba(245, 158, 11, 0.08)",
                  border: "1px solid rgba(245, 158, 11, 0.25)",
                  fontSize: "0.73rem",
                  color: "var(--text-secondary)",
                  lineHeight: 1.45,
                }}
              >
                {snapshot.riskWarning}
              </div>
            </>
          ) : (
            <div style={{ color: "var(--text-secondary)", fontSize: "0.84rem" }}>
              Select an active Forex or Synthetic feed to inspect structural classification and
              AI evidence output.
            </div>
          )}
        </aside>
      </div>

      {/* Lower Terminal Strip: Scanner / Signal History / Indicators */}
      <div style={{ borderTop: "1px solid var(--border-subtle)", background: "#070A10", padding: "12px 14px" }}>
        <div style={{ display: "flex", gap: "8px", marginBottom: "12px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => setBottomTab("scanner")}
              className={`btn ${bottomTab === "scanner" ? "btn-primary" : "btn-outline"}`}
              style={{ minHeight: "34px", padding: "0 12px", fontSize: "0.76rem" }}
            >
              <BarChart2 size={14} /> Market Scanner ({watchlistSnapshots.length})
            </button>
            <button
              type="button"
              onClick={() => setBottomTab("history")}
              className={`btn ${bottomTab === "history" ? "btn-primary" : "btn-outline"}`}
              style={{ minHeight: "34px", padding: "0 12px", fontSize: "0.76rem" }}
            >
              <Clock size={14} /> Signal History ({signalHistory.length})
            </button>
            <button
              type="button"
              onClick={() => setBottomTab("indicators")}
              className={`btn ${bottomTab === "indicators" ? "btn-primary" : "btn-outline"}`}
              style={{ minHeight: "34px", padding: "0 12px", fontSize: "0.76rem" }}
            >
              <Activity size={14} /> Volatility &amp; Geometry
            </button>
          </div>
          <span className="mono" style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
            Click any scanner row to load chart
          </span>
        </div>

        {bottomTab === "scanner" && (
          <div className="table-wrap">
            <table className="venom-table">
              <thead>
                <tr>
                  <th>Pair</th>
                  <th>Price</th>
                  <th>Signal</th>
                  <th>Classification</th>
                  <th>Structure</th>
                  <th>RSI(14)</th>
                  <th>ATR Regime</th>
                  <th>Confluence</th>
                </tr>
              </thead>
              <tbody>
                {watchlistSnapshots.map((row) => (
                  <tr
                    key={row.instrument}
                    onClick={() => {
                      setInstrument(row.instrument);
                      setAiStatus("idle");
                    }}
                    style={{
                      cursor: "pointer",
                      background: row.instrument === instrument ? "rgba(41, 121, 255, 0.08)" : "transparent",
                    }}
                  >
                    <td className="mono" style={{ fontWeight: 700 }}>{row.instrument}</td>
                    <td className="mono">{formatInstrumentPrice(row.instrument, row.lastClose)}</td>
                    <td><span className={directionBadgeClass(row.direction)}>{row.direction}</span></td>
                    <td><span className={strengthBadgeClass(row.strength)}>{row.strength}</span></td>
                    <td>{row.trendDirection}</td>
                    <td className="mono">{row.rsi14}</td>
                    <td className="mono">{row.volatilityRegime}</td>
                    <td className="mono" style={{ color: "var(--electric-blue-light)" }}>{row.structureScore}/100</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {bottomTab === "history" && (
          <div className="grid-2" style={{ gap: "12px" }}>
            {signalHistory.slice(0, compact ? 2 : 4).map((rec) => (
              <SignalCard
                key={rec.id}
                snapshot={rec.snapshot}
                compact
                onSelectPair={(pair) => {
                  setCategory("FOREX");
                  setInstrument(pair);
                }}
              />
            ))}
          </div>
        )}

        {bottomTab === "indicators" && snapshot && (
          <div className="grid-4" style={{ gap: "10px" }}>
            <div className="metric-box">
              <div className="eyebrow" style={{ fontSize: "0.62rem" }}>Body-to-Range Ratio</div>
              <div className="mono" style={{ fontSize: "1rem", fontWeight: 700, marginTop: "4px" }}>
                {(snapshot.bodyToRangeRatio * 100).toFixed(0)}%
              </div>
            </div>
            <div className="metric-box">
              <div className="eyebrow" style={{ fontSize: "0.62rem" }}>Upper / Lower Wick</div>
              <div className="mono" style={{ fontSize: "1rem", fontWeight: 700, marginTop: "4px" }}>
                {(snapshot.upperWickRatio * 100).toFixed(0)}% / {(snapshot.lowerWickRatio * 100).toFixed(0)}%
              </div>
            </div>
            <div className="metric-box">
              <div className="eyebrow" style={{ fontSize: "0.62rem" }}>ATR(14) &amp; Regime</div>
              <div className="mono" style={{ fontSize: "1rem", fontWeight: 700, marginTop: "4px" }}>
                {snapshot.atr14.toFixed(5)} • {snapshot.volatilityRegime}
              </div>
            </div>
            <div className="metric-box">
              <div className="eyebrow" style={{ fontSize: "0.62rem" }}>RSI(14) Momentum</div>
              <div className="mono" style={{ fontSize: "1rem", fontWeight: 700, marginTop: "4px" }}>
                {snapshot.rsi14} ({snapshot.momentumState})
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
