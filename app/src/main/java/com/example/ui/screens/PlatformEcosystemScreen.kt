package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.domain.model.TradingPlatform
import com.example.ui.components.IntegrationStatusBadge
import com.example.ui.components.MetricCell
import com.example.ui.components.NoticeBanner
import com.example.ui.components.StatusPill
import com.example.ui.components.VenomCard
import com.example.ui.components.VenomSectionTitle
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.ElectricBlueLight
import com.example.ui.theme.SlateSilver
import com.example.ui.theme.TitaniumWhite
import com.example.ui.theme.VenomEmerald
import com.example.ui.theme.VenomOutline
import com.example.ui.theme.VenomSurfaceElevated
import com.example.ui.viewmodel.VenomUiState

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun PlatformEcosystemScreen(
    state: VenomUiState,
    onSelectPlatform: (TradingPlatform?) -> Unit,
    modifier: Modifier = Modifier
) {
    val selected = state.selectedPlatform
    val uriHandler = LocalUriHandler.current

    if (selected != null) {
        BackHandler { onSelectPlatform(null) }
        LazyColumn(
            modifier = modifier
                .fillMaxSize()
                .padding(horizontal = 16.dp),
            contentPadding = PaddingValues(vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(
                        onClick = { onSelectPlatform(null) },
                        modifier = Modifier.testTag("platform_back_button")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                            contentDescription = "Back to Platform Ecosystem",
                            tint = TitaniumWhite
                        )
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        text = selected.name,
                        style = MaterialTheme.typography.headlineMedium,
                        color = TitaniumWhite
                    )
                }
            }

            item {
                VenomCard(accentBorder = ElectricBlue.copy(alpha = 0.5f)) {
                    IntegrationStatusBadge(selected.verificationStatus)
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = selected.integrationType,
                        style = MaterialTheme.typography.titleLarge,
                        color = TitaniumWhite
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = selected.connectionStatus,
                        style = MaterialTheme.typography.bodyMedium,
                        color = ElectricBlueLight
                    )
                    Spacer(modifier = Modifier.height(14.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        MetricCell(
                            label = "Authorized Data",
                            value = if (selected.authorizedDataAvailable) "Available (API)" else "Not Authorized",
                            valueColor = if (selected.authorizedDataAvailable) VenomEmerald else SlateSilver,
                            modifier = Modifier.weight(1f)
                        )
                        MetricCell(
                            label = "Timeframes",
                            value = selected.supportedTimeframes.joinToString(", "),
                            modifier = Modifier.weight(1f)
                        )
                    }

                    Spacer(modifier = Modifier.height(12.dp))
                    Text("MARKET COVERAGE", style = MaterialTheme.typography.labelSmall, color = SlateSilver)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(selected.marketCoverage, style = MaterialTheme.typography.bodyLarge, color = TitaniumWhite)

                    Spacer(modifier = Modifier.height(12.dp))
                    Text("AVAILABLE VENOM FEATURES", style = MaterialTheme.typography.labelSmall, color = SlateSilver)
                    Spacer(modifier = Modifier.height(6.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        selected.availableFeatures.forEach { feature ->
                            StatusPill(
                                text = feature,
                                containerColor = VenomSurfaceElevated,
                                contentColor = TitaniumWhite
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))
                    NoticeBanner(
                        title = "PLATFORM COMPLIANCE",
                        body = selected.complianceNote,
                        icon = Icons.Outlined.VerifiedUser
                    )

                    Spacer(modifier = Modifier.height(14.dp))
                    Button(
                        onClick = { uriHandler.openUri(selected.officialWebsite) },
                        colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                            .testTag("open_platform_website")
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Outlined.OpenInNew,
                            contentDescription = "Open Official Website"
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("OFFICIAL WEBSITE (${selected.officialWebsite})")
                    }
                }
            }
        }
        return
    }

    Box(
        modifier = modifier.fillMaxSize(),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .widthIn(max = 840.dp)
                .fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                VenomSectionTitle(
                    eyebrow = "EXTENSIBLE ADAPTER ARCHITECTURE",
                    title = "Platform Compatibility Center",
                    subtitle = "Honest verification status for every trading ecosystem. No unauthorized scraping, cookie theft, or unverified integrations."
                )
            }

            items(state.platforms, key = { it.id }) { platform ->
                VenomCard(
                    modifier = Modifier
                        .clip(MaterialTheme.shapes.large)
                        .clickable { onSelectPlatform(platform) }
                        .testTag("platform_${platform.id}"),
                    accentBorder = VenomOutline
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = platform.name,
                            style = MaterialTheme.typography.titleLarge,
                            color = TitaniumWhite
                        )
                        IntegrationStatusBadge(platform.verificationStatus)
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = platform.integrationType,
                        style = MaterialTheme.typography.bodyMedium,
                        color = ElectricBlueLight
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "${platform.marketCoverage} • ${platform.supportedTimeframes.joinToString("/")}",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SlateSilver
                    )
                }
            }
        }
    }
}
