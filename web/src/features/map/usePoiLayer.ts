import { useEffect, useMemo } from 'react'
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'
import { POI_LIT_SOURCE, POI_UNLIT_SOURCE, splitPois, toFeatureCollection } from './poiLayer'
import type { PoiPoint } from '../../core/model/Model'

/**
 * 把 POI 資料寫入地圖的兩個 GeoJSON source。
 *
 * 設計重點：打卡狀態變化時**只更新 source 資料**，不重建圖層、
 * 不重建 Map 實例。這樣打卡瞬間不會閃爍，也不會丟失當前視角。
 *
 * v1.0（§2.6）：POI 只在「已解鎖地區內」或「已解鎖地標範圍內」可見；
 * 不可見的 POI 不寫入 source（而非寫入後靠 filter 隱藏）——
 * 這是因為底圖 POI 標註層（矢量瓦片）無法用資料層過濾。
 */
export function usePoiLayer(
  map: MapLibreMap | null,
  points: readonly PoiPoint[],
  checkedInIds: ReadonlySet<string>,
  visibleIds?: ReadonlySet<string>,
): void {
  // 依 id 排序後再轉 GeoJSON，確保相同輸入產生相同輸出（避免無謂重繪）
  const { lit, unlit } = useMemo(() => {
    const sorted = [...points].sort((a, b) => a.id.localeCompare(b.id))
    const filtered =
      visibleIds === undefined
        ? sorted
        : sorted.filter((p) => visibleIds.has(p.id))
    return splitPois(filtered, checkedInIds)
  }, [points, checkedInIds, visibleIds])

  const litJson = useMemo(() => JSON.stringify(toFeatureCollection(lit)), [lit])
  const unlitJson = useMemo(() => JSON.stringify(toFeatureCollection(unlit)), [unlit])

  useEffect(() => {
    if (!map) return
    // 樣式尚未載入完成時 source 還不存在，等 load 事件後再試
    const apply = () => {
      const litSrc = map.getSource(POI_LIT_SOURCE) as GeoJSONSource | undefined
      const unlitSrc = map.getSource(POI_UNLIT_SOURCE) as GeoJSONSource | undefined
      if (!litSrc || !unlitSrc) return false
      litSrc.setData(JSON.parse(litJson) as never)
      unlitSrc.setData(JSON.parse(unlitJson) as never)
      return true
    }

    if (apply()) return

    // 首次掛載時樣式可能還在載入
    const onLoad = () => {
      apply()
    }
    map.once('load', onLoad)
    map.once('styledata', onLoad)
    return () => {
      map.off('load', onLoad)
      map.off('styledata', onLoad)
    }
  }, [map, litJson, unlitJson])
}
