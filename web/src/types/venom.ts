export type UserRole = "CUSTOMER" | "OWNER";
export type SubscriptionStatus = "FREE" | "PENDING_APPROVAL" | "ACTIVE" | "EXPIRED" | "REVOKED";
export type InstrumentCategory = "FOREX" | "SYNTHETIC" | "OTC";
export type TimeframeCode = "1m" | "5m" | "15m" | "1h";
export type SignalDirection = "UP" | "DOWN" | "WAIT";
export type SignalStrength = "EXCEPTIONAL" | "STRONG" | "NORMAL" | "WEAK" | "WAIT";

export type IntegrationStatus =
  | "OFFICIAL API VERIFIED"
  | "AUTHORIZED DATA AVAILABLE"
  | "SIGNALS ONLY"
  | "RESEARCH ONLY"
  | "NOT CONFIGURED"
  | "UNAVAILABLE";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  activePlanCode: string;
  subscriptionStatus: SubscriptionStatus;
  startsAtIso: string | null;
  expiresAtIso: string | null;
  adFree: boolean;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  pricePkr: number;
  priceUsd: number;
  durationDays: number;
  adFree: boolean;
  telegramEnabled: boolean;
  aiExplanationsEnabled: boolean;
  isActive: boolean;
}

export interface PaymentSubmission {
  id: string;
  userId: string;
  userEmail: string;
  planId: string;
  planName: string;
  provider: "NAYAPAY" | "EASYPAISA" | "JAZZCASH" | "BANK_TRANSFER" | "GATEWAY";
  receivingAccount: string;
  amountPkr: number;
  transactionReference: string;
  proofFileName: string | null;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  createdAtIso: string;
}

export interface ActivationKeyRecord {
  id: string;
  keyPrefix: string;
  keyHash: string;
  rawKeyPreview?: string;
  planCode: string;
  planName: string;
  durationDays: number;
  boundUserEmail: string | null;
  status: "ISSUED" | "ACTIVATED" | "EXPIRED" | "REVOKED";
  expiresAtIso: string | null;
}

export interface TelegramConnection {
  isLinked: boolean;
  botStatus: "DISCONNECTED" | "CONNECTED";
  telegramNumericId: string | null;
  pendingToken: string | null;
  notifySignals: boolean;
  notifyExceptional: boolean;
  notifyStrong: boolean;
  notifyNormal: boolean;
  notifyWeak: boolean;
  notifyMarketAlerts: boolean;
  notifyExpiryWarnings: boolean;
  notifyRenewalReminders: boolean;
}

export interface TradingPlatform {
  id: string;
  name: string;
  officialWebsite: string;
  integrationType: string;
  authorizedDataAvailable: boolean;
  marketCoverage: string;
  supportedTimeframes: TimeframeCode[];
  connectionStatus: string;
  verificationStatus: IntegrationStatus;
  availableFeatures: string[];
  complianceNote: string;
}

export interface Candle {
  time: number; // UNIX seconds for TradingView Lightweight Charts
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface MarketAnalysisSnapshot {
  id: string;
  instrument: string;
  category: InstrumentCategory;
  timeframe: TimeframeCode;
  direction: SignalDirection;
  strength: SignalStrength;
  structureScore: number;
  lastClose: number;
  prevClose: number;
  changePercent: number;
  entryReference: number | null;
  analysisHorizon: string;
  trendDirection: string;
  marketStructureTags: string[];
  candlestickPatterns: string[];
  bodyToRangeRatio: number;
  upperWickRatio: number;
  lowerWickRatio: number;
  atr14: number;
  rsi14: number;
  volatilityRegime: "LOW" | "NORMAL" | "EXPANDING";
  momentumState: "BULLISH IMPULSE" | "BEARISH IMPULSE" | "NEUTRAL";
  supportLevel: number;
  resistanceLevel: number;
  htfConfluence: string;
  historicalMatches: number;
  riskWarning: string;
  dataSourceStatus: string;
  freshnessLabel: string;
  isDemoMode: boolean;
  modelVersion: string;
  computedAtIso: string;
}

export interface SignalHistoryRecord {
  id: string;
  snapshot: MarketAnalysisSnapshot;
  loggedBeforeClose: boolean;
  evaluationStatus: "DEMO SAMPLE" | "PENDING SETTLEMENT" | "UNVERIFIED FEED";
}

export interface ScannerTelemetrySnapshot {
  workerInstanceId: string;
  status: "RUNNING" | "STOPPED" | "DEGRADED";
  pausedByFounder: boolean;
  scanIntervalSeconds: number;
  activeInstruments: string[];
  activeTimeframes: TimeframeCode[];
  lastSuccessfulScanAt: string | null;
  nextScheduledScanAt: string | null;
  workerHeartbeatAt: string | null;
  providerStatus: {
    providerCode: string;
    status: string;
    configured: boolean;
  };
  telegramStatus: {
    connected: boolean;
    status: "DISCONNECTED" | "CONNECTED";
    readyForFutureConnection: boolean;
    message: string;
  };
  totals: {
    scansCompleted: number;
    opportunitiesDetected: number;
    strongSignalsDetected: number;
    weakObservationsDetected: number;
    waitDecisions: number;
    failedDataRequests: number;
    duplicatesPrevented: number;
    dataUnavailableCount: number;
  };
}

export interface PerformanceReport {
  id: string;
  track: "Historical Backtest" | "Forward Paper Trading" | "Independently Verified Live";
  reportingPeriod: string;
  sampleSize: number;
  totalSignals: number;
  strongCount: number;
  weakCount: number;
  winsCount: number;
  lossesCount: number;
  winRatePercent: number | null;
  payoutAdjustedExpectancy: number | null;
  maxDrawdownPercent: number | null;
  maxLosingStreak: number | null;
  dataSource: string;
  methodology: string;
  modelVersion: string;
  outcomeRules: string;
}

export interface BacktestResult {
  instrument: string;
  timeframe: TimeframeCode;
  barsEvaluated: number;
  totalSignals: number;
  strongSignals: number;
  weakObservations: number;
  waitDecisions: number;
  wins: number;
  losses: number;
  winRatePercent: number;
  payoutAdjustedExpectancy: number;
  maxDrawdownPercent: number;
  maxLosingStreak: number;
  modelVersion: string;
  lookaheadBiasCheck: string;
  dataSource: string;
}

export interface AdCampaign {
  id: string;
  title: string;
  sponsorName: string;
  placement: string;
  ctaLabel: string;
  targetPath: string;
  startsAt: string;
  endsAt: string;
  impressions: number;
  clicks: number;
  isActive: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  action: string;
  target: string;
  timestampIso: string;
}
