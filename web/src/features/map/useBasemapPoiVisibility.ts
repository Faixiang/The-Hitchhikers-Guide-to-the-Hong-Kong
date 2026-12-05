import { useEffect } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import {
  LABEL_GROUP_LAYERS,
  placeClassesForPitch,
  shouldHideBasemapLabels,
  type LabelGroup,
} from './labelGroups'

/**
 * 底圖 POI 標註的解鎖感知與視角感知（v1.0）。
 *
 * ## 兩道規則
 *
 * 1. **解鎖感知** —— 底圖 POI 標註整組隱藏，改由應用的策展地標
 *    （52 個，帶中文名與描述）代表。見 `useBasemapPoiUnlockVisibility`。
 *
 * 2. **視角感知** —— 3D 視角下底圖標註會密集鋪滿畫面（實測上百個英文地名），
 *    把 3D 建築與策展地標完全蓋住，因此 3D 時一律隱藏。
 *
 * 兩道規則都用 `visibility` 控制，不重建圖層。
 */
export function useBasemapPoiUnlockVisibility(
  map: MapLibreMap | null,
  groups: Record<LabelGroup, boolean>,
  unlockAware: boolean,
  /** 目前俯仰角；3D 視角下用來隱藏底圖標註。 */
  pitch = 0,
  /** 是否為 3D 視角。 */
  is3dView = false,
): void {
  const groupKey = `${groups.important}|${groups.dining}|${groups.shopping}|${unlockAware}|${Math.round(pitch)}|${is3dView}`

  useEffect(() => {
    if (!map) return

    const apply = () => {
      // 3D 視角：底圖 POI 一律隱藏（密集英文標註會蓋住 3D 建築與策展地標）
      const hideFor3d = shouldHideBasemapLabels(pitch, is3dView)

      // 3D 視角：地名只留粗層級，避免上百個細分地名鋪滿畫面
      const placeLayer = map.getLayer('places')
      if (placeLayer) {
        const classes = placeClassesForPitch(pitch, is3dView)
        map.setFilter('places', ['in', ['get', 'class'], ['literal', classes]])
      }

      let n = 0
      for (const group of Object.keys(LABEL_GROUP_LAYERS) as LabelGroup[]) {
        const id = LABEL_GROUP_LAYERS[group]
        if (!map.getLayer(id)) continue
        // unlockAware 時，底圖 POI 由策展地標取代 → 隱藏
        const visible = groups[group] && !unlockAware && !hideFor3d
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
  }, [map, groupKey, groups, unlockAware, pitch, is3dView])
}
