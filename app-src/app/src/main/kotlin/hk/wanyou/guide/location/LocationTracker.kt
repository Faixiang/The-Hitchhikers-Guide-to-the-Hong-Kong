package hk.wanyou.guide.location

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import androidx.core.content.ContextCompat
import dagger.hilt.android.qualifiers.ApplicationContext
import hk.wanyou.guide.core.geo.GeoFix
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import javax.inject.Inject
import javax.inject.Singleton

/**
 * 前台定位。使用原生 LocationManager（不依赖 GMS），每 5s 上报一次。
 * 只在应用前台运行，退到后台立即停止，避免耗电与隐私争议。
 */
@Singleton
class LocationTracker @Inject constructor(
    @ApplicationContext private val context: Context,
) {

    private val _fix = MutableStateFlow<GeoFix?>(null)
    val fix: StateFlow<GeoFix?> = _fix.asStateFlow()

    private val locationManager: LocationManager? =
        context.getSystemService(Context.LOCATION_SERVICE) as? LocationManager

    private var listener: LocationListener? = null

    val hasPermission: Boolean
        get() = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.ACCESS_FINE_LOCATION,
        ) == PackageManager.PERMISSION_GRANTED ||
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.ACCESS_COARSE_LOCATION,
            ) == PackageManager.PERMISSION_GRANTED

    @SuppressLint("MissingPermission")
    fun start() {
        if (listener != null || !hasPermission) return
        val manager = locationManager ?: return

        val newListener = object : LocationListener {
            override fun onLocationChanged(location: Location) {
                _fix.value = GeoFix(
                    lat = location.latitude,
                    lng = location.longitude,
                    accuracyM = if (location.hasAccuracy()) location.accuracy else 9999f,
                    timestampMs = System.currentTimeMillis(),
                )
            }

            override fun onProviderEnabled(provider: String) = Unit

            override fun onProviderDisabled(provider: String) = Unit
        }

        val providers = listOfNotNull(
            LocationManager.GPS_PROVIDER.takeIf { manager.isProviderEnabled(it) },
            LocationManager.NETWORK_PROVIDER.takeIf { manager.isProviderEnabled(it) },
        ).ifEmpty { listOf(LocationManager.GPS_PROVIDER) }

        providers.forEach { provider ->
            runCatching { manager.requestLocationUpdates(provider, UPDATE_INTERVAL_MS, 0f, newListener) }
        }
        listener = newListener

        // 立刻给一次最后已知位置，避免首屏空白
        providers.firstNotNullOfOrNull { provider ->
            runCatching { manager.getLastKnownLocation(provider) }.getOrNull()
        }?.let { last ->
            _fix.value = GeoFix(
                lat = last.latitude,
                lng = last.longitude,
                accuracyM = if (last.hasAccuracy()) last.accuracy else 9999f,
                timestampMs = System.currentTimeMillis(),
            )
        }
    }

    fun stop() {
        listener?.let { locationManager?.removeUpdates(it) }
        listener = null
    }

    private companion object {
        const val UPDATE_INTERVAL_MS = 5_000L
    }
}
