package hk.wanyou.guide.core.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

/** 「城市夜色 + 点亮」的配色：未探索=冷灰，已探索=暖金。 */
private val LitGold = Color(0xFFE8A33D)
private val DeepInk = Color(0xFF14161A)
private val PaperInk = Color(0xFFFAF7F2)

private val LightColors = lightColorScheme(
    primary = LitGold,
    onPrimary = Color.White,
    secondary = Color(0xFF2F6F62),
    background = PaperInk,
    surface = Color.White,
)

private val DarkColors = darkColorScheme(
    primary = LitGold,
    onPrimary = DeepInk,
    secondary = Color(0xFF7FBFB0),
    background = DeepInk,
    surface = Color(0xFF1E2126),
)

@Composable
fun GuideTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        content = content,
    )
}
