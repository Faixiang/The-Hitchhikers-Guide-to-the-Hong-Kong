package hk.wanyou.guide.core.model

/** 打卡方式。AUTO = 进入半径后由系统自动提议、用户确认；MANUAL = 用户手动补登。 */
enum class CheckInMethod {
    AUTO,
    MANUAL,
}

/** POI 六分类，与产品策划书 5.1 一致。 */
enum class PoiCategory(val id: String, val labelZh: String) {
    LANDMARK("landmark", "地標"),
    TEMPLE("temple", "廟宇"),
    MARKET("market", "街市"),
    FOOD("food", "食肆"),
    VIEW("view", "觀景"),
    TRAIL("trail", "山徑"),
    ;

    companion object {
        fun fromId(id: String): PoiCategory? = entries.firstOrNull { it.id == id }
    }
}

/** 探索度区域。POI 只归属一个区域，避免重复计数。 */
data class Region(
    val id: String,
    val name: String,
    val order: Int = 0,
)

/** 可打卡地点，坐标统一 WGS84。 */
data class PoiPoint(
    val id: String,
    val name: String,
    val nameEn: String? = null,
    val lat: Double,
    val lng: Double,
    val radiusM: Int = DEFAULT_RADIUS_M,
    val regionId: String,
    val category: PoiCategory,
    val description: String? = null,
    val address: String? = null,
    val enabled: Boolean = true,
) {
    companion object {
        const val DEFAULT_RADIUS_M: Int = 100
    }
}

/**
 * 一次打卡记录。每个 POI 只保留一条：重复到访只更新 [lastSeenAt]，
 * 这样 v1.1 才能基于 [firstAt] / [lastSeenAt] 做「多日到访」深度指标。
 */
data class CheckIn(
    val poiId: String,
    val firstAt: Long,
    val lastSeenAt: Long,
    val lat: Double,
    val lng: Double,
    val accuracyM: Float,
    val method: CheckInMethod,
)

/**
 * 探索度进度。[regionId] 为 null 表示全局。
 * [ratio] 为 null 表示该范围内没有任何 POI —— UI 应显示「—」而不是 0%。
 */
data class ExploreProgress(
    val regionId: String?,
    val visited: Int,
    val total: Int,
) {
    val ratio: Double? = if (total <= 0) null else visited.toDouble() / total

    val percentLabel: String
        get() = ratio?.let { "${(it * 100).toInt()}%" } ?: "—"
}

/** 一份 POI 数据集。version 递增用于跨版本比较探索度。 */
data class PoiDataset(
    val version: Int,
    val generatedAt: String? = null,
    val regions: List<Region>,
    val points: List<PoiPoint>,
) {
    fun enabledPoints(): List<PoiPoint> = points.filter { it.enabled }

    fun regionById(id: String): Region? = regions.firstOrNull { it.id == id }
}
