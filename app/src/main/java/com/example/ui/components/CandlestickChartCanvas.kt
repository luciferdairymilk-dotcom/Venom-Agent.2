package com.example.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.example.domain.model.Candle
import com.example.ui.theme.BearishCrimson
import com.example.ui.theme.CautionAmber
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.MutedSteel
import com.example.ui.theme.SlateSilver
import com.example.ui.theme.VenomEmerald
import com.example.ui.theme.VenomOutlineSubtle
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

@Composable
fun CandlestickChartCanvas(
    candles: List<Candle>,
    supportLevel: Double,
    resistanceLevel: Double,
    instrument: String,
    modifier: Modifier = Modifier
) {
    var selectedIdx by remember(candles) { mutableIntStateOf((candles.size - 1).coerceAtLeast(0)) }

    Column(modifier = modifier) {
        val inspected = candles.getOrNull(selectedIdx)
        if (inspected != null) {
            val decimals = if (instrument.contains("JPY") || instrument.contains("SYNTH")) 2 else 5
            val fmt = "%.${decimals}f"
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 6.dp)
            ) {
                Text(
                    text = "O ${fmt.format(inspected.open)}  H ${fmt.format(inspected.high)}  L ${fmt.format(inspected.low)}  C ${fmt.format(inspected.close)}",
                    style = MaterialTheme.typography.labelMedium,
                    color = SlateSilver
                )
            }
        }

        Box(
            modifier = Modifier
                .fillMaxSize()
                .semantics { contentDescription = "Candlestick price action chart for $instrument" }
                .pointerInput(candles) {
                    detectTapGestures { offset ->
                        if (candles.isNotEmpty() && size.width > 0) {
                            val idx = ((offset.x / size.width) * candles.size)
                                .roundToInt()
                                .coerceIn(0, candles.lastIndex)
                            selectedIdx = idx
                        }
                    }
                }
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                if (candles.isEmpty()) return@Canvas

                val minLow = min(candles.minOf { it.low }, if (supportLevel > 0) supportLevel else Double.MAX_VALUE)
                val maxHigh = max(candles.maxOf { it.high }, if (resistanceLevel > 0) resistanceLevel else Double.MIN_VALUE)
                val priceSpan = max(maxHigh - minLow, 1e-6)
                val paddedMin = minLow - priceSpan * 0.08
                val paddedMax = maxHigh + priceSpan * 0.08
                val totalSpan = max(paddedMax - paddedMin, 1e-6)

                fun yFor(price: Double): Float {
                    val norm = ((price - paddedMin) / totalSpan).toFloat()
                    return size.height - norm * size.height
                }

                // Subtle horizontal grid
                val gridLines = 4
                for (g in 1 until gridLines) {
                    val y = (size.height / gridLines) * g
                    drawLine(
                        color = VenomOutlineSubtle,
                        start = Offset(0f, y),
                        end = Offset(size.width, y),
                        strokeWidth = 1f
                    )
                }

                // Support and Resistance lines
                val dash = PathEffect.dashPathEffect(floatArrayOf(10f, 8f), 0f)
                if (resistanceLevel > 0) {
                    val resY = yFor(resistanceLevel)
                    drawLine(
                        color = CautionAmber.copy(alpha = 0.7f),
                        start = Offset(0f, resY),
                        end = Offset(size.width, resY),
                        strokeWidth = 1.6f,
                        pathEffect = dash
                    )
                }
                if (supportLevel > 0) {
                    val supY = yFor(supportLevel)
                    drawLine(
                        color = ElectricBlue.copy(alpha = 0.7f),
                        start = Offset(0f, supY),
                        end = Offset(size.width, supY),
                        strokeWidth = 1.6f,
                        pathEffect = dash
                    )
                }

                val slotWidth = size.width / candles.size.toFloat()
                val candleWidth = (slotWidth * 0.62f).coerceIn(3f, 18f)

                candles.forEachIndexed { index, candle ->
                    val centerX = index * slotWidth + slotWidth / 2f
                    val isBull = candle.close >= candle.open
                    val color = if (isBull) VenomEmerald else BearishCrimson

                    val highY = yFor(candle.high)
                    val lowY = yFor(candle.low)
                    val openY = yFor(candle.open)
                    val closeY = yFor(candle.close)

                    // Wick
                    drawLine(
                        color = color.copy(alpha = 0.85f),
                        start = Offset(centerX, highY),
                        end = Offset(centerX, lowY),
                        strokeWidth = 1.8f
                    )

                    // Body
                    val topY = min(openY, closeY)
                    val bodyH = max(abs(closeY - openY), 2.5f)
                    drawRect(
                        color = color,
                        topLeft = Offset(centerX - candleWidth / 2f, topY),
                        size = Size(candleWidth, bodyH)
                    )

                    if (index == selectedIdx) {
                        drawLine(
                            color = MutedSteel.copy(alpha = 0.55f),
                            start = Offset(centerX, 0f),
                            end = Offset(centerX, size.height),
                            strokeWidth = 1.2f,
                            pathEffect = dash
                        )
                    }
                }
            }
        }
    }
}
