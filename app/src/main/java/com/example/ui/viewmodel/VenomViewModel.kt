package com.example.ui.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.repository.SessionStore
import com.example.data.repository.VenomRepository
import com.example.domain.engine.QuantAnalysisEngine
import com.example.domain.model.ActivationKeyRecord
import com.example.domain.model.ActivationKeyStatus
import com.example.domain.model.AdCampaign
import com.example.domain.model.AiExplanationState
import com.example.domain.model.AuditLogEntry
import com.example.domain.model.BacktestResult
import com.example.domain.model.InstrumentCategory
import com.example.domain.model.MarketAnalysisSnapshot
import com.example.domain.model.MarketDataFeed
import com.example.domain.model.MarketProviderStatus
import com.example.domain.model.PaymentProvider
import com.example.domain.model.PaymentReviewStatus
import com.example.domain.model.PaymentSubmission
import com.example.domain.model.PerformanceReport
import com.example.domain.model.SignalDirection
import com.example.domain.model.SignalRecord
import com.example.domain.model.SubscriptionPlan
import com.example.domain.model.SubscriptionStatus
import com.example.domain.model.SupportTicket
import com.example.domain.model.TelegramConnection
import com.example.domain.model.Timeframe
import com.example.domain.model.TradingPlatform
import com.example.domain.model.UserProfile
import com.example.domain.model.UserRole
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

enum class VenomTab(val label: String) {
    HOME("Home"),
    LIVE("Live"),
    PLATFORMS("Ecosystem"),
    PERFORMANCE("Proof"),
    ACCOUNT("Account")
}

enum class AccountSubPage {
    DASHBOARD,
    LOGIN,
    REGISTER,
    PRICING_NAYAPAY,
    TELEGRAM,
    SUBSCRIPTION_KEYS,
    ADMIN_CONSOLE,
    SUPPORT,
    PRIVACY,
    TERMS
}

enum class HomeSubPage {
    OVERVIEW,
    ABOUT,
    HOW_IT_WORKS,
    METHODOLOGY
}

data class VenomUiState(
    val activeTab: VenomTab = VenomTab.HOME,
    val homeSubPage: HomeSubPage = HomeSubPage.OVERVIEW,
    val accountSubPage: AccountSubPage = AccountSubPage.DASHBOARD,
    val reducedMotion: Boolean = false,
    val isSupabaseConfigured: Boolean = false,
    val isBackendApiConfigured: Boolean = false,
    val accessToken: String? = null,
    val isAuthenticated: Boolean = false,
    val profile: UserProfile = VenomRepository().initialCustomerProfile(),
    val authFeedback: String? = null,
    val isAuthBusy: Boolean = false,
    // Live Intelligence
    val selectedCategory: InstrumentCategory = InstrumentCategory.FOREX,
    val selectedInstrument: String = QuantAnalysisEngine.defaultForexWatchlist.first(),
    val selectedTimeframe: Timeframe = Timeframe.M15,
    val currentFeed: MarketDataFeed = QuantAnalysisEngine.getMarketFeed(
        QuantAnalysisEngine.defaultForexWatchlist.first(),
        InstrumentCategory.FOREX,
        Timeframe.M15
    ),
    val currentSnapshot: MarketAnalysisSnapshot? = null,
    val scannerSnapshots: List<MarketAnalysisSnapshot> = emptyList(),
    val signalHistory: List<SignalRecord> = emptyList(),
    val aiExplanation: AiExplanationState = AiExplanationState.Idle,
    // Platforms & Providers
    val platforms: List<TradingPlatform> = emptyList(),
    val selectedPlatform: TradingPlatform? = null,
    val marketProviders: List<MarketProviderStatus> = emptyList(),
    // Performance & Backtest
    val performanceReports: List<PerformanceReport> = emptyList(),
    val latestBacktest: BacktestResult? = null,
    // SaaS, NayaPay, Keys, Telegram, Admin
    val plans: List<SubscriptionPlan> = emptyList(),
    val selectedCheckoutPlan: SubscriptionPlan? = null,
    val payments: List<PaymentSubmission> = emptyList(),
    val activationKeys: List<ActivationKeyRecord> = emptyList(),
    val telegram: TelegramConnection = TelegramConnection(
        isLinked = false,
        telegramNumericId = null,
        pendingLinkToken = null,
        notifySignals = true,
        notifyMarketAlerts = true,
        notifyExpiryWarnings = true,
        notifyRenewalReminders = true
    ),
    val adCampaigns: List<AdCampaign> = emptyList(),
    val supportTickets: List<SupportTicket> = emptyList(),
    val auditLogs: List<AuditLogEntry> = emptyList(),
    val toastMessage: String? = null
)

class VenomViewModel @JvmOverloads constructor(
    application: Application
) : AndroidViewModel(application) {

    private val repository = VenomRepository()
    private val sessionStore = SessionStore(application.applicationContext)

    private val _uiState = MutableStateFlow(
        VenomUiState(
            isSupabaseConfigured = repository.isSupabaseConfigured,
            isBackendApiConfigured = repository.isBackendApiConfigured,
            platforms = repository.initialPlatforms(),
            marketProviders = repository.initialProviders(),
            performanceReports = repository.initialPerformanceReports(),
            plans = repository.initialPlans(),
            selectedCheckoutPlan = repository.initialPlans().getOrNull(2),
            adCampaigns = repository.initialCampaigns(),
            auditLogs = repository.sampleAuditLogs()
        )
    )
    val uiState: StateFlow<VenomUiState> = _uiState.asStateFlow()

    init {
        observeSession()
        refreshMarketIntelligence()
        runBacktest(QuantAnalysisEngine.defaultForexWatchlist.first(), Timeframe.M15)
        syncRemotePlansIfAvailable()
    }

    private fun observeSession() {
        viewModelScope.launch {
            sessionStore.sessionFlow.collect { stored ->
                _uiState.update { state ->
                    val authed = !stored.accessToken.isNullOrBlank() && !stored.email.isNullOrBlank()
                    state.copy(
                        reducedMotion = stored.reducedMotion,
                        accessToken = stored.accessToken,
                        isAuthenticated = if (authed) true else state.isAuthenticated,
                        profile = if (authed) {
                            val isOwner = stored.email.equals("official.venom.ai@gmail.com", ignoreCase = true)
                            state.profile.copy(
                                id = stored.userId ?: state.profile.id,
                                email = stored.email ?: state.profile.email,
                                role = if (isOwner) UserRole.OWNER else UserRole.CUSTOMER,
                                adFree = isOwner || state.profile.adFree
                            )
                        } else state.profile
                    )
                }
            }
        }
    }

    private fun syncRemotePlansIfAvailable() {
        if (!repository.isSupabaseConfigured) return
        viewModelScope.launch {
            val remote = repository.syncPlansFromSupabase(_uiState.value.accessToken)
            if (!remote.isNullOrEmpty()) {
                _uiState.update { it.copy(plans = remote) }
            }
        }
    }

    fun selectTab(tab: VenomTab) {
        enforceAutomaticExpiry()
        _uiState.update { it.copy(activeTab = tab) }
    }

    fun setHomeSubPage(subPage: HomeSubPage) {
        _uiState.update { it.copy(homeSubPage = subPage) }
    }

    fun setAccountSubPage(subPage: AccountSubPage) {
        enforceAutomaticExpiry()
        _uiState.update { it.copy(accountSubPage = subPage) }
    }

    fun toggleReducedMotion(enabled: Boolean) {
        viewModelScope.launch {
            sessionStore.setReducedMotion(enabled)
        }
    }

    fun clearToast() {
        _uiState.update { it.copy(toastMessage = null) }
    }

    // --- Authentication ---
    fun signIn(email: String, password: String) {
        if (email.isBlank() || password.length < 6) {
            _uiState.update { it.copy(authFeedback = "Enter a valid email and at least 6 characters.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isAuthBusy = true, authFeedback = null) }
            if (repository.isSupabaseConfigured) {
                val res = repository.signInSupabase(email.trim(), password)
                res.onSuccess { (token, profile) ->
                    sessionStore.saveAuthSession(token, profile.id, profile.email)
                    _uiState.update {
                        it.copy(
                            isAuthBusy = false,
                            isAuthenticated = true,
                            accessToken = token,
                            profile = profile,
                            accountSubPage = AccountSubPage.DASHBOARD,
                            toastMessage = "Authenticated via Supabase Auth"
                        )
                    }
                }.onFailure { err ->
                    _uiState.update {
                        it.copy(isAuthBusy = false, authFeedback = err.localizedMessage ?: "Auth failed")
                    }
                }
            } else {
                // Local sandbox preview auth when SUPABASE_URL / ANON_KEY are not yet configured
                val profile = if (email.trim().equals("official.venom.ai@gmail.com", ignoreCase = true)) {
                    repository.initialFounderProfile()
                } else {
                    repository.initialCustomerProfile(email.trim())
                }
                _uiState.update {
                    it.copy(
                        isAuthBusy = false,
                        isAuthenticated = true,
                        profile = profile,
                        accountSubPage = AccountSubPage.DASHBOARD,
                        toastMessage = "Signed in (Sandbox Mode — add Supabase Secrets for live DB)"
                    )
                }
            }
        }
    }

    fun register(email: String, fullName: String, password: String) {
        if (email.isBlank() || fullName.isBlank() || password.length < 6) {
            _uiState.update { it.copy(authFeedback = "Complete full name, email, and 6+ char password.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isAuthBusy = true, authFeedback = null) }
            if (repository.isSupabaseConfigured) {
                val res = repository.signUpSupabase(email.trim(), password)
                res.onSuccess { (token, profile) ->
                    val named = profile.copy(fullName = fullName.trim())
                    if (token.isNotBlank()) {
                        sessionStore.saveAuthSession(token, named.id, named.email)
                    }
                    _uiState.update {
                        it.copy(
                            isAuthBusy = false,
                            isAuthenticated = token.isNotBlank(),
                            profile = named,
                            accountSubPage = AccountSubPage.DASHBOARD,
                            toastMessage = "Account created in Supabase Auth"
                        )
                    }
                }.onFailure { err ->
                    _uiState.update {
                        it.copy(isAuthBusy = false, authFeedback = err.localizedMessage ?: "Sign up failed")
                    }
                }
            } else {
                val profile = repository.initialCustomerProfile(email.trim()).copy(fullName = fullName.trim())
                _uiState.update {
                    it.copy(
                        isAuthBusy = false,
                        isAuthenticated = true,
                        profile = profile,
                        accountSubPage = AccountSubPage.DASHBOARD,
                        toastMessage = "Registered in Preview Mode"
                    )
                }
            }
        }
    }

    fun switchRolePreview(asOwner: Boolean) {
        val profile = if (asOwner) repository.initialFounderProfile() else repository.initialCustomerProfile()
        _uiState.update {
            it.copy(
                isAuthenticated = true,
                profile = profile,
                accountSubPage = if (asOwner) AccountSubPage.ADMIN_CONSOLE else AccountSubPage.DASHBOARD,
                toastMessage = if (asOwner) "Switched to Founder OWNER workspace" else "Switched to Customer Free Explorer"
            )
        }
    }

    fun signOut() {
        viewModelScope.launch {
            sessionStore.clearAuthSession()
            _uiState.update {
                it.copy(
                    isAuthenticated = false,
                    accessToken = null,
                    profile = repository.initialCustomerProfile(),
                    accountSubPage = AccountSubPage.LOGIN,
                    toastMessage = "Signed out"
                )
            }
        }
    }

    // --- Live Market Intelligence ---
    fun selectCategory(category: InstrumentCategory) {
        val firstInstrument = QuantAnalysisEngine.instrumentsFor(category).first()
        _uiState.update {
            it.copy(
                selectedCategory = category,
                selectedInstrument = firstInstrument,
                aiExplanation = AiExplanationState.Idle
            )
        }
        refreshMarketIntelligence()
    }

    fun selectInstrument(instrument: String) {
        _uiState.update {
            it.copy(selectedInstrument = instrument, aiExplanation = AiExplanationState.Idle)
        }
        refreshMarketIntelligence()
    }

    fun selectTimeframe(timeframe: Timeframe) {
        _uiState.update {
            it.copy(selectedTimeframe = timeframe, aiExplanation = AiExplanationState.Idle)
        }
        refreshMarketIntelligence()
    }

    fun refreshMarketIntelligence() {
        val state = _uiState.value
        val now = System.currentTimeMillis()
        val feed = QuantAnalysisEngine.getMarketFeed(
            instrument = state.selectedInstrument,
            category = state.selectedCategory,
            timeframe = state.selectedTimeframe,
            nowMillis = now
        )
        val htfFeed = if (state.selectedCategory != InstrumentCategory.OTC) {
            QuantAnalysisEngine.getMarketFeed(
                instrument = state.selectedInstrument,
                category = state.selectedCategory,
                timeframe = Timeframe.H1,
                nowMillis = now
            )
        } else null

        val snapshot = if (feed.candles.isNotEmpty()) {
            QuantAnalysisEngine.analyzeSnapshot(
                instrument = state.selectedInstrument,
                category = state.selectedCategory,
                timeframe = state.selectedTimeframe,
                candles = feed.candles,
                htfCandles = htfFeed?.candles.orEmpty(),
                nowMillis = now
            )
        } else null

        // Scan all 20 Forex pairs (always kept separate from OTC)
        val scanner = QuantAnalysisEngine.defaultForexWatchlist.map { pair ->
            val pFeed = QuantAnalysisEngine.getMarketFeed(pair, InstrumentCategory.FOREX, state.selectedTimeframe, now)
            QuantAnalysisEngine.analyzeSnapshot(pair, InstrumentCategory.FOREX, state.selectedTimeframe, pFeed.candles, nowMillis = now)
        }

        val updatedHistory = if (snapshot != null && snapshot.direction != SignalDirection.WAIT) {
            val entry = SignalRecord(
                id = "sig_${now}_${snapshot.instrument}",
                snapshot = snapshot,
                aiNarrative = null,
                outcomeStatus = "LOGGED_PRE_OUTCOME"
            )
            (listOf(entry) + state.signalHistory).distinctBy { it.snapshot.instrument + it.snapshot.timeframe.code }.take(25)
        } else {
            state.signalHistory
        }

        _uiState.update {
            it.copy(
                currentFeed = feed,
                currentSnapshot = snapshot,
                scannerSnapshots = scanner,
                signalHistory = updatedHistory
            )
        }
    }

    fun requestAiExplanation() {
        val snapshot = _uiState.value.currentSnapshot ?: return
        viewModelScope.launch {
            _uiState.update { it.copy(aiExplanation = AiExplanationState.Loading) }
            val result = repository.explainMarketEvidence(_uiState.value.accessToken, snapshot)
            _uiState.update { it.copy(aiExplanation = result) }
        }
    }

    // --- Platform Compatibility ---
    fun selectPlatform(platform: TradingPlatform?) {
        _uiState.update { it.copy(selectedPlatform = platform) }
    }

    // --- Backtesting Lab ---
    fun runBacktest(instrument: String, timeframe: Timeframe) {
        val result = QuantAnalysisEngine.runWalkForwardBacktest(
            instrument = instrument,
            category = InstrumentCategory.FOREX,
            timeframe = timeframe
        )
        _uiState.update { it.copy(latestBacktest = result) }
    }

    // --- NayaPay & Subscription Flow ---
    fun selectCheckoutPlan(plan: SubscriptionPlan) {
        _uiState.update {
            it.copy(
                selectedCheckoutPlan = plan,
                accountSubPage = AccountSubPage.PRICING_NAYAPAY
            )
        }
    }

    fun submitNayaPayPayment(txReference: String, proofUri: String?) {
        val state = _uiState.value
        val plan = state.selectedCheckoutPlan ?: return
        val trimmedRef = txReference.trim()
        if (trimmedRef.length < 4) {
            _uiState.update { it.copy(toastMessage = "Enter a valid NayaPay transaction reference.") }
            return
        }
        if (state.payments.any { it.transactionReference.equals(trimmedRef, ignoreCase = true) }) {
            _uiState.update { it.copy(toastMessage = "Duplicate transaction reference detected.") }
            return
        }

        val submission = PaymentSubmission(
            id = "pay_${UUID.randomUUID().toString().substring(0, 8)}",
            userId = state.profile.id,
            userEmail = state.profile.email,
            planId = plan.id,
            planName = plan.name,
            provider = PaymentProvider.NAYAPAY,
            receivingAccount = "+92 316 1034858",
            amountPkr = plan.pricePkr,
            transactionReference = trimmedRef,
            proofUri = proofUri,
            status = PaymentReviewStatus.PENDING_APPROVAL,
            createdAtMillis = System.currentTimeMillis()
        )

        viewModelScope.launch {
            repository.submitPaymentToSupabase(state.accessToken, submission)
            _uiState.update {
                it.copy(
                    payments = listOf(submission) + it.payments,
                    profile = it.profile.copy(subscriptionStatus = SubscriptionStatus.PENDING_APPROVAL),
                    auditLogs = listOf(
                        AuditLogEntry(
                            id = "aud_${System.currentTimeMillis()}",
                            actorEmail = state.profile.email,
                            action = "NAYAPAY_PAYMENT_SUBMITTED",
                            target = "${plan.name} • Ref $trimmedRef",
                            timestampMillis = System.currentTimeMillis()
                        )
                    ) + it.auditLogs,
                    toastMessage = "Submitted for manual admin verification (PENDING APPROVAL)."
                )
            }
        }
    }

    // --- OWNER Admin Actions ---
    fun approvePayment(paymentId: String) {
        val state = _uiState.value
        if (state.profile.role != UserRole.OWNER) {
            _uiState.update { it.copy(toastMessage = "Unauthorized: OWNER role required.") }
            return
        }
        val target = state.payments.firstOrNull { it.id == paymentId } ?: return
        if (target.status != PaymentReviewStatus.PENDING_APPROVAL) {
            _uiState.update { it.copy(toastMessage = "Duplicate approval blocked: payment already reviewed.") }
            return
        }
        val plan = state.plans.firstOrNull { it.id == target.planId } ?: state.plans.first()
        val (rawKey, keyRecord) = repository.generateActivationKeyPair(plan, target.userEmail)
        val now = System.currentTimeMillis()
        val expiresAt = now + plan.durationDays.coerceAtLeast(1) * 86_400_000L

        _uiState.update { current ->
            val updatedPayments = current.payments.map {
                if (it.id == paymentId) {
                    it.copy(status = PaymentReviewStatus.APPROVED, reviewNote = "Verified in NayaPay")
                } else it
            }
            val updatedProfile = if (current.profile.email.equals(target.userEmail, ignoreCase = true)) {
                current.profile.copy(
                    activePlanCode = plan.code,
                    subscriptionStatus = SubscriptionStatus.ACTIVE,
                    subscriptionStartsAtMillis = now,
                    subscriptionExpiresAtMillis = expiresAt,
                    adFree = plan.adFree
                )
            } else current.profile

            current.copy(
                payments = updatedPayments,
                activationKeys = listOf(keyRecord) + current.activationKeys,
                profile = updatedProfile,
                auditLogs = listOf(
                    AuditLogEntry(
                        id = "aud_$now",
                        actorEmail = current.profile.email,
                        action = "PAYMENT_APPROVED_KEY_ISSUED",
                        target = "${target.userEmail} • Prefix ${keyRecord.keyPrefix}",
                        timestampMillis = now
                    )
                ) + current.auditLogs,
                toastMessage = "Approved! Activation credential issued: $rawKey"
            )
        }
    }

    fun rejectPayment(paymentId: String, reason: String) {
        val state = _uiState.value
        if (state.profile.role != UserRole.OWNER) return
        val target = state.payments.firstOrNull { it.id == paymentId } ?: return
        if (target.status != PaymentReviewStatus.PENDING_APPROVAL) return
        val now = System.currentTimeMillis()

        _uiState.update { current ->
            current.copy(
                payments = current.payments.map {
                    if (it.id == paymentId) it.copy(status = PaymentReviewStatus.REJECTED, reviewNote = reason) else it
                },
                auditLogs = listOf(
                    AuditLogEntry(
                        id = "aud_$now",
                        actorEmail = current.profile.email,
                        action = "PAYMENT_REJECTED",
                        target = "${target.transactionReference} • $reason",
                        timestampMillis = now
                    )
                ) + current.auditLogs,
                toastMessage = "Payment rejected."
            )
        }
    }

    fun redeemActivationKey(rawKeyInput: String) {
        val trimmed = rawKeyInput.trim().uppercase()
        if (trimmed.isBlank()) return
        val hash = repository.sha256(trimmed)
        val state = _uiState.value
        val match = state.activationKeys.firstOrNull { it.hashedCredential == hash }
        if (match == null) {
            _uiState.update { it.copy(toastMessage = "Invalid activation credential.") }
            return
        }
        if (match.status != ActivationKeyStatus.ISSUED) {
            _uiState.update { it.copy(toastMessage = "Credential cannot be reused (${match.status.name}).") }
            return
        }
        val now = System.currentTimeMillis()
        val expiresAt = now + match.durationDays * 86_400_000L
        val plan = state.plans.firstOrNull { it.code == match.planCode }

        _uiState.update { current ->
            current.copy(
                activationKeys = current.activationKeys.map {
                    if (it.id == match.id) {
                        it.copy(
                            status = ActivationKeyStatus.ACTIVATED,
                            boundUserEmail = current.profile.email,
                            activatedAtMillis = now,
                            expiresAtMillis = expiresAt
                        )
                    } else it
                },
                profile = current.profile.copy(
                    activePlanCode = match.planCode,
                    subscriptionStatus = SubscriptionStatus.ACTIVE,
                    subscriptionStartsAtMillis = now,
                    subscriptionExpiresAtMillis = expiresAt,
                    adFree = plan?.adFree ?: true
                ),
                toastMessage = "Activation key redeemed! Active for ${match.durationDays} days."
            )
        }
    }

    fun revokeActivationKey(keyId: String) {
        if (_uiState.value.profile.role != UserRole.OWNER) return
        _uiState.update { current ->
            current.copy(
                activationKeys = current.activationKeys.map {
                    if (it.id == keyId) it.copy(status = ActivationKeyStatus.REVOKED) else it
                },
                toastMessage = "Activation key revoked."
            )
        }
    }

    fun updatePlanPricing(planId: String, newPkr: Int, newDays: Int) {
        if (_uiState.value.profile.role != UserRole.OWNER) return
        _uiState.update { current ->
            current.copy(
                plans = current.plans.map {
                    if (it.id == planId) it.copy(pricePkr = newPkr.coerceAtLeast(0), durationDays = newDays.coerceAtLeast(0)) else it
                },
                toastMessage = "Plan pricing updated."
            )
        }
    }

    // --- Telegram Linking ---
    fun generateTelegramLinkToken() {
        val token = "VNM-TG-${UUID.randomUUID().toString().substring(0, 6).uppercase()}"
        _uiState.update {
            it.copy(
                telegram = it.telegram.copy(pendingLinkToken = token),
                toastMessage = "Single-use link token generated. Send it to @VenomCandleMindBot."
            )
        }
    }

    fun verifyTelegramNumericId(numericIdInput: String) {
        val numericId = numericIdInput.trim().toLongOrNull()
        if (numericId == null || numericId <= 0) {
            _uiState.update { it.copy(toastMessage = "Enter a valid numeric Telegram Account ID.") }
            return
        }
        val state = _uiState.value
        val entitled = state.profile.role == UserRole.OWNER ||
            state.profile.subscriptionStatus == SubscriptionStatus.ACTIVE
        if (!entitled) {
            _uiState.update { it.copy(toastMessage = "Active subscription required for premium Telegram delivery.") }
            return
        }
        _uiState.update {
            it.copy(
                telegram = it.telegram.copy(
                    isLinked = true,
                    telegramNumericId = numericId,
                    pendingLinkToken = null,
                    linkedAtMillis = System.currentTimeMillis()
                ),
                toastMessage = "Telegram ID $numericId verified & linked."
            )
        }
    }

    fun disconnectTelegram() {
        _uiState.update {
            it.copy(
                telegram = it.telegram.copy(
                    isLinked = false,
                    telegramNumericId = null,
                    pendingLinkToken = null,
                    linkedAtMillis = null
                ),
                toastMessage = "Telegram account disconnected."
            )
        }
    }

    fun updateTelegramPrefs(signals: Boolean, alerts: Boolean, expiry: Boolean, renewal: Boolean) {
        _uiState.update {
            it.copy(
                telegram = it.telegram.copy(
                    notifySignals = signals,
                    notifyMarketAlerts = alerts,
                    notifyExpiryWarnings = expiry,
                    notifyRenewalReminders = renewal
                )
            )
        }
    }

    fun enforceAutomaticExpiry() {
        val state = _uiState.value
        if (state.profile.role == UserRole.OWNER) return
        val expiresAt = state.profile.subscriptionExpiresAtMillis ?: return
        if (state.profile.subscriptionStatus == SubscriptionStatus.ACTIVE && System.currentTimeMillis() >= expiresAt) {
            _uiState.update {
                it.copy(
                    profile = it.profile.copy(
                        subscriptionStatus = SubscriptionStatus.EXPIRED,
                        activePlanCode = "free_explorer",
                        adFree = false
                    ),
                    telegram = it.telegram.copy(notifySignals = false),
                    toastMessage = "Subscription expired. Premium alerts paused; renew via NayaPay."
                )
            }
        }
    }

    fun simulateExpiryNowForTest() {
        if (_uiState.value.profile.role != UserRole.OWNER) return
        _uiState.update {
            it.copy(
                profile = it.profile.copy(
                    subscriptionStatus = SubscriptionStatus.EXPIRED,
                    adFree = false
                ),
                toastMessage = "Simulated expiry state verified."
            )
        }
    }

    fun recordAdClick(campaignId: String) {
        _uiState.update { current ->
            current.copy(
                adCampaigns = current.adCampaigns.map {
                    if (it.id == campaignId) it.copy(clicks = it.clicks + 1) else it
                },
                activeTab = VenomTab.ACCOUNT,
                accountSubPage = AccountSubPage.PRICING_NAYAPAY
            )
        }
    }

    fun submitSupportTicket(subject: String, message: String) {
        if (subject.isBlank() || message.isBlank()) return
        val ticket = SupportTicket(
            id = "sup_${UUID.randomUUID().toString().substring(0, 6)}",
            userEmail = _uiState.value.profile.email,
            subject = subject.trim(),
            message = message.trim(),
            status = "OPEN",
            createdAtMillis = System.currentTimeMillis()
        )
        _uiState.update {
            it.copy(
                supportTickets = listOf(ticket) + it.supportTickets,
                toastMessage = "Support ticket logged for official.venom.ai@gmail.com."
            )
        }
    }
}
