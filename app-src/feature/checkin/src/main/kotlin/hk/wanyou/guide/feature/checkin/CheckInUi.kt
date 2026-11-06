package hk.wanyou.guide.feature.checkin

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import hk.wanyou.guide.core.explore.CheckInCandidate
import hk.wanyou.guide.core.explore.ManualReason
import hk.wanyou.guide.core.model.PoiPoint
import hk.wanyou.guide.core.ui.CategoryChip
import hk.wanyou.guide.core.ui.color

/**
 * 到达确认卡。AUTO 候选 = 一键打卡；MANUAL 候选 = 提示定位较弱，仍可手动确认。
 */
@Composable
fun CheckInPromptCard(
    candidate: CheckInCandidate,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val poi = candidate.poi
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = 8.dp),
    ) {
        Column(modifier = Modifier.padding(20.dp)) {
            Text(
                text = "到達了？",
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = poi.name,
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.SemiBold,
            )
            Spacer(Modifier.height(6.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                CategoryChip(category = poi.category, label = poi.category.labelZh)
                Spacer(Modifier.height(0.dp))
                Text(
                    text = "  ·  ${candidate.distanceM.toInt()}m",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
                )
            }
            poi.description?.let {
                Spacer(Modifier.height(10.dp))
                Text(text = it, style = MaterialTheme.typography.bodyMedium)
            }
            if (candidate is CheckInCandidate.Manual && candidate.reason == ManualReason.WEAK_ACCURACY) {
                Spacer(Modifier.height(10.dp))
                Text(
                    text = "定位較弱，打卡將記為「手動」。",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.error,
                )
            }
            Spacer(Modifier.height(16.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                OutlinedButton(onClick = onDismiss, modifier = Modifier.weight(1f)) {
                    Text("略過")
                }
                Button(onClick = onConfirm, modifier = Modifier.weight(1f)) {
                    Text("打卡")
                }
            }
        }
    }
}

/**
 * 附近 POI 列表项。半径外需长按 2 秒补登（MANUAL），半径内单击即可。
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun NearbyPoiRow(
    poi: PoiPoint,
    distanceM: Double?,
    checkedIn: Boolean,
    insideRadius: Boolean,
    onClick: () -> Unit,
    onLongPressCheckIn: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surface)
            .combinedClickable(
                onClick = onClick,
                onLongClick = if (!checkedIn) onLongPressCheckIn else null,
            )
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = poi.name,
                style = MaterialTheme.typography.bodyLarge,
                fontWeight = if (checkedIn) FontWeight.SemiBold else FontWeight.Normal,
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = buildString {
                    append(poi.category.labelZh)
                    distanceM?.let { append("  ·  ${it.toInt()}m") }
                    if (checkedIn) append("  ·  已打卡")
                    else if (!insideRadius) append("  ·  長按手動打卡")
                },
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
            )
        }
        if (checkedIn) {
            Text(
                text = "✓",
                style = MaterialTheme.typography.titleLarge,
                color = poi.category.color(),
            )
        }
    }
}
