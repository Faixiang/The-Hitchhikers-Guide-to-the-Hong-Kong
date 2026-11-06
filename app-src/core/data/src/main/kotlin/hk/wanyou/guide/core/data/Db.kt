package hk.wanyou.guide.core.data

import androidx.room.ColumnInfo
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Upsert
import hk.wanyou.guide.core.model.CheckIn
import hk.wanyou.guide.core.model.CheckInMethod
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "check_in")
data class CheckInEntity(
    @PrimaryKey @ColumnInfo(name = "poi_id") val poiId: String,
    @ColumnInfo(name = "first_at") val firstAt: Long,
    @ColumnInfo(name = "last_seen_at") val lastSeenAt: Long,
    val lat: Double,
    val lng: Double,
    @ColumnInfo(name = "accuracy_m") val accuracyM: Float,
    val method: String,
) {
    fun toModel(): CheckIn = CheckIn(
        poiId = poiId,
        firstAt = firstAt,
        lastSeenAt = lastSeenAt,
        lat = lat,
        lng = lng,
        accuracyM = accuracyM,
        method = runCatching { CheckInMethod.valueOf(method) }.getOrDefault(CheckInMethod.MANUAL),
    )

    companion object {
        fun fromModel(model: CheckIn): CheckInEntity = CheckInEntity(
            poiId = model.poiId,
            firstAt = model.firstAt,
            lastSeenAt = model.lastSeenAt,
            lat = model.lat,
            lng = model.lng,
            accuracyM = model.accuracyM,
            method = model.method.name,
        )
    }
}

@Dao
interface CheckInDao {
    @Query("SELECT * FROM check_in ORDER BY last_seen_at DESC")
    fun observeAll(): Flow<List<CheckInEntity>>

    @Query("SELECT * FROM check_in WHERE poi_id = :poiId LIMIT 1")
    suspend fun findByPoi(poiId: String): CheckInEntity?

    @Upsert
    suspend fun upsert(entity: CheckInEntity)

    @Query("DELETE FROM check_in WHERE poi_id = :poiId")
    suspend fun deleteByPoi(poiId: String)

    @Query("DELETE FROM check_in")
    suspend fun clear()
}

@Database(entities = [CheckInEntity::class], version = 1, exportSchema = false)
abstract class GuideDatabase : RoomDatabase() {
    abstract fun checkInDao(): CheckInDao
}
