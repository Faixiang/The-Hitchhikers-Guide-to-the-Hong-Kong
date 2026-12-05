import { useEffect, useMemo } from 'react'
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'
import type { Landmark } from '../../core/model/District'

/**
 * 地標圖層（v1.0 §2.3）。
 *
 * 地標是「地區的鑰匙」，在視覺上需要獨立於一般 POI：
 * - 已解鎖的地標：實心圓點 + 名稱
 * - 未解鎖的地標：隱藏（§2.6「未解鎖 POI 全部隱藏」）
 *
 * 資料來源為 GeoJSON source（由應用自身提供），因此可精確控制可見性。
 */

/** 地標的 source id。 */
export const LANDMARK_SOURCE = 'landmarks'
/** 地標的圓點圖層 id。 */
export const LANDMARK_LAYER = 'landmark-layer'
/** 地標的名稱標註圖層 id。 */
export const LANDMARK_LABEL_LAYER = 'landmark-labels'

/** 轉為 GeoJSON FeatureCollection。 */
export function landmarksToGeoJSON(landmarks: readonly Landmark[]): unknown {
  return {
    type: 'FeatureCollection',
    features: landmarks.map((lm) => ({
      type: 'Feature',
      properties: {
        id: lm.id,
        name: lm.name,
        nameEn: lm.nameEn ?? '',
        category: lm.category,
        grant: lm.grant,
      },
      geometry: { type: 'Point', coordinates: [lm.lng, lm.lat] },
    })),
  }
}

/**
 * 把地標寫入地圖 source。
 *
 * 只更新 source 資料，不重建圖層 —— 解鎖瞬間不會閃爍。
 *
 * @param map 地圖實例
 * @param landmarks 可見的地標（已解鎖的）
 */
export function useLandmarkLayer(
  map: MapLibreMap | null,
  landmarks: readonly Landmark[],
): void {
  const json = useMemo(() => JSON.stringify(landmarksToGeoJSON(landmarks)), [landmarks])

  useEffect(() => {
    if (!map) return

    const apply = () => {
      const src = map.getSource(LANDMARK_SOURCE) as GeoJSONSource | undefined
      if (!src) return false
      src.setData(JSON.parse(json) as never)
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
  }, [map, json])
}
