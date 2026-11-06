package hk.wanyou.guide.core.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import hk.wanyou.guide.core.model.ExploreProgress
import hk.wanyou.guide.core.model.PoiCategory

/** 全局探索度圆环。ratio 为 null（无 POI）时显示「—」并画空环。 */
@Composable
fun ExploreRing(
    progress: ExploreProgress,
    modifier: Modifier = Modifier,
    size: Int = 180,
    caption: String? = null,
) {
    val target = (progress.ratio ?: 0.0).toFloat()
    val animated by animateFloatAsState(
        targetValue = target,
        animationSpec = tween(durationMillis = 600),
        label = "explore-ring",
    )
    val trackColor = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.12f)
    val litColor = MaterialTheme.colorScheme.primary

    Box(modifier = modifier.size(size.dp), contentAlignment = Alignment.Center) {
        Canvas(
            modifier = Modifier
                .size(size.dp)
                .semantics { contentDescription = "探索度 ${progress.percentLabel}" },
        ) {
            val stroke = this.size.minDimension * 0.09f
            val inset = stroke / 2f
            val arcSize = Size(this.size.width - stroke, this.size.height - stroke)
            drawArc(
                color = trackColor,
                startAngle = -90f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = Offset(inset, inset),
                size = arcSize,
                style = Stroke(width = stroke, cap = StrokeCap.Round),
            )
            if (animated > 0f) {
                drawArc(
                    color = litColor,
                    startAngle = -90f,
                    sweepAngle = 360f * animated.coerceIn(0f, 1f),
                    useCenter = false,
                    topLeft = Offset(inset, inset),
                    size = arcSize,
                    style = Stroke(width = stroke, cap = StrokeCap.Round),
                )
            }
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = progress.percentLabel,
                style = MaterialTheme.typography.displaySmall,
                fontWeight = FontWeight.SemiBold,
            )
            if (caption != null) {
                Text(
                    text = caption,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
                )
            }
            if (progress.total > 0) {
                Text(
                    text = "${progress.visited} / ${progress.total}",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.45f),
                )
            }
        }
    }
}

/** 单个区域进度行：区域名 + 进度条 + 计数。 */
@Composable
fun RegionProgressRow(
    regionName: String,
    progress: ExploreProgress,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier.fillMaxWidth().padding(vertical = 8.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(text = regionName, style = MaterialTheme.typography.bodyLarge)
            Text(
                text = if (progress.ratio == null) {
                    "—"
                } else {
                    "${progress.percentLabel}  ${progress.visited}/${progress.total}"
                },
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.7f),
            )
        }
        Spacer(Modifier.height(6.dp))
        LinearProgressIndicator(
            progress = { (progress.ratio ?: 0.0).toFloat() },
            modifier = Modifier.fillMaxWidth().height(8.dp),
        )
    }
}

/** POI 分类色：已点亮时使用。 */
fun PoiCategory.color(): androidx.compose.ui.graphics.Color = when (this) {
    PoiCategory.LANDMARK -> androidx.compose.ui.graphics.Color(0xFFD08B3E)
    PoiCategory.TEMPLE -> androidx.compose.ui.graphics.Color(0xFFC05A5A)
    PoiCategory.MARKET -> androidx.compose.ui.graphics.Color(0xFF8B7BC4)
    PoiCategory.FOOD -> androidx.compose.ui.graphics.Color(0xFF5FA36B)
    PoiCategory.VIEW -> androidx.compose.ui.graphics.Color(0xFF4A8FBF)
    PoiCategory.TRAIL -> androidx.compose.ui.graphics.Color(0xFF7A9A4E)
}

@Composable
fun CategoryChip(
    category: PoiCategory,
    label: String,
    modifier: Modifier = Modifier,
) {
    Row(modifier = modifier, verticalAlignment = Alignment.CenterVertically) {
        Canvas(modifier = Modifier.size(10.dp)) {
            drawCircle(color = category.color())
        }
        Spacer(Modifier.width(6.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.7f),
        )
    }
}
