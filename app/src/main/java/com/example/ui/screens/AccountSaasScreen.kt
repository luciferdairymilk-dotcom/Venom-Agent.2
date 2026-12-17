package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.outlined.AdminPanelSettings
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Key
import androidx.compose.material.icons.outlined.Payments
import androidx.compose.material.icons.outlined.Send
import androidx.compose.material.icons.outlined.SupportAgent
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.example.domain.model.PaymentProvider
import com.example.domain.model.SubscriptionPlan
import com.example.domain.model.SubscriptionStatus
import com.example.domain.model.UserRole
import com.example.ui.components.MetricCell
import com.example.ui.components.NoticeBanner
import com.example.ui.components.StatusPill
import com.example.ui.components.VenomCard
import com.example.ui.components.VenomSectionTitle
import com.example.ui.theme.CautionAmber
import com.example.ui.theme.CautionContainer
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.ElectricBlueContainer
import com.example.ui.theme.ElectricBlueLight
import com.example.ui.theme.SlateSilver
import com.example.ui.theme.TitaniumWhite
import com.example.ui.theme.VenomEmerald
import com.example.ui.theme.VenomEmeraldContainer
import com.example.ui.viewmodel.AccountSubPage
import com.example.ui.viewmodel.VenomUiState

@Composable
fun AccountSaasScreen(
    state: VenomUiState,
    onSelectSubPage: (AccountSubPage) -> Unit,
    onSignIn: (String, String) -> Unit,
    onRegister: (String, String, String) -> Unit,
    onSignOut: () -> Unit,
    onSwitchRolePreview: (Boolean) -> Unit,
    onSelectCheckoutPlan: (SubscriptionPlan) -> Unit,
    onSubmitNayaPay: (String, String?) -> Unit,
    onRedeemKey: (String) -> Unit,
    onGenerateTelegramToken: () -> Unit,
    onVerifyTelegramId: (String) -> Unit,
    onDisconnectTelegram: () -> Unit,
    onUpdateTelegramPrefs: (Boolean, Boolean, Boolean, Boolean) -> Unit,
    onToggleReducedMotion: (Boolean) -> Unit,
    onSubmitSupportTicket: (String, String) -> Unit,
    onApprovePayment: (String) -> Unit,
    onRejectPayment: (String, String) -> Unit,
    onRevokeKey: (String) -> Unit,
    onUpdatePlanPricing: (String, Int, Int) -> Unit,
    onSimulateExpiry: () -> Unit,
    modifier: Modifier = Modifier
) {
    when (state.accountSubPage) {
        AccountSubPage.ADMIN_CONSOLE -> {
            AdminConsoleScreen(
                state = state,
                onBack = { onSelectSubPage(AccountSubPage.DASHBOARD) },
                onApprovePayment = onApprovePayment,
                onRejectPayment = onRejectPayment,
                onRevokeKey = onRevokeKey,
                onUpdatePlanPricing = onUpdatePlanPricing,
                onSimulateExpiry = onSimulateExpiry,
                modifier = modifier
            )
            return
        }
        AccountSubPage.LOGIN, AccountSubPage.REGISTER -> {
            BackHandler { onSelectSubPage(AccountSubPage.DASHBOARD) }
            AuthSubScreen(
                isRegister = state.accountSubPage == AccountSubPage.REGISTER,
                feedback = state.authFeedback,
                busy = state.isAuthBusy,
                onBack = { onSelectSubPage(AccountSubPage.DASHBOARD) },
                onToggleMode = {
                    onSelectSubPage(
                        if (state.accountSubPage == AccountSubPage.LOGIN) AccountSubPage.REGISTER else AccountSubPage.LOGIN
                    )
                },
                onSignIn = onSignIn,
                onRegister = onRegister,
                modifier = modifier
            )
            return
        }
        AccountSubPage.PRICING_NAYAPAY -> {
            BackHandler { onSelectSubPage(AccountSubPage.DASHBOARD) }
            PricingAndNayaPayScreen(
                state = state,
                onBack = { onSelectSubPage(AccountSubPage.DASHBOARD) },
                onSelectPlan = onSelectCheckoutPlan,
                onSubmitNayaPay = onSubmitNayaPay,
                modifier = modifier
            )
            return
        }
        AccountSubPage.TELEGRAM -> {
            BackHandler { onSelectSubPage(AccountSubPage.DASHBOARD) }
            TelegramSubScreen(
                state = state,
                onBack = { onSelectSubPage(AccountSubPage.DASHBOARD) },
                onGenerateToken = onGenerateTelegramToken,
                onVerifyId = onVerifyTelegramId,
                onDisconnect = onDisconnectTelegram,
                onUpdatePrefs = onUpdateTelegramPrefs,
                modifier = modifier
            )
            return
        }
        AccountSubPage.SUBSCRIPTION_KEYS -> {
            BackHandler { onSelectSubPage(AccountSubPage.DASHBOARD) }
            SubscriptionKeysScreen(
                state = state,
                onBack = { onSelectSubPage(AccountSubPage.DASHBOARD) },
                onRedeemKey = onRedeemKey,
                onOpenPricing = { onSelectSubPage(AccountSubPage.PRICING_NAYAPAY) },
                modifier = modifier
            )
            return
        }
        AccountSubPage.SUPPORT, AccountSubPage.PRIVACY, AccountSubPage.TERMS -> {
            BackHandler { onSelectSubPage(AccountSubPage.DASHBOARD) }
            SupportAndLegalScreen(
                subPage = state.accountSubPage,
                onBack = { onSelectSubPage(AccountSubPage.DASHBOARD) },
                onSubmitTicket = onSubmitSupportTicket,
                modifier = modifier
            )
            return
        }
        AccountSubPage.DASHBOARD -> Unit
    }

    Box(modifier = modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        LazyColumn(
            modifier = Modifier
                .widthIn(max = 760.dp)
                .fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                VenomSectionTitle(
                    eyebrow = "CUSTOMER & SAAS WORKSPACE",
                    title = "Account & Entitlements"
                )
            }

            item {
                VenomCard(accentBorder = ElectricBlue.copy(alpha = 0.45f)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(state.profile.fullName, style = MaterialTheme.typography.titleLarge, color = TitaniumWhite)
                            Text(state.profile.email, style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                        }
                        StatusPill(
                            text = state.profile.role.name,
                            containerColor = if (state.profile.role == UserRole.OWNER) VenomEmeraldContainer else ElectricBlueContainer,
                            contentColor = if (state.profile.role == UserRole.OWNER) VenomEmerald else ElectricBlueLight
                        )
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        MetricCell("Plan", state.profile.activePlanCode, modifier = Modifier.weight(1f))
                        MetricCell(
                            label = "Status",
                            value = state.profile.subscriptionStatus.name,
                            valueColor = when (state.profile.subscriptionStatus) {
                                SubscriptionStatus.ACTIVE -> VenomEmerald
                                SubscriptionStatus.PENDING_APPROVAL -> CautionAmber
                                else -> SlateSilver
                            },
                            modifier = Modifier.weight(1f)
                        )
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { onSelectSubPage(AccountSubPage.LOGIN) },
                            modifier = Modifier.weight(1f).height(48.dp).testTag("open_login_button")
                        ) {
                            Text(if (state.isAuthenticated) "SWITCH ACCOUNT" else "SUPABASE LOGIN")
                        }
                        if (state.isAuthenticated) {
                            OutlinedButton(
                                onClick = onSignOut,
                                modifier = Modifier.weight(1f).height(48.dp)
                            ) {
                                Text("SIGN OUT")
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(
                            onClick = { onSwitchRolePreview(state.profile.role != UserRole.OWNER) },
                            modifier = Modifier.fillMaxWidth().height(48.dp).testTag("toggle_owner_role_button")
                        ) {
                            Text(
                                if (state.profile.role == UserRole.OWNER) "Switch to Customer View" else "Switch to Founder OWNER Preview"
                            )
                        }
                    }
                }
            }

            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    AccountActionButton(
                        icon = Icons.Outlined.Payments,
                        title = "Pricing & NayaPay Checkout",
                        subtitle = "Plans, NayaPay (+92 316 1034858), and payment proof upload",
                        testTag = "open_pricing_nayapay",
                        onClick = { onSelectSubPage(AccountSubPage.PRICING_NAYAPAY) }
                    )
                    AccountActionButton(
                        icon = Icons.Outlined.Key,
                        title = "Subscription & Activation Keys",
                        subtitle = "Redeem one-time credential and check server expiry",
                        testTag = "open_keys_management",
                        onClick = { onSelectSubPage(AccountSubPage.SUBSCRIPTION_KEYS) }
                    )
                    AccountActionButton(
                        icon = Icons.Outlined.Send,
                        title = "Telegram Signal Linking",
                        subtitle = if (state.telegram.isLinked) "Linked ID: ${state.telegram.telegramNumericId}" else "Single-use token verification (no password required)",
                        testTag = "open_telegram_link",
                        onClick = { onSelectSubPage(AccountSubPage.TELEGRAM) }
                    )
                    if (state.profile.role == UserRole.OWNER) {
                        AccountActionButton(
                            icon = Icons.Outlined.AdminPanelSettings,
                            title = "Founder & Admin Console (OWNER)",
                            subtitle = "Approve NayaPay payments, manage keys, pricing, providers & audits",
                            testTag = "open_admin_console",
                            onClick = { onSelectSubPage(AccountSubPage.ADMIN_CONSOLE) }
                        )
                    }
                    AccountActionButton(
                        icon = Icons.Outlined.SupportAgent,
                        title = "Support, Privacy Policy & Risk Terms",
                        subtitle = "official.venom.ai@gmail.com • Legal & compliance center",
                        testTag = "open_support_legal",
                        onClick = { onSelectSubPage(AccountSubPage.SUPPORT) }
                    )
                }
            }

            item {
                VenomCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Reduced-Motion Accessibility", style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
                            Text("Pauses continuous 3D orbital animation for sensitive viewers.", style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                        }
                        Switch(
                            checked = state.reducedMotion,
                            onCheckedChange = onToggleReducedMotion
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun AccountActionButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    subtitle: String,
    testTag: String,
    onClick: () -> Unit
) {
    Button(
        onClick = onClick,
        colors = ButtonDefaults.buttonColors(
            containerColor = MaterialTheme.colorScheme.surfaceVariant,
            contentColor = TitaniumWhite
        ),
        shape = MaterialTheme.shapes.medium,
        contentPadding = PaddingValues(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .testTag(testTag)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(icon, contentDescription = title, tint = ElectricBlueLight)
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
                Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
            }
        }
    }
}

@Composable
private fun AuthSubScreen(
    isRegister: Boolean,
    feedback: String?,
    busy: Boolean,
    onBack: () -> Unit,
    onToggleMode: () -> Unit,
    onSignIn: (String, String) -> Unit,
    onRegister: (String, String, String) -> Unit,
    modifier: Modifier = Modifier
) {
    var email by remember { mutableStateOf("") }
    var fullName by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", tint = TitaniumWhite)
            }
            Text(
                text = if (isRegister) "Create VENOM Account" else "Supabase Sign In",
                style = MaterialTheme.typography.headlineMedium,
                color = TitaniumWhite
            )
        }

        VenomCard {
            if (isRegister) {
                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Full Name") },
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(10.dp))
            }
            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text("Email Address") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                modifier = Modifier.fillMaxWidth().testTag("auth_email_input")
            )
            Spacer(modifier = Modifier.height(10.dp))
            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                label = { Text("Password") },
                visualTransformation = PasswordVisualTransformation(),
                modifier = Modifier.fillMaxWidth().testTag("auth_password_input")
            )
            feedback?.let {
                Spacer(modifier = Modifier.height(10.dp))
                Text(it, color = CautionAmber, style = MaterialTheme.typography.bodyMedium)
            }
            Spacer(modifier = Modifier.height(14.dp))
            Button(
                onClick = { if (isRegister) onRegister(email, fullName, password) else onSignIn(email, password) },
                enabled = !busy,
                colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue),
                modifier = Modifier.fillMaxWidth().height(48.dp).testTag("auth_submit_button")
            ) {
                Text(if (isRegister) "REGISTER" else "SIGN IN")
            }
            Spacer(modifier = Modifier.height(8.dp))
            OutlinedButton(onClick = onToggleMode, modifier = Modifier.fillMaxWidth().height(48.dp)) {
                Text(if (isRegister) "Already have an account? Sign In" else "New to VENOM AGENT? Register")
            }
        }
    }
}

@Composable
private fun PricingAndNayaPayScreen(
    state: VenomUiState,
    onBack: () -> Unit,
    onSelectPlan: (SubscriptionPlan) -> Unit,
    onSubmitNayaPay: (String, String?) -> Unit,
    modifier: Modifier = Modifier
) {
    var txRef by remember { mutableStateOf("") }
    var selectedProofUri by remember { mutableStateOf<Uri?>(null) }
    val photoPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri -> selectedProofUri = uri }

    LazyColumn(
        modifier = modifier.fillMaxSize().padding(horizontal = 16.dp),
        contentPadding = PaddingValues(vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", tint = TitaniumWhite)
                }
                Text("Pricing & NayaPay Checkout", style = MaterialTheme.typography.headlineMedium, color = TitaniumWhite)
            }
        }

        items(state.plans, key = { it.id }) { plan ->
            val isSelected = state.selectedCheckoutPlan?.id == plan.id
            VenomCard(accentBorder = if (isSelected) ElectricBlue else MaterialTheme.colorScheme.outline) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(plan.name, style = MaterialTheme.typography.titleLarge, color = TitaniumWhite)
                    Text(
                        text = if (plan.pricePkr == 0) "FREE" else "PKR ${plan.pricePkr}",
                        style = MaterialTheme.typography.titleLarge,
                        color = VenomEmerald
                    )
                }
                Spacer(modifier = Modifier.height(6.dp))
                Text(plan.description, style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                if (plan.pricePkr > 0) {
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedButton(
                        onClick = { onSelectPlan(plan) },
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Text(if (isSelected) "SELECTED FOR CHECKOUT" else "SELECT ${plan.name.uppercase()}")
                    }
                }
            }
        }

        val checkoutPlan = state.selectedCheckoutPlan
        if (checkoutPlan != null && checkoutPlan.pricePkr > 0) {
            item {
                VenomCard(accentBorder = VenomEmerald.copy(alpha = 0.5f)) {
                    Text("NayaPay Manual Verification Checkout", style = MaterialTheme.typography.titleLarge, color = TitaniumWhite)
                    Spacer(modifier = Modifier.height(8.dp))
                    NoticeBanner(
                        title = "SEND PKR ${checkoutPlan.pricePkr} TO NAYAPAY +92 316 1034858",
                        body = "1. Transfer exact amount via NayaPay.\n2. Enter Transaction Reference.\n3. Attach screenshot proof.\n4. Status becomes PENDING APPROVAL until verified manually by Candle Mind AI Admin (screenshots are never auto-trusted)."
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = "Future Providers: ${PaymentProvider.entries.filter { !it.isConfigured }.joinToString { it.displayName }} (Extensible)",
                        style = MaterialTheme.typography.labelSmall,
                        color = SlateSilver
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedTextField(
                        value = txRef,
                        onValueChange = { txRef = it },
                        label = { Text("NayaPay Transaction Reference ID") },
                        modifier = Modifier.fillMaxWidth().testTag("nayapay_ref_input")
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedButton(
                        onClick = {
                            photoPicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                        },
                        modifier = Modifier.fillMaxWidth().height(48.dp).testTag("pick_proof_button")
                    ) {
                        Icon(Icons.Outlined.Image, contentDescription = "Attach payment proof")
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(if (selectedProofUri != null) "PROOF ATTACHED (CHANGE)" else "ATTACH PAYMENT PROOF (PHOTO PICKER)")
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    Button(
                        onClick = { onSubmitNayaPay(txRef, selectedProofUri?.toString()) },
                        colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue),
                        modifier = Modifier.fillMaxWidth().height(48.dp).testTag("submit_nayapay_button")
                    ) {
                        Text("SUBMIT FOR APPROVAL")
                    }
                }
            }
        }
    }
}

@Composable
private fun SubscriptionKeysScreen(
    state: VenomUiState,
    onBack: () -> Unit,
    onRedeemKey: (String) -> Unit,
    onOpenPricing: () -> Unit,
    modifier: Modifier = Modifier
) {
    var keyInput by remember { mutableStateOf("") }

    Column(
        modifier = modifier.fillMaxSize().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", tint = TitaniumWhite)
            }
            Text("Activation Keys & Expiry", style = MaterialTheme.typography.headlineMedium, color = TitaniumWhite)
        }

        VenomCard {
            Text("Active Plan: ${state.profile.activePlanCode}", style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
            Text("Status: ${state.profile.subscriptionStatus.name}", style = MaterialTheme.typography.bodyMedium, color = ElectricBlueLight)
            Spacer(modifier = Modifier.height(12.dp))
            OutlinedTextField(
                value = keyInput,
                onValueChange = { keyInput = it },
                label = { Text("Enter Activation Key (VNM-XXXX-XXXX)") },
                modifier = Modifier.fillMaxWidth().testTag("activation_key_input")
            )
            Spacer(modifier = Modifier.height(10.dp))
            Button(
                onClick = { onRedeemKey(keyInput) },
                colors = ButtonDefaults.buttonColors(containerColor = VenomEmerald, contentColor = MaterialTheme.colorScheme.onSecondary),
                modifier = Modifier.fillMaxWidth().height(48.dp).testTag("redeem_key_button")
            ) {
                Text("ACTIVATE CREDENTIAL")
            }
            Spacer(modifier = Modifier.height(8.dp))
            OutlinedButton(onClick = onOpenPricing, modifier = Modifier.fillMaxWidth().height(48.dp)) {
                Text("PURCHASE / RENEW VIA NAYAPAY")
            }
        }
    }
}

@Composable
private fun TelegramSubScreen(
    state: VenomUiState,
    onBack: () -> Unit,
    onGenerateToken: () -> Unit,
    onVerifyId: (String) -> Unit,
    onDisconnect: () -> Unit,
    onUpdatePrefs: (Boolean, Boolean, Boolean, Boolean) -> Unit,
    modifier: Modifier = Modifier
) {
    var numericId by remember { mutableStateOf("") }
    val tg = state.telegram

    LazyColumn(
        modifier = modifier.fillMaxSize().padding(horizontal = 16.dp),
        contentPadding = PaddingValues(vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", tint = TitaniumWhite)
                }
                Text("Telegram Bot Connection", style = MaterialTheme.typography.headlineMedium, color = TitaniumWhite)
            }
        }

        item {
            NoticeBanner(
                title = "ZERO-PASSWORD SINGLE-USE VERIFICATION",
                body = "VENOM AGENT never asks for your Telegram password. Generate a single-use token, send it to the official bot, and verify your numeric Telegram ID."
            )
        }

        item {
            VenomCard {
                if (tg.isLinked) {
                    StatusPill("LINKED: ${tg.telegramNumericId}", VenomEmeraldContainer, VenomEmerald)
                    Spacer(modifier = Modifier.height(12.dp))
                    OutlinedButton(onClick = onDisconnect, modifier = Modifier.fillMaxWidth().height(48.dp)) {
                        Text("DISCONNECT TELEGRAM")
                    }
                } else {
                    Button(
                        onClick = onGenerateToken,
                        colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue),
                        modifier = Modifier.fillMaxWidth().height(48.dp).testTag("generate_tg_token_button")
                    ) {
                        Text("GENERATE SINGLE-USE LINK TOKEN")
                    }
                    tg.pendingLinkToken?.let { token ->
                        Spacer(modifier = Modifier.height(10.dp))
                        Text("Single-use token: $token", style = MaterialTheme.typography.titleMedium, color = VenomEmerald)
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedTextField(
                        value = numericId,
                        onValueChange = { numericId = it },
                        label = { Text("Telegram Numeric Account ID") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        modifier = Modifier.fillMaxWidth().testTag("telegram_id_input")
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    Button(
                        onClick = { onVerifyId(numericId) },
                        colors = ButtonDefaults.buttonColors(containerColor = VenomEmerald, contentColor = MaterialTheme.colorScheme.onSecondary),
                        modifier = Modifier.fillMaxWidth().height(48.dp).testTag("verify_tg_button")
                    ) {
                        Text("VERIFY & LINK TELEGRAM")
                    }
                }
            }
        }

        item {
            VenomCard {
                Text("Notification Preferences", style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
                Spacer(modifier = Modifier.height(8.dp))
                PrefSwitchRow("Signal Notifications", tg.notifySignals) {
                    onUpdatePrefs(it, tg.notifyMarketAlerts, tg.notifyExpiryWarnings, tg.notifyRenewalReminders)
                }
                PrefSwitchRow("Market Alerts", tg.notifyMarketAlerts) {
                    onUpdatePrefs(tg.notifySignals, it, tg.notifyExpiryWarnings, tg.notifyRenewalReminders)
                }
                PrefSwitchRow("Expiry Warnings", tg.notifyExpiryWarnings) {
                    onUpdatePrefs(tg.notifySignals, tg.notifyMarketAlerts, it, tg.notifyRenewalReminders)
                }
                PrefSwitchRow("Renewal Reminders", tg.notifyRenewalReminders) {
                    onUpdatePrefs(tg.notifySignals, tg.notifyMarketAlerts, tg.notifyExpiryWarnings, it)
                }
            }
        }
    }
}

@Composable
private fun PrefSwitchRow(label: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, style = MaterialTheme.typography.bodyLarge, color = SlateSilver)
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

@Composable
private fun SupportAndLegalScreen(
    subPage: AccountSubPage,
    onBack: () -> Unit,
    onSubmitTicket: (String, String) -> Unit,
    modifier: Modifier = Modifier
) {
    var subject by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }

    LazyColumn(
        modifier = modifier.fillMaxSize().padding(horizontal = 16.dp),
        contentPadding = PaddingValues(vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", tint = TitaniumWhite)
                }
                Text("Support & Legal Governance", style = MaterialTheme.typography.headlineMedium, color = TitaniumWhite)
            }
        }
        item {
            VenomCard {
                Text("Support Desk (official.venom.ai@gmail.com)", style = MaterialTheme.typography.titleLarge, color = TitaniumWhite)
                Spacer(modifier = Modifier.height(10.dp))
                OutlinedTextField(
                    value = subject,
                    onValueChange = { subject = it },
                    label = { Text("Subject") },
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = message,
                    onValueChange = { message = it },
                    label = { Text("Details") },
                    minLines = 3,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(10.dp))
                Button(
                    onClick = {
                        onSubmitTicket(subject, message)
                        subject = ""
                        message = ""
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text("SUBMIT SUPPORT TICKET")
                }
            }
        }
        item {
            VenomCard {
                Text("Privacy Policy", style = MaterialTheme.typography.titleLarge, color = ElectricBlueLight)
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "CANDLE MIND AI collects only account email, subscription entitlements, payment verification metadata, and optional numeric Telegram IDs. We never request broker passwords, session cookies, or broad device storage permissions.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = SlateSilver
                )
            }
        }
        item {
            VenomCard {
                Text("Terms & Risk Disclosure", style = MaterialTheme.typography.titleLarge, color = CautionAmber)
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "VENOM AGENT is a market intelligence and research decision-support tool. Trading financial instruments carries significant risk of loss. Past backtesting or historical pattern similarity never guarantees future results.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = SlateSilver
                )
            }
        }
    }
}
