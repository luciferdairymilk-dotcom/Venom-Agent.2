import React, { lazy, Suspense, useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Layers, ShieldCheck } from "lucide-react";
import { SignalCard } from "../components/SignalCard";
import { TradingTerminal } from "../components/TradingTerminal";
import { useVenom } from "../context/VenomContext";
import { analyzeMarketSnapshot, buildSampleCandles } from "../lib/quantEngine";

const VenomThreeHero = lazy(() => import("../components/VenomThreeHero"));

export const HomePage: React.FC = () => {
  const { profile, watchlist, campaigns, recordAdClick } = useVenom();
  const activeAd = campaigns.find((c) => c.isActive);

  const featuredSignals = useMemo(
    () =>
      watchlist
        .slice(0, 3)
        .map((pair) => {
          const candles = buildSampleCandles(pair, "FOREX", "15m", 64);
          const htf = buildSampleCandles(pair, "FOREX", "1h", 48);
          return analyzeMarketSnapshot(pair, "FOREX", "15m", candles, htf);
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [watchlist],
  );

  return (
    <div className="venom-container page-section" style={{ gap: "26px" }}>
      {/* Compact Institutional Masthead + 3D Serpent Prism */}
      <section className="hero-masthead">
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <span className="pill pill-blue">CANDLE MIND AI</span>
            <span className="pill pill-emerald">THINK BEYOND THE MARKET.</span>
            <span className="pill pill-amber">DEMO MODE • SIMULATED FEED</span>
          </div>

          <h1 className="display-hero">
            Institutional Market Structure &amp; Price-Action Intelligence.
          </h1>

          <p className="lead" style={{ maxWidth: "660px", margin: 0 }}>
            VENOM AGENT computes candlestick geometry, break-of-structure, ATR volatility regimes,
            and multi-timeframe confluence across configurable Forex pairs—delivering disciplined
            UP, DOWN, or WAIT signals with server-side Gemini evidence analysis.
          </p>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", paddingTop: "4px" }}>
            <Link to="/live" className="btn btn-primary">
              Full Terminal Workspace <ArrowRight size={15} />
            </Link>
            <Link to="/scanner" className="btn btn-outline">
              Open Market Scanner
            </Link>
            <Link to="/platforms" className="btn btn-outline">
              Platform Compatibility
            </Link>
          </div>
        </div>

        <Suspense
          fallback={
            <div
              className="card"
              style={{
                height: "240px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--text-muted)",
              }}
            >
              Initializing 3D Emblem...
            </div>
          }
        >
          <VenomThreeHero height={240} />
        </Suspense>
      </section>

      {/* Primary First-Screen Trading Terminal Preview */}
      <TradingTerminal compact />

      {/* Featured Institutional Signal Cards */}
      <section style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px", flexWrap: "wrap" }}>
          <div>
            <div className="eyebrow">STRUCTURED SIGNAL CARDS • 15M SAMPLE</div>
            <h2 className="section-title">Decision-Support Signal Anatomy</h2>
          </div>
          <Link to="/signals" className="btn btn-outline">
            View Full Signal History <ArrowRight size={14} />
          </Link>
        </div>

        <div className="grid-3">
          {featuredSignals.map((sig) => (
            <SignalCard key={sig.id} snapshot={sig} />
          ))}
        </div>
      </section>

      {/* Quantitative Discipline Architecture */}
      <section className="grid-3">
        <div className="card">
          <span className="pill pill-amber">01 • SIGNAL DISCIPLINE</span>
          <h3 style={{ margin: "10px 0 6px", fontFamily: "var(--font-display)", fontSize: "1.06rem" }}>
            WAIT Is an Active Output
          </h3>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.86rem", lineHeight: 1.55, margin: 0 }}>
            Zero forced daily quotas. When higher-timeframe bias conflicts with candle structure or
            momentum stalls, VENOM issues WAIT without an entry coordinate.
          </p>
        </div>

        <div className="card">
          <span className="pill pill-blue">02 • VERIFIED METRICS</span>
          <h3 style={{ margin: "10px 0 6px", fontFamily: "var(--font-display)", fontSize: "1.06rem" }}>
            Deterministic First, AI Second
          </h3>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.86rem", lineHeight: 1.55, margin: 0 }}>
            OHLC integrity, ATR(14), RSI(14), S/R bounds, and BOS/CHOCH are computed before
            server-side Gemini explains the evidence.
          </p>
        </div>

        <div className="card">
          <span className="pill pill-emerald">03 • FEED ISOLATION</span>
          <h3 style={{ margin: "10px 0 6px", fontFamily: "var(--font-display)", fontSize: "1.06rem" }}>
            Strict Forex vs OTC Separation
          </h3>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.86rem", lineHeight: 1.55, margin: 0 }}>
            Standard FX quotes are never substituted for broker-specific OTC streams. Unconnected
            feeds remain explicitly marked DEMO MODE or NOT CONFIGURED.
          </p>
        </div>
      </section>

      {/* Ecosystem & Transparent Proof */}
      <section className="grid-2">
        <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Layers size={18} color="#69a7ff" />
              <strong style={{ fontFamily: "var(--font-display)" }}>Broker &amp; Platform Registry</strong>
            </div>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: "6px 0 0" }}>
              Honest adapter verification for Quotex, Pocket Option, Deriv, Binomo, IQ Option, and Olymp Trade.
            </p>
          </div>
          <Link to="/platforms" className="btn btn-outline">Open Registry</Link>
        </div>

        <div className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <ShieldCheck size={18} color="#00e676" />
              <strong style={{ fontFamily: "var(--font-display)" }}>Performance &amp; Walk-Forward Lab</strong>
            </div>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: "6px 0 0" }}>
              Separated Backtest, Forward Paper, and Verified Live ledgers with zero-lookahead enforcement.
            </p>
          </div>
          <Link to="/performance" className="btn btn-outline">Open Proof Center</Link>
        </div>
      </section>

      {!profile.adFree && activeAd && (
        <section className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
          <div>
            <div className="eyebrow">MEMBERSHIP • {activeAd.sponsorName}</div>
            <div style={{ fontWeight: 600, fontSize: "0.92rem", marginTop: "3px" }}>{activeAd.title}</div>
          </div>
          <Link
            to={activeAd.targetPath}
            className="btn btn-primary"
            onClick={() => recordAdClick(activeAd.id)}
          >
            {activeAd.ctaLabel}
          </Link>
        </section>
      )}
    </div>
  );
};

export default HomePage;
