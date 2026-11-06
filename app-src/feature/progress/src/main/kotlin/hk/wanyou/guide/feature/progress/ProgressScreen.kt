package hk.wanyou.guide.feature.progress

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import hk.wanyou.guide.core.model.ExploreProgress
import hk.wanyou.guide.core.ui.ExploreRing
import hk.wanyou.guide.core.ui.RegionProgressRow

/**
 * 探索度页：全局圆环 + 分区域进度列表。
 * [regions] 为 (区域名, 进度) 对，顺序由调用方按 region.order 排好。
 */
@Composable
fun ProgressScreen(
    global: ExploreProgress,
    regions: List<Pair<String, ExploreProgress>>,
    modifier: Modifier = Modifier,
    caption: String = "你的香港",
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 24.dp, vertical = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        ExploreRing(progress = global, caption = caption)
        Spacer(Modifier.height(24.dp))
        HorizontalDivider()
        Spacer(Modifier.height(8.dp))
        regions.forEach { (name, progress) ->
            RegionProgressRow(regionName = name, progress = progress)
        }
        if (regions.isEmpty()) {
            Text(
                text = "尚未載入地點清單",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
            )
        }
        Spacer(Modifier.height(24.dp))
        Text(
            text = "探索度 = 已打卡地點 ÷ 已收錄地點",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.45f),
            modifier = Modifier.fillMaxWidth(),
            fontWeight = FontWeight.Normal,
        )
    }
}
