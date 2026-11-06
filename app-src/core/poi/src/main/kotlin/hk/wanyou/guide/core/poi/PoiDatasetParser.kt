package hk.wanyou.guide.core.poi

import hk.wanyou.guide.core.model.PoiCategory
import hk.wanyou.guide.core.model.PoiDataset
import hk.wanyou.guide.core.model.PoiPoint
import hk.wanyou.guide.core.model.Region
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** 数据集校验失败。[issues] 逐条列出问题，UI 直接展示给导入者。 */
class PoiDatasetException(val issues: List<String>) :
    Exception("POI 数据集校验失败：\n" + issues.joinToString("\n"))

@Serializable
internal data class DatasetDto(
    val version: Int = 0,
    val generatedAt: String? = null,
    val regions: List<RegionDto> = emptyList(),
    val points: List<PoiDto> = emptyList(),
)

@Serializable
internal data class RegionDto(
    val id: String,
    val name: String,
    val order: Int = 0,
)

@Serializable
internal data class PoiDto(
    val id: String,
    val name: String,
    @SerialName("name_en") val nameEn: String? = null,
    val lat: Double,
    val lng: Double,
    @SerialName("radius_m") val radiusM: Int? = null,
    @SerialName("region_id") val regionId: String,
    val category: String,
    val description: String? = null,
    val address: String? = null,
    val enabled: Boolean = true,
)

object PoiDatasetParser {

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = false
        explicitNulls = false
    }

    /** 解析并校验；任何问题都抛 [PoiDatasetException]，不返回半成品。 */
    fun parse(raw: String): PoiDataset {
        val dto = try {
            json.decodeFromString(DatasetDto.serializer(), raw)
        } catch (e: Exception) {
            throw PoiDatasetException(listOf("JSON 解析失败：${e.message}"))
        }
        val issues = mutableListOf<String>()
        dto.points.forEach { poi ->
            if (PoiCategory.fromId(poi.category) == null) {
                issues += "POI ${poi.id} 的 category 非法：${poi.category}（可选值：" +
                    PoiCategory.entries.joinToString(", ") { it.id } + "）"
            }
        }
        if (issues.isNotEmpty()) throw PoiDatasetException(issues)

        val dataset = dto.toModel()
        val modelIssues = validate(dataset)
        if (modelIssues.isNotEmpty()) throw PoiDatasetException(modelIssues)
        return dataset
    }

    fun validate(dataset: PoiDataset): List<String> {
        val issues = mutableListOf<String>()

        if (dataset.version <= 0) {
            issues += "version 必须为正整数，当前为 ${dataset.version}"
        }
        if (dataset.regions.isEmpty()) {
            issues += "regions 不能为空"
        }
        if (dataset.points.isEmpty()) {
            issues += "points 不能为空"
        }

        val duplicateRegions = dataset.regions.groupingBy { it.id }.eachCount().filterValues { it > 1 }
        duplicateRegions.keys.forEach { issues += "区域 id 重复：$it" }

        val duplicatePoints = dataset.points.groupingBy { it.id }.eachCount().filterValues { it > 1 }
        duplicatePoints.keys.forEach { issues += "POI id 重复：$it" }

        val regionIds = dataset.regions.map { it.id }.toSet()
        dataset.points.forEach { poi ->
            if (poi.name.isBlank()) issues += "POI ${poi.id} 的 name 为空"
            if (poi.regionId !in regionIds) {
                issues += "POI ${poi.id} 引用了不存在的区域 ${poi.regionId}"
            }
            if (poi.lat !in -90.0..90.0) issues += "POI ${poi.id} 的 lat 越界：${poi.lat}"
            if (poi.lng !in -180.0..180.0) issues += "POI ${poi.id} 的 lng 越界：${poi.lng}"
            if (poi.radiusM <= 0) issues += "POI ${poi.id} 的 radiusM 必须大于 0"
            if (poi.radiusM > MAX_RADIUS_M) {
                issues += "POI ${poi.id} 的 radiusM 过大（>${MAX_RADIUS_M}m），会导致误打卡"
            }
        }
        return issues
    }

    /** 半径上限：超过 1km 的「打卡半径」在市区会跨街区误判。 */
    const val MAX_RADIUS_M: Int = 1000

    private fun DatasetDto.toModel(): PoiDataset = PoiDataset(
        version = version,
        generatedAt = generatedAt,
        regions = regions.map { Region(it.id, it.name, it.order) },
        points = points.map { dto ->
            // parse() 已保证 category 合法，这里取不到即为编程错误。
            val category = requireNotNull(PoiCategory.fromId(dto.category)) {
                "unknown category ${dto.category}"
            }
            PoiPoint(
                id = dto.id,
                name = dto.name,
                nameEn = dto.nameEn,
                lat = dto.lat,
                lng = dto.lng,
                radiusM = dto.radiusM ?: PoiPoint.DEFAULT_RADIUS_M,
                regionId = dto.regionId,
                category = category,
                description = dto.description,
                address = dto.address,
                enabled = dto.enabled,
            )
        },
    )
}
