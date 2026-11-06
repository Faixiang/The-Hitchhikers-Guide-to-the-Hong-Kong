package hk.wanyou.guide.ui

import android.Manifest
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.List
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import hk.wanyou.guide.R
import hk.wanyou.guide.core.explore.CheckInCandidate
import hk.wanyou.guide.core.geo.GeoFix
import hk.wanyou.guide.core.model.PoiDataset
import hk.wanyou.guide.core.model.PoiPoint
import hk.wanyou.guide.feature.checkin.CheckInPromptCard
import hk.wanyou.guide.feature.checkin.NearbyPoiRow
import hk.wanyou.guide.feature.map.GuideMap
import hk.wanyou.guide.feature.progress.ProgressScreen
import hk.wanyou.guide.feature.settings.SettingsScreen
import java.io.File
import kotlinx.coroutines.launch

@Composable
fun GuideApp(viewModel: MainViewModel) {
    val context = LocalContext.current
    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    var tab by rememberSaveable { mutableStateOf(GuideTab.Map) }

    val dataset by viewModel.dataset.collectAsStateWithLifecycle()
    val datasetError by viewModel.datasetError.collectAsStateWithLifecycle()
    val checkedInIds by viewModel.checkedInIds.collectAsStateWithLifecycle()
    val userFix by viewModel.userFix.collectAsStateWithLifecycle()
    val settings by viewModel.settings.collectAsStateWithLifecycle()
    val globalProgress by viewModel.globalProgress.collectAsStateWithLifecycle()
    val regionProgress by viewModel.regionProgress.collectAsStateWithLifecycle()
    val candidate by viewModel.candidate.collectAsStateWithLifecycle()
    val checkInCount by viewModel.checkInCount.collectAsStateWithLifecycle()
    val message by viewModel.message.collectAsStateWithLifecycle()

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions(),
    ) { granted ->
        if (granted.values.any { it }) viewModel.startLocation() else viewModel.setManualModeOnly(true)
    }

    val importLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument(),
    ) { uri ->
        if (uri != null) {
            val raw = runCatching {
                context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
            }.getOrNull()
            if (raw.isNullOrBlank()) {
                scope.launch {
                    snackbarHostState.showSnackbar(
                        context.getString(R.string.dataset_error, "無法讀取檔案"),
                    )
                }
            } else {
                viewModel.importDataset(raw)
            }
        }
    }

    LaunchedEffect(Unit) {
        permissionLauncher.launch(
            arrayOf(
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
            ),
        )
    }

    LaunchedEffect(message) {
        message?.let {
            snackbarHostState.showSnackbar(context.getString(R.string.checkin_success, it))
            viewModel.clearMessage()
        }
    }

    LaunchedEffect(datasetError) {
        datasetError?.let { snackbarHostState.showSnackbar(context.getString(R.string.dataset_error, it)) }
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        bottomBar = {
            NavigationBar {
                GuideTab.entries.forEach { entry ->
                    NavigationBarItem(
                        selected = tab == entry,
                        onClick = { tab = entry },
                        icon = { Icon(entry.icon(), contentDescription = null) },
                        label = { Text(stringResource(entry.labelRes)) },
                    )
                }
            }
        },
    ) { innerPadding ->
        Box(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
            when (tab) {
                GuideTab.Map -> MapTab(
                    dataset = dataset,
                    checkedInIds = checkedInIds,
                    userFix = userFix,
                    tileUrl = settings.tileUrlTemplate,
                    candidate = candidate,
                    onConfirm = viewModel::confirmCheckIn,
                    onDismiss = viewModel::dismissCandidate,
                    onPoiTap = { poi -> viewModel.manualCheckIn(poi, force = false) },
                )

                GuideTab.Progress -> ProgressScreen(
                    global = globalProgress,
                    regions = regionProgress,
                    caption = stringResource(R.string.explore_caption),
                )

                GuideTab.List -> PoiListTab(
                    rows = viewModel.sortedPoiWithDistance(),
                    checkedInIds = checkedInIds,
                    onManualCheckIn = { poi -> viewModel.manualCheckIn(poi, force = true) },
                )

                GuideTab.Settings -> SettingsScreen(
                    settings = settings,
                    datasetVersion = dataset?.version ?: 0,
                    poiCount = dataset?.enabledPoints()?.size ?: 0,
                    checkedInCount = checkInCount,
                    onTileUrlChange = viewModel::setTileUrl,
                    onAccuracyChange = viewModel::setAccuracyThreshold,
                    onManualOnlyChange = viewModel::setManualModeOnly,
                    onImportDataset = { importLauncher.launch(arrayOf("application/json", "text/plain", "*/*")) },
                    onExportCheckIns = {
                        val json = viewModel.exportCheckInsJson()
                        val dir = context.getExternalFilesDir(null) ?: context.filesDir
                        val file = File(dir, "checkins-${System.currentTimeMillis()}.json")
                        val ok = runCatching { file.writeText(json) }.isSuccess
                        scope.launch {
                            snackbarHostState.showSnackbar(
                                if (ok) "已匯出：${file.absolutePath}" else "匯出失敗",
                            )
                        }
                    },
                    onClearCheckIns = viewModel::clearCheckIns,
                )
            }
        }
    }
}

enum class GuideTab(val labelRes: Int) {
    Map(R.string.nav_map),
    Progress(R.string.nav_progress),
    List(R.string.nav_list),
    Settings(R.string.nav_settings),
    ;

    fun icon() = when (this) {
        Map -> Icons.Filled.Map
        Progress -> Icons.Filled.Explore
        List -> Icons.Filled.List
        Settings -> Icons.Filled.Settings
    }
}

@Composable
private fun MapTab(
    dataset: PoiDataset?,
    checkedInIds: Set<String>,
    userFix: GeoFix?,
    tileUrl: String,
    candidate: CheckInCandidate?,
    onConfirm: (CheckInCandidate) -> Unit,
    onDismiss: (CheckInCandidate) -> Unit,
    onPoiTap: (PoiPoint) -> Unit,
) {
    Box(modifier = Modifier.fillMaxSize()) {
        GuideMap(
            points = dataset?.points.orEmpty(),
            checkedInIds = checkedInIds,
            userFix = userFix,
            tileUrlTemplate = tileUrl,
            onPoiClick = onPoiTap,
        )

        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth(),
        ) {
            if (candidate != null) {
                CheckInPromptCard(
                    candidate = candidate,
                    onConfirm = { onConfirm(candidate) },
                    onDismiss = { onDismiss(candidate) },
                )
            } else {
                Text(
                    text = if (userFix == null) {
                        stringResource(R.string.locating)
                    } else {
                        stringResource(R.string.no_location)
                    },
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurface.copy(alpha = 0.6f),
                    modifier = Modifier.fillMaxWidth().padding(12.dp),
                )
            }
        }
    }
}

@Composable
private fun PoiListTab(
    rows: List<Triple<PoiPoint, Double?, Boolean>>,
    checkedInIds: Set<String>,
    onManualCheckIn: (PoiPoint) -> Unit,
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(vertical = 8.dp),
        verticalArrangement = Arrangement.Top,
    ) {
        items(rows, key = { it.first.id }) { (poi, distance, insideRadius) ->
            NearbyPoiRow(
                poi = poi,
                distanceM = distance,
                checkedIn = poi.id in checkedInIds,
                insideRadius = insideRadius,
                onClick = {},
                onLongPressCheckIn = { onManualCheckIn(poi) },
            )
            HorizontalDivider()
        }
    }
}
