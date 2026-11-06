package hk.wanyou.guide.core.data

import hk.wanyou.guide.core.model.CheckIn
import hk.wanyou.guide.core.model.PoiDataset
import hk.wanyou.guide.core.poi.PoiDatasetParser
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

/** 打卡记录仓库。只暴露领域模型，隐藏 Room。 */
interface CheckInRepository {
    fun observeCheckIns(): Flow<List<CheckIn>>
    fun observeCheckedInIds(): Flow<Set<String>>
    fun observeLastSeen(): Flow<Map<String, Long>>
    suspend fun findByPoi(poiId: String): CheckIn?
    suspend fun save(checkIn: CheckIn)
    suspend fun delete(poiId: String)
    suspend fun clearAll()
}

class RoomCheckInRepository(
    private val dao: CheckInDao,
) : CheckInRepository {

    override fun observeCheckIns(): Flow<List<CheckIn>> =
        dao.observeAll().map { list -> list.map { it.toModel() } }

    override fun observeCheckedInIds(): Flow<Set<String>> =
        observeCheckIns().map { list -> list.map { it.poiId }.toSet() }

    override fun observeLastSeen(): Flow<Map<String, Long>> =
        observeCheckIns().map { list -> list.associate { it.poiId to it.lastSeenAt } }

    override suspend fun findByPoi(poiId: String): CheckIn? = dao.findByPoi(poiId)?.toModel()

    override suspend fun save(checkIn: CheckIn) = dao.upsert(CheckInEntity.fromModel(checkIn))

    override suspend fun delete(poiId: String) = dao.deleteByPoi(poiId)

    override suspend fun clearAll() = dao.clear()
}

/** POI 数据集来源。默认读 assets，用户导入的清单会覆盖它。 */
interface PoiDatasetSource {
    fun loadBundled(): PoiDataset
    fun parse(rawJson: String): PoiDataset
}

class AssetPoiDatasetSource(
    private val readAsset: () -> String,
) : PoiDatasetSource {

    override fun loadBundled(): PoiDataset = PoiDatasetParser.parse(readAsset())

    override fun parse(rawJson: String): PoiDataset = PoiDatasetParser.parse(rawJson)
}
