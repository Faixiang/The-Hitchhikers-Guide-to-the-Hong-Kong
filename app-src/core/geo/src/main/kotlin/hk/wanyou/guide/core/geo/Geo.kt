package hk.wanyou.guide.core.geo

import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt

/** WGS84 坐标点。全工程内部统一使用 WGS84，香港坐标不做 GCJ-02 偏移。 */
data class LatLng(val lat: Double, val lng: Double)

/** 一次定位结果。 */
data class GeoFix(
    val lat: Double,
    val lng: Double,
    val accuracyM: Float,
    val timestampMs: Long,
) {
    val position: LatLng get() = LatLng(lat, lng)
}

object GeoMath {
    /** 地球平均半径（米），IUGG 推荐值。 */
    const val EARTH_RADIUS_M: Double = 6371008.8

    /**
     * Haversine 距离（米）。用于判断是否进入 POI 半径。
     * 香港尺度（< 50km）下误差可忽略。
     */
    fun distanceMeters(a: LatLng, b: LatLng): Double {
        val lat1 = Math.toRadians(a.lat)
        val lat2 = Math.toRadians(b.lat)
        val dLat = lat2 - lat1
        val dLng = Math.toRadians(b.lng - a.lng)
        val h = sin(dLat / 2) * sin(dLat / 2) + cos(lat1) * cos(lat2) * sin(dLng / 2) * sin(dLng / 2)
        return 2 * EARTH_RADIUS_M * asin(min(1.0, sqrt(h)))
    }

    /** 是否在半径内（含边界：距离恰等于半径算命中）。 */
    fun isWithinRadius(a: LatLng, b: LatLng, radiusM: Int): Boolean =
        distanceMeters(a, b) <= radiusM.toDouble()

    /**
     * 香港坐标不做 GCJ-02 偏移。
     * 这里保留一个显式判断，供将来扩展到内地城市时使用；香港一律返回原坐标。
     */
    fun toDisplayCoordinate(point: LatLng): LatLng = point

    /** 生成 `geo:` URI，供系统地图 App 打开。WGS84 原样输出。 */
    fun geoUri(point: LatLng, label: String? = null): String {
        val base = "geo:${format(point.lat)},${format(point.lng)}"
        val q = label?.takeIf { it.isNotBlank() }?.let { "?q=${encode(it)}" }
        return if (q == null) base else base + q
    }

    private fun format(v: Double): String = String.format(java.util.Locale.US, "%.6f", v)

    private fun encode(s: String): String =
        java.net.URLEncoder.encode(s, "UTF-8").replace("+", "%20")
}
