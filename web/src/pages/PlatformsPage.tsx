import React, { useState } from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { useVenom } from "../context/VenomContext";
import type { IntegrationStatus, TradingPlatform } from "../types/venom";

function statusClass(status: IntegrationStatus): string {
  if (status === "OFFICIAL API VERIFIED") return "pill pill-emerald";
  if (status === "AUTHORIZED DATA AVAILABLE") return "pill pill-blue";
  if (status === "SIGNALS ONLY" || status === "NOT CONFIGURED") return "pill pill-amber";
  if (status === "UNAVAILABLE") return "pill pill-crimson";
  return "pill pill-neutral";
}

export const PlatformsPage: React.FC = () => {
  const { platforms } = useVenom();
  const [selected, setSelected] = useState<TradingPlatform>(platforms[0]);

  return (
    <div className="venom-container page-section">
      <div>
        <div className="eyebrow">EXTENSIBLE ADAPTER ARCHITECTURE</div>
        <h1 className="section-title">Platform Compatibility Center</h1>
        <p className="lead">
          Transparent integration verification across trading ecosystems. Zero broker cookie theft,
          password collection, or unauthorized automation.
        </p>
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {platforms.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelected(p)}
              className={`card ${selected.id === p.id ? "card-accent" : ""}`}
              style={{ textAlign: "left", cursor: "pointer", width: "100%" }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                <strong style={{ fontSize: "1.06rem", fontFamily: "var(--font-display)" }}>{p.name}</strong>
                <span className={statusClass(p.verificationStatus)}>{p.verificationStatus}</span>
              </div>
              <div style={{ color: "var(--electric-blue-light)", fontSize: "0.86rem", marginTop: "6px" }}>
                {p.integrationType}
              </div>
              <div style={{ color: "var(--text-secondary)", fontSize: "0.84rem", marginTop: "4px" }}>
                {p.marketCoverage}
              </div>
            </button>
          ))}
        </div>

        <div className="card card-accent" style={{ position: "sticky", top: "90px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <h2 style={{ margin: 0, fontFamily: "var(--font-display)" }}>{selected.name}</h2>
            <span className={statusClass(selected.verificationStatus)}>{selected.verificationStatus}</span>
          </div>
          <p style={{ color: "var(--electric-blue-light)", marginTop: "8px" }}>{selected.connectionStatus}</p>

          <div className="grid-2" style={{ marginTop: "14px" }}>
            <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
              <div className="eyebrow">Authorized Data</div>
              <div style={{ marginTop: "4px", fontWeight: 600 }}>
                {selected.authorizedDataAvailable ? "Available (API)" : "Not Authorized"}
              </div>
            </div>
            <div style={{ background: "var(--bg-obsidian)", padding: "12px", borderRadius: "10px" }}>
              <div className="eyebrow">Timeframes</div>
              <div className="mono" style={{ marginTop: "4px", fontWeight: 600 }}>
                {selected.supportedTimeframes.join(" / ")}
              </div>
            </div>
          </div>

          <div style={{ marginTop: "16px" }}>
            <div className="eyebrow">Available VENOM Features</div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
              {selected.availableFeatures.map((f) => (
                <span key={f} className="pill pill-neutral">{f}</span>
              ))}
            </div>
          </div>

          <div className="banner" style={{ marginTop: "16px" }}>
            <ShieldCheck size={18} color="#64a5ff" style={{ flexShrink: 0 }} />
            <div style={{ fontSize: "0.86rem", color: "var(--text-secondary)" }}>{selected.complianceNote}</div>
          </div>

          <a
            href={selected.officialWebsite}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary"
            style={{ width: "100%", marginTop: "16px" }}
          >
            Official Website <ExternalLink size={16} />
          </a>
        </div>
      </div>
    </div>
  );
};
