import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useVenom } from "../context/VenomContext";
import { FOREX_WATCHLIST } from "../lib/quantEngine";
import {
  adminScannerCommand,
  fetchAdminScannerStatus,
  isBackendApiConfigured,
  isSupabaseConfigured,
} from "../lib/supabase";
import type { ScannerTelemetrySnapshot, TimeframeCode } from "../types/venom";

export const PricingPage: React.FC = () => {
  const { plans, submitNayaPay } = useVenom();
  const [selectedPlan, setSelectedPlan] = useState(plans[2]);
  const [txRef, setTxRef] = useState("");
  const [proofName, setProofName] = useState<string | null>(null);

  return (
    <div className="venom-container page-section">
      <div>
        <div className="eyebrow">MEMBERSHIP &amp; NAYAPAY CHECKOUT</div>
        <h1 className="section-title">Pricing &amp; Institutional Tiers</h1>
        <p className="lead">
          Subscription entitlements and expirations are enforced via Supabase Row-Level Security.
          NayaPay transfers undergo manual verification before activation credentials are issued.
        </p>
      </div>

      <div className="grid-3">
        {plans.map((p) => (
          <div key={p.id} className={`card ${selectedPlan.id === p.id ? "card-accent" : ""}`} style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "14px" }}>
            <div>
              <div className="eyebrow">{p.durationDays === 0 ? "FREE TIER" : `${p.durationDays} DAYS`}</div>
              <h3 style={{ margin: "8px 0 6px", fontFamily: "var(--font-display)" }}>{p.name}</h3>
              <div className="mono" style={{ fontSize: "1.35rem", fontWeight: 700, color: "var(--venom-emerald)" }}>
                {p.pricePkr === 0 ? "PKR 0" : `PKR ${p.pricePkr.toLocaleString()}`}
              </div>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.86rem", lineHeight: 1.55 }}>{p.description}</p>
            </div>
            {p.pricePkr > 0 && (
              <button type="button" className="btn btn-outline" onClick={() => setSelectedPlan(p)}>
                {selectedPlan.id === p.id ? "Selected for NayaPay" : `Select ${p.name}`}
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="card card-accent" style={{ maxWidth: "700px" }}>
        <h2 style={{ marginTop: 0, fontFamily: "var(--font-display)", fontSize: "1.25rem" }}>
          NayaPay Checkout — {selectedPlan.name} (PKR {selectedPlan.pricePkr.toLocaleString()})
        </h2>
        <div className="banner" style={{ marginBottom: "14px" }}>
          <div style={{ fontSize: "0.86rem", lineHeight: 1.6 }}>
            <strong>Receiving NayaPay Contact:</strong> <span className="mono">+92 316 1034858</span><br />
            1. Transfer exact plan amount via NayaPay.<br />
            2. Enter Transaction Reference &amp; attach receipt screenshot.<br />
            3. Submission enters <strong>PENDING APPROVAL</strong> until verified by Admin. Screenshots are never auto-trusted.
          </div>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await submitNayaPay(selectedPlan, txRef, proofName);
            setTxRef("");
          }}
          style={{ display: "flex", flexDirection: "column", gap: "12px" }}
        >
          <input
            className="field"
            placeholder="NayaPay Transaction Reference ID"
            value={txRef}
            onChange={(e) => setTxRef(e.target.value)}
            required
          />
          <input
            type="file"
            accept="image/*"
            className="field"
            onChange={(e) => setProofName(e.target.files?.[0]?.name || null)}
          />
          <button type="submit" className="btn btn-primary">Submit NayaPay Proof for Approval</button>
        </form>
      </div>
    </div>
  );
};

export const LoginPage: React.FC = () => {
  const { signIn, toggleFounderPreview } = useVenom();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="venom-container page-section" style={{ maxWidth: "480px" }}>
      <div className="card card-accent">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
          <div className="eyebrow">ACCOUNT AUTHENTICATION</div>
          <span className={`pill ${isSupabaseConfigured ? "pill-emerald" : "pill-amber"}`}>
            {isSupabaseConfigured ? "SUPABASE CONNECTED" : "LOCAL SESSION"}
          </span>
        </div>
        <h1 className="section-title">Sign In to VENOM AGENT</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await signIn(email, password)) navigate("/dashboard");
          }}
          style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "12px" }}
        >
          <input className="field" type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="field" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="submit" className="btn btn-primary">Sign In</button>
        </form>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "14px", gap: "8px", flexWrap: "wrap" }}>
          <Link to="/register" className="btn btn-outline" style={{ flex: 1 }}>Create Account</Link>
          <button
            type="button"
            className="btn btn-outline"
            style={{ flex: 1 }}
            onClick={() => {
              toggleFounderPreview();
              navigate("/admin");
            }}
          >
            Founder Access
          </button>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register } = useVenom();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="venom-container page-section" style={{ maxWidth: "480px" }}>
      <div className="card card-accent">
        <div className="eyebrow">NEW RESEARCH ACCOUNT</div>
        <h1 className="section-title">Register</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await register(email, fullName, password)) navigate("/dashboard");
          }}
          style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "12px" }}
        >
          <input className="field" placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          <input className="field" type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="field" type="password" placeholder="Password (6+ chars)" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="submit" className="btn btn-primary">Create Account</button>
        </form>
      </div>
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const { profile, signOut, toggleFounderPreview } = useVenom();
  return (
    <div className="venom-container page-section">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <div className="eyebrow">CUSTOMER WORKSPACE</div>
          <h1 className="section-title">{profile.fullName}</h1>
          <div className="mono" style={{ color: "var(--text-secondary)", fontSize: "0.86rem" }}>{profile.email}</div>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-outline" onClick={toggleFounderPreview}>
            {profile.role === "OWNER" ? "Switch to Customer View" : "Switch to Founder OWNER"}
          </button>
          <button type="button" className="btn btn-danger" onClick={signOut}>Sign Out</button>
        </div>
      </div>

      <div className="grid-3">
        <div className="card">
          <div className="eyebrow">Role</div>
          <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 700, marginTop: "6px" }}>{profile.role}</div>
        </div>
        <div className="card">
          <div className="eyebrow">Active Plan</div>
          <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 700, marginTop: "6px" }}>{profile.activePlanCode}</div>
        </div>
        <div className="card">
          <div className="eyebrow">Subscription Status</div>
          <div className="mono" style={{ fontSize: "1.15rem", fontWeight: 700, color: "var(--venom-emerald)", marginTop: "6px" }}>
            {profile.subscriptionStatus}
          </div>
        </div>
      </div>

      <div className="grid-4">
        <Link to="/live" className="card card-accent"><strong>Live Intelligence</strong><p style={{ color: "var(--text-secondary)", fontSize: "0.84rem" }}>Open full terminal &amp; AI reasoning.</p></Link>
        <Link to="/pricing" className="card"><strong>Upgrade via NayaPay</strong><p style={{ color: "var(--text-secondary)", fontSize: "0.84rem" }}>Choose a plan and upload NayaPay proof.</p></Link>
        <Link to="/subscription" className="card"><strong>Redeem Activation Key</strong><p style={{ color: "var(--text-secondary)", fontSize: "0.84rem" }}>Bind your one-time VNM credential.</p></Link>
        <Link to="/telegram" className="card"><strong>Telegram Signal Bot</strong><p style={{ color: "var(--text-secondary)", fontSize: "0.84rem" }}>Link numeric ID with single-use token.</p></Link>
      </div>
    </div>
  );
};

export const SubscriptionPage: React.FC = () => {
  const { profile, redeemActivationKey } = useVenom();
  const [keyInput, setKeyInput] = useState("");
  return (
    <div className="venom-container page-section" style={{ maxWidth: "620px" }}>
      <div className="eyebrow">LICENSE &amp; ENTITLEMENTS</div>
      <h1 className="section-title">Subscription &amp; Activation Keys</h1>
      <div className="card card-accent">
        <div style={{ marginBottom: "14px" }}>
          <div>Current Plan: <strong className="mono">{profile.activePlanCode}</strong></div>
          <div>Status: <strong className="mono">{profile.subscriptionStatus}</strong></div>
          {profile.expiresAtIso && <div>Expires: <span className="mono">{profile.expiresAtIso}</span></div>}
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await redeemActivationKey(keyInput);
            setKeyInput("");
          }}
          style={{ display: "flex", flexDirection: "column", gap: "12px" }}
        >
          <input className="field mono" placeholder="VNM-XXXX-XXXX" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} required />
          <button type="submit" className="btn btn-emerald">Activate Credential</button>
        </form>
      </div>
    </div>
  );
};

export const TelegramPage: React.FC = () => {
  const { telegram, generateTelegramToken, verifyTelegramId, disconnectTelegram, updateTelegramPrefs } = useVenom();
  const [numericId, setNumericId] = useState("");

  return (
    <div className="venom-container page-section" style={{ maxWidth: "700px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "10px", flexWrap: "wrap" }}>
        <div>
          <div className="eyebrow">MODULAR TELEGRAM NOTIFICATION ADAPTER</div>
          <h1 className="section-title">Telegram Connection</h1>
        </div>
        <span className="pill pill-amber">
          BOT: {telegram.botStatus} • READY FOR FUTURE CONNECTION
        </span>
      </div>

      <div className="banner">
        <div style={{ fontSize: "0.84rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
          <strong style={{ color: "var(--text-primary)" }}>Architecture Status:</strong>{" "}
          A single official VENOM AGENT bot serves all entitled subscribers securely via
          one-time expiring link codes. The bot token is kept strictly server-side and remains
          disconnected until you attach it in backend environment secrets.
        </div>
      </div>

      <div className="card card-accent" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <div style={{ color: "var(--text-secondary)", fontSize: "0.88rem" }}>
          Zero-password verification: generate a single-use token, send it to the official bot once connected, and bind your numeric Telegram Account ID.
        </div>
        {telegram.isLinked ? (
          <>
            <span className="pill pill-emerald">LINKED ID: {telegram.telegramNumericId}</span>
            <button type="button" className="btn btn-danger" onClick={disconnectTelegram}>Disconnect Telegram</button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary" onClick={generateTelegramToken}>
              Generate Single-Use Link Token
            </button>
            {telegram.pendingToken && (
              <div className="mono" style={{ color: "var(--venom-emerald)" }}>Token: {telegram.pendingToken}</div>
            )}
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <input
                className="field mono"
                style={{ flex: 1 }}
                placeholder="Numeric Telegram ID (e.g. 987654321)"
                value={numericId}
                onChange={(e) => setNumericId(e.target.value)}
              />
              <button type="button" className="btn btn-emerald" onClick={() => verifyTelegramId(numericId)}>
                Verify &amp; Link
              </button>
            </div>
          </>
        )}
        <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "12px", display: "grid", gap: "8px", fontSize: "0.86rem" }}>
          <div className="eyebrow">Signal Strength Delivery Filters</div>
          <label><input type="checkbox" checked={telegram.notifyExceptional} onChange={(e) => updateTelegramPrefs({ notifyExceptional: e.target.checked })} /> EXCEPTIONAL Signals</label>
          <label><input type="checkbox" checked={telegram.notifyStrong} onChange={(e) => updateTelegramPrefs({ notifyStrong: e.target.checked })} /> STRONG Signals</label>
          <label><input type="checkbox" checked={telegram.notifyNormal} onChange={(e) => updateTelegramPrefs({ notifyNormal: e.target.checked })} /> NORMAL Signals</label>
          <label><input type="checkbox" checked={telegram.notifyWeak} onChange={(e) => updateTelegramPrefs({ notifyWeak: e.target.checked })} /> WEAK Observations (Watchlist)</label>
          <div className="eyebrow" style={{ marginTop: "6px" }}>System &amp; Account Alerts</div>
          <label><input type="checkbox" checked={telegram.notifyMarketAlerts} onChange={(e) => updateTelegramPrefs({ notifyMarketAlerts: e.target.checked })} /> Market &amp; Provider Health Alerts</label>
          <label><input type="checkbox" checked={telegram.notifyExpiryWarnings} onChange={(e) => updateTelegramPrefs({ notifyExpiryWarnings: e.target.checked })} /> Subscription Expiry Warnings</label>
          <label><input type="checkbox" checked={telegram.notifyRenewalReminders} onChange={(e) => updateTelegramPrefs({ notifyRenewalReminders: e.target.checked })} /> Renewal Reminders</label>
        </div>
      </div>
    </div>
  );
};

export const AdminDashboardPage: React.FC = () => {
  const { profile, accessToken, watchlist, payments, keys, plans, campaigns, auditLogs, approvePayment, rejectPayment, revokeKey, updatePlanPricing } = useVenom();
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [scanner, setScanner] = useState<ScannerTelemetrySnapshot | null>(null);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [scannerBusy, setScannerBusy] = useState(false);
  const [selectedPairs, setSelectedPairs] = useState<string[]>(watchlist);
  const [selectedTfs, setSelectedTfs] = useState<TimeframeCode[]>(["1m", "5m", "15m", "1h"]);

  const refreshScanner = async () => {
    if (!isBackendApiConfigured) {
      setScannerError("Backend API URL (VITE_VENOM_API_BASE_URL) not configured on frontend; cloud worker telemetry unavailable until deployed.");
      return;
    }
    try {
      setScannerError(null);
      const snap = await fetchAdminScannerStatus(accessToken);
      setScanner(snap);
      if (snap.activeInstruments?.length) setSelectedPairs(snap.activeInstruments);
      if (snap.activeTimeframes?.length) setSelectedTfs(snap.activeTimeframes);
    } catch (err) {
      setScannerError(err instanceof Error ? err.message : "Failed to load backend scanner status.");
    }
  };

  useEffect(() => {
    if (profile.role === "OWNER" && isBackendApiConfigured) {
      refreshScanner();
    }
  }, [profile.role, accessToken]);

  const handleScannerAction = async (action: "pause" | "resume" | "scan-now" | "config") => {
    setScannerBusy(true);
    setScannerError(null);
    try {
      await adminScannerCommand(
        action,
        accessToken,
        action === "config"
          ? { activeInstruments: selectedPairs, activeTimeframes: selectedTfs }
          : undefined,
      );
      await refreshScanner();
    } catch (err) {
      setScannerError(err instanceof Error ? err.message : `Scanner ${action} failed.`);
    } finally {
      setScannerBusy(false);
    }
  };

  if (profile.role !== "OWNER") {
    return (
      <div className="venom-container page-section">
        <div className="banner banner-warn">
          <strong>ACCESS RESTRICTED:</strong> The Founder &amp; Admin Dashboard requires the protected <span className="mono">OWNER</span> role.
        </div>
      </div>
    );
  }

  return (
    <div className="venom-container page-section">
      <div>
        <div className="eyebrow">PROTECTED OWNER ROLE</div>
        <h1 className="section-title">Founder &amp; Admin Console</h1>
      </div>

      {/* Dedicated 24/7 Autonomous Scanner Control Panel */}
      <div className="card card-accent" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
          <div>
            <div className="eyebrow">24/7 CLOUD AUTONOMOUS SCANNER</div>
            <h2 style={{ margin: "4px 0 0", fontFamily: "var(--font-display)", fontSize: "1.22rem" }}>
              Background Worker &amp; Signal Pipeline Control
            </h2>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <span className={`pill ${scanner?.status === "RUNNING" ? "pill-emerald" : scanner?.status === "DEGRADED" ? "pill-amber" : "pill-neutral"}`}>
              STATUS: {scanner ? scanner.status : "STOPPED / NOT CONNECTED"}
            </span>
            <span className="pill pill-amber">
              TELEGRAM: {scanner?.telegramStatus.status || "DISCONNECTED"} (FUTURE READY)
            </span>
          </div>
        </div>

        {scannerError && (
          <div className="banner banner-warn">
            <div style={{ fontSize: "0.84rem", color: "var(--text-secondary)" }}>
              <strong style={{ color: "var(--amber)" }}>Backend Worker Connection:</strong> {scannerError}
            </div>
          </div>
        )}

        <div className="grid-4" style={{ gap: "10px" }}>
          <div className="metric-box">
            <div className="eyebrow">Worker Health / Heartbeat</div>
            <div className="mono" style={{ fontSize: "0.8rem", marginTop: "4px" }}>
              {scanner?.workerHeartbeatAt || "Worker Offline"}
            </div>
          </div>
          <div className="metric-box">
            <div className="eyebrow">Last Successful Scan</div>
            <div className="mono" style={{ fontSize: "0.8rem", marginTop: "4px" }}>
              {scanner?.lastSuccessfulScanAt || "None Recorded"}
            </div>
          </div>
          <div className="metric-box">
            <div className="eyebrow">Next Scheduled Scan</div>
            <div className="mono" style={{ fontSize: "0.8rem", marginTop: "4px" }}>
              {scanner?.nextScheduledScanAt || "Paused / Idle"}
            </div>
          </div>
          <div className="metric-box">
            <div className="eyebrow">Market Data Provider</div>
            <div className="mono" style={{ fontSize: "0.8rem", marginTop: "4px", color: scanner?.providerStatus.configured ? "var(--venom-emerald)" : "var(--amber)" }}>
              {scanner?.providerStatus.providerCode || "NOT_CONFIGURED"} ({scanner?.providerStatus.status || "UNCONFIGURED"})
            </div>
          </div>
        </div>

        <div className="grid-4" style={{ gap: "10px" }}>
          <div className="metric-box">
            <div className="eyebrow">Opportunities / Strong</div>
            <div className="mono" style={{ fontSize: "1.02rem", fontWeight: 700, marginTop: "4px" }}>
              {scanner?.totals.opportunitiesDetected ?? 0} / {scanner?.totals.strongSignalsDetected ?? 0} Strong
            </div>
          </div>
          <div className="metric-box">
            <div className="eyebrow">Weak Observations</div>
            <div className="mono" style={{ fontSize: "1.02rem", fontWeight: 700, marginTop: "4px", color: "var(--amber)" }}>
              {scanner?.totals.weakObservationsDetected ?? 0}
            </div>
          </div>
          <div className="metric-box">
            <div className="eyebrow">WAIT Decisions</div>
            <div className="mono" style={{ fontSize: "1.02rem", fontWeight: 700, marginTop: "4px" }}>
              {scanner?.totals.waitDecisions ?? 0}
            </div>
          </div>
          <div className="metric-box">
            <div className="eyebrow">Failed Data / Dedup Blocked</div>
            <div className="mono" style={{ fontSize: "1.02rem", fontWeight: 700, marginTop: "4px" }}>
              {scanner?.totals.failedDataRequests ?? 0} Failed / {scanner?.totals.duplicatesPrevented ?? 0} Dedup
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <button type="button" className="btn btn-emerald" disabled={scannerBusy} onClick={() => handleScannerAction("resume")}>
            Resume Scanner
          </button>
          <button type="button" className="btn btn-danger" disabled={scannerBusy} onClick={() => handleScannerAction("pause")}>
            Pause Scanner
          </button>
          <button type="button" className="btn btn-primary" disabled={scannerBusy} onClick={() => handleScannerAction("scan-now")}>
            Trigger Backend Scan Cycle
          </button>
          <button type="button" className="btn btn-outline" disabled={scannerBusy} onClick={refreshScanner}>
            Refresh Telemetry
          </button>
        </div>

        {/* Active Pairs & Timeframes Configurator */}
        <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
            <span className="eyebrow">Active Instruments ({selectedPairs.length}) &amp; Timeframes ({selectedTfs.join(", ")})</span>
            <button type="button" className="btn btn-outline" style={{ minHeight: "32px", fontSize: "0.74rem" }} disabled={scannerBusy} onClick={() => handleScannerAction("config")}>
              Save Scanner Config
            </button>
          </div>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {(["1m", "5m", "15m", "1h"] as TimeframeCode[]).map((tf) => {
              const on = selectedTfs.includes(tf);
              return (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setSelectedTfs((prev) => on ? (prev.length > 1 ? prev.filter((x) => x !== tf) : prev) : [...prev, tf])}
                  className={`pill ${on ? "pill-blue" : "pill-neutral"}`}
                  style={{ cursor: "pointer" }}
                >
                  {tf}
                </button>
              );
            })}
            {FOREX_WATCHLIST.map((pair) => {
              const on = selectedPairs.includes(pair);
              return (
                <button
                  key={pair}
                  type="button"
                  onClick={() => setSelectedPairs((prev) => on ? (prev.length > 1 ? prev.filter((x) => x !== pair) : prev) : [...prev, pair])}
                  className={`pill ${on ? "pill-emerald" : "pill-neutral"}`}
                  style={{ cursor: "pointer" }}
                >
                  {pair}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>NayaPay Payment Verification Queue</h3>
        {payments.length === 0 ? (
          <p style={{ color: "var(--text-secondary)" }}>No NayaPay submissions pending review.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {payments.map((p) => (
              <div key={p.id} style={{ border: "1px solid var(--border-subtle)", borderRadius: "10px", padding: "14px", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
                <div>
                  <strong>{p.planName} • PKR {p.amountPkr}</strong>
                  <div className="mono" style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                    {p.userEmail} • Ref: {p.transactionReference} • Proof: {p.proofFileName || "None"} • {p.status}
                  </div>
                </div>
                {p.status === "PENDING_APPROVAL" && (
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button type="button" className="btn btn-emerald" onClick={() => approvePayment(p.id)}>Approve &amp; Issue Key</button>
                    <button type="button" className="btn btn-danger" onClick={() => rejectPayment(p.id, "Unverified")}>Reject</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Issued Activation Keys</h3>
          {keys.length === 0 ? (
            <p style={{ color: "var(--text-secondary)" }}>No keys issued yet.</p>
          ) : (
            keys.map((k) => (
              <div key={k.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--border-subtle)" }}>
                <div>
                  <div className="mono">{k.rawKeyPreview || k.keyPrefix}</div>
                  <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>{k.planName} • {k.status}</div>
                </div>
                {k.status !== "REVOKED" && (
                  <button type="button" className="btn btn-danger" style={{ minHeight: "34px" }} onClick={() => revokeKey(k.id)}>Revoke</button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Plans &amp; Ad Campaigns</h3>
          {plans.map((pl) => (
            <div key={pl.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", padding: "6px 0" }}>
              <span style={{ fontSize: "0.88rem" }}>{pl.name}</span>
              <div style={{ display: "flex", gap: "6px" }}>
                <input
                  className="field mono"
                  style={{ width: "110px", minHeight: "34px" }}
                  value={priceDrafts[pl.id] ?? String(pl.pricePkr)}
                  onChange={(e) => setPriceDrafts((d) => ({ ...d, [pl.id]: e.target.value }))}
                />
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ minHeight: "34px" }}
                  onClick={() => updatePlanPricing(pl.id, Number(priceDrafts[pl.id] ?? pl.pricePkr), pl.durationDays)}
                >
                  Save
                </button>
              </div>
            </div>
          ))}
          {campaigns.map((ad) => (
            <div key={ad.id} style={{ marginTop: "12px", fontSize: "0.82rem", color: "var(--text-secondary)" }}>
              Campaign: {ad.title} ({ad.clicks} clicks)
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Audit Logs</h3>
        {auditLogs.map((log) => (
          <div key={log.id} className="mono" style={{ fontSize: "0.78rem", padding: "6px 0", borderBottom: "1px solid var(--border-subtle)" }}>
            [{log.timestampIso}] {log.actorEmail} — {log.action} ({log.target})
          </div>
        ))}
      </div>
    </div>
  );
};
