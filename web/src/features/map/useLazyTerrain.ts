import { useEffect } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'

export const TERRAIN_PITCH_THRESHOLD = 1

/** GuideMap 在 load 後交出實例。宣告 raster-dem source 不會請求瓦片，setTerrain 才會。 */
export function bindLazyTerrain(map: MapLibreMap, enabled: boolean): () => void {
  const disable = () => {
    if (map.getTerrain()?.source === 'terrain') map.setTerrain(null)
  }
  if (!enabled) {
    disable()
    return () => {}
  }

  // 切換設定時鏡頭可能早已傾斜，不一定還會有下一次移動。
  const activate = () => {
    if (map.getPitch() <= TERRAIN_PITCH_THRESHOLD || !map.getSource('terrain')) return
    map.off('pitch', activate)
    if (!map.getTerrain()) map.setTerrain({ source: 'terrain' })
  }
  map.on('pitch', activate)
  activate()
  let removed = false
  const onRemove = () => { removed = true }
  map.on('remove', onRemove)
  return () => {
    if (removed) return
    map.off('pitch', activate)
    map.off('remove', onRemove)
    disable()
  }
}

export function useLazyTerrain({ map, enabled }: { map: MapLibreMap | null; enabled: boolean }) {
  useEffect(() => {
    if (map) return bindLazyTerrain(map, enabled)
  }, [map, enabled])
}
