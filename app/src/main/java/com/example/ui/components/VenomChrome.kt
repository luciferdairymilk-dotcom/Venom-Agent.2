package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Campaign
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material.icons.outlined.VerifiedUser
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.domain.model.AdCampaign
import com.example.domain.model.IntegrationStatus
import com.example.domain.model.SignalDirection
import com.example.domain.model.SignalStrength
import com.example.ui.theme.BearishContainer
import com.example.ui.theme.BearishCrimson
import com.example.ui.theme.CautionAmber
import com.example.ui.theme.CautionContainer
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.ElectricBlueContainer
import com.example.ui.theme.ElectricBlueLight
import com.example.ui.theme.SlateSilver
import com.example.ui.theme.TitaniumWhite
import com.example.ui.theme.VenomCharcoal
import com.example.ui.theme.VenomEmerald
import com.example.ui.theme.VenomEmeraldContainer
import com.example.ui.theme.VenomOutline
import com.example.ui.theme.VenomSurfaceElevated

@Composable
fun VenomCard(
    modifier: Modifier = Modifier,
    accentBorder: Color = VenomOutline,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        color = VenomCharcoal,
        tonalElevation = 2.dp,
        border = BorderStroke(1.dp, accentBorder)
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            content = content
        )
    }
}

@Composable
fun VenomSectionTitle(
    eyebrow: String,
    title: String,
    subtitle: String? = null,
    modifier: Modifier = Modifier
) {
    Column(modifier = modifier.fillMaxWidth()) {
        Text(
            text = eyebrow.uppercase(),
            style = MaterialTheme.typography.labelMedium,
            color = ElectricBlueLight
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = title,
            style = MaterialTheme.typography.headlineMedium,
            color = TitaniumWhite
        )
        if (!subtitle.isNullOrBlank()) {
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodyMedium,
                color = SlateSilver
            )
        }
    }
}

@Composable
fun StatusPill(
    text: String,
    containerColor: Color,
    contentColor: Color,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(6.dp))
            .background(containerColor)
            .border(1.dp, contentColor.copy(alpha = 0.35f), RoundedCornerShape(6.dp))
            .padding(horizontal = 9.dp, vertical = 4.dp)
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            color = contentColor,
            fontWeight = FontWeight.SemiBold
        )
    }
}

@Composable
fun SignalDirectionBadge(
    direction: SignalDirection,
    strength: SignalStrength,
    modifier: Modifier = Modifier
) {
    val (bg, fg) = when (direction) {
        SignalDirection.UP -> VenomEmeraldContainer to VenomEmerald
        SignalDirection.DOWN -> BearishContainer to BearishCrimson
        SignalDirection.WAIT -> CautionContainer to CautionAmber
    }
    StatusPill(
        text = "${direction.name} • ${strength.label}",
        containerColor = bg,
        contentColor = fg,
        modifier = modifier
    )
}

@Composable
fun IntegrationStatusBadge(status: IntegrationStatus) {
    val (bg, fg) = when (status) {
        IntegrationStatus.OFFICIAL_API_VERIFIED -> VenomEmeraldContainer to VenomEmerald
        IntegrationStatus.AUTHORIZED_DATA_AVAILABLE -> ElectricBlueContainer to ElectricBlueLight
        IntegrationStatus.SIGNALS_ONLY -> CautionContainer to CautionAmber
        IntegrationStatus.RESEARCH_ONLY -> VenomSurfaceElevated to SlateSilver
        IntegrationStatus.NOT_CONFIGURED -> VenomSurfaceElevated to CautionAmber
        IntegrationStatus.UNAVAILABLE -> BearishContainer to BearishCrimson
    }
    StatusPill(text = status.label, containerColor = bg, contentColor = fg)
}

@Composable
fun NoticeBanner(
    title: String,
    body: String,
    icon: ImageVector = Icons.Outlined.Info,
    isWarning: Boolean = false,
    modifier: Modifier = Modifier
) {
    val border = if (isWarning) CautionAmber.copy(alpha = 0.55f) else ElectricBlue.copy(alpha = 0.45f)
    val bg = if (isWarning) CautionContainer.copy(alpha = 0.65f) else ElectricBlueContainer.copy(alpha = 0.45f)
    val tint = if (isWarning) CautionAmber else ElectricBlueLight

    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.medium)
            .background(bg)
            .border(1.dp, border, MaterialTheme.shapes.medium)
            .padding(14.dp),
        verticalAlignment = Alignment.Top
    ) {
        Icon(
            imageVector = icon,
            contentDescription = title,
            tint = tint,
            modifier = Modifier.size(20.dp)
        )
        Spacer(modifier = Modifier.width(12.dp))
        Column {
            Text(
                text = title,
                style = MaterialTheme.typography.labelLarge,
                color = tint
            )
            Spacer(modifier = Modifier.height(3.dp))
            Text(
                text = body,
                style = MaterialTheme.typography.bodyMedium,
                color = TitaniumWhite.copy(alpha = 0.9f)
            )
        }
    }
}

@Composable
fun SponsoredPlacementCard(
    campaign: AdCampaign,
    onAdClick: (AdCampaign) -> Unit,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.medium)
            .background(
                Brush.horizontalGradient(
                    listOf(VenomCharcoal, VenomSurfaceElevated)
                )
            )
            .border(1.dp, VenomOutline, MaterialTheme.shapes.medium)
            .clickable { onAdClick(campaign) }
            .padding(14.dp)
            .testTag("sponsored_ad_card")
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                modifier = Modifier.weight(1f),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Outlined.Campaign,
                    contentDescription = "Sponsored placement",
                    tint = ElectricBlueLight,
                    modifier = Modifier.size(20.dp)
                )
                Spacer(modifier = Modifier.width(10.dp))
                Column {
                    Text(
                        text = "SPONSORED • ${campaign.sponsorName}",
                        style = MaterialTheme.typography.labelSmall,
                        color = SlateSilver
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = campaign.title,
                        style = MaterialTheme.typography.bodyMedium,
                        color = TitaniumWhite
                    )
                }
            }
            Spacer(modifier = Modifier.width(10.dp))
            StatusPill(
                text = campaign.ctaLabel,
                containerColor = ElectricBlueContainer,
                contentColor = ElectricBlueLight
            )
        }
    }
}

@Composable
fun MetricCell(
    label: String,
    value: String,
    valueColor: Color = TitaniumWhite,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(MaterialTheme.shapes.small)
            .background(VenomSurfaceElevated)
            .padding(horizontal = 12.dp, vertical = 10.dp)
    ) {
        Text(
            text = label.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            color = SlateSilver
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = value,
            style = MaterialTheme.typography.titleMedium,
            color = valueColor
        )
    }
}

@Composable
fun ComplianceFooterBanner() {
    NoticeBanner(
        title = "CANDLE MIND AI • RESEARCH DISCLOSURE",
        body = "VENOM AGENT provides market structure research and decision-support signals only. It never promises guaranteed profits or proven win probability. Support: official.venom.ai@gmail.com",
        icon = Icons.Outlined.VerifiedUser,
        isWarning = false
    )
}

@Composable
fun OtcIsolationBanner() {
    NoticeBanner(
        title = "OTC DATA SOURCE NOT CONFIGURED.",
        body = "Broker-specific OTC feeds are strictly isolated from standard Forex prices. Until an authorized OTC data adapter is configured, VENOM AGENT will never substitute standard FX prices.",
        icon = Icons.Outlined.WarningAmber,
        isWarning = true
    )
}
