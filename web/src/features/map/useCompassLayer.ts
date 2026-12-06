import { useEffect } from 'react'
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'
import type { GeoFix } from '../../core/geo/Geo'

/**
 * 指南針小圓盤（v1.1）。
 *
 * 呈現在使用者位置標記旁：一個小圓盤，內含「N」字與指向三角形，
 * 依裝置方位角旋轉。
 *
 * ## 為何用圖層而非 React DOM
 *
 * 圖層能自動跟隨地圖的縮放與位移，不需要手動同步座標；
 * 且在 3D 傾斜視角下會自然貼合地面。
 *
 * ## 座標
 *
 * 與使用者位置同一個 source（`user-location`）——
 * 這樣它會自然跟隨定位更新，且可以用 `symbol-placement: point` 偏移。
 *
 * ## 只顯示、不旋轉地圖
 *
 * 使用者明確要求「僅顯示方位角」—— 改變地圖朝向會與手動拖曳衝突。
 */

/** 指南針圖層 id。 */
export const COMPASS_LAYER = 'compass-layer'

/**
 * 指南針的 GeoJSON feature（點座標沿用使用者位置）。
 */
export function toCompassFeature(
  fix: GeoFix,
  heading: number,
): unknown {
  return {
    type: 'Feature',
    properties: { heading, accuracyM: fix.accuracyM },
    geometry: { type: 'Point', coordinates: [fix.lng, fix.lat] },
  }
}

export interface UseCompassLayerOptions {
  /** 地圖實例。 */
  map: MapLibreMap | null
  /** 定位結果；null 表示未定位。 */
  fix: GeoFix | null
  /** 方位角（0–360）；null 表示未取得，不顯示。 */
  heading: number | null
}

/**
 * 把指南針寫入地圖。
 *
 * 使用**獨立的 source**（`compass`），以免干擾使用者位置圖層的資料格式。
 */
export function useCompassLayer({ map, fix, heading }: UseCompassLayerOptions): void {
  useEffect(() => {
    if (!map) return

    const apply = () => {
      const src = map.getSource('compass') as GeoJSONSource | undefined
      if (!src) return false

      if (fix === null || heading === null) {
        src.setData({ type: 'FeatureCollection', features: [] } as never)
      } else {
        src.setData({
          type: 'FeatureCollection',
          features: [toCompassFeature(fix, heading)],
        } as never)
      }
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
  }, [map, fix, heading])
}
