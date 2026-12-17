import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useVenom } from "../context/VenomContext";
import { VenomLogo } from "./VenomLogo";

const PRIMARY_NAV = [
  { to: "/", label: "Home" },
  { to: "/live", label: "Live Intelligence" },
  { to: "/scanner", label: "Market Scanner" },
  { to: "/signals", label: "Signal History" },
  { to: "/performance", label: "Performance" },
  { to: "/backtesting", label: "Backtesting" },
  { to: "/platforms", label: "Platforms" },
  { to: "/pricing", label: "Pricing" },
];

const ALL_DRAWER_LINKS = [
  { to: "/", label: "Home" },
  { to: "/live", label: "Live Intelligence" },
  { to: "/scanner", label: "Market Scanner" },
  { to: "/signals", label: "Signal History" },
  { to: "/performance", label: "Performance Center" },
  { to: "/backtesting", label: "Backtesting" },
  { to: "/methodology", label: "Methodology" },
  { to: "/platforms", label: "Platform Compatibility" },
  { to: "/about", label: "About VENOM" },
  { to: "/pricing", label: "Pricing & NayaPay" },
  { to: "/dashboard", label: "Customer Dashboard" },
  { to: "/subscription", label: "Activation Keys" },
  { to: "/telegram", label: "Telegram Connection" },
  { to: "/admin", label: "Admin Console" },
  { to: "/support", label: "Support" },
  { to: "/legal", label: "Legal & Risk Disclosure" },
  { to: "/login", label: "Login" },
  { to: "/register", label: "Register" },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, isAuthenticated, notice, clearNotice } = useVenom();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="venom-shell">
      <header className="venom-header">
        <div className="venom-container venom-header-inner">
          <Link to="/" className="venom-brand">
            <VenomLogo size={34} />
            <div>
              <div className="venom-brand-title">VENOM AGENT</div>
              <div className="venom-brand-sub">CANDLE MIND AI</div>
            </div>
          </Link>

          <nav className="venom-nav" aria-label="Primary Navigation">
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) => `venom-nav-link${isActive ? " active" : ""}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="venom-header-actions" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            {profile.role === "OWNER" && (
              <Link to="/admin" className="btn btn-outline" style={{ minHeight: "36px", padding: "0 12px" }}>
                Admin
              </Link>
            )}
            <Link
              to={isAuthenticated ? "/dashboard" : "/login"}
              className="btn btn-primary"
              style={{ minHeight: "36px", padding: "0 14px" }}
            >
              {isAuthenticated ? "Dashboard" : "Sign In"}
            </Link>
          </div>

          <button
            type="button"
            className="venom-mobile-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {mobileOpen && (
          <nav className="venom-mobile-drawer" aria-label="Mobile Navigation">
            {ALL_DRAWER_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) => `venom-nav-link${isActive ? " active" : ""}`}
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      {notice && (
        <div className="venom-container" style={{ marginTop: "12px" }}>
          <div className="banner" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.86rem" }}>{notice}</span>
            <button
              type="button"
              className="btn btn-outline"
              style={{ minHeight: "32px", padding: "0 12px" }}
              onClick={clearNotice}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main style={{ flex: 1 }}>{children}</main>

      <footer className="venom-footer">
        <div className="venom-container">
          <div className="grid-4" style={{ gap: "20px" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
                <VenomLogo size={28} />
                <strong style={{ fontFamily: "var(--font-display)" }}>VENOM AGENT</strong>
              </div>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.82rem", lineHeight: 1.55, margin: 0 }}>
                Operated by <strong>CANDLE MIND AI</strong>.<br />
                THINK BEYOND THE MARKET.<br />
                official.venom.ai@gmail.com
              </p>
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: "8px" }}>Terminal &amp; Research</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.84rem", color: "var(--text-secondary)" }}>
                <Link to="/live">Live Intelligence</Link>
                <Link to="/scanner">Market Scanner</Link>
                <Link to="/signals">Signal History</Link>
                <Link to="/performance">Performance Center</Link>
                <Link to="/backtesting">Backtesting</Link>
              </div>
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: "8px" }}>Platform &amp; Account</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.84rem", color: "var(--text-secondary)" }}>
                <Link to="/platforms">Platform Compatibility</Link>
                <Link to="/methodology">Methodology</Link>
                <Link to="/about">About VENOM</Link>
                <Link to="/pricing">Pricing &amp; NayaPay</Link>
                <Link to="/dashboard">Customer Dashboard</Link>
              </div>
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: "8px" }}>Governance</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.84rem", color: "var(--text-secondary)" }}>
                <Link to="/telegram">Telegram Connection</Link>
                <Link to="/subscription">Activation Keys</Link>
                <Link to="/support">Support</Link>
                <Link to="/legal">Legal &amp; Risk Disclosure</Link>
                <Link to="/privacy">Privacy Policy</Link>
              </div>
            </div>
          </div>
          <div style={{ marginTop: "20px", paddingTop: "14px", borderTop: "1px solid var(--border-subtle)", color: "var(--text-muted)", fontSize: "0.76rem", lineHeight: 1.5 }}>
            VENOM AGENT is an analytical market research and decision-support system. Unconnected feeds operate explicitly in DEMO MODE using simulated sample data. Nothing on this platform guarantees financial profits or constitutes investment advice.
          </div>
        </div>
      </footer>
    </div>
  );
};
