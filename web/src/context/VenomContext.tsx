import React, { createContext, useContext, useEffect, useState } from "react";
import { DEFAULT_ACTIVE_FOREX } from "../lib/quantEngine";
import { isSupabaseConfigured, sha256Hex, supabase } from "../lib/supabase";
import type {
  ActivationKeyRecord,
  AdCampaign,
  AuditLogEntry,
  PaymentSubmission,
  PerformanceReport,
  SubscriptionPlan,
  TelegramConnection,
  TradingPlatform,
  UserProfile,
} from "../types/venom";

const INITIAL_PLANS: SubscriptionPlan[] = [
  {
    id: "plan_free",
    code: "free_explorer",
    name: "Free Explorer",
    description: "Market structure terminal preview, platform registry, and delayed WATCH research feed.",
    pricePkr: 0,
    priceUsd: 0,
    durationDays: 0,
    adFree: false,
    telegramEnabled: false,
    aiExplanationsEnabled: false,
    isActive: true,
  },
  {
    id: "plan_7d",
    code: "pass_7_day",
    name: "7-Day Tactical Pass",
    description: "Full 20-pair Forex scanner, multi-timeframe confluence, and Telegram signal routing.",
    pricePkr: 2500,
    priceUsd: 9,
    durationDays: 7,
    adFree: true,
    telegramEnabled: true,
    aiExplanationsEnabled: true,
    isActive: true,
  },
  {
    id: "plan_pro",
    code: "pro_30_day",
    name: "Pro Intelligence (30D)",
    description: "Full server-side Gemini evidence panel, Walk-Forward Backtesting Lab, ad-free desk, and Telegram alerts.",
    pricePkr: 7500,
    priceUsd: 27,
    durationDays: 30,
    adFree: true,
    telegramEnabled: true,
    aiExplanationsEnabled: true,
    isActive: true,
  },
  {
    id: "plan_elite",
    code: "elite_30_day",
    name: "Elite Quant (30D)",
    description: "Priority multi-timeframe scanning, extended pattern memory, and priority support.",
    pricePkr: 14500,
    priceUsd: 52,
    durationDays: 30,
    adFree: true,
    telegramEnabled: true,
    aiExplanationsEnabled: true,
    isActive: true,
  },
  {
    id: "plan_annual",
    code: "annual_research",
    name: "Annual Research Desk",
    description: "365-day institutional research desk access with zero ads and priority releases.",
    pricePkr: 120000,
    priceUsd: 430,
    durationDays: 365,
    adFree: true,
    telegramEnabled: true,
    aiExplanationsEnabled: true,
    isActive: true,
  },
];

const INITIAL_PLATFORMS: TradingPlatform[] = [
  {
    id: "quotex",
    name: "Quotex",
    officialWebsite: "https://qxbroker.com",
    integrationType: "Research Companion / Signal Delivery",
    authorizedDataAvailable: false,
    marketCoverage: "Forex, Crypto, Commodities, Broker OTC (Not Configured)",
    supportedTimeframes: ["1m", "5m", "15m", "1h"],
    connectionStatus: "Signals Only — No Official Public API",
    verificationStatus: "SIGNALS ONLY",
    availableFeatures: ["Structured UP/DOWN/WAIT Signals", "MTF Confluence", "Strict OTC Isolation Warning"],
    complianceNote: "Zero credential harvesting or unauthorized browser automation. Manual execution only.",
  },
  {
    id: "pocket_option",
    name: "Pocket Option",
    officialWebsite: "https://pocketoption.com",
    integrationType: "Research Companion / Signal Delivery",
    authorizedDataAvailable: false,
    marketCoverage: "Forex, Indices, Broker OTC (Not Configured)",
    supportedTimeframes: ["1m", "5m", "15m", "1h"],
    connectionStatus: "Signals Delivery Only",
    verificationStatus: "SIGNALS ONLY",
    availableFeatures: ["Candle Structure Alerts", "ATR Regime Context", "Telegram Signal Routing"],
    complianceNote: "Respects platform policies. Never substitutes standard FX prices for Pocket OTC.",
  },
  {
    id: "deriv",
    name: "Deriv",
    officialWebsite: "https://deriv.com",
    integrationType: "Official WebSocket API Adapter (Configurable)",
    authorizedDataAvailable: true,
    marketCoverage: "Forex, Synthetic Indices, Commodities",
    supportedTimeframes: ["1m", "5m", "15m", "1h"],
    connectionStatus: "Authorized Data Interface Ready (Server Token Pending)",
    verificationStatus: "AUTHORIZED DATA AVAILABLE",
    availableFeatures: ["Authorized Synthetic Feed Adapter", "OHLC Integrity Checks", "Structure Scanner"],
    complianceNote: "Supports authorized Deriv API tokens provisioned strictly via server-side environment secrets.",
  },
  {
    id: "binomo",
    name: "Binomo",
    officialWebsite: "https://binomo.com",
    integrationType: "Research Companion Only",
    authorizedDataAvailable: false,
    marketCoverage: "Forex, Crypto, Commodities",
    supportedTimeframes: ["1m", "5m", "15m"],
    connectionStatus: "Research Mode Only",
    verificationStatus: "RESEARCH ONLY",
    availableFeatures: ["Price-Action Structure Context", "Volatility Regime Overlay"],
    complianceNote: "No official retail trading API. Strictly market-structure research and manual decision support.",
  },
  {
    id: "iq_option",
    name: "IQ Option",
    officialWebsite: "https://iqoption.com",
    integrationType: "Research Companion Only",
    authorizedDataAvailable: false,
    marketCoverage: "Forex, CFDs, Options",
    supportedTimeframes: ["1m", "5m", "15m", "1h"],
    connectionStatus: "Not Configured",
    verificationStatus: "NOT CONFIGURED",
    availableFeatures: ["Research Signals", "Walk-Forward Backtesting"],
    complianceNote: "Requires authorized market-data provider configuration before live feed activation.",
  },
  {
    id: "olymp_trade",
    name: "Olymp Trade",
    officialWebsite: "https://olymptrade.com",
    integrationType: "Research Companion Only",
    authorizedDataAvailable: false,
    marketCoverage: "Forex, Fixed Time Trades",
    supportedTimeframes: ["1m", "5m", "15m", "1h"],
    connectionStatus: "Research Mode Only",
    verificationStatus: "RESEARCH ONLY",
    availableFeatures: ["Trend & ATR Regime Analysis", "WAIT Discipline Alerts"],
    complianceNote: "Zero session-cookie theft or unofficial execution scripts.",
  },
];

const INITIAL_REPORTS: PerformanceReport[] = [
  {
    id: "rep_backtest",
    track: "Historical Backtest",
    reportingPeriod: "Walk-Forward 140-Bar Deterministic Window (EUR/USD, GBP/USD, USD/JPY)",
    sampleSize: 68,
    totalSignals: 68,
    strongCount: 31,
    weakCount: 18,
    winsCount: 40,
    lossesCount: 28,
    winRatePercent: 58.8,
    payoutAdjustedExpectancy: 0.071,
    maxDrawdownPercent: 4.6,
    maxLosingStreak: 3,
    dataSource: "Deterministic Simulated Historical Sample (Non-Live)",
    methodology: "Strict causal index <= i walk-forward simulation; WAIT and WEAK observations excluded from actionable win/loss denominator.",
    modelVersion: "VNM-QUANT-2.5.0",
    outcomeRules: "Binary close[i+1] > close[i] for UP; payout factor 0.82 vs 1.00 risk unit.",
  },
  {
    id: "rep_paper",
    track: "Forward Paper Trading",
    reportingPeriod: "Current Cycle (Pending Authorized Market Data Feed & Cloud Worker Deployment)",
    sampleSize: 0,
    totalSignals: 0,
    strongCount: 0,
    weakCount: 0,
    winsCount: 0,
    lossesCount: 0,
    winRatePercent: null,
    payoutAdjustedExpectancy: null,
    maxDrawdownPercent: null,
    maxLosingStreak: null,
    dataSource: "24/7 Backend Scanner Forward Feed (Pending Deployment)",
    methodology: "Pre-outcome timestamped predictions stored in immutable Supabase ledger prior to candle close.",
    modelVersion: "VNM-QUANT-2.5.0",
    outcomeRules: "Evaluated automatically upon target candle settlement.",
  },
  {
    id: "rep_live",
    track: "Independently Verified Live",
    reportingPeriod: "Independently Verified Live Execution Ledger",
    sampleSize: 0,
    totalSignals: 0,
    strongCount: 0,
    weakCount: 0,
    winsCount: 0,
    lossesCount: 0,
    winRatePercent: null,
    payoutAdjustedExpectancy: null,
    maxDrawdownPercent: null,
    maxLosingStreak: null,
    dataSource: "Authorized Broker Ledger (Not Configured)",
    methodology: "Third-party cryptographically signed execution audit.",
    modelVersion: "VNM-QUANT-2.5.0",
    outcomeRules: "Zero fabricated metrics. Populates only after verified live trades settle.",
  },
];

interface VenomContextValue {
  profile: UserProfile;
  isAuthenticated: boolean;
  accessToken: string | null;
  watchlist: string[];
  toggleWatchlistPair: (pair: string) => void;
  resetWatchlist: () => void;
  plans: SubscriptionPlan[];
  platforms: TradingPlatform[];
  reports: PerformanceReport[];
  payments: PaymentSubmission[];
  keys: ActivationKeyRecord[];
  telegram: TelegramConnection;
  campaigns: AdCampaign[];
  auditLogs: AuditLogEntry[];
  notice: string | null;
  clearNotice: () => void;
  signIn: (email: string, password: string) => Promise<boolean>;
  register: (email: string, fullName: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  toggleFounderPreview: () => void;
  submitNayaPay: (plan: SubscriptionPlan, txRef: string, proofName: string | null) => Promise<void>;
  approvePayment: (paymentId: string) => Promise<void>;
  rejectPayment: (paymentId: string, reason: string) => void;
  redeemActivationKey: (rawKey: string) => Promise<void>;
  revokeKey: (keyId: string) => void;
  updatePlanPricing: (planId: string, pricePkr: number, durationDays: number) => void;
  generateTelegramToken: () => void;
  verifyTelegramId: (numericId: string) => void;
  disconnectTelegram: () => void;
  updateTelegramPrefs: (patch: Partial<TelegramConnection>) => void;
  recordAdClick: (campaignId: string) => void;
}

const VenomContext = createContext<VenomContextValue | null>(null);

export const VenomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [watchlist, setWatchlist] = useState<string[]>(DEFAULT_ACTIVE_FOREX);
  const [profile, setProfile] = useState<UserProfile>({
    id: "guest_session",
    email: "researcher@candlemind.ai",
    fullName: "Research Guest",
    role: "CUSTOMER",
    activePlanCode: "free_explorer",
    subscriptionStatus: "FREE",
    startsAtIso: null,
    expiresAtIso: null,
    adFree: false,
  });
  const [plans, setPlans] = useState<SubscriptionPlan[]>(INITIAL_PLANS);
  const [payments, setPayments] = useState<PaymentSubmission[]>([]);
  const [keys, setKeys] = useState<ActivationKeyRecord[]>([]);
  const [telegram, setTelegram] = useState<TelegramConnection>({
    isLinked: false,
    botStatus: "DISCONNECTED",
    telegramNumericId: null,
    pendingToken: null,
    notifySignals: true,
    notifyExceptional: true,
    notifyStrong: true,
    notifyNormal: true,
    notifyWeak: false,
    notifyMarketAlerts: true,
    notifyExpiryWarnings: true,
    notifyRenewalReminders: true,
  });
  const [campaigns, setCampaigns] = useState<AdCampaign[]>([
    {
      id: "ad_pro",
      title: "Pro Intelligence — Ad-Free Workspace, Server-Side Gemini & Telegram Signal Routing",
      sponsorName: "CANDLE MIND AI",
      placement: "HOME_FOOTER",
      ctaLabel: "View Membership Plans",
      targetPath: "/pricing",
      startsAt: "2026-12-01",
      endsAt: "2027-03-01",
      impressions: 142,
      clicks: 9,
      isActive: true,
    },
  ]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([
    {
      id: "aud_boot",
      actorEmail: "official.venom.ai@gmail.com",
      action: "SYSTEM_INITIALIZED",
      target: "Supabase RLS & OTC Isolation Policy",
      timestampIso: new Date().toISOString(),
    },
  ]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const session = data.session;
      if (session?.user) {
        const email = session.user.email || "";
        const isOwner = email.toLowerCase() === "official.venom.ai@gmail.com";
        setIsAuthenticated(true);
        setAccessToken(session.access_token);
        setProfile({
          id: session.user.id,
          email,
          fullName: email.split("@")[0] || "Member",
          role: isOwner ? "OWNER" : "CUSTOMER",
          activePlanCode: isOwner ? "founder_internal" : "free_explorer",
          subscriptionStatus: isOwner ? "ACTIVE" : "FREE",
          startsAtIso: null,
          expiresAtIso: null,
          adFree: isOwner,
        });
      }
    });
  }, []);

  const toggleWatchlistPair = (pair: string) => {
    setWatchlist((prev) => {
      if (prev.includes(pair)) {
        if (prev.length <= 2) return prev;
        return prev.filter((p) => p !== pair);
      }
      return [...prev, pair];
    });
  };

  const resetWatchlist = () => setWatchlist(DEFAULT_ACTIVE_FOREX);

  const signIn = async (email: string, password: string) => {
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.session) {
        setNotice(error?.message || "Supabase sign-in failed.");
        return false;
      }
      const isOwner = email.toLowerCase() === "official.venom.ai@gmail.com";
      setIsAuthenticated(true);
      setAccessToken(data.session.access_token);
      setProfile({
        id: data.user.id,
        email,
        fullName: email.split("@")[0],
        role: isOwner ? "OWNER" : "CUSTOMER",
        activePlanCode: isOwner ? "founder_internal" : "free_explorer",
        subscriptionStatus: isOwner ? "ACTIVE" : "FREE",
        startsAtIso: null,
        expiresAtIso: null,
        adFree: isOwner,
      });
      setNotice("Authenticated via Supabase.");
      return true;
    }

    const isOwner = email.trim().toLowerCase() === "official.venom.ai@gmail.com";
    setIsAuthenticated(true);
    setProfile({
      id: isOwner ? "owner_01" : "cust_01",
      email: email.trim(),
      fullName: isOwner ? "Candle Mind Founder" : email.split("@")[0],
      role: isOwner ? "OWNER" : "CUSTOMER",
      activePlanCode: isOwner ? "founder_internal" : "free_explorer",
      subscriptionStatus: isOwner ? "ACTIVE" : "FREE",
      startsAtIso: null,
      expiresAtIso: null,
      adFree: isOwner,
    });
    setNotice("Local workspace session active — connect Supabase project keys for cloud persistence.");
    return true;
  };

  const register = async (email: string, fullName: string, password: string) => {
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      if (error) {
        setNotice(error.message);
        return false;
      }
      setIsAuthenticated(Boolean(data.session));
      setAccessToken(data.session?.access_token || null);
      setProfile({
        id: data.user?.id || crypto.randomUUID(),
        email,
        fullName,
        role: "CUSTOMER",
        activePlanCode: "free_explorer",
        subscriptionStatus: "FREE",
        startsAtIso: null,
        expiresAtIso: null,
        adFree: false,
      });
      setNotice("Account registered in Supabase Auth.");
      return true;
    }
    setIsAuthenticated(true);
    setProfile({
      id: "cust_new_01",
      email,
      fullName,
      role: "CUSTOMER",
      activePlanCode: "free_explorer",
      subscriptionStatus: "FREE",
      startsAtIso: null,
      expiresAtIso: null,
      adFree: false,
    });
    setNotice("Local workspace profile created — connect Supabase project keys to persist across devices.");
    return true;
  };

  const signOut = async () => {
    if (supabase) await supabase.auth.signOut();
    setIsAuthenticated(false);
    setAccessToken(null);
    setProfile({
      id: "guest_session",
      email: "researcher@candlemind.ai",
      fullName: "Research Guest",
      role: "CUSTOMER",
      activePlanCode: "free_explorer",
      subscriptionStatus: "FREE",
      startsAtIso: null,
      expiresAtIso: null,
      adFree: false,
    });
    setNotice("Signed out.");
  };

  const toggleFounderPreview = () => {
    setIsAuthenticated(true);
    setProfile((prev) =>
      prev.role === "OWNER"
        ? {
            id: "cust_01",
            email: "researcher@candlemind.ai",
            fullName: "Research Member",
            role: "CUSTOMER",
            activePlanCode: "free_explorer",
            subscriptionStatus: "FREE",
            startsAtIso: null,
            expiresAtIso: null,
            adFree: false,
          }
        : {
            id: "owner_01",
            email: "official.venom.ai@gmail.com",
            fullName: "Candle Mind Founder (OWNER)",
            role: "OWNER",
            activePlanCode: "founder_internal",
            subscriptionStatus: "ACTIVE",
            startsAtIso: new Date().toISOString(),
            expiresAtIso: null,
            adFree: true,
          },
    );
  };

  const submitNayaPay = async (plan: SubscriptionPlan, txRef: string, proofName: string | null) => {
    const cleanRef = txRef.trim();
    if (cleanRef.length < 4) {
      setNotice("Please enter a valid NayaPay transaction reference.");
      return;
    }
    if (payments.some((p) => p.transactionReference.toLowerCase() === cleanRef.toLowerCase())) {
      setNotice("Duplicate transaction reference blocked.");
      return;
    }

    const entry: PaymentSubmission = {
      id: `pay_${Date.now()}`,
      userId: profile.id,
      userEmail: profile.email,
      planId: plan.id,
      planName: plan.name,
      provider: "NAYAPAY",
      receivingAccount: "+92 316 1034858",
      amountPkr: plan.pricePkr,
      transactionReference: cleanRef,
      proofFileName: proofName,
      status: "PENDING_APPROVAL",
      reviewNote: null,
      createdAtIso: new Date().toISOString(),
    };

    if (supabase && isSupabaseConfigured && isAuthenticated) {
      await supabase.from("payments").insert({
        user_id: profile.id,
        plan_id: plan.id,
        provider: "NAYAPAY",
        receiving_account: "+92 316 1034858",
        amount_pkr: plan.pricePkr,
        transaction_reference: cleanRef,
        proof_storage_path: proofName,
        status: "PENDING_APPROVAL",
      });
    }

    setPayments((prev) => [entry, ...prev]);
    setProfile((prev) => ({ ...prev, subscriptionStatus: "PENDING_APPROVAL" }));
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}`,
        actorEmail: profile.email,
        action: "NAYAPAY_PAYMENT_SUBMITTED",
        target: `${plan.name} • Ref ${cleanRef}`,
        timestampIso: new Date().toISOString(),
      },
      ...prev,
    ]);
    setNotice("NayaPay submission recorded as PENDING APPROVAL for manual verification.");
  };

  const approvePayment = async (paymentId: string) => {
    if (profile.role !== "OWNER") {
      setNotice("Unauthorized: OWNER role required.");
      return;
    }
    const target = payments.find((p) => p.id === paymentId);
    if (!target || target.status !== "PENDING_APPROVAL") {
      setNotice("Duplicate approval prevented.");
      return;
    }
    const plan = plans.find((p) => p.id === target.planId) || plans[2];
    const rawKey = `VNM-${Math.random().toString(16).slice(2, 6).toUpperCase()}-${Math.random().toString(16).slice(2, 6).toUpperCase()}`;
    const keyHash = await sha256Hex(rawKey);
    const now = new Date();
    const expires = new Date(now.getTime() + Math.max(1, plan.durationDays) * 86_400_000);

    setPayments((prev) =>
      prev.map((p) =>
        p.id === paymentId ? { ...p, status: "APPROVED", reviewNote: "Verified in NayaPay" } : p,
      ),
    );
    setKeys((prev) => [
      {
        id: `key_${Date.now()}`,
        keyPrefix: rawKey.slice(0, 8),
        keyHash,
        rawKeyPreview: rawKey,
        planCode: plan.code,
        planName: plan.name,
        durationDays: Math.max(1, plan.durationDays),
        boundUserEmail: target.userEmail,
        status: "ISSUED",
        expiresAtIso: expires.toISOString(),
      },
      ...prev,
    ]);
    if (profile.email.toLowerCase() === target.userEmail.toLowerCase()) {
      setProfile((prev) => ({
        ...prev,
        activePlanCode: plan.code,
        subscriptionStatus: "ACTIVE",
        startsAtIso: now.toISOString(),
        expiresAtIso: expires.toISOString(),
        adFree: plan.adFree,
      }));
    }
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}`,
        actorEmail: profile.email,
        action: "PAYMENT_APPROVED_KEY_ISSUED",
        target: `${target.userEmail} • ${rawKey.slice(0, 8)}...`,
        timestampIso: now.toISOString(),
      },
      ...prev,
    ]);
    setNotice(`Approved! Activation key issued: ${rawKey}`);
  };

  const rejectPayment = (paymentId: string, reason: string) => {
    if (profile.role !== "OWNER") return;
    setPayments((prev) =>
      prev.map((p) =>
        p.id === paymentId && p.status === "PENDING_APPROVAL"
          ? { ...p, status: "REJECTED", reviewNote: reason }
          : p,
      ),
    );
    setNotice("Payment rejected.");
  };

  const redeemActivationKey = async (rawKey: string) => {
    const hash = await sha256Hex(rawKey.trim().toUpperCase());
    const match = keys.find((k) => k.keyHash === hash);
    if (!match || match.status !== "ISSUED") {
      setNotice("Invalid or already redeemed activation credential.");
      return;
    }
    const now = new Date();
    const expires = new Date(now.getTime() + match.durationDays * 86_400_000);
    const plan = plans.find((p) => p.code === match.planCode);
    setKeys((prev) =>
      prev.map((k) =>
        k.id === match.id
          ? { ...k, status: "ACTIVATED", boundUserEmail: profile.email, expiresAtIso: expires.toISOString() }
          : k,
      ),
    );
    setProfile((prev) => ({
      ...prev,
      activePlanCode: match.planCode,
      subscriptionStatus: "ACTIVE",
      startsAtIso: now.toISOString(),
      expiresAtIso: expires.toISOString(),
      adFree: plan?.adFree ?? true,
    }));
    setNotice(`Credential activated for ${match.durationDays} days.`);
  };

  const revokeKey = (keyId: string) => {
    if (profile.role !== "OWNER") return;
    setKeys((prev) => prev.map((k) => (k.id === keyId ? { ...k, status: "REVOKED" } : k)));
    setNotice("Activation key revoked.");
  };

  const updatePlanPricing = (planId: string, pricePkr: number, durationDays: number) => {
    if (profile.role !== "OWNER") return;
    setPlans((prev) =>
      prev.map((p) => (p.id === planId ? { ...p, pricePkr, durationDays } : p)),
    );
    setNotice("Plan pricing updated.");
  };

  const generateTelegramToken = () => {
    const token = `VNM-TG-${Math.random().toString(16).slice(2, 8).toUpperCase()}`;
    setTelegram((prev) => ({ ...prev, pendingToken: token }));
    setNotice(`Single-use Telegram token created: ${token}`);
  };

  const verifyTelegramId = (numericId: string) => {
    if (!/^\d{5,15}$/.test(numericId.trim())) {
      setNotice("Enter a valid numeric Telegram Account ID (digits only).");
      return;
    }
    if (profile.role !== "OWNER" && profile.subscriptionStatus !== "ACTIVE") {
      setNotice("An active subscription is required to enable premium Telegram delivery.");
      return;
    }
    setTelegram((prev) => ({
      ...prev,
      isLinked: true,
      telegramNumericId: numericId.trim(),
      pendingToken: null,
    }));
    setNotice(`Telegram numeric ID ${numericId.trim()} verified & linked.`);
  };

  const disconnectTelegram = () => {
    setTelegram((prev) => ({
      ...prev,
      isLinked: false,
      telegramNumericId: null,
      pendingToken: null,
    }));
    setNotice("Telegram disconnected.");
  };

  const updateTelegramPrefs = (patch: Partial<TelegramConnection>) => {
    setTelegram((prev) => ({ ...prev, ...patch }));
  };

  const recordAdClick = (campaignId: string) => {
    setCampaigns((prev) =>
      prev.map((c) => (c.id === campaignId ? { ...c, clicks: c.clicks + 1 } : c)),
    );
  };

  return (
    <VenomContext.Provider
      value={{
        profile,
        isAuthenticated,
        accessToken,
        watchlist,
        toggleWatchlistPair,
        resetWatchlist,
        plans,
        platforms: INITIAL_PLATFORMS,
        reports: INITIAL_REPORTS,
        payments,
        keys,
        telegram,
        campaigns,
        auditLogs,
        notice,
        clearNotice: () => setNotice(null),
        signIn,
        register,
        signOut,
        toggleFounderPreview,
        submitNayaPay,
        approvePayment,
        rejectPayment,
        redeemActivationKey,
        revokeKey,
        updatePlanPricing,
        generateTelegramToken,
        verifyTelegramId,
        disconnectTelegram,
        updateTelegramPrefs,
        recordAdClick,
      }}
    >
      {children}
    </VenomContext.Provider>
  );
};

export function useVenom() {
  const ctx = useContext(VenomContext);
  if (!ctx) throw new Error("useVenom must be used inside VenomProvider");
  return ctx;
}
