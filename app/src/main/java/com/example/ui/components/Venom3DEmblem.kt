package com.example.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import com.example.ui.theme.ElectricBlue
import com.example.ui.theme.ElectricBlueLight
import com.example.ui.theme.VenomEmerald
import com.example.ui.theme.VenomObsidian
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

private data class Vec3(val x: Float, val y: Float, val z: Float)

/**
 * Interactive 3D perspective-projected VENOM AGENT geometric serpent-lattice emblem.
 * Supports touch-drag rotation, subtle orbital idle motion, and reduced-motion accessibility.
 */
@Composable
fun Venom3DEmblem(
    modifier: Modifier = Modifier,
    reducedMotion: Boolean = false
) {
    var userYaw by remember { mutableFloatStateOf(0.28f) }
    var userPitch by remember { mutableFloatStateOf(-0.18f) }

    val transition = rememberInfiniteTransition(label = "venom_3d_orbit")
    val autoYaw by transition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 18000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "auto_yaw"
    )
    val pulse by transition.animateFloat(
        initialValue = 0.72f,
        targetValue = 1.0f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2600, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "emblem_pulse"
    )

    val effectiveYaw = if (reducedMotion) userYaw else userYaw + autoYaw
    val effectivePulse = if (reducedMotion) 0.9f else pulse

    Box(
        modifier = modifier
            .semantics {
                contentDescription = "Interactive 3D Venom Agent metallic serpent geometric emblem"
            }
            .pointerInput(Unit) {
                detectDragGestures { change, dragAmount ->
                    change.consume()
                    userYaw += dragAmount.x * 0.008f
                    userPitch = (userPitch + dragAmount.y * 0.008f).coerceIn(-0.9f, 0.9f)
                }
            }
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val cx = size.width / 2f
            val cy = size.height / 2f
            val scale = min(size.width, size.height) * 0.36f

            // Atmospheric studio glow behind the 3D core
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        ElectricBlue.copy(alpha = 0.24f * effectivePulse),
                        VenomEmerald.copy(alpha = 0.08f * effectivePulse),
                        VenomObsidian.copy(alpha = 0f)
                    ),
                    center = Offset(cx, cy),
                    radius = scale * 1.45f
                ),
                radius = scale * 1.45f,
                center = Offset(cx, cy)
            )

            fun rotate(v: Vec3): Vec3 {
                val cosY = cos(effectiveYaw)
                val sinY = sin(effectiveYaw)
                val x1 = v.x * cosY - v.z * sinY
                val z1 = v.x * sinY + v.z * cosY
                val cosP = cos(userPitch)
                val sinP = sin(userPitch)
                val y2 = v.y * cosP - z1 * sinP
                val z2 = v.y * sinP + z1 * cosP
                return Vec3(x1, y2, z2)
            }

            fun project(v: Vec3): Pair<Offset, Float> {
                val camDist = 3.2f
                val depth = (camDist - v.z).coerceAtLeast(0.8f)
                val factor = camDist / depth
                return Offset(cx + v.x * scale * factor, cy + v.y * scale * factor) to v.z
            }

            // Outer octahedral precision cage
            val octaVertices = listOf(
                Vec3(0f, -1.08f, 0f),
                Vec3(0f, 1.08f, 0f),
                Vec3(-0.98f, 0f, 0f),
                Vec3(0.98f, 0f, 0f),
                Vec3(0f, 0f, -0.98f),
                Vec3(0f, 0f, 0.98f)
            ).map { project(rotate(it)) }

            val octaEdges = listOf(
                0 to 2, 0 to 3, 0 to 4, 0 to 5,
                1 to 2, 1 to 3, 1 to 4, 1 to 5,
                2 to 4, 4 to 3, 3 to 5, 5 to 2
            )

            for ((a, b) in octaEdges) {
                val (pA, zA) = octaVertices[a]
                val (pB, zB) = octaVertices[b]
                val depthAlpha = (((zA + zB) * 0.5f + 1.2f) / 2.4f).coerceIn(0.25f, 0.95f)
                drawLine(
                    color = ElectricBlueLight.copy(alpha = depthAlpha * 0.55f),
                    start = pA,
                    end = pB,
                    strokeWidth = 2.0f,
                    cap = StrokeCap.Round
                )
            }

            // Orbital quantitative ring
            val ringPoints = (0 until 36).map { idx ->
                val theta = (idx / 36f) * (2f * PI).toFloat()
                val pt = Vec3(cos(theta) * 1.15f, sin(theta) * 0.25f, sin(theta) * 1.15f)
                project(rotate(pt))
            }
            for (i in ringPoints.indices) {
                val (p1, z1) = ringPoints[i]
                val (p2, _) = ringPoints[(i + 1) % ringPoints.size]
                val alpha = ((z1 + 1.2f) / 2.4f).coerceIn(0.18f, 0.85f)
                drawLine(
                    color = Color(0xFF9AA7BD).copy(alpha = alpha * 0.45f),
                    start = p1,
                    end = p2,
                    strokeWidth = 1.6f
                )
            }

            // Core 3D Stylized 'V' Serpent-Candlestick Spine
            val vSpineLeft = listOf(
                Vec3(-0.62f, -0.58f, 0.16f),
                Vec3(-0.34f, 0.08f, 0.22f),
                Vec3(0f, 0.72f, 0.10f),
                Vec3(0.36f, 0.04f, -0.14f),
                Vec3(0.64f, -0.52f, -0.10f),
                Vec3(0.84f, -0.34f, 0.18f) // Serpent crest head tip
            ).map { project(rotate(it)) }

            val vPath = Path().apply {
                vSpineLeft.forEachIndexed { index, (pt, _) ->
                    if (index == 0) moveTo(pt.x, pt.y) else lineTo(pt.x, pt.y)
                }
            }

            // Outer electric metallic glow
            drawPath(
                path = vPath,
                color = ElectricBlue.copy(alpha = 0.42f * effectivePulse),
                style = Stroke(width = 14f, cap = StrokeCap.Round)
            )
            // Precision core line
            drawPath(
                path = vPath,
                brush = Brush.linearGradient(
                    colors = listOf(ElectricBlueLight, Color.White, VenomEmerald)
                ),
                style = Stroke(width = 4.5f, cap = StrokeCap.Round)
            )

            // Central candlestick pillar inside the V
            val wickTop = project(rotate(Vec3(0f, -0.78f, 0f))).first
            val wickBot = project(rotate(Vec3(0f, 0.36f, 0f))).first
            val bodyTop = project(rotate(Vec3(0f, -0.44f, 0f))).first
            val bodyBot = project(rotate(Vec3(0f, 0.08f, 0f))).first

            drawLine(
                color = ElectricBlueLight.copy(alpha = 0.9f),
                start = wickTop,
                end = wickBot,
                strokeWidth = 3.0f,
                cap = StrokeCap.Round
            )
            drawLine(
                color = VenomEmerald.copy(alpha = 0.95f * effectivePulse),
                start = bodyTop,
                end = bodyBot,
                strokeWidth = 11.0f,
                cap = StrokeCap.Butt
            )

            // Venom Emerald Eye Node at crest tip
            val tip = vSpineLeft.last().first
            drawCircle(
                color = VenomEmerald.copy(alpha = 0.95f),
                radius = 5.5f,
                center = tip
            )
        }
    }
}
