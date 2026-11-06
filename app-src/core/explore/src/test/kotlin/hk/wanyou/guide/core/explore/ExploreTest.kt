package hk.wanyou.guide.core.explore

import com.google.common.truth.Truth.assertThat
import hk.wanyou.guide.core.geo.GeoFix
import hk.wanyou.guide.core.model.CheckInMethod
import hk.wanyou.guide.core.model.PoiCategory
import hk.wanyou.guide.core.model.PoiDataset
import hk.wanyou.guide.core.model.PoiPoint
import hk.wanyou.guide.core.model.Region
import org.junit.Test

class ExploreCalculatorTest {

    private val island = Region("hk-island", "港島", 1)
    private val kowloon = Region("kowloon", "九龍", 2)
    private val outlying = Region("outlying", "離島", 3)

    private fun poi(
        id: String,
        regionId: String,
        enabled: Boolean = true,
        lat: Double = 22.29,
        lng: Double = 114.17,
    ) = PoiPoint(
        id = id,
        name = id,
        lat = lat,
        lng = lng,
        regionId = regionId,
        category = PoiCategory.LANDMARK,
        enabled = enabled,
    )

    private fun dataset(points: List<PoiPoint>) = PoiDataset(
        version = 1,
        regions = listOf(island, kowloon, outlying),
        points = points,
    )

    @Test
    fun `empty dataset yields null ratio instead of zero`() {
        val progress = ExploreCalculator.global(dataset(emptyList()), emptySet())
        assertThat(progress.total).isEqualTo(0)
        assertThat(progress.ratio).isNull()
        assertThat(progress.percentLabel).isEqualTo("—")
    }

    @Test
    fun `all checked in yields one hundred percent`() {
        val ds = dataset(listOf(poi("a", "hk-island"), poi("b", "hk-island")))
        val progress = ExploreCalculator.global(ds, setOf("a", "b"))
        assertThat(progress.visited).isEqualTo(2)
        assertThat(progress.total).isEqualTo(2)
        assertThat(progress.ratio).isEqualTo(1.0)
        assertThat(progress.percentLabel).isEqualTo("100%")
    }

    @Test
    fun `partial progress is rounded down in label`() {
        val ds = dataset((1..3).map { poi("p$it", "hk-island") })
        val progress = ExploreCalculator.global(ds, setOf("p1"))
        assertThat(progress.ratio!!).isWithin(1e-9).of(1.0 / 3.0)
        assertThat(progress.percentLabel).isEqualTo("33%")
    }

    @Test
    fun `duplicate check in ids never double count`() {
        val ds = dataset(listOf(poi("a", "hk-island"), poi("b", "hk-island")))
        val progress = ExploreCalculator.global(ds, setOf("a"))
        assertThat(progress.visited).isEqualTo(1)
    }

    @Test
    fun `disabled poi is excluded from denominator`() {
        val ds = dataset(
            listOf(
                poi("a", "hk-island"),
                poi("b", "hk-island", enabled = false),
            ),
        )
        val progress = ExploreCalculator.global(ds, setOf("a"))
        assertThat(progress.total).isEqualTo(1)
        assertThat(progress.visited).isEqualTo(1)
        assertThat(progress.ratio).isEqualTo(1.0)
    }

    @Test
    fun `check in on a disabled poi is not counted so ratio never exceeds one`() {
        val ds = dataset(
            listOf(
                poi("a", "hk-island"),
                poi("b", "hk-island", enabled = false),
            ),
        )
        val progress = ExploreCalculator.global(ds, setOf("a", "b"))
        assertThat(progress.visited).isEqualTo(1)
        assertThat(progress.ratio).isEqualTo(1.0)
    }

    @Test
    fun `per region progress splits by region`() {
        val ds = dataset(
            listOf(
                poi("a", "hk-island"),
                poi("b", "hk-island"),
                poi("c", "kowloon"),
            ),
        )
        val byRegion = ExploreCalculator.byRegion(ds, setOf("a", "c"))
        assertThat(byRegion).hasSize(3)

        val islandProgress = byRegion.first { it.regionId == "hk-island" }
        assertThat(islandProgress.visited).isEqualTo(1)
        assertThat(islandProgress.total).isEqualTo(2)

        val kowloonProgress = byRegion.first { it.regionId == "kowloon" }
        assertThat(kowloonProgress.visited).isEqualTo(1)
        assertThat(kowloonProgress.total).isEqualTo(1)
    }

    @Test
    fun `region without any poi reports null ratio`() {
        val ds = dataset(listOf(poi("a", "hk-island")))
        val outlyingProgress = ExploreCalculator.byRegion(ds, setOf("a"))
            .first { it.regionId == "outlying" }
        assertThat(outlyingProgress.total).isEqualTo(0)
        assertThat(outlyingProgress.ratio).isNull()
        assertThat(outlyingProgress.percentLabel).isEqualTo("—")
    }

    @Test
    fun `regions are ordered by declared order`() {
        val ds = dataset(listOf(poi("a", "kowloon")))
        val ids = ExploreCalculator.byRegion(ds, emptySet()).map { it.regionId }
        assertThat(ids).containsExactly("hk-island", "kowloon", "outlying").inOrder()
    }

    @Test
    fun `all returns global first then regions`() {
        val ds = dataset(listOf(poi("a", "hk-island")))
        val all = ExploreCalculator.all(ds, setOf("a"))
        assertThat(all).hasSize(4)
        assertThat(all.first().regionId).isNull()
        assertThat(all.first().visited).isEqualTo(1)
    }

    @Test
    fun `check in on unknown region poi does not break region aggregation`() {
        val ds = dataset(
            listOf(
                poi("a", "hk-island"),
                poi("ghost", "no-such-region"),
            ),
        )
        val global = ExploreCalculator.global(ds, setOf("a", "ghost"))
        assertThat(global.total).isEqualTo(2)
        assertThat(global.visited).isEqualTo(2)
        val byRegion = ExploreCalculator.byRegion(ds, setOf("a", "ghost"))
        assertThat(byRegion.map { it.visited }).containsExactly(1, 0, 0)
    }
}

class CheckInEngineTest {

    private val engine = CheckInEngine()

    private val clockTower = PoiPoint(
        id = "clock-tower",
        name = "尖沙咀鐘樓",
        lat = 22.2952,
        lng = 114.1694,
        regionId = "kowloon",
        category = PoiCategory.LANDMARK,
        radiusM = 100,
    )

    private fun fix(
        lat: Double = clockTower.lat,
        lng: Double = clockTower.lng,
        accuracy: Float = 10f,
        at: Long = 1_000_000L,
    ) = GeoFix(lat, lng, accuracy, at)

    @Test
    fun `good accuracy inside radius produces auto candidate`() {
        val candidates = engine.candidates(fix(), listOf(clockTower))
        assertThat(candidates).hasSize(1)
        assertThat(candidates.first()).isInstanceOf(CheckInCandidate.Auto::class.java)
    }

    @Test
    fun `weak accuracy inside radius produces manual candidate`() {
        val candidates = engine.candidates(fix(accuracy = 400f), listOf(clockTower))
        assertThat(candidates).hasSize(1)
        val manual = candidates.first() as CheckInCandidate.Manual
        assertThat(manual.reason).isEqualTo(ManualReason.WEAK_ACCURACY)
    }

    @Test
    fun `outside radius produces no candidate`() {
        val candidates = engine.candidates(fix(lat = 22.30, lng = 114.17), listOf(clockTower))
        assertThat(candidates).isEmpty()
    }

    @Test
    fun `disabled poi produces no candidate`() {
        val candidates = engine.candidates(fix(), listOf(clockTower.copy(enabled = false)))
        assertThat(candidates).isEmpty()
    }

    @Test
    fun `cooldown suppresses candidate within ten minutes`() {
        val lastSeen = mapOf(clockTower.id to 1_000_000L)
        val candidates = engine.candidates(
            fix(at = 1_000_000L + 60_000L),
            listOf(clockTower),
            lastSeen,
        )
        assertThat(candidates).isEmpty()
    }

    @Test
    fun `cooldown expires after ten minutes`() {
        val lastSeen = mapOf(clockTower.id to 1_000_000L)
        val candidates = engine.candidates(
            fix(at = 1_000_000L + 11 * 60_000L),
            listOf(clockTower),
            lastSeen,
        )
        assertThat(candidates).hasSize(1)
    }

    @Test
    fun `candidates are sorted by distance`() {
        val near = clockTower.copy(id = "near", lat = 22.2952, lng = 114.1695)
        val far = clockTower.copy(id = "far", lat = 22.2952, lng = 114.1701)
        val candidates = engine.candidates(fix(), listOf(far, near))
        assertThat(candidates.map { it.poi.id }).containsExactly("near", "far").inOrder()
    }

    @Test
    fun `manual check in inside radius is allowed without force`() {
        val decision = engine.manualCheckInAllowed(clockTower, fix(), force = false)
        assertThat(decision).isInstanceOf(ManualDecision.Allowed::class.java)
    }

    @Test
    fun `manual check in outside radius needs long press`() {
        val decision = engine.manualCheckInAllowed(
            clockTower,
            fix(lat = 22.31, lng = 114.18),
            force = false,
        )
        assertThat(decision).isEqualTo(
            ManualDecision.Rejected(ManualRejection.NEEDS_LONG_PRESS),
        )
    }

    @Test
    fun `manual check in outside radius succeeds when forced`() {
        val decision = engine.manualCheckInAllowed(
            clockTower,
            fix(lat = 22.31, lng = 114.18),
            force = true,
        )
        val allowed = decision as ManualDecision.Allowed
        assertThat(allowed.reason).isEqualTo(ManualReason.OUT_OF_RADIUS)
    }

    @Test
    fun `manual check in on disabled poi is rejected`() {
        val decision = engine.manualCheckInAllowed(
            clockTower.copy(enabled = false),
            fix(),
            force = true,
        )
        assertThat(decision).isEqualTo(ManualDecision.Rejected(ManualRejection.DISABLED))
    }
}

class CheckInWriterTest {

    @Test
    fun `first check in creates record with same first and last time`() {
        val poi = PoiPoint(id = "a", name = "A", lat = 22.29, lng = 114.17, regionId = "hk-island", category = PoiCategory.VIEW)
        val fix = GeoFix(22.29, 114.17, 8f, 5_000L)
        val record = CheckInWriter.record(null, poi, fix, CheckInMethod.AUTO)
        assertThat(record.firstAt).isEqualTo(5_000L)
        assertThat(record.lastSeenAt).isEqualTo(5_000L)
        assertThat(record.method).isEqualTo(CheckInMethod.AUTO)
    }

    @Test
    fun `repeat visit keeps first time and advances last seen`() {
        val poi = PoiPoint(id = "a", name = "A", lat = 22.29, lng = 114.17, regionId = "hk-island", category = PoiCategory.VIEW)
        val first = CheckInWriter.record(null, poi, GeoFix(22.29, 114.17, 8f, 5_000L), CheckInMethod.AUTO)
        val second = CheckInWriter.record(first, poi, GeoFix(22.29, 114.17, 9f, 9_000L), CheckInMethod.AUTO)
        assertThat(second.firstAt).isEqualTo(5_000L)
        assertThat(second.lastSeenAt).isEqualTo(9_000L)
    }

    @Test
    fun `manual record upgrades to auto when later truly arrived`() {
        val poi = PoiPoint(id = "a", name = "A", lat = 22.29, lng = 114.17, regionId = "hk-island", category = PoiCategory.VIEW)
        val manual = CheckInWriter.record(null, poi, GeoFix(22.29, 114.17, 400f, 5_000L), CheckInMethod.MANUAL)
        val auto = CheckInWriter.record(manual, poi, GeoFix(22.29, 114.17, 8f, 9_000L), CheckInMethod.AUTO)
        assertThat(auto.method).isEqualTo(CheckInMethod.AUTO)
        assertThat(auto.firstAt).isEqualTo(5_000L)
    }

    @Test
    fun `auto record never downgrades to manual`() {
        val poi = PoiPoint(id = "a", name = "A", lat = 22.29, lng = 114.17, regionId = "hk-island", category = PoiCategory.VIEW)
        val auto = CheckInWriter.record(null, poi, GeoFix(22.29, 114.17, 8f, 5_000L), CheckInMethod.AUTO)
        val manual = CheckInWriter.record(auto, poi, GeoFix(22.29, 114.17, 400f, 9_000L), CheckInMethod.MANUAL)
        assertThat(manual.method).isEqualTo(CheckInMethod.AUTO)
    }
}
