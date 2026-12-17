import { useEffect, useMemo } from 'react'
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'
import type { GeoFix } from '../../core/geo/Geo'
import type { DistrictCode } from '../../core/model/District'
import { districtColor } from './districts'

/**
 * 定位範圍的區域量染光暈（v1.1）。
 *
 * ## 體驗官的訴求
 *
 * 「定位之後並不會解鎖建築狀態（我的理解：體驗官希望添加根據定位的
 * 位置令一定範圍內的建築轉為該地區的地區色）」
 *
 * ## 技術前提：為何不能用 filter
 *
 * 建築是 **PMTiles 矢量瓦片**（`hk-buildings`），而 MapLibre 的
 * `within` 過濾表達式**只支援 GeoJSON source** —— 無法對瓦片做空間過濾。
 * （v1.0 曾因同一原因放棄「反向遮罩」方案：那會把底圖與道路一起蓋黑。）
 *
 * ## 解決方式
 *
 * 在 3D 建築層**之上**疊一層以定位為中心的圓形填色，
 * 填色為該區的專屬色 —— 視覺效果等同「範圍內的建築被染成地區色」，
 * 且不影響底圖與道路。
 *
 * 半徑取 `max(200, 定位精度)` 公尺；傾斜視角下地面投影會變形，
 * 因此依 pitch 略微放大以維持視覺覆蓋。
 */

/** 光暈 source 與圖層 id。 */
export const DISTRICT_TINT_SOURCE = 'district-tint'
export const DISTRICT_TINT_LAYER = 'district-tint-layer'

/** 光暈的最小半徑（公尺）。 */
export const TINT_MIN_RADIUS_M = 400

/**
 * 產生以定位為中心的圓形 GeoJSON。
 *
 * @param fix 定位結果
 * @param radiusM 半徑（公尺）
 */
export function buildTintCircle(fix: Pick<GeoFix, 'lat' | 'lng'>, radiusM: number) {
  const steps = 32
  const latOffset = radiusM / 111_320
  const lngOffset = radiusM / (111_320 * Math.cos((fix.lat * Math.PI) / 180))

  const ring: number[][] = []
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2
    ring.push([fix.lng + lngOffset * Math.cos(angle), fix.lat + latOffset * Math.sin(angle)])
  }

  ring[steps] = ring[0]!
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'Polygon' as const, coordinates: [ring] },
      },
    ],
  }
}

export interface UseDistrictTintOptions {
  /** 地圖實例。 */
  map: MapLibreMap | null
  /** 定位結果；null 表示未定位。 */
  fix: GeoFix | null
  /** 目前所在的地區；null 表示在境外或未知。 */
  district: DistrictCode | null
  /** 目前俯仰角（用於放大光暈以維持視覺覆蓋）。 */
  pitch?: number
  /** 主題（決定填色亮度）。 */
  theme?: 'light' | 'dark'
}

/**
 * 套用定位範圍的區域色光暈。
 */
export function useDistrictTint({
  map,
  fix,
  district,
  pitch = 0,
  theme = 'light',
}: UseDistrictTintOptions): void {
  const data = useMemo(() => {
    if (fix === null || district === null) {
      return { type: 'FeatureCollection', features: [] }
    }
    // 傾斜視角下地面投影變形，半徑略放大以維持覆蓋
    const radiusM = Math.max(TINT_MIN_RADIUS_M, fix.accuracyM) * (1 + pitch / 90)
    return buildTintCircle(fix, radiusM)
  }, [fix, district, pitch])

  const color = district !== null ? districtColor(district, theme) : null

  useEffect(() => {
    if (!map) return

    const apply = () => {
      const src = map.getSource(DISTRICT_TINT_SOURCE) as GeoJSONSource | undefined
      if (!src) return false
      src.setData(data as never)
      return true
    }

    if (apply()) return

    const onLoad = () => {
      apply()
    }
    map.once('load', onLoad)
    map.once('styledata', onLoad)
    return () => {
      map.off('load', onLoad)
      map.off('styledata', onLoad)
    }
  }, [map, data])

  // 填色隨區域與主題變化
  useEffect(() => {
    if (!map || color === null) return

    const apply = () => {
      const layer = map.getLayer(DISTRICT_TINT_LAYER)
      if (!layer) return false
      map.setPaintProperty(DISTRICT_TINT_LAYER, 'fill-color', color as never)
      map.setPaintProperty(DISTRICT_TINT_LAYER, 'fill-opacity', 0.34)
      return true
    }

    if (apply()) return
    const onLoad = () => {
      apply()
    }
    map.once('load', onLoad)
    map.once('styledata', onLoad)
    return () => {
      map.off('load', onLoad)
      map.off('styledata', onLoad)
    }
  }, [map, color, theme])
}
