package hk.wanyou.guide.core.explore

import hk.wanyou.guide.core.geo.GeoFix
import hk.wanyou.guide.core.geo.GeoMath
import hk.wanyou.guide.core.geo.LatLng
import hk.wanyou.guide.core.model.CheckIn
import hk.wanyou.guide.core.model.CheckInMethod
import hk.wanyou.guide.core.model.ExploreProgress
import hk.wanyou.guide.core.model.PoiDataset
import hk.wanyou.guide.core.model.PoiPoint

/** 打卡判定参数，与产品策划书 4.4 一致。 */
data class CheckInConfig(
    val accuracyThresholdM: Float = 150f,
    val cooldownMs: Long = 10L * 60L * 1000L,
)

/** 打卡候选。Auto 表示定位可信、可一键确认；Manual 表示定位弱，只能手动补登。 */
sealed interface CheckInCandidate {
    val poi: PoiPoint
    val distanceM: Double

    data class Auto(
        override val poi: PoiPoint,
        override val distanceM: Double,
    ) : CheckInCandidate

    data class Manual(
        override val poi: PoiPoint,
        override val distanceM: Double,
        val reason: ManualReason,
    ) : CheckInCandidate
}

enum class ManualReason {
    /** 定位精度不足，无法确认是否真的到达。 */
    WEAK_ACCURACY,

    /** 用户主动在半径外补登。 */
    OUT_OF_RADIUS,
}

/**
 * 打卡判定引擎。纯函数，不持有状态，便于单元测试。
 *
 * 规则：
 * 1. 只考虑 `enabled = true` 的 POI；
 * 2. 距离 ≤ POI 半径 且 定位精度 ≤ 门限 → [CheckInCandidate.Auto]；
 * 3. 距离 ≤ POI 半径 但 精度不足 → [CheckInCandidate.Manual]（WEAK_ACCURACY）；
 * 4. 距离 > 半径 → 不出现在自动候选中，用户可在详情页长按补登；
 * 5. 同一 POI 冷却期内不重复提议。
 */
class CheckInEngine(
    private val config: CheckInConfig = CheckInConfig(),
) {

    fun candidates(
        fix: GeoFix,
        points: List<PoiPoint>,
        lastSeenByPoi: Map<String, Long> = emptyMap(),
    ): List<CheckInCandidate> {
        val here = fix.position
        return points
            .asSequence()
            .filter { it.enabled }
            .mapNotNull { poi ->
                val distance = GeoMath.distanceMeters(here, LatLng(poi.lat, poi.lng))
                if (distance > poi.radiusM) return@mapNotNull null
                if (isCoolingDown(poi.id, fix.timestampMs, lastSeenByPoi)) return@mapNotNull null
                if (fix.accuracyM <= config.accuracyThresholdM) {
                    CheckInCandidate.Auto(poi, distance)
                } else {
                    CheckInCandidate.Manual(poi, distance, ManualReason.WEAK_ACCURACY)
                }
            }
            .sortedBy { it.distanceM }
            .toList()
    }

    /**
     * 手动补登是否允许。半径内直接允许；半径外要求 [force] = true
     * （UI 层表现为长按 2 秒确认）。
     */
    fun manualCheckInAllowed(
        poi: PoiPoint,
        fix: GeoFix,
        force: Boolean,
    ): ManualDecision {
        val distance = GeoMath.distanceMeters(fix.position, LatLng(poi.lat, poi.lng))
        return when {
            !poi.enabled -> ManualDecision.Rejected(ManualRejection.DISABLED)
            distance <= poi.radiusM -> ManualDecision.Allowed(ManualReason.WEAK_ACCURACY, distance)
            force -> ManualDecision.Allowed(ManualReason.OUT_OF_RADIUS, distance)
            else -> ManualDecision.Rejected(ManualRejection.NEEDS_LONG_PRESS)
        }
    }

    private fun isCoolingDown(poiId: String, nowMs: Long, lastSeen: Map<String, Long>): Boolean {
        val last = lastSeen[poiId] ?: return false
        return nowMs - last < config.cooldownMs
    }
}

sealed interface ManualDecision {
    data class Allowed(val reason: ManualReason, val distanceM: Double) : ManualDecision
    data class Rejected(val rejection: ManualRejection) : ManualDecision
}

enum class ManualRejection {
    DISABLED,
    NEEDS_LONG_PRESS,
}

/** 探索度计算。分母 = 范围内 enabled 的 POI 数。 */
object ExploreCalculator {

    fun global(dataset: PoiDataset, checkedInPoiIds: Set<String>): ExploreProgress =
        progressFor(dataset.enabledPoints(), checkedInPoiIds, regionId = null)

    fun byRegion(dataset: PoiDataset, checkedInPoiIds: Set<String>): List<ExploreProgress> {
        val enabled = dataset.enabledPoints()
        return dataset.regions
            .sortedBy { it.order }
            .map { region ->
                progressFor(
                    points = enabled.filter { it.regionId == region.id },
                    checkedInPoiIds = checkedInPoiIds,
                    regionId = region.id,
                )
            }
    }

    fun all(dataset: PoiDataset, checkedInPoiIds: Set<String>): List<ExploreProgress> =
        listOf(global(dataset, checkedInPoiIds)) + byRegion(dataset, checkedInPoiIds)

    private fun progressFor(
        points: List<PoiPoint>,
        checkedInPoiIds: Set<String>,
        regionId: String?,
    ): ExploreProgress {
        // 分子只统计「范围内、且启用」的已打卡点，避免分母收缩后出现 > 100%。
        val visited = points.count { it.id in checkedInPoiIds }
        return ExploreProgress(regionId = regionId, visited = visited, total = points.size)
    }
}

/**
 * 生成/更新打卡记录：同一 POI 只保留一条，重复到访仅推进 [CheckIn.lastSeenAt]。
 */
object CheckInWriter {

    fun record(
        existing: CheckIn?,
        poi: PoiPoint,
        fix: GeoFix,
        method: CheckInMethod,
    ): CheckIn = if (existing == null) {
        CheckIn(
            poiId = poi.id,
            firstAt = fix.timestampMs,
            lastSeenAt = fix.timestampMs,
            lat = fix.lat,
            lng = fix.lng,
            accuracyM = fix.accuracyM,
            method = method,
        )
    } else {
        existing.copy(
            lastSeenAt = maxOf(existing.lastSeenAt, fix.timestampMs),
            // 若先前是手动补登，之后又真正到达，升级为 AUTO，保留 firstAt。
            method = if (existing.method == CheckInMethod.MANUAL && method == CheckInMethod.AUTO) {
                CheckInMethod.AUTO
            } else {
                existing.method
            },
        )
    }
}
