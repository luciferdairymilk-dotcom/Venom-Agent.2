package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.ArrowForward
import androidx.compose.material.icons.outlined.Analytics
import androidx.compose.material.icons.outlined.Architecture
import androidx.compose.material.icons.outlined.Gavel
import androidx.compose.material.icons.outlined.Layers
import androidx.compose.material.icons.outlined.Psychology
import androidx.compose.material.icons.outlined.Security
import androidx.compose.material.icons.outlined.SupportAgent
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.domain.model.AdCampaign
import com.example.ui.components.ComplianceFooterBanner
import com.example.ui.components.NoticeBanner
import com.example.ui.components.SponsoredPlacementCard
import com.example.ui.components.StatusPill
import com.example.ui.components.Venom3DEmblem
import com.example.ui.components.VenomCard
import com.example.ui.components.VenomSectionTitle
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.ElectricBlueContainer
import com.example.ui.theme.ElectricBlueLight
import com.example.ui.theme.SlateSilver
import com.example.ui.theme.TitaniumWhite
import com.example.ui.theme.VenomCharcoal
import com.example.ui.theme.VenomEmerald
import com.example.ui.theme.VenomEmeraldContainer
import com.example.ui.theme.VenomObsidian
import com.example.ui.theme.VenomOutline
import com.example.ui.theme.VenomSurfaceElevated
import com.example.ui.viewmodel.AccountSubPage
import com.example.ui.viewmodel.HomeSubPage
import com.example.ui.viewmodel.VenomUiState

@Composable
fun HomeScreen(
    state: VenomUiState,
    onExploreVenom: () -> Unit,
    onOpenLiveIntelligence: () -> Unit,
    onSelectHomeSubPage: (HomeSubPage) -> Unit,
    onOpenAccountSubPage: (AccountSubPage) -> Unit,
    onAdClick: (AdCampaign) -> Unit,
    modifier: Modifier = Modifier
) {
    if (state.homeSubPage != HomeSubPage.OVERVIEW) {
        BackHandler { onSelectHomeSubPage(HomeSubPage.OVERVIEW) }
        HomeDetailSubPage(
            subPage = state.homeSubPage,
            onBack = { onSelectHomeSubPage(HomeSubPage.OVERVIEW) },
            onNavigateSubPage = onSelectHomeSubPage,
            modifier = modifier
        )
        return
    }

    Box(
        modifier = modifier.fillMaxSize(),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .widthIn(max = 760.dp)
                .fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            // Backend configuration notice if previewing without secrets
            if (!state.isSupabaseConfigured) {
                item {
                    NoticeBanner(
                        title = "PREVIEW SANDBOX MODE",
                        body = "Supabase & server-side Gemini secrets are not yet set in AI Studio Secrets. Interactive quant analysis, 3D identity, NayaPay proof flow, and Admin tools run in local sandbox mode until SUPABASE_URL, SUPABASE_ANON_KEY, and VENOM_API_BASE_URL are provided."
                    )
                }
            }

            // Hero Experience
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MaterialTheme.shapes.extraLarge)
                        .background(VenomCharcoal)
                        .border(1.dp, VenomOutline, MaterialTheme.shapes.extraLarge)
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.img_venom_hero_bg_1797542845383),
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .matchParentSize()
                            .alpha(0.38f)
                    )
                    Box(
                        modifier = Modifier
                            .matchParentSize()
                            .background(
                                Brush.verticalGradient(
                                    listOf(
                                        VenomObsidian.copy(alpha = 0.45f),
                                        VenomObsidian.copy(alpha = 0.92f)
                                    )
                                )
                            )
                    )

                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(22.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            StatusPill(
                                text = "CANDLE MIND AI",
                                containerColor = ElectricBlueContainer,
                                contentColor = ElectricBlueLight
                            )
                            StatusPill(
                                text = "THINK BEYOND THE MARKET.",
                                containerColor = VenomEmeraldContainer,
                                contentColor = VenomEmerald
                            )
                        }

                        Spacer(modifier = Modifier.height(14.dp))

                        // Interactive 3D Venom Identity Visual
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(210.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Venom3DEmblem(
                                modifier = Modifier.size(205.dp),
                                reducedMotion = state.reducedMotion
                            )
                        }

                        Text(
                            text = "VENOM AGENT • MULTI-PLATFORM AI TRADING INTELLIGENCE",
                            style = MaterialTheme.typography.labelMedium,
                            color = ElectricBlueLight
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "THE MARKET NEVER STOPS.\nNEITHER DOES INTELLIGENCE.",
                            style = MaterialTheme.typography.displayMedium,
                            color = TitaniumWhite
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "Meet VENOM AGENT — an intelligent market research system designed to analyze price action, evaluate market conditions and identify potential opportunities across supported trading ecosystems.",
                            style = MaterialTheme.typography.bodyLarge,
                            color = SlateSilver
                        )
                        Spacer(modifier = Modifier.height(18.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            Button(
                                onClick = onExploreVenom,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = ElectricBlue,
                                    contentColor = TitaniumWhite
                                ),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(50.dp)
                                    .testTag("explore_venom_button")
                            ) {
                                Text("EXPLORE VENOM", style = MaterialTheme.typography.labelLarge)
                            }

                            OutlinedButton(
                                onClick = onOpenLiveIntelligence,
                                modifier = Modifier
                                    .weight(1f)
                                    .height(50.dp)
                                    .testTag("view_live_button")
                            ) {
                                Text(
                                    text = "LIVE INTELLIGENCE",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = VenomEmerald
                                )
                            }
                        }
                    }
                }
            }

            // Product Story Sections (Non-generic editorial flow)
            item {
                VenomSectionTitle(
                    eyebrow = "ARCHITECTURE OF EDGE",
                    title = "Three Disciplines of Institutional Research",
                    subtitle = "Built as a serious quantitative decision-support desk—never a signal-spam toy."
                )
            }

            item {
                VenomCard(accentBorder = ElectricBlue.copy(alpha = 0.45f)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Outlined.Psychology,
                            contentDescription = "Discipline",
                            tint = ElectricBlueLight,
                            modifier = Modifier.size(24.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "01. WAIT Is a First-Class Decision",
                            style = MaterialTheme.typography.titleLarge,
                            color = TitaniumWhite
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "VENOM AGENT refuses forced daily quotas. When higher-timeframe structure conflicts with lower-timeframe rejection candles or ATR volatility compresses, the engine issues WAIT instead of manufacturing noise.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SlateSilver
                    )
                }
            }

            item {
                VenomCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Outlined.Layers,
                            contentDescription = "Market structure",
                            tint = VenomEmerald,
                            modifier = Modifier.size(24.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "02. Evidence Before Narrative",
                            style = MaterialTheme.typography.titleLarge,
                            color = TitaniumWhite
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Candlestick body/wick geometry, BOS & CHOCH breaks, liquidity sweeps, and multi-timeframe confluence are computed mathematically first. Server-side Gemini explains only the verified metrics—never inventing market conditions.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SlateSilver
                    )
                }
            }

            item {
                VenomCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Outlined.Security,
                            contentDescription = "Isolation",
                            tint = ElectricBlueLight,
                            modifier = Modifier.size(24.dp)
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "03. Strict OTC & Broker Integrity",
                            style = MaterialTheme.typography.titleLarge,
                            color = TitaniumWhite
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Forex, synthetic indices, and broker-specific OTC data are architecturally isolated. VENOM never scrapes broker cookies, collects passwords, or substitutes ordinary Forex quotes for OTC prices.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SlateSilver
                    )
                }
            }

            // Editorial Deep-Dive Navigation Cards
            item {
                VenomSectionTitle(
                    eyebrow = "DOCUMENTATION & GOVERNANCE",
                    title = "Explore the Company & Methodology"
                )
            }

            item {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    EditorialNavRow(
                        icon = Icons.Outlined.Architecture,
                        title = "About VENOM & Candle Mind AI",
                        subtitle = "Brand leadership, mission, and institutional research principles.",
                        testTag = "nav_about_venom",
                        onClick = { onSelectHomeSubPage(HomeSubPage.ABOUT) }
                    )
                    EditorialNavRow(
                        icon = Icons.Outlined.Analytics,
                        title = "How VENOM Works",
                        subtitle = "Ingestion -> Validation -> Structure Engine -> Gemini Evidence -> Telegram.",
                        testTag = "nav_how_it_works",
                        onClick = { onSelectHomeSubPage(HomeSubPage.HOW_IT_WORKS) }
                    )
                    EditorialNavRow(
                        icon = Icons.Outlined.Layers,
                        title = "Research Methodology",
                        subtitle = "Lookahead-bias prevention, pre-outcome logging, and payout expectancy.",
                        testTag = "nav_methodology",
                        onClick = { onSelectHomeSubPage(HomeSubPage.METHODOLOGY) }
                    )
                    EditorialNavRow(
                        icon = Icons.Outlined.SupportAgent,
                        title = "Support & Official Contact",
                        subtitle = "official.venom.ai@gmail.com • Submit ticket or NayaPay inquiry.",
                        testTag = "nav_support",
                        onClick = { onOpenAccountSubPage(AccountSubPage.SUPPORT) }
                    )
                    EditorialNavRow(
                        icon = Icons.Outlined.Gavel,
                        title = "Privacy Policy & Risk Disclosure",
                        subtitle = "Data protection, non-advisory disclaimer, and platform compliance.",
                        testTag = "nav_legal",
                        onClick = { onOpenAccountSubPage(AccountSubPage.TERMS) }
                    )
                }
            }

            // Sponsored Ad Placement (automatically hidden for ad-free paid memberships)
            if (!state.profile.adFree) {
                val activeAd = state.adCampaigns.firstOrNull { it.isActive }
                if (activeAd != null) {
                    item {
                        SponsoredPlacementCard(
                            campaign = activeAd,
                            onAdClick = onAdClick
                        )
                    }
                }
            }

            item {
                ComplianceFooterBanner()
            }
        }
    }
}

@Composable
private fun EditorialNavRow(
    icon: ImageVector,
    title: String,
    subtitle: String,
    testTag: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.medium)
            .background(VenomSurfaceElevated)
            .border(1.dp, VenomOutline, MaterialTheme.shapes.medium)
            .clickable(onClick = onClick)
            .padding(16.dp)
            .testTag(testTag),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            modifier = Modifier.weight(1f),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = icon,
                contentDescription = title,
                tint = ElectricBlueLight,
                modifier = Modifier.size(22.dp)
            )
            Spacer(modifier = Modifier.width(12.dp))
            Column {
                Text(text = title, style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
                Spacer(modifier = Modifier.height(2.dp))
                Text(text = subtitle, style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
            }
        }
        Icon(
            imageVector = Icons.AutoMirrored.Outlined.ArrowForward,
            contentDescription = "Open $title",
            tint = SlateSilver,
            modifier = Modifier.size(18.dp)
        )
    }
}

@Composable
private fun HomeDetailSubPage(
    subPage: HomeSubPage,
    onBack: () -> Unit,
    onNavigateSubPage: (HomeSubPage) -> Unit,
    modifier: Modifier = Modifier
) {
    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp),
        contentPadding = PaddingValues(vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        item {
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack, modifier = Modifier.testTag("home_subpage_back")) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                        contentDescription = "Back to Home",
                        tint = TitaniumWhite
                    )
                }
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    text = when (subPage) {
                        HomeSubPage.ABOUT -> "About VENOM AGENT"
                        HomeSubPage.HOW_IT_WORKS -> "How VENOM Works"
                        HomeSubPage.METHODOLOGY -> "Research Methodology"
                        HomeSubPage.OVERVIEW -> ""
                    },
                    style = MaterialTheme.typography.headlineMedium,
                    color = TitaniumWhite
                )
            }
        }

        when (subPage) {
            HomeSubPage.ABOUT -> {
                item {
                    VenomCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Image(
                                painter = painterResource(id = R.drawable.img_candlemind_emblem_1797542842767),
                                contentDescription = "Candle Mind AI Crest",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(72.dp)
                                    .clip(MaterialTheme.shapes.medium)
                            )
                            Spacer(modifier = Modifier.width(14.dp))
                            Column {
                                Text("CANDLE MIND AI", style = MaterialTheme.typography.labelLarge, color = ElectricBlueLight)
                                Text("VENOM AGENT Division", style = MaterialTheme.typography.titleLarge, color = TitaniumWhite)
                                Text("official.venom.ai@gmail.com", style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                            }
                        }
                        Spacer(modifier = Modifier.height(14.dp))
                        Text(
                            text = "VENOM AGENT is engineered by CANDLE MIND AI as a disciplined multi-platform market intelligence desk. Every feature—from strict OTC data separation to pre-outcome signal timestamping—is designed to elevate analytical rigor without hype, fabricated metrics, or unverified accuracy claims.",
                            style = MaterialTheme.typography.bodyLarge,
                            color = SlateSilver
                        )
                    }
                }
                item {
                    EditorialNavRow(
                        icon = Icons.Outlined.Analytics,
                        title = "Next: How VENOM Works",
                        subtitle = "Inspect the 5-stage analysis and delivery pipeline.",
                        testTag = "goto_how_it_works",
                        onClick = { onNavigateSubPage(HomeSubPage.HOW_IT_WORKS) }
                    )
                }
            }
            HomeSubPage.HOW_IT_WORKS -> {
                val stages = listOf(
                    "1. Provider-Independent Ingestion" to "Normalizes OHLC candles with provider metadata, freshness checks, duplicate detection, and gap alerts.",
                    "2. Quantitative Structure Engine" to "Evaluates body/wick geometry, engulfing/pin/inside bars, HH/HL vs LH/LL structure, BOS/CHOCH, liquidity sweeps, and ATR(14).",
                    "3. Multi-Timeframe Confluence" to "Cross-checks 1m/5m/15m entry conditions against 1h directional regime before allowing UP or DOWN.",
                    "4. Server-Side Gemini Evidence Synthesis" to "Gemini summarizes only computed mathematical metrics—never inventing candle patterns or market conditions.",
                    "5. Entitlement-Verified Delivery" to "Validates active Supabase subscription expiry before dispatching Telegram notifications or unlocking premium views."
                )
                items(stages.size) { idx ->
                    val (title, desc) = stages[idx]
                    VenomCard {
                        Text(title, style = MaterialTheme.typography.titleMedium, color = ElectricBlueLight)
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(desc, style = MaterialTheme.typography.bodyMedium, color = SlateSilver)
                    }
                }
            }
            HomeSubPage.METHODOLOGY -> {
                item {
                    VenomCard {
                        Text("Zero-Lookahead & Anti-Leakage Protocol", style = MaterialTheme.typography.titleLarge, color = TitaniumWhite)
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "• Predictions are logged with computed_at and target_close timestamps prior to candle settlement.\n• Walk-forward backtesting strictly slices candles[0..i] before evaluating outcome on candle[i+1].\n• Structural confidence scores measure technical alignment, never guaranteed win probability.\n• Historical backtests, forward paper trading, and independently verified live ledgers are permanently separated.",
                            style = MaterialTheme.typography.bodyLarge,
                            color = SlateSilver
                        )
                    }
                }
            }
            HomeSubPage.OVERVIEW -> Unit
        }
    }
}
