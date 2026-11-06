package hk.wanyou.guide.core.data

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.guideDataStore: DataStore<Preferences> by preferencesDataStore(name = "guide_settings")

/** 用户可调设置。默认值即产品策划书 4.4 的参数。 */
data class GuideSettings(
    val tileUrlTemplate: String = DEFAULT_TILE_URL,
    val accuracyThresholdM: Int = 150,
    val manualModeOnly: Boolean = false,
) {
    companion object {
        const val DEFAULT_TILE_URL: String = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
    }
}

class SettingsRepository(private val context: Context) {

    private object Keys {
        val TILE_URL = stringPreferencesKey("tile_url")
        val ACCURACY = stringPreferencesKey("accuracy_threshold_m")
        val MANUAL_ONLY = booleanPreferencesKey("manual_only")
    }

    val settings: Flow<GuideSettings> = context.guideDataStore.data.map { prefs ->
        GuideSettings(
            tileUrlTemplate = prefs[Keys.TILE_URL] ?: GuideSettings.DEFAULT_TILE_URL,
            accuracyThresholdM = prefs[Keys.ACCURACY]?.toIntOrNull() ?: 150,
            manualModeOnly = prefs[Keys.MANUAL_ONLY] ?: false,
        )
    }

    suspend fun setTileUrl(url: String) {
        context.guideDataStore.edit { it[Keys.TILE_URL] = url.ifBlank { GuideSettings.DEFAULT_TILE_URL } }
    }

    suspend fun setAccuracyThreshold(meters: Int) {
        context.guideDataStore.edit { it[Keys.ACCURACY] = meters.coerceIn(20, 500).toString() }
    }

    suspend fun setManualModeOnly(enabled: Boolean) {
        context.guideDataStore.edit { it[Keys.MANUAL_ONLY] = enabled }
    }
}
