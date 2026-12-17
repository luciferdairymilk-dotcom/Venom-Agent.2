package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.domain.model.ActivationKeyStatus
import com.example.domain.model.PaymentReviewStatus
import com.example.domain.model.UserRole
import com.example.ui.components.MetricCell
import com.example.ui.components.NoticeBanner
import com.example.ui.components.StatusPill
import com.example.ui.components.VenomCard
import com.example.ui.theme.BearishContainer
import com.example.ui.theme.BearishCrimson
import com.example.ui.theme.CautionAmber
import com.example.ui.theme.CautionContainer
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.ElectricBlueContainer
import com.example.ui.theme.ElectricBlueLight
import com.example.ui.theme.SlateSilver
import com.example.ui.theme.TitaniumWhite
import com.example.ui.theme.VenomEmerald
import com.example.ui.theme.VenomEmeraldContainer
import com.example.ui.viewmodel.VenomUiState

@Composable
fun AdminConsoleScreen(
    state: VenomUiState,
    onBack: () -> Unit,
    onApprovePayment: (String) -> Unit,
    onRejectPayment: (String, String) -> Unit,
    onRevokeKey: (String) -> Unit,
    onUpdatePlanPricing: (String, Int, Int) -> Unit,
    onSimulateExpiry: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)

    if (state.profile.role != UserRole.OWNER) {
        Column(
            modifier = modifier
                .fillMaxSize()
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", tint = TitaniumWhite)
                }
                Text("Founder Console", style = MaterialTheme.typography.headlineMedium, color = TitaniumWhite)
            }
            NoticeBanner(
                title = "ACCESS DENIED — OWNER ROLE REQUIRED",
                body = "This protected workspace is restricted exclusively to the Candle Mind AI Founder (OWNER) role.",
                isWarning = true
            )
        }
        return
    }

    var sectionIdx by remember { mutableIntStateOf(0) }
    val sections = listOf("Payments", "Keys & Plans", "Providers & Ads", "Audit & Health")

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        contentPadding = PaddingValues(vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack, modifier = Modifier.testTag("admin_back_button")) {
                    Icon(Icons.AutoMirrored.Outlined.ArrowBack, contentDescription = "Back", tint = TitaniumWhite)
                }
                Spacer(modifier = Modifier.width(6.dp))
                Column {
                    Text("FOUNDER OWNER CONSOLE", style = MaterialTheme.typography.labelMedium, color = ElectricBlueLight)
                    Text("Candle Mind AI Governance", style = MaterialTheme.typography.headlineMedium, color = TitaniumWhite)
                }
            }
        }

        item {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MetricCell("Pending NayaPay", "${state.payments.count { it.status == PaymentReviewStatus.PENDING_APPROVAL }}", valueColor = CautionAmber, modifier = Modifier.weight(1f))
                MetricCell("Active Keys", "${state.activationKeys.count { it.status == ActivationKeyStatus.ACTIVATED }}", valueColor = VenomEmerald, modifier = Modifier.weight(1f))
                MetricCell("Open Tickets", "${state.supportTickets.size}", modifier = Modifier.weight(1f))
            }
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                sections.forEachIndexed { idx, label ->
                    FilterChip(
                        selected = sectionIdx == idx,
                        onClick = { sectionIdx = idx },
                        label = { Text(label) }
                    )
                }
            }
        }

        when (sectionIdx) {
            0 -> {
                if (state.payments.isEmpty()) {
                    item {
                        NoticeBanner(
                            title = "NO NAYAPAY SUBMISSIONS YET",
                            body = "When a customer submits a NayaPay reference (+92 316 1034858), it will appear here for manual verification."
                        )
                    }
                } else {
                    items(state.payments, key = { it.id }) { pay ->
                        VenomCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("${pay.planName} • PKR ${pay.amountPkr}", style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
                                val (bg, fg) = when (pay.status) {
                                    PaymentReviewStatus.PENDING_APPROVAL -> CautionContainer to CautionAmber
                                    PaymentReviewStatus.APPROVED -> VenomEmeraldContainer to VenomEmerald
                                    PaymentReviewStatus.REJECTED -> BearishContainer to BearishCrimson
                                }
                                StatusPill(pay.status.name, bg, fg)
                            }
                            Spacer(modifier = Modifier.height(6.dp))
                            Text("Customer: ${pay.userEmail}", style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                            Text("Ref: ${pay.transactionReference} | Proof: ${pay.proofUri ?: "None attached"}", style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                            if (pay.status == PaymentReviewStatus.PENDING_APPROVAL) {
                                Spacer(modifier = Modifier.height(10.dp))
                                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Button(
                                        onClick = { onApprovePayment(pay.id) },
                                        colors = ButtonDefaults.buttonColors(containerColor = VenomEmerald, contentColor = MaterialTheme.colorScheme.onSecondary),
                                        modifier = Modifier.weight(1f).height(48.dp).testTag("approve_payment_${pay.id}")
                                    ) {
                                        Text("APPROVE & ISSUE KEY")
                                    }
                                    OutlinedButton(
                                        onClick = { onRejectPayment(pay.id, "Reference unverified in NayaPay") },
                                        modifier = Modifier.weight(1f).height(48.dp).testTag("reject_payment_${pay.id}")
                                    ) {
                                        Text("REJECT", color = BearishCrimson)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            1 -> {
                items(state.activationKeys, key = { it.id }) { key ->
                    VenomCard {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Prefix ${key.keyPrefix}...", style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
                            StatusPill(key.status.name, ElectricBlueContainer, ElectricBlueLight)
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        Text("Plan: ${key.planName} (${key.durationDays}d) • Bound: ${key.boundUserEmail ?: "Unbound"}", style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                        key.rawKeyForAdminPreview?.let { raw ->
                            Text("Issued Credential: $raw", style = MaterialTheme.typography.labelMedium, color = VenomEmerald)
                        }
                        if (key.status != ActivationKeyStatus.REVOKED) {
                            Spacer(modifier = Modifier.height(8.dp))
                            OutlinedButton(
                                onClick = { onRevokeKey(key.id) },
                                modifier = Modifier.height(48.dp)
                            ) {
                                Text("REVOKE KEY", color = BearishCrimson)
                            }
                        }
                    }
                }

                items(state.plans, key = { it.id }) { plan ->
                    var pkrText by remember(plan.id, plan.pricePkr) { mutableStateOf(plan.pricePkr.toString()) }
                    var daysText by remember(plan.id, plan.durationDays) { mutableStateOf(plan.durationDays.toString()) }
                    VenomCard {
                        Text("Edit Plan: ${plan.name}", style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = pkrText,
                                onValueChange = { pkrText = it },
                                label = { Text("Price PKR") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                modifier = Modifier.weight(1f)
                            )
                            OutlinedTextField(
                                value = daysText,
                                onValueChange = { daysText = it },
                                label = { Text("Days") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                modifier = Modifier.weight(1f)
                            )
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Button(
                            onClick = {
                                onUpdatePlanPricing(
                                    plan.id,
                                    pkrText.toIntOrNull() ?: plan.pricePkr,
                                    daysText.toIntOrNull() ?: plan.durationDays
                                )
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue),
                            modifier = Modifier.height(48.dp)
                        ) {
                            Text("SAVE PLAN SETTINGS")
                        }
                    }
                }
            }

            2 -> {
                items(state.marketProviders, key = { it.code }) { provider ->
                    VenomCard {
                        Text(provider.name, style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
                        Text("Asset Class: ${provider.category.label} • Status: ${provider.statusLabel}", style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                    }
                }
                items(state.adCampaigns, key = { it.id }) { ad ->
                    VenomCard {
                        Text("Ad Campaign: ${ad.title}", style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
                        Text("Placement: ${ad.placement} • Impressions: ${ad.impressions} • Clicks: ${ad.clicks}", style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                    }
                }
            }

            3 -> {
                item {
                    VenomCard {
                        Text("System Health & Expiry Enforcement", style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Supabase Configured: ${state.isSupabaseConfigured} | Server Gemini API Configured: ${state.isBackendApiConfigured}",
                            style = MaterialTheme.typography.bodyMedium,
                            color = SlateSilver
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        OutlinedButton(onClick = onSimulateExpiry, modifier = Modifier.height(48.dp)) {
                            Text("TEST AUTOMATIC EXPIRY LOCK")
                        }
                    }
                }
                items(state.auditLogs, key = { it.id }) { log ->
                    VenomCard {
                        Text(log.action, style = MaterialTheme.typography.labelLarge, color = ElectricBlueLight)
                        Text("${log.actorEmail} -> ${log.target}", style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                    }
                }
            }
        }
    }
}
