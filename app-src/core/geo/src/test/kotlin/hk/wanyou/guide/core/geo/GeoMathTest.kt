package hk.wanyou.guide.core.geo

import com.google.common.truth.Truth.assertThat
import org.junit.Test

class GeoMathTest {

    @Test
    fun `distance between identical points is zero`() {
        val p = LatLng(22.2952, 114.1694)
        assertThat(GeoMath.distanceMeters(p, p)).isEqualTo(0.0)
    }

    @Test
    fun `distance between clock tower and avenue of stars is roughly 500m`() {
        // 尖沙咀鐘樓 -> 星光大道，实际约 500m 量级
        val a = LatLng(22.2952, 114.1694)
        val b = LatLng(22.2930, 114.1740)
        val d = GeoMath.distanceMeters(a, b)
        assertThat(d).isGreaterThan(400.0)
        assertThat(d).isLessThan(600.0)
    }

    @Test
    fun `distance across harbour is roughly 3km`() {
        // 尖沙咀 -> 中環，維港寬度約 3km
        val tst = LatLng(22.2952, 114.1694)
        val central = LatLng(22.2839, 114.1554)
        val d = GeoMath.distanceMeters(tst, central)
        assertThat(d).isGreaterThan(1500.0)
        assertThat(d).isLessThan(4000.0)
    }

    @Test
    fun `radius boundary is inclusive`() {
        val a = LatLng(22.2952, 114.1694)
        val b = LatLng(22.2952, 114.1704) // 约 103m 东移
        val d = GeoMath.distanceMeters(a, b)
        val radius = kotlin.math.ceil(d).toInt()
        assertThat(GeoMath.isWithinRadius(a, b, radius)).isTrue()
        assertThat(GeoMath.isWithinRadius(a, b, radius - 1)).isFalse()
    }

    @Test
    fun `zero radius only matches identical coordinate`() {
        val a = LatLng(22.2952, 114.1694)
        val b = LatLng(22.2952, 114.1695)
        assertThat(GeoMath.isWithinRadius(a, a, 0)).isTrue()
        assertThat(GeoMath.isWithinRadius(a, b, 0)).isFalse()
    }

    @Test
    fun `hong kong coordinates are never offset`() {
        val p = LatLng(22.2952, 114.1694)
        assertThat(GeoMath.toDisplayCoordinate(p)).isEqualTo(p)
    }

    @Test
    fun `geo uri keeps wgs84 precision`() {
        assertThat(GeoMath.geoUri(LatLng(22.2952, 114.1694)))
            .isEqualTo("geo:22.295200,114.169400")
    }

    @Test
    fun `geo uri encodes label`() {
        val uri = GeoMath.geoUri(LatLng(22.2952, 114.1694), "尖沙咀鐘樓")
        assertThat(uri).startsWith("geo:22.295200,114.169400?q=")
        assertThat(uri).doesNotContain("+")
    }
}
