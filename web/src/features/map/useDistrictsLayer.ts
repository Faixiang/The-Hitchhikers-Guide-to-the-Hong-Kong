import { useEffect, useRef, useState } from 'react'
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'
import { DISTRICTS_URL } from './districts'

/**
 * 十八區圖層（S8）。
 *
 * 資料來源：民政事務局 DATA.GOV.HK 的區域邊界（已下載為
 * `public/data/hk-districts.json`，214 KB，含中英文名與 DC_CODE）。
 *
 * 顏色在樣式層用 `match` 運算式依 DC_CODE 決定（見 mapStyle.ts），
 * 因此主題切換時只需改 paint，不需重載 GeoJSON。
 */

export const DISTRICTS_SOURCE = 'districts'

/** 載入狀態。 */
export type DistrictsStatus = 'idle' | 'loading' | 'ready' | 'error'

/**
 * 載入十八區邊界並寫入地圖。
 *
 * @param map 地圖實例
 * @param enabled 是否顯示（可由設定開關）
 */
export function useDistrictsLayer(
  map: MapLibreMap | null,
  enabled: boolean,
): { status: DistrictsStatus; error: string | null } {
  const [status, setStatus] = useState<DistrictsStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  /**
   * 載入狀態用 ref 而非 state：
   * React StrictMode 會重複執行 effect，用 state 判斷會讓第二次執行誤以為
   * 「已在載入中」而直接返回，導致資料永遠沒寫入 source。
   */
  const loadingRef = useRef(false)
  const loadedRef = useRef(false)

  useEffect(() => {
    if (!map) return
    if (loadingRef.current || loadedRef.current) return

    loadingRef.current = true
    setStatus('loading')

    const apply = (geojson: unknown) => {
      const src = map.getSource(DISTRICTS_SOURCE) as GeoJSONSource | undefined
      if (!src) return false
      src.setData(geojson as never)
      loadedRef.current = true
      loadingRef.current = false
      setStatus('ready')
      setError(null)
      return true
    }

    fetch(DISTRICTS_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((geojson) => {
        if (!apply(geojson)) {
          // source 尚未就緒，等 load 後再試
          map.once('load', () => {
            apply(geojson)
          })
        }
      })
      .catch((e: unknown) => {
        loadingRef.current = false
        setStatus('error')
        setError(e instanceof Error ? e.message : '無法載入區域邊界')
      })
  }, [map])

  // 顯示 / 隱藏
  useEffect(() => {
    if (!map) return
    const apply = () => {
      const vis = enabled ? 'visible' : 'none'
      for (const id of ['districts-fill', 'districts-line']) {
        if (!map.getLayer(id)) continue
        map.setLayoutProperty(id, 'visibility', vis)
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
  }, [map, enabled, status])

  return { status, error }
}
