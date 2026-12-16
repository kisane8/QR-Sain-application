package qr.sain.myapp.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import qr.sain.myapp.R

val MintEmerald = Color(0xFF34D399)
val SoftMintEmerald = Color(0xFFD1FAE5)
val DeepEmerald = Color(0xFF064E3B)
val ForestEmerald = Color(0xFF065F46)
val DarkestEmerald = Color(0xFF022C22)
val SafeEmerald = Color(0xFF047857)
val SafeEmeraldDark = Color(0xFF34D399)
val SafeEmeraldBg = Color(0xFFD1FAE5)
val WarnAmber = Color(0xFFB45309)
val WarnAmberDark = Color(0xFFFBBF24)
val WarnAmberBg = Color(0xFFFFFBEB)
val DangerRose = Color(0xFFBE123C)
val DangerRoseDark = Color(0xFFFB7185)
val DangerRoseBg = Color(0xFFFFF1F2)

private val LightColors = lightColorScheme(
    primary = MintEmerald,
    onPrimary = DeepEmerald,
    primaryContainer = SoftMintEmerald,
    onPrimaryContainer = ForestEmerald,
    secondary = ForestEmerald,
    onSecondary = Color.White,
    secondaryContainer = SoftMintEmerald,
    onSecondaryContainer = DeepEmerald,
    background = Color(0xFFF3F4F6),
    onBackground = Color(0xFF0F172A),
    surface = Color.White,
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFEAECEF),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFE2E8F0)
)

private val DarkColors = darkColorScheme(
    primary = MintEmerald,
    onPrimary = DarkestEmerald,
    primaryContainer = DeepEmerald,
    onPrimaryContainer = SoftMintEmerald,
    secondary = MintEmerald,
    onSecondary = DarkestEmerald,
    secondaryContainer = DeepEmerald,
    onSecondaryContainer = SoftMintEmerald,
    background = Color(0xFF0B111A),
    onBackground = Color(0xFFF1F5F9),
    surface = Color(0xFF121A26),
    onSurface = Color(0xFFF1F5F9),
    surfaceVariant = Color(0xFF172130),
    onSurfaceVariant = Color(0xFF94A3B8),
    outline = Color(0xFF1E293B)
)

private val ReadingComfortLightColors = lightColorScheme(
    primary = MintEmerald,
    onPrimary = DeepEmerald,
    primaryContainer = SoftMintEmerald,
    onPrimaryContainer = ForestEmerald,
    secondary = ForestEmerald,
    onSecondary = Color.White,
    secondaryContainer = SoftMintEmerald,
    onSecondaryContainer = DeepEmerald,
    background = Color(0xFFEFECE1),
    onBackground = Color(0xFF0F172A),
    surface = Color(0xFFFAF7EE),
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFF3EFE2),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFE0DAC8)
)

private val PrecisionShapes = Shapes(
    extraSmall = RoundedCornerShape(4.dp),
    small = RoundedCornerShape(4.dp),
    medium = RoundedCornerShape(6.dp),
    large = RoundedCornerShape(6.dp),
    extraLarge = RoundedCornerShape(6.dp)
)

private val AtkinsonFontFamily = FontFamily(
    Font(R.font.atkinson_hyperlegible_regular, FontWeight.Normal),
    Font(R.font.atkinson_hyperlegible_bold, FontWeight.Bold)
)

val LocalReadingComfort = staticCompositionLocalOf { false }
val LocalDarkTheme = staticCompositionLocalOf { false }

@Composable
fun adaptiveSafeTextColor(): Color = if (LocalDarkTheme.current) SafeEmeraldDark else SafeEmerald

@Composable
fun adaptiveWarnTextColor(): Color = if (LocalDarkTheme.current) WarnAmberDark else WarnAmber

@Composable
fun adaptiveDangerTextColor(): Color = if (LocalDarkTheme.current) DangerRoseDark else DangerRose

@Composable
fun comfortMonospaceFamily(): FontFamily =
    if (LocalReadingComfort.current) AtkinsonFontFamily else FontFamily.Monospace

private val DefaultTypography = Typography()

private fun TextStyle.withReadingComfort(boostSmallSp: Float = 0f): TextStyle {
    val baseLetterSp = if (letterSpacing.isSp) letterSpacing.value else 0f
    val targetFontSize = if (fontSize.isSp) (fontSize.value + boostSmallSp).sp else fontSize
    val effectiveSizeSp = if (targetFontSize.isSp) targetFontSize.value else 14f
    val baseLineSp = if (lineHeight.isSp) lineHeight.value else effectiveSizeSp * 1.35f
    val relaxedLineHeight = if (fontSize.isSp || lineHeight.isSp) {
        maxOf(baseLineSp * 1.2f, effectiveSizeSp * 1.55f).sp
    } else {
        TextUnit.Unspecified
    }
    return copy(
        fontFamily = AtkinsonFontFamily,
        fontSize = targetFontSize,
        letterSpacing = (baseLetterSp + 0.65f).sp,
        lineHeight = relaxedLineHeight
    )
}

private val ReadingComfortTypography = Typography(
    displayLarge = DefaultTypography.displayLarge.withReadingComfort(),
    displayMedium = DefaultTypography.displayMedium.withReadingComfort(),
    displaySmall = DefaultTypography.displaySmall.withReadingComfort(),
    headlineLarge = DefaultTypography.headlineLarge.withReadingComfort(),
    headlineMedium = DefaultTypography.headlineMedium.withReadingComfort(),
    headlineSmall = DefaultTypography.headlineSmall.withReadingComfort(),
    titleLarge = DefaultTypography.titleLarge.withReadingComfort(),
    titleMedium = DefaultTypography.titleMedium.withReadingComfort(0.5f),
    titleSmall = DefaultTypography.titleSmall.withReadingComfort(0.5f),
    bodyLarge = DefaultTypography.bodyLarge.withReadingComfort(0.5f),
    bodyMedium = DefaultTypography.bodyMedium.withReadingComfort(1.0f),
    bodySmall = DefaultTypography.bodySmall.withReadingComfort(2.0f),
    labelLarge = DefaultTypography.labelLarge.withReadingComfort(),
    labelMedium = DefaultTypography.labelMedium.withReadingComfort(1.5f),
    labelSmall = DefaultTypography.labelSmall.withReadingComfort(2.0f)
)

@Composable
fun QRSainTheme(
    darkTheme: Boolean,
    readingComfort: Boolean = false,
    content: @Composable () -> Unit
) {
    val colorScheme = when {
        darkTheme -> DarkColors
        readingComfort -> ReadingComfortLightColors
        else -> LightColors
    }
    CompositionLocalProvider(
        LocalReadingComfort provides readingComfort,
        LocalDarkTheme provides darkTheme
    ) {
        MaterialTheme(
            colorScheme = colorScheme,
            shapes = PrecisionShapes,
            typography = if (readingComfort) ReadingComfortTypography else DefaultTypography,
            content = content
        )
    }
}
