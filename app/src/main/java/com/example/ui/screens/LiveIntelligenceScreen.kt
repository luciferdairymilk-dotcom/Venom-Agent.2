package com.example.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.domain.engine.QuantAnalysisEngine
import com.example.domain.model.AiExplanationState
import com.example.domain.model.CandleValidationStatus
import com.example.domain.model.InstrumentCategory
import com.example.domain.model.Timeframe
import com.example.ui.components.CandlestickChartCanvas
import com.example.ui.components.MetricCell
import com.example.ui.components.NoticeBanner
import com.example.ui.components.OtcIsolationBanner
import com.example.ui.components.SignalDirectionBadge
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
import com.example.ui.theme.VenomOutline
import com.example.ui.theme.VenomSurfaceElevated
import com.example.ui.viewmodel.VenomUiState

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun LiveIntelligenceScreen(
    state: VenomUiState,
    onSelectCategory: (InstrumentCategory) -> Unit,
    onSelectInstrument: (String) -> Unit,
    onSelectTimeframe: (Timeframe) -> Unit,
    onRefresh: () -> Unit,
    onRequestAiExplanation: () -> Unit,
    modifier: Modifier = Modifier
) {
    val instruments = QuantAnalysisEngine.instrumentsFor(state.selectedCategory)
    val snapshot = state.currentSnapshot

    Box(
        modifier = modifier.fillMaxSize(),
        contentAlignment = Alignment.TopCenter
    ) {
        LazyColumn(
            modifier = Modifier
                .widthIn(max = 840.dp)
                .fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    VenomSectionTitle(
                        eyebrow = "VENOM QUANT ENGINE • ${QuantAnalysisEngine.MODEL_VERSION}",
                        title = "Live Intelligence",
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(
                        onClick = onRefresh,
                        modifier = Modifier.testTag("refresh_market_button")
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.Refresh,
                            contentDescription = "Refresh market evaluation",
                            tint = ElectricBlueLight
                        )
                    }
                }
            }

            // Data Source Integrity Banner
            item {
                if (state.selectedCategory == InstrumentCategory.OTC) {
                    OtcIsolationBanner()
                } else {
                    NoticeBanner(
                        title = "${state.currentFeed.providerName} • ${state.currentFeed.validationStatus.name}",
                        body = state.currentFeed.statusNotice,
                        isWarning = state.currentFeed.isDemoData ||
                            state.currentFeed.validationStatus != CandleValidationStatus.VALID
                    )
                }
            }

            // Asset Class Selector (Strict Separation)
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    InstrumentCategory.entries.forEach { category ->
                        FilterChip(
                            selected = state.selectedCategory == category,
                            onClick = { onSelectCategory(category) },
                            label = { Text(category.label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = ElectricBlueContainer,
                                selectedLabelColor = ElectricBlueLight
                            ),
                            modifier = Modifier.testTag("cat_${category.name.lowercase()}")
                        )
                    }
                }
            }

            // 20-Pair Watchlist & Timeframe Selector
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(instruments) { pair ->
                        val selected = pair == state.selectedInstrument
                        Box(
                            modifier = Modifier
                                .clip(MaterialTheme.shapes.small)
                                .background(if (selected) ElectricBlueContainer else VenomSurfaceElevated)
                                .border(
                                    1.dp,
                                    if (selected) ElectricBlue else VenomOutline,
                                    MaterialTheme.shapes.small
                                )
                                .clickable { onSelectInstrument(pair) }
                                .padding(horizontal = 12.dp, vertical = 12.dp)
                                .testTag("pair_${pair.replace("/", "_")}")
                        ) {
                            Text(
                                text = pair,
                                style = MaterialTheme.typography.labelLarge,
                                color = if (selected) TitaniumWhite else SlateSilver
                            )
                        }
                    }
                }
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Timeframe.entries.forEach { tf ->
                        FilterChip(
                            selected = state.selectedTimeframe == tf,
                            onClick = { onSelectTimeframe(tf) },
                            label = { Text(tf.code) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = VenomEmeraldContainer,
                                selectedLabelColor = VenomEmerald
                            ),
                            modifier = Modifier.testTag("tf_${tf.code}")
                        )
                    }
                }
            }

            // Candlestick Chart & Quantitative Snapshot
            if (state.selectedCategory != InstrumentCategory.OTC && snapshot != null) {
                item {
                    VenomCard(accentBorder = ElectricBlue.copy(alpha = 0.4f)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = "${snapshot.instrument} • ${snapshot.timeframe.code}",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = TitaniumWhite
                                )
                                Text(
                                    text = "Tap any candle to inspect OHLC • S/R dashed",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = SlateSilver
                                )
                            }
                            SignalDirectionBadge(
                                direction = snapshot.direction,
                                strength = snapshot.strength
                            )
                        }

                        Spacer(modifier = Modifier.height(14.dp))

                        CandlestickChartCanvas(
                            candles = state.currentFeed.candles,
                            supportLevel = snapshot.supportLevel,
                            resistanceLevel = snapshot.resistanceLevel,
                            instrument = snapshot.instrument,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(220.dp)
                        )
                    }
                }

                // Market Structure, Candlestick Geometry & Multi-Timeframe Confluence
                item {
                    VenomCard {
                        Text(
                            text = "Computed Structural Evidence",
                            style = MaterialTheme.typography.titleLarge,
                            color = TitaniumWhite
                        )
                        Spacer(modifier = Modifier.height(12.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            MetricCell(
                                label = "Confluence Score",
                                value = "${snapshot.structureScore} / 100",
                                valueColor = ElectricBlueLight,
                                modifier = Modifier.weight(1f)
                            )
                            MetricCell(
                                label = "ATR (14)",
                                value = "%.5f".format(snapshot.atr14),
                                modifier = Modifier.weight(1f)
                            )
                            MetricCell(
                                label = "Body / Range",
                                value = "${(snapshot.bodyToRangeRatio * 100).toInt()}%",
                                modifier = Modifier.weight(1f)
                            )
                        }

                        Spacer(modifier = Modifier.height(10.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            MetricCell(
                                label = "MTF Alignment",
                                value = snapshot.htfConfluence,
                                valueColor = VenomEmerald,
                                modifier = Modifier.weight(1f)
                            )
                            MetricCell(
                                label = "Historical Matches",
                                value = "${snapshot.historicalSimilarityCount} bars",
                                modifier = Modifier.weight(1f)
                            )
                        }

                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = "CANDLESTICK & STRUCTURE TAGS",
                            style = MaterialTheme.typography.labelSmall,
                            color = SlateSilver
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            (snapshot.candlestickPatterns + snapshot.marketStructureTags).forEach { tag ->
                                StatusPill(
                                    text = tag,
                                    containerColor = VenomSurfaceElevated,
                                    contentColor = TitaniumWhite
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(14.dp))
                        Button(
                            onClick = onRequestAiExplanation,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = ElectricBlue,
                                contentColor = TitaniumWhite
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("explain_evidence_button")
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.AutoAwesome,
                                contentDescription = "Generate Gemini Evidence Explanation",
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("EXPLAIN COMPUTED EVIDENCE (GEMINI)", style = MaterialTheme.typography.labelLarge)
                        }

                        when (val ai = state.aiExplanation) {
                            AiExplanationState.Idle -> Unit
                            AiExplanationState.Loading -> {
                                Row(
                                    modifier = Modifier.padding(top = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Text("Calling server-side Gemini intelligence...", color = SlateSilver)
                                }
                            }
                            is AiExplanationState.Ready -> {
                                Spacer(modifier = Modifier.height(12.dp))
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(MaterialTheme.shapes.medium)
                                        .background(VenomSurfaceElevated)
                                        .border(1.dp, ElectricBlue.copy(alpha = 0.4f), MaterialTheme.shapes.medium)
                                        .padding(14.dp)
                                ) {
                                    Text(
                                        text = ai.sourceLabel,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = ElectricBlueLight
                                    )
                                    Spacer(modifier = Modifier.height(6.dp))
                                    Text(
                                        text = ai.narrative,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = TitaniumWhite
                                    )
                                }
                            }
                            is AiExplanationState.Error -> {
                                Spacer(modifier = Modifier.height(12.dp))
                                NoticeBanner(
                                    title = "AI EXPLANATION UNAVAILABLE",
                                    body = ai.message,
                                    isWarning = true
                                )
                            }
                        }
                    }
                }
            }

            // 20-Pair Forex Scanner
            item {
                VenomSectionTitle(
                    eyebrow = "20-PAIR WATCHLIST SCANNER",
                    title = "Cross-Market Forex Confluence (${state.selectedTimeframe.code})",
                    subtitle = "Standard Forex quotes only. OTC markets remain strictly isolated."
                )
            }

            items(state.scannerSnapshots, key = { it.instrument }) { itemSnapshot ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(MaterialTheme.shapes.medium)
                        .background(VenomSurfaceElevated)
                        .border(1.dp, VenomOutline, MaterialTheme.shapes.medium)
                        .clickable {
                            onSelectCategory(InstrumentCategory.FOREX)
                            onSelectInstrument(itemSnapshot.instrument)
                        }
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = itemSnapshot.instrument,
                            style = MaterialTheme.typography.titleMedium,
                            color = TitaniumWhite
                        )
                        Text(
                            text = itemSnapshot.candlestickPatterns.firstOrNull().orEmpty(),
                            style = MaterialTheme.typography.bodyMedium,
                            color = SlateSilver
                        )
                    }
                    SignalDirectionBadge(
                        direction = itemSnapshot.direction,
                        strength = itemSnapshot.strength
                    )
                }
            }

            // Pre-Outcome Signal Feed
            if (state.signalHistory.isNotEmpty()) {
                item {
                    VenomSectionTitle(
                        eyebrow = "PRE-OUTCOME LOG",
                        title = "Timestamped Research Signal Feed",
                        subtitle = "Every directional alert is logged prior to candle close to prevent lookahead bias."
                    )
                }
                items(state.signalHistory.take(8), key = { it.id }) { sig ->
                    VenomCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "${sig.snapshot.instrument} • ${sig.snapshot.timeframe.code}",
                                style = MaterialTheme.typography.titleMedium,
                                color = TitaniumWhite
                            )
                            StatusPill(
                                text = sig.outcomeStatus,
                                containerColor = CautionContainer,
                                contentColor = CautionAmber
                            )
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        SignalDirectionBadge(sig.snapshot.direction, sig.snapshot.strength)
                    }
                }
            }
        }
    }
}
