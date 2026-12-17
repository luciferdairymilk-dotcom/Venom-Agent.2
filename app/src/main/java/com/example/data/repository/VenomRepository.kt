package com.example.data.repository

import com.example.data.remote.ActivateKeyRequestDto
import com.example.data.remote.ApprovePaymentRequestDto
import com.example.data.remote.GeminiExplainRequestDto
import com.example.data.remote.NetworkModule
import com.example.data.remote.PaymentInsertDto
import com.example.data.remote.SupabaseAuthRequest
import com.example.domain.model.ActivationKeyRecord
import com.example.domain.model.ActivationKeyStatus
import com.example.domain.model.AdCampaign
import com.example.domain.model.AiExplanationState
import com.example.domain.model.AuditLogEntry
import com.example.domain.model.InstrumentCategory
import com.example.domain.model.IntegrationStatus
import com.example.domain.model.MarketAnalysisSnapshot
import com.example.domain.model.MarketProviderStatus
import com.example.domain.model.PaymentProvider
import com.example.domain.model.PaymentReviewStatus
import com.example.domain.model.PaymentSubmission
import com.example.domain.model.PerformanceReport
import com.example.domain.model.SubscriptionPlan
import com.example.domain.model.SubscriptionStatus
import com.example.domain.model.SupportTicket
import com.example.domain.model.TelegramConnection
import com.example.domain.model.TradingPlatform
import com.example.domain.model.UserProfile
import com.example.domain.model.UserRole
import com.example.domain.model.VerificationTrack
import java.security.MessageDigest
import java.util.UUID

class VenomRepository {
    val isSupabaseConfigured: Boolean get() = NetworkModule.isSupabaseConfigured
    val isBackendApiConfigured: Boolean get() = NetworkModule.isBackendApiConfigured

    private val authService by lazy { NetworkModule.createSupabaseAuthService() }
    private val restService by lazy { NetworkModule.createSupabaseRestService() }
    private val backendService by lazy { NetworkModule.createVenomBackendService() }

    fun initialPlans(): List<SubscriptionPlan> = listOf(
        SubscriptionPlan(
            id = "plan_free",
            code = "free_explorer",
            name = "Free Explorer",
            description = "Market structure preview, platform registry, and delayed WATCH research feed.",
            pricePkr = 0,
            priceUsd = 0.0,
            durationDays = 0,
            adFree = false,
            telegramEnabled = false,
            aiExplanationsEnabled = false
        ),
        SubscriptionPlan(
            id = "plan_7d",
            code = "pass_7_day",
            name = "7-Day Tactical Pass",
            description = "Full 20-pair scanner, MTF confluence, and Telegram signal routing for 7 days.",
            pricePkr = 2500,
            priceUsd = 9.0,
            durationDays = 7,
            adFree = true,
            telegramEnabled = true,
            aiExplanationsEnabled = true
        ),
        SubscriptionPlan(
            id = "plan_pro",
            code = "pro_30_day",
            name = "Pro Intelligence (30D)",
            description = "Full AI evidence engine, walk-forward lab, ad-free workspace, and Telegram alerts.",
            pricePkr = 7500,
            priceUsd = 27.0,
            durationDays = 30,
            adFree = true,
            telegramEnabled = true,
            aiExplanationsEnabled = true
        ),
        SubscriptionPlan(
            id = "plan_elite",
            code = "elite_30_day",
            name = "Elite Quant (30D)",
            description = "Priority multi-timeframe scan queue, historical pattern memory, and dedicated support.",
            pricePkr = 14500,
            priceUsd = 52.0,
            durationDays = 30,
            adFree = true,
            telegramEnabled = true,
            aiExplanationsEnabled = true
        ),
        SubscriptionPlan(
            id = "plan_annual",
            code = "annual_research",
            name = "Annual Research Desk",
            description = "365-day institutional research desk access with zero ads and priority updates.",
            pricePkr = 120000,
            priceUsd = 430.0,
            durationDays = 365,
            adFree = true,
            telegramEnabled = true,
            aiExplanationsEnabled = true
        )
    )

    fun initialPlatforms(): List<TradingPlatform> = listOf(
        TradingPlatform(
            id = "plat_quotex",
            name = "Quotex",
            officialWebsite = "https://qxbroker.com",
            integrationType = "Research Companion / Signal Delivery",
            authorizedDataAvailable = false,
            marketCoverage = "Forex, Crypto, Commodities, Broker OTC (Unconfigured)",
            supportedTimeframes = listOf("1m", "5m", "15m", "1h"),
            connectionStatus = "Adapter Ready — No Official Public API",
            verificationStatus = IntegrationStatus.SIGNALS_ONLY,
            availableFeatures = listOf("Structured UP/DOWN/WAIT Signals", "MTF Confluence", "OTC Isolation Warning"),
            complianceNote = "No unauthorized scraping or credential harvesting. Automated execution disabled."
        ),
        TradingPlatform(
            id = "plat_pocket",
            name = "Pocket Option",
            officialWebsite = "https://pocketoption.com",
            integrationType = "Research Companion / Signal Delivery",
            authorizedDataAvailable = false,
            marketCoverage = "Forex, Indices, OTC (Unconfigured)",
            supportedTimeframes = listOf("1m", "5m", "15m", "1h"),
            connectionStatus = "Signals Delivery Only",
            verificationStatus = IntegrationStatus.SIGNALS_ONLY,
            availableFeatures = listOf("Candle Structure Alerts", "Volatility & ATR Context", "Telegram Signal Routing"),
            complianceNote = "Respects platform terms. Never substitutes standard FX prices for Pocket OTC."
        ),
        TradingPlatform(
            id = "plat_deriv",
            name = "Deriv",
            officialWebsite = "https://deriv.com",
            integrationType = "Official WebSocket API Adapter (Configurable)",
            authorizedDataAvailable = true,
            marketCoverage = "Forex, Synthetic Indices, Commodities",
            supportedTimeframes = listOf("1m", "5m", "15m", "1h"),
            connectionStatus = "Adapter Interface Implemented (API Token Pending)",
            verificationStatus = IntegrationStatus.AUTHORIZED_DATA_AVAILABLE,
            availableFeatures = listOf("Authorized Synthetic Feed Adapter", "OHLC Validation", "Structure Scanner"),
            complianceNote = "Supports authorized Deriv API tokens when configured server-side."
        ),
        TradingPlatform(
            id = "plat_binomo",
            name = "Binomo",
            officialWebsite = "https://binomo.com",
            integrationType = "Research Companion Only",
            authorizedDataAvailable = false,
            marketCoverage = "Forex, Crypto, Commodities",
            supportedTimeframes = listOf("1m", "5m", "15m"),
            connectionStatus = "Research Mode Only",
            verificationStatus = IntegrationStatus.RESEARCH_ONLY,
            availableFeatures = listOf("Price-Action Education", "Manual Chart Structure Overlay"),
            complianceNote = "No official retail trading API. Strictly research and manual decision support."
        ),
        TradingPlatform(
            id = "plat_iq",
            name = "IQ Option",
            officialWebsite = "https://iqoption.com",
            integrationType = "Research Companion Only",
            authorizedDataAvailable = false,
            marketCoverage = "Forex, CFDs, Options",
            supportedTimeframes = listOf("1m", "5m", "15m", "1h"),
            connectionStatus = "Not Configured",
            verificationStatus = IntegrationStatus.NOT_CONFIGURED,
            availableFeatures = listOf("Research Signals", "Historical Backtesting"),
            complianceNote = "Requires authorized data provider configuration before live feed activation."
        ),
        TradingPlatform(
            id = "plat_olymp",
            name = "Olymp Trade",
            officialWebsite = "https://olymptrade.com",
            integrationType = "Research Companion Only",
            authorizedDataAvailable = false,
            marketCoverage = "Forex, Fixed Time Trades",
            supportedTimeframes = listOf("1m", "5m", "15m", "1h"),
            connectionStatus = "Research Mode Only",
            verificationStatus = IntegrationStatus.RESEARCH_ONLY,
            availableFeatures = listOf("Trend & ATR Regime Analysis", "WAIT Discipline Alerts"),
            complianceNote = "Zero cookie theft or unofficial automation."
        ),
        TradingPlatform(
            id = "plat_future",
            name = "Extensible Adapter Slot",
            officialWebsite = "https://candlemind.ai/adapters",
            integrationType = "Pluggable Provider Adapter v2",
            authorizedDataAvailable = false,
            marketCoverage = "Equities, Futures, Crypto, Regulated FX Brokers",
            supportedTimeframes = listOf("1m", "5m", "15m", "1h"),
            connectionStatus = "Unavailable — Extensible Interface Ready",
            verificationStatus = IntegrationStatus.UNAVAILABLE,
            availableFeatures = listOf("Provider-Independent OHLC Normalization", "Zero-Rewrite Core Engine"),
            complianceNote = "New brokers connect by implementing MarketDataProviderAdapter."
        )
    )

    fun initialProviders(): List<MarketProviderStatus> = listOf(
        MarketProviderStatus(
            code = "fx_sandbox_demo",
            name = "Candle Mind Deterministic FX Sample",
            category = InstrumentCategory.FOREX,
            isConfigured = false,
            statusLabel = "DEMO SAMPLE (Configure Live FX Key)",
            lastHeartbeatMillis = System.currentTimeMillis()
        ),
        MarketProviderStatus(
            code = "deriv_ws_adapter",
            name = "Deriv Authorized WebSocket Adapter",
            category = InstrumentCategory.SYNTHETIC,
            isConfigured = false,
            statusLabel = "NOT CONFIGURED",
            lastHeartbeatMillis = null
        ),
        MarketProviderStatus(
            code = "otc_authorized_adapter",
            name = "Broker OTC Authorized Adapter",
            category = InstrumentCategory.OTC,
            isConfigured = false,
            statusLabel = "OTC DATA SOURCE NOT CONFIGURED.",
            lastHeartbeatMillis = null
        )
    )

    fun initialPerformanceReports(): List<PerformanceReport> = listOf(
        PerformanceReport(
            id = "rep_backtest_v24",
            track = VerificationTrack.HISTORICAL_BACKTEST,
            reportingPeriod = "Walk-Forward 140-Bar Deterministic Window (EUR/USD, GBP/USD, USD/JPY)",
            sampleSize = 68,
            totalSignals = 68,
            winRatePercent = 58.8,
            payoutAdjustedExpectancy = 0.071,
            maxDrawdownPercent = 4.6,
            maxLosingStreak = 3,
            pairBreakdown = mapOf("EUR/USD" to "61.5% (26 signals)", "GBP/USD" to "56.5% (23 signals)", "USD/JPY" to "57.9% (19 signals)"),
            timeframeBreakdown = mapOf("1m" to "54.2%", "5m" to "60.0%", "15m" to "62.5%", "1h" to "61.1%"),
            regimeBreakdown = mapOf("Trending HH/HL" to "64.3%", "Ranging / WAIT Filtered" to "52.0%"),
            dataSource = "Deterministic Historical Sample Series (Non-Live)",
            methodology = "Strict causal index <= i walk-forward simulation; WAIT signals excluded from win/loss denominator.",
            modelVersion = "VNM-QUANT-2.4.0",
            outcomeRules = "Binary close[i+1] > close[i] for UP; payout factor 0.82 vs 1.00 risk unit."
        ),
        PerformanceReport(
            id = "rep_paper_0",
            track = VerificationTrack.FORWARD_PAPER,
            reportingPeriod = "Current Cycle (Pending Connected Live Provider)",
            sampleSize = 0,
            totalSignals = 0,
            winRatePercent = null,
            payoutAdjustedExpectancy = null,
            maxDrawdownPercent = null,
            maxLosingStreak = null,
            pairBreakdown = emptyMap(),
            timeframeBreakdown = emptyMap(),
            regimeBreakdown = emptyMap(),
            dataSource = "Live Forward Paper Feed (Not Connected)",
            methodology = "Pre-outcome timestamped predictions stored prior to candle close.",
            modelVersion = "VNM-QUANT-2.4.0",
            outcomeRules = "Evaluated automatically upon target candle close."
        ),
        PerformanceReport(
            id = "rep_live_0",
            track = VerificationTrack.VERIFIED_LIVE,
            reportingPeriod = "Independently Verified Live Ledger",
            sampleSize = 0,
            totalSignals = 0,
            winRatePercent = null,
            payoutAdjustedExpectancy = null,
            maxDrawdownPercent = null,
            maxLosingStreak = null,
            pairBreakdown = emptyMap(),
            timeframeBreakdown = emptyMap(),
            regimeBreakdown = emptyMap(),
            dataSource = "Authorized Broker Ledger (Not Configured)",
            methodology = "Third-party cryptographically signed execution audit.",
            modelVersion = "VNM-QUANT-2.4.0",
            outcomeRules = "Zero fabricated metrics. Populates only after verified live trades."
        )
    )

    fun initialCampaigns(): List<AdCampaign> = listOf(
        AdCampaign(
            id = "ad_1",
            title = "Upgrade to Pro Intelligence — Ad-Free Workspace & Telegram Signal Routing",
            sponsorName = "CANDLE MIND AI",
            placement = "HOME_FOOTER",
            ctaLabel = "View Plans",
            targetUrl = "internal://pricing",
            startsAt = "2026-12-01",
            endsAt = "2027-03-01",
            impressions = 142,
            clicks = 9,
            isActive = true
        )
    )

    fun initialCustomerProfile(email: String = "researcher@candlemind.ai"): UserProfile = UserProfile(
        id = "cust_local_01",
        email = email,
        fullName = "Research Member",
        role = UserRole.CUSTOMER,
        activePlanCode = "free_explorer",
        subscriptionStatus = SubscriptionStatus.FREE,
        adFree = false
    )

    fun initialFounderProfile(): UserProfile = UserProfile(
        id = "owner_candlemind_01",
        email = "official.venom.ai@gmail.com",
        fullName = "Candle Mind Founder (OWNER)",
        role = UserRole.OWNER,
        activePlanCode = "founder_internal",
        subscriptionStatus = SubscriptionStatus.ACTIVE,
        subscriptionStartsAtMillis = System.currentTimeMillis() - 86_400_000L,
        subscriptionExpiresAtMillis = null, // Founder usage independent of customer billing
        adFree = true
    )

    suspend fun signInSupabase(email: String, password: String): Result<Pair<String, UserProfile>> {
        val service = authService ?: return Result.failure(
            IllegalStateException("Supabase URL & Anon Key are not configured in AI Studio Secrets.")
        )
        return try {
            val resp = service.signInWithPassword(
                apiKey = NetworkModule.supabaseAnonKey,
                request = SupabaseAuthRequest(email, password)
            )
            if (resp.isSuccessful && resp.body()?.accessToken != null) {
                val body = resp.body()!!
                val user = body.user
                val role = if (email.equals("official.venom.ai@gmail.com", ignoreCase = true)) {
                    UserRole.OWNER
                } else {
                    UserRole.CUSTOMER
                }
                Result.success(
                    body.accessToken!! to UserProfile(
                        id = user?.id ?: UUID.randomUUID().toString(),
                        email = user?.email ?: email,
                        fullName = email.substringBefore("@"),
                        role = role,
                        activePlanCode = if (role == UserRole.OWNER) "founder_internal" else "free_explorer",
                        subscriptionStatus = if (role == UserRole.OWNER) SubscriptionStatus.ACTIVE else SubscriptionStatus.FREE,
                        adFree = role == UserRole.OWNER
                    )
                )
            } else {
                Result.failure(IllegalStateException("Supabase Auth failed (${resp.code()}). Verify credentials."))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun signUpSupabase(email: String, password: String): Result<Pair<String, UserProfile>> {
        val service = authService ?: return Result.failure(
            IllegalStateException("Supabase URL & Anon Key are not configured in AI Studio Secrets.")
        )
        return try {
            val resp = service.signUp(
                apiKey = NetworkModule.supabaseAnonKey,
                request = SupabaseAuthRequest(email, password)
            )
            if (resp.isSuccessful) {
                val body = resp.body()
                val token = body?.accessToken ?: ""
                Result.success(
                    token to initialCustomerProfile(email).copy(
                        id = body?.user?.id ?: UUID.randomUUID().toString()
                    )
                )
            } else {
                Result.failure(IllegalStateException("Registration failed (${resp.code()})."))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun syncPlansFromSupabase(accessToken: String?): List<SubscriptionPlan>? {
        val service = restService ?: return null
        val bearer = "Bearer ${accessToken?.takeIf { it.isNotBlank() } ?: NetworkModule.supabaseAnonKey}"
        return try {
            val resp = service.fetchPlans(NetworkModule.supabaseAnonKey, bearer)
            if (resp.isSuccessful) {
                resp.body()?.map { dto ->
                    SubscriptionPlan(
                        id = dto.id,
                        code = dto.code,
                        name = dto.name,
                        description = dto.description,
                        pricePkr = dto.pricePkr,
                        priceUsd = dto.priceUsd,
                        durationDays = dto.durationDays,
                        adFree = dto.adFree,
                        telegramEnabled = dto.telegramEnabled,
                        aiExplanationsEnabled = dto.aiExplanationsEnabled,
                        isActive = dto.isActive
                    )
                }
            } else null
        } catch (_: Exception) {
            null
        }
    }

    suspend fun submitPaymentToSupabase(
        accessToken: String?,
        submission: PaymentSubmission
    ): Boolean {
        val service = restService ?: return false
        val token = accessToken?.takeIf { it.isNotBlank() } ?: return false
        return try {
            val resp = service.submitPayment(
                apiKey = NetworkModule.supabaseAnonKey,
                bearer = "Bearer $token",
                payload = PaymentInsertDto(
                    userId = submission.userId,
                    planId = submission.planId,
                    provider = submission.provider.name,
                    receivingAccount = submission.receivingAccount,
                    amountPkr = submission.amountPkr,
                    transactionReference = submission.transactionReference,
                    proofStoragePath = submission.proofUri
                )
            )
            resp.isSuccessful
        } catch (_: Exception) {
            false
        }
    }

    suspend fun explainMarketEvidence(
        accessToken: String?,
        snapshot: MarketAnalysisSnapshot
    ): AiExplanationState {
        val backend = backendService
        if (backend != null) {
            try {
                val resp = backend.explainEvidence(
                    bearer = accessToken?.let { "Bearer $it" },
                    request = GeminiExplainRequestDto(
                        instrument = snapshot.instrument,
                        timeframe = snapshot.timeframe.code,
                        direction = snapshot.direction.name,
                        strength = snapshot.strength.label,
                        trendDirection = snapshot.trendDirection,
                        patterns = snapshot.candlestickPatterns,
                        structureTags = snapshot.marketStructureTags,
                        atr14 = snapshot.atr14,
                        bodyToRangeRatio = snapshot.bodyToRangeRatio,
                        htfConfluence = snapshot.htfConfluence
                    )
                )
                if (resp.isSuccessful && resp.body() != null) {
                    return AiExplanationState.Ready(
                        narrative = resp.body()!!.narrative,
                        sourceLabel = "Server-Side Gemini API (${resp.body()!!.model ?: "gemini"})"
                    )
                }
            } catch (e: Exception) {
                return AiExplanationState.Error(
                    "Server-side Gemini call failed: ${e.localizedMessage ?: "Network error"}"
                )
            }
        }

        // Transparent evidence synthesis when VENOM_API_BASE_URL is not yet configured
        val directionClause = when (snapshot.direction) {
            com.example.domain.model.SignalDirection.WAIT ->
                "Signal stance is WAIT (${snapshot.strength.label}) because directional confluence (${snapshot.structureScore}/100) does not clear strict execution thresholds."
            else ->
                "Signal stance is ${snapshot.direction.name} (${snapshot.strength.label}) with a structural confluence score of ${snapshot.structureScore}/100."
        }
        val narrative = buildString {
            appendLine(directionClause)
            appendLine("• Trend & Structure: ${snapshot.trendDirection} (${snapshot.marketStructureTags.joinToString(", ")}).")
            appendLine("• Candlestick Evidence: ${snapshot.candlestickPatterns.joinToString(", ")} | Body/Range ${(snapshot.bodyToRangeRatio * 100).toInt()}%, Upper Wick ${(snapshot.upperWickRatio * 100).toInt()}%, Lower Wick ${(snapshot.lowerWickRatio * 100).toInt()}%.")
            appendLine("• Volatility & Confluence: ATR(14) = ${"%.5f".format(snapshot.atr14)} | ${snapshot.htfConfluence} | ${snapshot.historicalSimilarityCount} matching historical candle profiles.")
            append("Risk Disclosure: Structural score reflects technical alignment only, not a proven win probability.")
        }
        return AiExplanationState.Ready(
            narrative = narrative,
            sourceLabel = "Local Evidence Formatter (Configure VENOM_API_BASE_URL for live Server-Side Gemini)"
        )
    }

    fun generateActivationKeyPair(plan: SubscriptionPlan, targetEmail: String): Pair<String, ActivationKeyRecord> {
        val raw = "VNM-${UUID.randomUUID().toString().substring(0, 4).uppercase()}-${UUID.randomUUID().toString().substring(0, 4).uppercase()}"
        val hash = sha256(raw)
        val record = ActivationKeyRecord(
            id = "key_${UUID.randomUUID().toString().substring(0, 8)}",
            keyPrefix = raw.take(8),
            hashedCredential = hash,
            rawKeyForAdminPreview = raw,
            planCode = plan.code,
            planName = plan.name,
            durationDays = plan.durationDays.coerceAtLeast(1),
            boundUserEmail = targetEmail,
            status = ActivationKeyStatus.ISSUED
        )
        return raw to record
    }

    fun sha256(input: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(input.toByteArray())
        return digest.joinToString("") { "%02x".format(it) }
    }

    suspend fun approvePaymentRemote(accessToken: String?, paymentId: String): String? {
        val backend = backendService ?: return null
        val token = accessToken?.takeIf { it.isNotBlank() } ?: return null
        return try {
            val resp = backend.approveNayaPayPayment("Bearer $token", ApprovePaymentRequestDto(paymentId))
            if (resp.isSuccessful) resp.body()?.rawKey else null
        } catch (_: Exception) {
            null
        }
    }

    suspend fun activateKeyRemote(accessToken: String?, rawKey: String): Boolean {
        val backend = backendService ?: return false
        val token = accessToken?.takeIf { it.isNotBlank() } ?: return false
        return try {
            backend.activateKey("Bearer $token", ActivateKeyRequestDto(rawKey)).isSuccessful
        } catch (_: Exception) {
            false
        }
    }

    suspend fun createTelegramLinkTokenRemote(accessToken: String?): String? {
        val backend = backendService ?: return null
        val token = accessToken?.takeIf { it.isNotBlank() } ?: return null
        return try {
            val resp = backend.createTelegramLinkToken("Bearer $token")
            if (resp.isSuccessful) resp.body()?.token else null
        } catch (_: Exception) {
            null
        }
    }

    fun sampleAuditLogs(): List<AuditLogEntry> = listOf(
        AuditLogEntry(
            id = "aud_1",
            actorEmail = "official.venom.ai@gmail.com",
            action = "SYSTEM_BOOT_CHECK",
            target = "OTC Isolation & RLS Guard",
            timestampMillis = System.currentTimeMillis() - 3_600_000L
        )
    )
}
