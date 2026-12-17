package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.HourglassEmpty
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Verified
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.domain.engine.QuantAnalysisEngine
import com.example.domain.model.PerformanceReport
import com.example.domain.model.Timeframe
import com.example.domain.model.VerificationTrack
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
import com.example.ui.theme.VenomOutline
import com.example.ui.theme.VenomSurfaceElevated
import com.example.ui.viewmodel.VenomUiState

@Composable
fun PerformanceLabScreen(
    state: VenomUiState,
    onRunBacktest: (String, Timeframe) -> Unit,
    modifier: Modifier = Modifier
) {
    var activeSubTab by remember { mutableIntStateOf(0) } // 0 = Performance Center, 1 = Backtesting Lab
    var labPair by remember { mutableStateOf(QuantAnalysisEngine.defaultForexWatchlist.first()) }
    var labTimeframe by remember { mutableStateOf(Timeframe.M15) }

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
                VenomSectionTitle(
                    eyebrow = "TRANSPARENT PROOF & QUANT LAB",
                    title = "Performance & Backtesting",
                    subtitle = "Historical backtesting, forward paper trading, and independently verified live results remain strictly separated."
                )
            }

            item {
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    FilterChip(
                        selected = activeSubTab == 0,
                        onClick = { activeSubTab = 0 },
                        label = { Text("Performance Center") },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = ElectricBlueContainer,
                            selectedLabelColor = ElectricBlueLight
                        ),
                        modifier = Modifier.testTag("tab_performance_center")
                    )
                    FilterChip(
                        selected = activeSubTab == 1,
                        onClick = { activeSubTab = 1 },
                        label = { Text("Backtesting Lab") },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = VenomEmeraldContainer,
                            selectedLabelColor = VenomEmerald
                        ),
                        modifier = Modifier.testTag("tab_backtesting_lab")
                    )
                }
            }

            if (activeSubTab == 0) {
                items(state.performanceReports, key = { it.id }) { report ->
                    PerformanceReportCard(report)
                }
            } else {
                item {
                    VenomCard(accentBorder = ElectricBlue.copy(alpha = 0.45f)) {
                        Text(
                            text = "Walk-Forward Causal Backtester",
                            style = MaterialTheme.typography.titleLarge,
                            color = TitaniumWhite
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Evaluates 140 historical sample bars strictly causally (candle[0..i] -> predict candle[i+1]) with zero lookahead leakage.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = SlateSilver
                        )
                        Spacer(modifier = Modifier.height(12.dp))

                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(QuantAnalysisEngine.defaultForexWatchlist) { pair ->
                                FilterChip(
                                    selected = labPair == pair,
                                    onClick = { labPair = pair },
                                    label = { Text(pair) }
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Timeframe.entries.forEach { tf ->
                                FilterChip(
                                    selected = labTimeframe == tf,
                                    onClick = { labTimeframe = tf },
                                    label = { Text(tf.code) }
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(12.dp))
                        Button(
                            onClick = { onRunBacktest(labPair, labTimeframe) },
                            colors = ButtonDefaults.buttonColors(containerColor = ElectricBlue),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("run_backtest_button")
                        ) {
                            Icon(Icons.Outlined.PlayArrow, contentDescription = "Run Backtest")
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("RUN WALK-FORWARD BACKTEST", style = MaterialTheme.typography.labelLarge)
                        }
                    }
                }

                val bt = state.latestBacktest
                if (bt != null) {
                    item {
                        VenomCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "${bt.instrument} • ${bt.timeframe.code}",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = TitaniumWhite
                                )
                                StatusPill(
                                    text = bt.modelVersion,
                                    containerColor = ElectricBlueContainer,
                                    contentColor = ElectricBlueLight
                                )
                            }
                            Spacer(modifier = Modifier.height(12.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                MetricCell("Signals", "${bt.totalSignals}", modifier = Modifier.weight(1f))
                                MetricCell("WAIT Filtered", "${bt.waitDecisions}", valueColor = CautionAmber, modifier = Modifier.weight(1f))
                                MetricCell("Win Rate", "${bt.winRatePercent}%", valueColor = VenomEmerald, modifier = Modifier.weight(1f))
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                MetricCell("Payout Expectancy", "${bt.payoutAdjustedExpectancy}R", modifier = Modifier.weight(1f))
                                MetricCell("Max Drawdown", "${bt.maxDrawdownPercent}%", modifier = Modifier.weight(1f))
                                MetricCell("Max Losing Streak", "${bt.maxLosingStreak}", modifier = Modifier.weight(1f))
                            }
                            Spacer(modifier = Modifier.height(12.dp))
                            NoticeBanner(
                                title = bt.lookaheadBiasCheck,
                                body = "Data source: ${bt.dataSource}. Backtest results do not guarantee future performance.",
                                icon = Icons.Outlined.Verified
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun PerformanceReportCard(report: PerformanceReport) {
    val (bg, fg) = when (report.track) {
        VerificationTrack.HISTORICAL_BACKTEST -> ElectricBlueContainer to ElectricBlueLight
        VerificationTrack.FORWARD_PAPER -> CautionContainer to CautionAmber
        VerificationTrack.VERIFIED_LIVE -> VenomEmeraldContainer to VenomEmerald
    }

    VenomCard {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            StatusPill(text = report.track.label.uppercase(), containerColor = bg, contentColor = fg)
            Text(
                text = report.modelVersion,
                style = MaterialTheme.typography.labelSmall,
                color = SlateSilver
            )
        }
        Spacer(modifier = Modifier.height(10.dp))
        Text(text = report.reportingPeriod, style = MaterialTheme.typography.titleMedium, color = TitaniumWhite)
        Spacer(modifier = Modifier.height(8.dp))

        if (report.sampleSize == 0) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(MaterialTheme.shapes.medium)
                    .background(VenomSurfaceElevated)
                    .border(1.dp, VenomOutline, MaterialTheme.shapes.medium)
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = Icons.Outlined.HourglassEmpty,
                    contentDescription = "Insufficient verified data",
                    tint = CautionAmber,
                    modifier = Modifier.size(22.dp)
                )
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(
                        text = "Insufficient Sample Size (0 Verified Trades)",
                        style = MaterialTheme.typography.titleMedium,
                        color = TitaniumWhite
                    )
                    Text(
                        text = "VENOM AGENT never fabricates performance numbers. Metrics populate automatically once authorized trades settle.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = SlateSilver
                    )
                }
            }
        } else {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                MetricCell("Sample Size", "${report.sampleSize}", modifier = Modifier.weight(1f))
                MetricCell("Win Rate", "${report.winRatePercent ?: 0.0}%", valueColor = VenomEmerald, modifier = Modifier.weight(1f))
                MetricCell("Expectancy", "${report.payoutAdjustedExpectancy ?: 0.0}R", modifier = Modifier.weight(1f))
            }
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                MetricCell("Max Drawdown", "${report.maxDrawdownPercent ?: 0.0}%", modifier = Modifier.weight(1f))
                MetricCell("Losing Streak", "${report.maxLosingStreak ?: 0}", modifier = Modifier.weight(1f))
            }
        }

        Spacer(modifier = Modifier.height(10.dp))
        Text(
            text = "Data Source: ${report.dataSource}",
            style = MaterialTheme.typography.bodyMedium,
            color = SlateSilver
        )
        Text(
            text = "Methodology: ${report.methodology}",
            style = MaterialTheme.typography.bodyMedium,
            color = SlateSilver
        )
        Text(
            text = "Outcome Rules: ${report.outcomeRules}",
            style = MaterialTheme.typography.bodyMedium,
            color = SlateSilver
        )
    }
}
