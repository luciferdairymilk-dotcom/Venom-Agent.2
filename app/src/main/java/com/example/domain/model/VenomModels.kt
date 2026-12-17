package com.example.domain.model

enum class UserRole {
    CUSTOMER,
    OWNER
}

enum class SubscriptionStatus {
    FREE,
    PENDING_APPROVAL,
    ACTIVE,
    EXPIRED,
    REVOKED
}

enum class PaymentProvider(val displayName: String, val isConfigured: Boolean) {
    NAYAPAY("NayaPay", true),
    EASYPAISA("Easypaisa", false),
    JAZZCASH("JazzCash", false),
    BANK_TRANSFER("Bank Transfer", false),
    GATEWAY("Official Gateway", false)
}

enum class PaymentReviewStatus {
    PENDING_APPROVAL,
    APPROVED,
    REJECTED
}

enum class ActivationKeyStatus {
    ISSUED,
    ACTIVATED,
    EXPIRED,
    REVOKED
}

enum class IntegrationStatus(val label: String) {
    OFFICIAL_API_VERIFIED("OFFICIAL API VERIFIED"),
    AUTHORIZED_DATA_AVAILABLE("AUTHORIZED DATA AVAILABLE"),
    SIGNALS_ONLY("SIGNALS ONLY"),
    RESEARCH_ONLY("RESEARCH ONLY"),
    NOT_CONFIGURED("NOT CONFIGURED"),
    UNAVAILABLE("UNAVAILABLE")
}

enum class InstrumentCategory(val label: String) {
    FOREX("Forex"),
    SYNTHETIC("Synthetic"),
    OTC("Broker OTC")
}

enum class Timeframe(val code: String, val minutes: Int) {
    M1("1m", 1),
    M5("5m", 5),
    M15("15m", 15),
    H1("1h", 60)
}

enum class CandleValidationStatus {
    VALID,
    STALE_FEED,
    MISSING_CANDLE_DETECTED,
    DUPLICATE_TIMESTAMP,
    INVALID_OHLC,
    PROVIDER_OUTAGE
}

enum class SignalDirection {
    UP,
    DOWN,
    WAIT
}

enum class SignalStrength(val label: String) {
    WATCH("WATCH / NORMAL"),
    NORMAL("NORMAL"),
    STRONG("STRONG"),
    EXCEPTIONAL("EXCEPTIONAL")
}

enum class VerificationTrack(val label: String) {
    HISTORICAL_BACKTEST("Historical Backtest"),
    FORWARD_PAPER("Forward Paper Trading"),
    VERIFIED_LIVE("Independently Verified Live")
}

data class UserProfile(
    val id: String,
    val email: String,
    val fullName: String,
    val role: UserRole,
    val activePlanCode: String,
    val subscriptionStatus: SubscriptionStatus,
    val subscriptionStartsAtMillis: Long? = null,
    val subscriptionExpiresAtMillis: Long? = null,
    val adFree: Boolean = false
)

data class SubscriptionPlan(
    val id: String,
    val code: String,
    val name: String,
    val description: String,
    val pricePkr: Int,
    val priceUsd: Double,
    val durationDays: Int,
    val adFree: Boolean,
    val telegramEnabled: Boolean,
    val aiExplanationsEnabled: Boolean,
    val isActive: Boolean = true
)

data class PaymentSubmission(
    val id: String,
    val userId: String,
    val userEmail: String,
    val planId: String,
    val planName: String,
    val provider: PaymentProvider,
    val receivingAccount: String,
    val amountPkr: Int,
    val transactionReference: String,
    val proofUri: String?,
    val status: PaymentReviewStatus,
    val reviewNote: String? = null,
    val createdAtMillis: Long
)

data class ActivationKeyRecord(
    val id: String,
    val keyPrefix: String,
    val hashedCredential: String,
    val rawKeyForAdminPreview: String? = null,
    val planCode: String,
    val planName: String,
    val durationDays: Int,
    val boundUserEmail: String?,
    val status: ActivationKeyStatus,
    val activatedAtMillis: Long? = null,
    val expiresAtMillis: Long? = null
)

data class TelegramConnection(
    val isLinked: Boolean,
    val telegramNumericId: Long?,
    val pendingLinkToken: String?,
    val notifySignals: Boolean,
    val notifyMarketAlerts: Boolean,
    val notifyExpiryWarnings: Boolean,
    val notifyRenewalReminders: Boolean,
    val linkedAtMillis: Long? = null
)

data class TradingPlatform(
    val id: String,
    val name: String,
    val officialWebsite: String,
    val integrationType: String,
    val authorizedDataAvailable: Boolean,
    val marketCoverage: String,
    val supportedTimeframes: List<String>,
    val connectionStatus: String,
    val verificationStatus: IntegrationStatus,
    val availableFeatures: List<String>,
    val complianceNote: String
)

data class MarketProviderStatus(
    val code: String,
    val name: String,
    val category: InstrumentCategory,
    val isConfigured: Boolean,
    val statusLabel: String,
    val lastHeartbeatMillis: Long?
)

data class Candle(
    val timestampMillis: Long,
    val open: Double,
    val high: Double,
    val low: Double,
    val close: Double,
    val volume: Double = 0.0
)

data class MarketDataFeed(
    val providerName: String,
    val instrument: String,
    val category: InstrumentCategory,
    val timeframe: Timeframe,
    val candles: List<Candle>,
    val validationStatus: CandleValidationStatus,
    val isDemoData: Boolean,
    val statusNotice: String
)

data class MarketAnalysisSnapshot(
    val instrument: String,
    val category: InstrumentCategory,
    val timeframe: Timeframe,
    val direction: SignalDirection,
    val strength: SignalStrength,
    val structureScore: Int,
    val trendDirection: String,
    val marketStructureTags: List<String>,
    val candlestickPatterns: List<String>,
    val bodyToRangeRatio: Double,
    val upperWickRatio: Double,
    val lowerWickRatio: Double,
    val atr14: Double,
    val supportLevel: Double,
    val resistanceLevel: Double,
    val htfConfluence: String,
    val historicalSimilarityCount: Int,
    val modelVersion: String,
    val computedAtMillis: Long,
    val targetCloseMillis: Long
)

data class SignalRecord(
    val id: String,
    val snapshot: MarketAnalysisSnapshot,
    val aiNarrative: String?,
    val outcomeStatus: String
)

data class PerformanceReport(
    val id: String,
    val track: VerificationTrack,
    val reportingPeriod: String,
    val sampleSize: Int,
    val totalSignals: Int,
    val winRatePercent: Double?,
    val payoutAdjustedExpectancy: Double?,
    val maxDrawdownPercent: Double?,
    val maxLosingStreak: Int?,
    val pairBreakdown: Map<String, String>,
    val timeframeBreakdown: Map<String, String>,
    val regimeBreakdown: Map<String, String>,
    val dataSource: String,
    val methodology: String,
    val modelVersion: String,
    val outcomeRules: String
)

data class BacktestResult(
    val instrument: String,
    val timeframe: Timeframe,
    val candleCountEvaluated: Int,
    val totalSignals: Int,
    val waitDecisions: Int,
    val winRatePercent: Double,
    val payoutAdjustedExpectancy: Double,
    val maxDrawdownPercent: Double,
    val maxLosingStreak: Int,
    val modelVersion: String,
    val lookaheadBiasCheck: String,
    val dataSource: String
)

data class AdCampaign(
    val id: String,
    val title: String,
    val sponsorName: String,
    val placement: String,
    val ctaLabel: String,
    val targetUrl: String,
    val startsAt: String,
    val endsAt: String,
    val impressions: Long,
    val clicks: Long,
    val isActive: Boolean
)

data class SupportTicket(
    val id: String,
    val userEmail: String,
    val subject: String,
    val message: String,
    val status: String,
    val createdAtMillis: Long
)

data class AuditLogEntry(
    val id: String,
    val actorEmail: String,
    val action: String,
    val target: String,
    val timestampMillis: Long
)

sealed interface AiExplanationState {
    data object Idle : AiExplanationState
    data object Loading : AiExplanationState
    data class Ready(val narrative: String, val sourceLabel: String) : AiExplanationState
    data class Error(val message: String) : AiExplanationState
}
