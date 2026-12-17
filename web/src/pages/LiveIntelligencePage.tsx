import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { TradingTerminal } from "../components/TradingTerminal";
import { MODEL_VERSION } from "../lib/quantEngine";

export const LiveIntelligencePage: React.FC = () => (
  <div className="venom-container page-section">
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px", flexWrap: "wrap" }}>
      <div>
        <div className="eyebrow">WORKSTATION • {MODEL_VERSION}</div>
        <h1 className="section-title">Live Intelligence Terminal</h1>
      </div>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
        <Link to="/scanner" className="btn btn-outline">
          Multi-Pair Scanner <ArrowRight size={14} />
        </Link>
        <Link to="/signals" className="btn btn-outline">
          Signal History <ArrowRight size={14} />
        </Link>
      </div>
    </div>

    <TradingTerminal />
  </div>
);

export default LiveIntelligencePage;
