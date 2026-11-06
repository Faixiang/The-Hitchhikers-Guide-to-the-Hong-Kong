package hk.wanyou.guide.feature.map

import android.os.Bundle
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import hk.wanyou.guide.core.geo.GeoFix
import hk.wanyou.guide.core.model.PoiPoint
import org.maplibre.android.MapLibre
import org.maplibre.android.camera.CameraPosition
import org.maplibre.android.camera.CameraUpdateFactory
import org.maplibre.android.geometry.LatLng as MapLibreLatLng
import org.maplibre.android.maps.MapLibreMap
import org.maplibre.android.maps.MapView
import org.maplibre.android.maps.Style
import org.maplibre.android.style.layers.CircleLayer
import org.maplibre.android.style.layers.PropertyFactory
import org.maplibre.android.style.layers.RasterLayer
import org.maplibre.android.style.sources.GeoJsonSource
import org.maplibre.android.style.sources.RasterSource
import org.maplibre.android.style.sources.TileSet
import org.maplibre.geojson.Feature
import org.maplibre.geojson.FeatureCollection
import org.maplibre.geojson.Point

private const val HK_CENTER_LAT = 22.3027
private const val HK_CENTER_LNG = 114.1772
private const val START_ZOOM = 11.0

private const val LAYER_UNLIT_SOURCE = "poi-unlit"
private const val LAYER_LIT_SOURCE = "poi-lit"
private const val LAYER_USER_SOURCE = "user-location"

/**
 * 地图页：OSM raster 底图 + POI 图层（未打卡空心灰点 / 已打卡实心金点）+ 用户位置。
 * POI 数据变化时重建 GeoJSON source，不重建整个 MapView。
 */
@Composable
fun GuideMap(
    points: List<PoiPoint>,
    checkedInIds: Set<String>,
    userFix: GeoFix?,
    tileUrlTemplate: String,
    modifier: Modifier = Modifier,
    onPoiClick: (PoiPoint) -> Unit = {},
) {
    val context = LocalContext.current
    val mapView = rememberMapViewWithLifecycle()

    AndroidView(
        modifier = modifier.fillMaxSize(),
        factory = {
            MapLibre.getInstance(context)
            mapView.apply {
                onCreate(Bundle())
                getMapAsync { map ->
                    map.setStyle(buildStyle(tileUrlTemplate)) { style ->
                        renderPois(style, points, checkedInIds)
                        userFix?.let { centerOn(map, it, animate = false) }
                    }
                    map.addOnMapClickListener { latLng ->
                        val hit = findNearestPoi(points, latLng.latitude, latLng.longitude)
                        if (hit != null) {
                            onPoiClick(hit)
                            true
                        } else {
                            false
                        }
                    }
                }
            }
        },
    )

    // 打卡状态变化时刷新图层颜色
    LaunchedEffect(points, checkedInIds) {
        mapView.getMapAsync { map ->
            map.style?.let { style -> renderPois(style, points, checkedInIds) }
        }
    }

    // 位置更新时移动镜头 + 刷新定位圈
    LaunchedEffect(userFix) {
        if (userFix == null) return@LaunchedEffect
        mapView.getMapAsync { map ->
            centerOn(map, userFix, animate = true)
            map.style?.let { style -> renderUserLocation(style, userFix) }
        }
    }

    Box(modifier = modifier.fillMaxSize())
}

private fun buildStyle(tileUrlTemplate: String): Style.Builder {
    val tiles = TileSet("osm-tiles", tileUrlTemplate)
    val rasterSource = RasterSource("osm-raster", tiles, 256)
    val rasterLayer = RasterLayer("osm-raster-layer", "osm-raster")

    val empty = FeatureCollection.fromFeatures(emptyList())
    val unlitSource = GeoJsonSource(LAYER_UNLIT_SOURCE, empty)
    val litSource = GeoJsonSource(LAYER_LIT_SOURCE, empty)
    val userSource = GeoJsonSource(LAYER_USER_SOURCE, empty)

    val unlitLayer = CircleLayer("poi-unlit-layer", LAYER_UNLIT_SOURCE).withProperties(
        PropertyFactory.circleRadius(5f),
        PropertyFactory.circleColor("#9AA0A8"),
        PropertyFactory.circleStrokeWidth(2f),
        PropertyFactory.circleStrokeColor("#FFFFFF"),
        PropertyFactory.circleOpacity(0.9f),
    )
    val litLayer = CircleLayer("poi-lit-layer", LAYER_LIT_SOURCE).withProperties(
        PropertyFactory.circleRadius(7f),
        PropertyFactory.circleColor("#E8A33D"),
        PropertyFactory.circleStrokeWidth(2f),
        PropertyFactory.circleStrokeColor("#FFFFFF"),
    )
    val userLayer = CircleLayer("user-location-layer", LAYER_USER_SOURCE).withProperties(
        PropertyFactory.circleRadius(8f),
        PropertyFactory.circleColor("#2F6F62"),
        PropertyFactory.circleStrokeWidth(3f),
        PropertyFactory.circleStrokeColor("#FFFFFF"),
    )

    return Style.Builder()
        .withSource(rasterSource)
        .withLayer(rasterLayer)
        .withSource(unlitSource)
        .withSource(litSource)
        .withSource(userSource)
        .withLayer(unlitLayer)
        .withLayer(litLayer)
        .withLayer(userLayer)
}

private fun renderPois(style: Style, points: List<PoiPoint>, checkedInIds: Set<String>) {
    val unlit = points.filter { it.enabled && it.id !in checkedInIds }
    val lit = points.filter { it.enabled && it.id in checkedInIds }

    style.getSourceAs<GeoJsonSource>(LAYER_UNLIT_SOURCE)?.setGeoJson(toCollection(unlit))
    style.getSourceAs<GeoJsonSource>(LAYER_LIT_SOURCE)?.setGeoJson(toCollection(lit))
}

private fun renderUserLocation(style: Style, fix: GeoFix) {
    val feature = Feature.fromGeometry(Point.fromLngLat(fix.lng, fix.lat))
    style.getSourceAs<GeoJsonSource>(LAYER_USER_SOURCE)
        ?.setGeoJson(FeatureCollection.fromFeatures(listOf(feature)))
}

private fun toCollection(points: List<PoiPoint>): FeatureCollection =
    FeatureCollection.fromFeatures(
        points.map { poi ->
            Feature.fromGeometry(Point.fromLngLat(poi.lng, poi.lat)).apply {
                addStringProperty("id", poi.id)
                addStringProperty("name", poi.name)
            }
        },
    )

private fun centerOn(map: MapLibreMap, fix: GeoFix, animate: Boolean) {
    val position = CameraPosition.Builder()
        .target(MapLibreLatLng(fix.lat, fix.lng))
        .zoom(if (animate) 15.0 else START_ZOOM)
        .build()
    val update = CameraUpdateFactory.newCameraPosition(position)
    if (animate) map.animateCamera(update) else map.moveCamera(update)
}

/** 点击命中：取 60m 内最近的 POI，避免小屏误触。 */
private fun findNearestPoi(points: List<PoiPoint>, lat: Double, lng: Double): PoiPoint? =
    points
        .asSequence()
        .filter { it.enabled }
        .map { poi ->
            poi to hk.wanyou.guide.core.geo.GeoMath.distanceMeters(
                hk.wanyou.guide.core.geo.LatLng(lat, lng),
                hk.wanyou.guide.core.geo.LatLng(poi.lat, poi.lng),
            )
        }
        .filter { (_, distance) -> distance <= TAP_TOLERANCE_M }
        .minByOrNull { (_, distance) -> distance }
        ?.first

private const val TAP_TOLERANCE_M = 60.0

@Composable
private fun rememberMapViewWithLifecycle(): MapView {
    val context = LocalContext.current
    val mapView = remember { MapView(context) }
    val lifecycleOwner = LocalLifecycleOwner.current

    DisposableEffect(lifecycleOwner, mapView) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_START -> mapView.onStart()
                Lifecycle.Event.ON_RESUME -> mapView.onResume()
                Lifecycle.Event.ON_PAUSE -> mapView.onPause()
                Lifecycle.Event.ON_STOP -> mapView.onStop()
                Lifecycle.Event.ON_DESTROY -> mapView.onDestroy()
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
            mapView.onDestroy()
        }
    }
    return mapView
}
