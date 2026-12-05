import { useEffect } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { LABEL_GROUP_LAYERS, type LabelGroup } from './labelGroups'

/**
 * 底圖 POI 標註的解鎖感知（v1.0 §2.6）。
 *
 * ## 問題
 *
 * 底圖 POI（`pois-important` / `pois-dining` / `pois-shopping`）是
 * **矢量瓦片 source**，MapLibre 的 `within` 過濾只支援 GeoJSON source，
 * 無法對瓦片做空間過濾 —— 因此無法逐個 POI 判斷「是否在已解鎖地區內」。
 *
 * ## 處理方式
 *
 * 底圖 POI 標註**整組隱藏**，改由應用自身的策展地標（52 個）代表。
 * 這符合 §2.6「POI 全部隱藏」的意圖：
 * 未解鎖時地圖只保留底圖、道路、建築與地區輪廓；
 * 解鎖後顯示該區的策展地標。
 *
 * 若使用者開啟了標註開關（labelMode），則尊重該開關 —— 那是明確的
 * 「我想看底圖標註」的意願，不因解鎖狀態而強制隱藏。
 */
export function useBasemapPoiUnlockVisibility(
  map: MapLibreMap | null,
  groups: Record<LabelGroup, boolean>,
  unlockAware: boolean,
): void {
  const groupKey = `${groups.important}|${groups.dining}|${groups.shopping}|${unlockAware}`

  useEffect(() => {
    if (!map) return

    const apply = () => {
      let n = 0
      for (const group of Object.keys(LABEL_GROUP_LAYERS) as LabelGroup[]) {
        const id = LABEL_GROUP_LAYERS[group]
        if (!map.getLayer(id)) continue
        // unlockAware 時，底圖 POI 由策展地標取代 → 隱藏
        const visible = groups[group] && !unlockAware
        map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none')
        n += 1
      }
      return n > 0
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
  }, [map, groupKey, groups, unlockAware])
}
