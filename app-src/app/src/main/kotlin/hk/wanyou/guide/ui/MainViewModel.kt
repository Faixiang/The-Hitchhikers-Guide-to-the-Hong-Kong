package hk.wanyou.guide.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import hk.wanyou.guide.core.data.CheckInRepository
import hk.wanyou.guide.core.data.GuideSettings
import hk.wanyou.guide.core.data.PoiDatasetSource
import hk.wanyou.guide.core.data.SettingsRepository
import hk.wanyou.guide.core.explore.CheckInCandidate
import hk.wanyou.guide.core.explore.CheckInConfig
import hk.wanyou.guide.core.explore.CheckInEngine
import hk.wanyou.guide.core.explore.CheckInWriter
import hk.wanyou.guide.core.explore.ExploreCalculator
import hk.wanyou.guide.core.explore.ManualDecision
import hk.wanyou.guide.core.explore.ManualReason
import hk.wanyou.guide.core.geo.GeoFix
import hk.wanyou.guide.core.geo.GeoMath
import hk.wanyou.guide.core.geo.LatLng
import hk.wanyou.guide.core.model.CheckIn
import hk.wanyou.guide.core.model.CheckInMethod
import hk.wanyou.guide.core.model.ExploreProgress
import hk.wanyou.guide.core.model.PoiDataset
import hk.wanyou.guide.core.model.PoiPoint
import hk.wanyou.guide.core.poi.PoiDatasetException
import hk.wanyou.guide.location.LocationTracker
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import javax.inject.Inject

@HiltViewModel
class MainViewModel @Inject constructor(
    private val datasetSource: PoiDatasetSource,
    private val checkInRepository: CheckInRepository,
    private val settingsRepository: SettingsRepository,
    private val locationTracker: LocationTracker,
) : ViewModel() {

    private val _dataset = MutableStateFlow<PoiDataset?>(null)
    val dataset: StateFlow<PoiDataset?> = _dataset.asStateFlow()

    private val _datasetError = MutableStateFlow<String?>(null)
    val datasetError: StateFlow<String?> = _datasetError.asStateFlow()

    private val _message = MutableStateFlow<String?>(null)
    val message: StateFlow<String?> = _message.asStateFlow()

    /** 用户「略過」的 POI，冷却到期前不再提议。 */
    private val dismissedUntil = MutableStateFlow<Map<String, Long>>(emptyMap())

    val userFix: StateFlow<GeoFix?> = locationTracker.fix

    val settings: StateFlow<GuideSettings> = settingsRepository.settings
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), GuideSettings())

    private val checkIns: StateFlow<List<CheckIn>> = checkInRepository.observeCheckIns()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val checkedInIds: StateFlow<Set<String>> = checkInRepository.observeCheckedInIds()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet())

    private val lastSeen: StateFlow<Map<String, Long>> = checkInRepository.observeLastSeen()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyMap())

    val checkInCount: StateFlow<Int> = checkIns
        .combine(checkedInIds) { _, ids -> ids.size }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 0)

    val globalProgress: StateFlow<ExploreProgress> =
        combine(_dataset, checkedInIds) { dataset, ids ->
            if (dataset == null) {
                ExploreProgress(regionId = null, visited = 0, total = 0)
            } else {
                ExploreCalculator.global(dataset, ids)
            }
        }.stateIn(
            viewModelScope,
            SharingStarted.WhileSubscribed(5_000),
            ExploreProgress(regionId = null, visited = 0, total = 0),
        )

    val regionProgress: StateFlow<List<Pair<String, ExploreProgress>>> =
        combine(_dataset, checkedInIds) { dataset, ids ->
            if (dataset == null) {
                emptyList()
            } else {
                ExploreCalculator.byRegion(dataset, ids).map { progress ->
                    val name = dataset.regionById(progress.regionId.orEmpty())?.name ?: "—"
                    name to progress
                }
            }
        }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    /** 当前应展示的到达确认卡。 */
    val candidate: StateFlow<CheckInCandidate?> = combine(
        userFix,
        _dataset,
        lastSeen,
        dismissedUntil,
        settings,
    ) { fix, dataset, lastSeenMap, dismissed, currentSettings ->
        if (fix == null || dataset == null || currentSettings.manualModeOnly) {
            null
        } else {
            val engine = CheckInEngine(
                CheckInConfig(accuracyThresholdM = currentSettings.accuracyThresholdM.toFloat()),
            )
            val mergedLastSeen = lastSeenMap + dismissed
            engine.candidates(fix, dataset.enabledPoints(), mergedLastSeen).firstOrNull()
        }
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    init {
        loadBundledDataset()
    }

    fun loadBundledDataset() {
        viewModelScope.launch {
            runCatching { datasetSource.loadBundled() }
                .onSuccess {
                    _dataset.value = it
                    _datasetError.value = null
                }
                .onFailure { error ->
                    _datasetError.value = when (error) {
                        is PoiDatasetException -> error.issues.first()
                        else -> error.message ?: "未知錯誤"
                    }
                }
        }
    }

    fun startLocation() = locationTracker.start()

    fun stopLocation() = locationTracker.stop()

    fun confirmCheckIn(candidate: CheckInCandidate) {
        val fix = userFix.value ?: return
        viewModelScope.launch {
            val method = when (candidate) {
                is CheckInCandidate.Auto -> CheckInMethod.AUTO
                is CheckInCandidate.Manual -> CheckInMethod.MANUAL
            }
            val existing = checkInRepository.findByPoi(candidate.poi.id)
            checkInRepository.save(
                CheckInWriter.record(existing, candidate.poi, fix, method),
            )
            _message.value = candidate.poi.name
        }
    }

    fun dismissCandidate(candidate: CheckInCandidate) {
        dismissedUntil.value = dismissedUntil.value + (candidate.poi.id to System.currentTimeMillis())
    }

    /** 手动打卡。半径外必须 force = true（UI 层为长按 2 秒）。 */
    fun manualCheckIn(poi: PoiPoint, force: Boolean): ManualResult {
        val fix = userFix.value ?: return ManualResult.NoFix
        val engine = CheckInEngine(
            CheckInConfig(accuracyThresholdM = settings.value.accuracyThresholdM.toFloat()),
        )
        return when (val decision = engine.manualCheckInAllowed(poi, fix, force)) {
            is ManualDecision.Rejected -> ManualResult.Rejected(decision.rejection)
            is ManualDecision.Allowed -> {
                viewModelScope.launch {
                    val existing = checkInRepository.findByPoi(poi.id)
                    checkInRepository.save(
                        CheckInWriter.record(existing, poi, fix, CheckInMethod.MANUAL),
                    )
                    _message.value = poi.name
                }
                ManualResult.Allowed(decision.reason)
            }
        }
    }

    fun importDataset(rawJson: String): Boolean = runCatching {
        val parsed = datasetSource.parse(rawJson)
        _dataset.value = parsed
        _datasetError.value = null
        true
    }.getOrElse { error ->
        _datasetError.value = when (error) {
            is PoiDatasetException -> error.issues.joinToString("；")
            else -> error.message ?: "未知錯誤"
        }
        false
    }

    /** 导出打卡记录为 JSON，便于用户自行备份。 */
    fun exportCheckInsJson(): String {
        val rows = checkIns.value.joinToString(",\n") { record ->
            """  {"poiId":"${record.poiId}","firstAt":${record.firstAt},"lastSeenAt":${record.lastSeenAt},""" +
                """"lat":${record.lat},"lng":${record.lng},"accuracyM":${record.accuracyM},"method":"${record.method}"}"""
        }
        return "{\n \"exportedAt\": ${System.currentTimeMillis()},\n \"checkIns\": [\n$rows\n ]\n}"
    }

    fun clearCheckIns() {
        viewModelScope.launch { checkInRepository.clearAll() }
    }

    fun clearMessage() {
        _message.value = null
    }

    fun setTileUrl(url: String) {
        viewModelScope.launch { settingsRepository.setTileUrl(url) }
    }

    fun setAccuracyThreshold(meters: Int) {
        viewModelScope.launch { settingsRepository.setAccuracyThreshold(meters) }
    }

    fun setManualModeOnly(enabled: Boolean) {
        viewModelScope.launch { settingsRepository.setManualModeOnly(enabled) }
    }

    /** 按距离排序的 POI 列表，供「地點」页展示。 */
    fun sortedPoiWithDistance(): List<Triple<PoiPoint, Double?, Boolean>> {
        val dataset = _dataset.value ?: return emptyList()
        val fix = userFix.value
        return dataset.enabledPoints()
            .map { poi ->
                val distance = fix?.let {
                    GeoMath.distanceMeters(LatLng(it.lat, it.lng), LatLng(poi.lat, poi.lng))
                }
                val insideRadius = distance != null && distance <= poi.radiusM
                Triple(poi, distance, insideRadius)
            }
            .sortedWith(
                compareBy(
                    { it.second == null },
                    { it.second ?: Double.MAX_VALUE },
                    { it.first.name },
                ),
            )
    }
}

sealed interface ManualResult {
    data object NoFix : ManualResult
    data class Allowed(val reason: ManualReason) : ManualResult
    data class Rejected(val rejection: hk.wanyou.guide.core.explore.ManualRejection) : ManualResult
}
