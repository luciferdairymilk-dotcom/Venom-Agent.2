import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useVenom } from "../context/VenomContext";
import { VenomLogo } from "./VenomLogo";

const NAV_ITEMS = [
  { to: "/", label: "Home" },
  { to: "/live", label: "Live Intelligence" },
  { to: "/platforms", label: "Ecosystem" },
  { to: "/performance", label: "Performance" },
  { to: "/backtesting", label: "Backtesting Lab" },
  { to: "/pricing", label: "Pricing" },
  { to: "/dashboard", label: "Dashboard" },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, isAuthenticated, notice, clearNotice } = useVenom();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="venom-shell">
      <header className="venom-header">
        <div className="venom-container venom-header-inner">
          <Link to="/" className="venom-brand" onClick={() => setMobileOpen(false)}>
            <VenomLogo size={36} />
            <div>
              <div className="venom-brand-title">VENOM AGENT</div>
              <div className="venom-brand-sub">CANDLE MIND AI</div>
            </div>
          </Link>

          <nav className="venom-nav" aria-label="Primary">
            {NAV_ITEMS.map((item) => (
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
              <Link to="/admin" className="btn btn-outline" style={{ minHeight: "40px", padding: "0 14px" }}>
                Admin
              </Link>
            )}
            <Link
              to={isAuthenticated ? "/dashboard" : "/login"}
              className="btn btn-primary"
              style={{ minHeight: "40px", padding: "0 16px" }}
            >
              {isAuthenticated ? profile.role : "Sign In"}
            </Link>
          </div>

          <button
            type="button"
            className="venom-mobile-toggle"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {mobileOpen && (
          <div className="venom-mobile-drawer">
            {[
              ...NAV_ITEMS,
              { to: "/about", label: "About VENOM" },
              { to: "/how-it-works", label: "How VENOM Works" },
              { to: "/methodology", label: "Research Methodology" },
              { to: "/telegram", label: "Telegram Connection" },
              { to: "/subscription", label: "Subscription" },
              { to: "/admin", label: "Admin Console" },
              { to: "/support", label: "Support" },
              { to: "/login", label: "Login" },
              { to: "/register", label: "Registration" },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className="venom-nav-link"
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      {notice && (
        <div className="venom-container" style={{ marginTop: "14px" }}>
          <div className="banner" style={{ justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.9rem" }}>{notice}</span>
            <button
              type="button"
              className="btn btn-outline"
              style={{ minHeight: "34px", padding: "0 12px" }}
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
          <div className="grid-4" style={{ gap: "24px" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "10px" }}>
                <VenomLogo size={30} />
                <strong style={{ fontFamily: "var(--font-display)" }}>VENOM AGENT</strong>
              </div>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.86rem", lineHeight: 1.6 }}>
                Operated by <strong>CANDLE MIND AI</strong>.<br />
                THINK BEYOND THE MARKET.<br />
                Contact: official.venom.ai@gmail.com
              </p>
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: "10px" }}>Intelligence</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                <Link to="/live">Live Intelligence</Link>
                <Link to="/platforms">Platform Ecosystem</Link>
                <Link to="/performance">Performance Center</Link>
                <Link to="/backtesting">Backtesting Lab</Link>
              </div>
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: "10px" }}>Company & Account</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                <Link to="/about">About VENOM</Link>
                <Link to="/how-it-works">How VENOM Works</Link>
                <Link to="/methodology">Research Methodology</Link>
                <Link to="/pricing">Pricing & NayaPay</Link>
                <Link to="/telegram">Telegram Connection</Link>
              </div>
            </div>
            <div>
              <div className="eyebrow" style={{ marginBottom: "10px" }}>Governance</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                <Link to="/subscription">Subscription Management</Link>
                <Link to="/admin">Founder Admin Dashboard</Link>
                <Link to="/support">Support Desk</Link>
                <Link to="/privacy">Privacy Policy</Link>
                <Link to="/terms">Terms & Risk Disclosure</Link>
              </div>
            </div>
          </div>
          <div style={{ marginTop: "24px", paddingTop: "18px", borderTop: "1px solid var(--border-subtle)", color: "var(--text-muted)", fontSize: "0.8rem" }}>
            VENOM AGENT is an analytical market research and decision-support platform. It does not guarantee profits or represent confidence scores as proven win probability.
          </div>
        </div>
      </footer>
    </div>
  );
};
