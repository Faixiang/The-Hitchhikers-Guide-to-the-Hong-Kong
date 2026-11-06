package hk.wanyou.guide.di

import android.content.Context
import androidx.room.Room
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import hk.wanyou.guide.core.data.AssetPoiDatasetSource
import hk.wanyou.guide.core.data.CheckInDao
import hk.wanyou.guide.core.data.CheckInRepository
import hk.wanyou.guide.core.data.GuideDatabase
import hk.wanyou.guide.core.data.PoiDatasetSource
import hk.wanyou.guide.core.data.RoomCheckInRepository
import hk.wanyou.guide.core.data.SettingsRepository
import java.nio.charset.StandardCharsets
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object AppModule {

    private const val BUNDLED_DATASET_ASSET = "poi/hk_v1.json"

    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): GuideDatabase =
        Room.databaseBuilder(context, GuideDatabase::class.java, "guide.db")
            .fallbackToDestructiveMigration()
            .build()

    @Provides
    fun provideCheckInDao(database: GuideDatabase): CheckInDao = database.checkInDao()

    @Provides
    @Singleton
    fun provideCheckInRepository(dao: CheckInDao): CheckInRepository = RoomCheckInRepository(dao)

    @Provides
    @Singleton
    fun providePoiDatasetSource(@ApplicationContext context: Context): PoiDatasetSource =
        AssetPoiDatasetSource {
            context.assets.open(BUNDLED_DATASET_ASSET)
                .use { input -> String(input.readBytes(), StandardCharsets.UTF_8) }
        }

    @Provides
    @Singleton
    fun provideSettingsRepository(@ApplicationContext context: Context): SettingsRepository =
        SettingsRepository(context)
}
