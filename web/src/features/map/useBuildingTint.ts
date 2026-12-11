import { useEffect } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { buildingColorExpression } from './buildingTint'
import type { ThemeName } from '../../design/tokens'

/**
 * 套用 3D 建築的分層配色。
 *
 * ## 為什麼需要獨立 hook
 *
 * `PAINT_UPDATES`（design/mapPaint.ts）是「圖層 → 屬性 → 顏色函式」的靜態對照表，
 * 只能處理**單一色值**。建築分層配色是 `match` 表達式（依 `BuildingBlockType`
 * 分派），無法塞進那張表。
 *
 * 因此單獨一個 hook 處理，主題切換時重新套用。
 */
export function useBuildingTint(map: MapLibreMap | null, theme: ThemeName): void {
  useEffect(() => {
    if (!map) return

    const apply = () => {
      const layer = map.getLayer('buildings-3d')
      if (!layer) return false
      map.setPaintProperty(
        'buildings-3d',
        'fill-extrusion-color',
        buildingColorExpression(theme) as never,
      )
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
  }, [map, theme])
}
