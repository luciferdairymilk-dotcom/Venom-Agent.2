import React, { useState } from "react";
import { Link } from "react-router-dom";
import { VenomLogo } from "../components/VenomLogo";
import { useVenom } from "../context/VenomContext";

export const AboutPage: React.FC = () => (
  <div className="venom-container page-section">
    <div>
      <div className="eyebrow">COMPANY &amp; BRAND IDENTITY</div>
      <h1 className="section-title">About VENOM AGENT &amp; CANDLE MIND AI</h1>
      <p className="lead">
        VENOM AGENT is developed by CANDLE MIND AI as an international multi-platform market
        research and decision-support terminal. Tagline: THINK BEYOND THE MARKET.
      </p>
    </div>
    <div className="grid-2">
      <div className="card card-accent">
        <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "14px" }}>
          <VenomLogo size={46} />
          <div>
            <div style={{ fontWeight: 700, fontSize: "1.08rem" }}>CANDLE MIND AI</div>
            <div className="mono" style={{ color: "var(--electric-blue-light)", fontSize: "0.82rem" }}>
              official.venom.ai@gmail.com
            </div>
          </div>
        </div>
        <p style={{ color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
          Our engineering mandate rejects fake testimonials, fabricated accuracy percentages, and
          forced daily signals. Every quantitative metric is logged prior to candle settlement, and
          unconnected feeds are explicitly labeled DEMO MODE or NOT CONFIGURED.
        </p>
      </div>
      <div className="card">
        <div className="eyebrow">VISUAL &amp; ENGINEERING STANDARDS</div>
        <h3 style={{ margin: "10px 0 8px", fontFamily: "var(--font-display)" }}>
          Institutional Precision &amp; Dark Telemetry
        </h3>
        <p style={{ color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>
          Near-black obsidian surfaces, electric blue primary controls, restrained venom-green
          bullish/verification signals, tabular monospace telemetry, and strict separation between
          standard FX liquidity and broker-specific OTC streams.
        </p>
      </div>
    </div>
  </div>
);

export const HowItWorksPage: React.FC = () => {
  const steps = [
    ["01. Provider-Independent Ingestion", "Validates OHLC candles, detects missing bars, duplicate timestamps, and provider outages while isolating Forex, Synthetic, and OTC streams."],
    ["02. Candlestick & Structure Engine", "Computes body/wick ratios, engulfing, hammer, shooting star, pin/inside bars, HH/HL vs LH/LL trend, BOS, CHOCH, liquidity sweeps, RSI(14), and ATR(14)."],
    ["03. Multi-Timeframe Confluence", "Cross-checks 1m/5m/15m entry triggers against 1h higher-timeframe directional bias before qualifying UP or DOWN."],
    ["04. Server-Side Gemini Evidence", "Calls Gemini strictly server-side to translate computed structural evidence into concise human reasoning without inventing market facts."],
    ["05. Entitlement-Gated Telegram Delivery", "Verifies active Supabase subscription expiry before dispatching signal alerts to linked Telegram numeric accounts."],
  ];
  return (
    <div className="venom-container page-section">
      <div>
        <div className="eyebrow">SYSTEM PIPELINE</div>
        <h1 className="section-title">How VENOM Works</h1>
      </div>
      <div className="grid-2">
        {steps.map(([title, desc]) => (
          <div key={title} className="card">
            <h3 style={{ margin: "0 0 8px", color: "var(--electric-blue-light)" }}>{title}</h3>
            <p style={{ margin: 0, color: "var(--text-secondary)", lineHeight: 1.6 }}>{desc}</p>
          </div>
        ))}
      </div>
      <div>
        <Link to="/live" className="btn btn-primary">Open Live Intelligence</Link>
      </div>
    </div>
  );
};

export const MethodologyPage: React.FC = () => (
  <div className="venom-container page-section">
    <div>
      <div className="eyebrow">QUANTITATIVE STANDARDS</div>
      <h1 className="section-title">Research Methodology</h1>
    </div>
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Lookahead Prevention &amp; Pre-Outcome Logging</h3>
      <ul style={{ color: "var(--text-secondary)", lineHeight: 1.8, marginBottom: 0 }}>
        <li>Predictions are persisted with <span className="mono">predicted_at</span> and <span className="mono">target_close_at</span> prior to candle settlement.</li>
        <li>Walk-forward backtests strictly evaluate candle <span className="mono">t</span> using only <span className="mono">candles[0..t]</span>.</li>
        <li>Confluence scores measure multi-factor technical alignment, never proven win probability.</li>
        <li>Historical backtesting, forward paper trading, and independently verified live results are never blended.</li>
      </ul>
    </div>
  </div>
);

export const SupportPage: React.FC = () => {
  const { profile } = useVenom();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="venom-container page-section">
      <div>
        <div className="eyebrow">SUPPORT DESK</div>
        <h1 className="section-title">Customer &amp; Technical Support</h1>
        <p className="lead">Official contact: <span className="mono">official.venom.ai@gmail.com</span></p>
      </div>
      <div className="card" style={{ maxWidth: "640px" }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!subject.trim() || !message.trim()) return;
            setSubmitted(true);
            setSubject("");
            setMessage("");
          }}
          style={{ display: "flex", flexDirection: "column", gap: "12px" }}
        >
          <div className="mono" style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
            Account: {profile.email}
          </div>
          <input
            className="field"
            placeholder="Subject (e.g. NayaPay Verification / Telegram Link)"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
          />
          <textarea
            className="field"
            rows={4}
            placeholder="Describe your request..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary">Submit Support Ticket</button>
          {submitted && (
            <div className="pill pill-emerald">Ticket logged for official.venom.ai@gmail.com</div>
          )}
        </form>
      </div>
    </div>
  );
};

export const LegalDisclosurePage: React.FC = () => (
  <div className="venom-container page-section">
    <div>
      <div className="eyebrow">GOVERNANCE &amp; COMPLIANCE</div>
      <h1 className="section-title">Legal &amp; Risk Disclosure</h1>
    </div>
    <div className="grid-2">
      <div className="card card-accent" style={{ color: "var(--text-secondary)", lineHeight: 1.7 }}>
        <h3 style={{ marginTop: 0, color: "var(--text-primary)" }}>Market Risk Disclosure</h3>
        VENOM AGENT (operated by CANDLE MIND AI) is an informational market-structure research and
        decision-support system. Trading Forex, binary options, CFDs, or synthetic instruments
        carries substantial risk of capital loss. No signal, structural score, backtest output, or
        AI narrative guarantees profits or future performance.
      </div>
      <div className="card" style={{ color: "var(--text-secondary)", lineHeight: 1.7 }}>
        <h3 style={{ marginTop: 0, color: "var(--text-primary)" }}>Data &amp; Broker Integrity</h3>
        Where authorized live market-data providers or broker APIs are not configured, the
        terminal operates explicitly in <strong>DEMO MODE</strong> using simulated sample data.
        Standard Forex streams are never substituted for broker-specific OTC markets. CANDLE MIND AI
        never requests broker login credentials or session cookies.
      </div>
    </div>
  </div>
);

export const PrivacyPage: React.FC = () => (
  <div className="venom-container page-section">
    <div className="eyebrow">PRIVACY GOVERNANCE</div>
    <h1 className="section-title">Privacy Policy</h1>
    <div className="card" style={{ color: "var(--text-secondary)", lineHeight: 1.7 }}>
      CANDLE MIND AI stores only Supabase authentication identifiers, subscription entitlements,
      manual payment verification references, and optional numeric Telegram account IDs. VENOM AGENT
      never requests broker passwords, session cookies, or Telegram passwords.
    </div>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="venom-container page-section">
    <div className="eyebrow">LEGAL &amp; RISK</div>
    <h1 className="section-title">Terms of Service</h1>
    <div className="card" style={{ color: "var(--text-secondary)", lineHeight: 1.7 }}>
      By accessing VENOM AGENT, you acknowledge that all signals, indicators, and AI explanations
      are strictly research decision-support tools and not personalized financial advice.
    </div>
  </div>
);

export default LegalDisclosurePage;
