package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val VenomDarkColorScheme = darkColorScheme(
    primary = ElectricBlue,
    onPrimary = TitaniumWhite,
    primaryContainer = ElectricBlueContainer,
    onPrimaryContainer = ElectricBlueLight,
    secondary = VenomEmerald,
    onSecondary = VenomObsidian,
    secondaryContainer = VenomEmeraldContainer,
    onSecondaryContainer = VenomEmerald,
    tertiary = CautionAmber,
    onTertiary = VenomObsidian,
    tertiaryContainer = CautionContainer,
    onTertiaryContainer = CautionAmber,
    error = BearishCrimson,
    onError = TitaniumWhite,
    errorContainer = BearishContainer,
    onErrorContainer = BearishCrimson,
    background = VenomObsidian,
    onBackground = TitaniumWhite,
    surface = VenomCharcoal,
    onSurface = TitaniumWhite,
    surfaceVariant = VenomSurfaceElevated,
    onSurfaceVariant = SlateSilver,
    surfaceContainerLowest = VenomObsidian,
    surfaceContainerLow = VenomCharcoal,
    surfaceContainer = VenomSurfaceElevated,
    surfaceContainerHigh = VenomSurfaceHighlight,
    outline = VenomOutline,
    outlineVariant = VenomOutlineSubtle
)

val VenomShapes = Shapes(
    extraSmall = RoundedCornerShape(6.dp),
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(18.dp),
    extraLarge = RoundedCornerShape(24.dp)
)

@Composable
fun VenomAgentTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = VenomDarkColorScheme,
        typography = VenomTypography,
        shapes = VenomShapes,
        content = content
    )
}
