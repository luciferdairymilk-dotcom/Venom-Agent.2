import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Layers, ShieldCheck, Sparkles } from "lucide-react";
import { VenomThreeHero } from "../components/VenomThreeHero";
import { useVenom } from "../context/VenomContext";
import { isSupabaseConfigured } from "../lib/supabase";

export const HomePage: React.FC = () => {
  const { profile, campaigns, recordAdClick } = useVenom();
  const activeAd = campaigns.find((c) => c.isActive);

  return (
    <div className="venom-container page-section">
      {!isSupabaseConfigured && (
        <div className="banner">
          <Sparkles size={18} color="#64a5ff" style={{ flexShrink: 0, marginTop: "2px" }} />
          <div style={{ fontSize: "0.88rem", color: "var(--text-secondary)" }}>
            <strong style={{ color: "var(--text-primary)" }}>Preview Sandbox Active:</strong> Configure{" "}
            <span className="mono">VITE_SUPABASE_URL</span>,{" "}
            <span className="mono">VITE_SUPABASE_ANON_KEY</span>, and{" "}
            <span className="mono">VITE_VENOM_API_BASE_URL</span> in Cloudflare Pages to enable live Supabase persistence and server-side Gemini reasoning.
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="hero-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <span className="pill pill-blue">CANDLE MIND AI</span>
            <span className="pill pill-emerald">THINK BEYOND THE MARKET.</span>
          </div>

          <h1 className="display-hero">
            THE MARKET NEVER STOPS.
            <br />
            NEITHER DOES INTELLIGENCE.
          </h1>

          <p className="lead" style={{ maxWidth: "600px", margin: 0 }}>
            Meet VENOM AGENT — an intelligent market research system designed to analyze price action,
            evaluate market conditions and identify potential opportunities across supported trading
            ecosystems.
          </p>

          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", paddingTop: "6px" }}>
            <Link to="/how-it-works" className="btn btn-primary">
              EXPLORE VENOM <ArrowRight size={16} />
            </Link>
            <Link to="/live" className="btn btn-outline" style={{ color: "var(--venom-emerald)" }}>
              VIEW LIVE INTELLIGENCE
            </Link>
          </div>
        </div>

        <div>
          <VenomThreeHero />
        </div>
      </section>

      {/* Product Narrative */}
      <section style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
        <div>
          <div className="eyebrow">ARCHITECTURE OF EDGE</div>
          <h2 className="section-title">Three Pillars of Quantitative Discipline</h2>
        </div>

        <div className="grid-3">
          <div className="card card-accent">
            <span className="pill pill-amber">01 • SIGNAL DISCIPLINE</span>
            <h3 style={{ margin: "12px 0 8px", fontFamily: "var(--font-display)" }}>
              WAIT Is a Valid Decision
            </h3>
            <p style={{ color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
              No forced daily signal quotas. Whenever higher-timeframe structure conflicts with
              candle geometry or ATR compresses, VENOM issues WAIT instead of noise.
            </p>
          </div>

          <div className="card">
            <span className="pill pill-blue">02 • COMPUTED EVIDENCE</span>
            <h3 style={{ margin: "12px 0 8px", fontFamily: "var(--font-display)" }}>
              Gemini Explains Real Metrics
            </h3>
            <p style={{ color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
              Body/wick ratios, engulfing/pin/inside patterns, BOS/CHOCH, and liquidity sweeps are
              computed deterministically first. Server-side Gemini explains only verified metrics.
            </p>
          </div>

          <div className="card">
            <span className="pill pill-emerald">03 • OTC ISOLATION</span>
            <h3 style={{ margin: "12px 0 8px", fontFamily: "var(--font-display)" }}>
              Strict Feed Separation
            </h3>
            <p style={{ color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
              Standard Forex, synthetic indices, and broker OTC streams remain strictly isolated.
              VENOM never substitutes ordinary Forex quotes for Quotex or Pocket OTC.
            </p>
          </div>
        </div>
      </section>

      {/* Ecosystem & Research Links */}
      <section className="grid-2">
        <div className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "14px" }}>
          <div>
            <Layers size={22} color="#64a5ff" />
            <h3 style={{ margin: "10px 0 6px", fontFamily: "var(--font-display)" }}>
              Multi-Platform Adapter Registry
            </h3>
            <p style={{ color: "var(--text-secondary)", margin: 0, lineHeight: 1.6 }}>
              Inspect exact integration status for Quotex, Pocket Option, Deriv, Binomo, IQ Option,
              and Olymp Trade without unverified claims or broker credential scraping.
            </p>
          </div>
          <div>
            <Link to="/platforms" className="btn btn-outline">
              Open Compatibility Center
            </Link>
          </div>
        </div>

        <div className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "14px" }}>
          <div>
            <ShieldCheck size={22} color="#00e676" />
            <h3 style={{ margin: "10px 0 6px", fontFamily: "var(--font-display)" }}>
              Transparent Proof & Walk-Forward Lab
            </h3>
            <p style={{ color: "var(--text-secondary)", margin: 0, lineHeight: 1.6 }}>
              Review strictly separated Historical Backtest, Forward Paper, and Verified Live
              tracks with sample sizes, payout expectancy, and zero-lookahead validation.
            </p>
          </div>
          <div>
            <Link to="/performance" className="btn btn-outline">
              Open Performance Center
            </Link>
          </div>
        </div>
      </section>

      {!profile.adFree && activeAd && (
        <section className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
          <div>
            <div className="eyebrow">SPONSORED • {activeAd.sponsorName}</div>
            <div style={{ fontWeight: 600, marginTop: "4px" }}>{activeAd.title}</div>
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
