package hk.wanyou.guide.feature.settings

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import hk.wanyou.guide.core.data.GuideSettings

@Composable
fun SettingsScreen(
    settings: GuideSettings,
    datasetVersion: Int,
    poiCount: Int,
    checkedInCount: Int,
    onTileUrlChange: (String) -> Unit,
    onAccuracyChange: (Int) -> Unit,
    onManualOnlyChange: (Boolean) -> Unit,
    onImportDataset: () -> Unit,
    onExportCheckIns: () -> Unit,
    onClearCheckIns: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var tileUrl by remember(settings.tileUrlTemplate) { mutableStateOf(settings.tileUrlTemplate) }
    var accuracy by remember(settings.accuracyThresholdM) {
        mutableStateOf(settings.accuracyThresholdM.toString())
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        SectionTitle("地圖")
        OutlinedTextField(
            value = tileUrl,
            onValueChange = { tileUrl = it },
            label = { Text("瓦片位址模板") },
            supportingText = { Text("預設 OSM：https://tile.openstreetmap.org/{z}/{x}/{y}.png") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )
        Button(onClick = { onTileUrlChange(tileUrl) }) { Text("儲存瓦片位址") }

        HorizontalDivider()

        SectionTitle("打卡")
        OutlinedTextField(
            value = accuracy,
            onValueChange = { accuracy = it.filter { ch -> ch.isDigit() }.take(3) },
            label = { Text("定位精度門限（米）") },
            supportingText = { Text("超過此精度只允許手動打卡，建議 150") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
        )
        Button(onClick = { accuracy.toIntOrNull()?.let(onAccuracyChange) }) { Text("儲存門限") }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("僅手動打卡", style = MaterialTheme.typography.bodyLarge)
                Text(
                    text = "關閉自動到達偵測",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
                )
            }
            Switch(checked = settings.manualModeOnly, onCheckedChange = onManualOnlyChange)
        }

        HorizontalDivider()

        SectionTitle("地點清單")
        Text(
            text = "資料集版本 v$datasetVersion · $poiCount 個地點 · 已打卡 $checkedInCount 個",
            style = MaterialTheme.typography.bodyMedium,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            OutlinedButton(onClick = onImportDataset) { Text("匯入清單") }
            OutlinedButton(onClick = onExportCheckIns) { Text("匯出打卡") }
        }
        OutlinedButton(onClick = onClearCheckIns) { Text("清空打卡記錄") }

        HorizontalDivider()

        SectionTitle("關於")
        Text(
            text = "香港萬遊指南 Beta\n把香港變成一張可以一點點點亮的地圖。",
            style = MaterialTheme.typography.bodyMedium,
        )
        Spacer(Modifier.height(8.dp))
        Text(
            text = "地圖資料 © OpenStreetMap 貢獻者，依 ODbL 授權提供。",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
        )
        Text(
            text = "本應用與 MG Aide 無任何關聯；未使用其程式碼、素材或資料。",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
        )
    }
}

@Composable
private fun SectionTitle(text: String) {
    Text(
        text = text,
        style = MaterialTheme.typography.titleMedium,
        fontWeight = FontWeight.SemiBold,
    )
}
