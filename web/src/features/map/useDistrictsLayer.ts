import { useEffect, useRef, useState } from 'react'
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import { DISTRICTS_URL } from './districts'
import { TRAM_LAYER, registerTramIcon, tramFilter } from './tramStops'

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
/**
 * 模組層級的載入快取。
 *
 * 兩個原因需要快取：
 * 1. **React StrictMode 會 double-invoke effect** —— 若用 instance 級的
 *    「載入中」旗標，第二次執行會直接返回，而第一次的請求已被 cleanup 中止，
 *    導致資料永遠不會寫入 source。
 * 2. 同一頁面可能有多個 hook 實例（切換面板時），不應重複下載。
 *
 * 模組層級的 Promise 快取可同時解決兩者，且天然去重。
 */
let districtsPromise: Promise<unknown> | null = null

function fetchDistricts(): Promise<unknown> {
  if (!districtsPromise) {
    districtsPromise = fetch(DISTRICTS_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .catch((e: unknown) => {
        // 失敗時清除快取，讓下次重試
        districtsPromise = null
        throw e
      })
  }
  return districtsPromise
}

/**
 * 載入十八區邊界並寫入地圖。
 *
 * @param map 地圖實例
 * @param enabled 是否顯示（可由設定開關）
 */
export function useDistrictsLayer(
  map: MapLibreMap | null,
  enabled: boolean,
  lineVisible = true,
): { status: DistrictsStatus; error: string | null } {
  const [status, setStatus] = useState<DistrictsStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const appliedRef = useRef(false)

  useEffect(() => {
    if (!map) return
    if (appliedRef.current) return

    const apply = (geojson: unknown) => {
      const src = map.getSource(DISTRICTS_SOURCE) as GeoJSONSource | undefined
      if (!src) return false
      const districts = geojson as FeatureCollection
      src.setData(districts)
      if (map.getLayer(TRAM_LAYER)) {
        registerTramIcon(map)
        map.setFilter(TRAM_LAYER, tramFilter(districts))
      }
      appliedRef.current = true
      setStatus('ready')
      setError(null)
      return true
    }

    const load = () => {
      fetchDistricts()
        .then((geojson) => {
          if (!apply(geojson)) {
            // source 尚未就緒，稍後重試
            setTimeout(() => {
              apply(geojson)
            }, 500)
          }
        })
        .catch((e: unknown) => {
          setStatus('error')
          setError(e instanceof Error ? e.message : '無法載入區域邊界')
        })
    }

    /**
     * 延遲載入：等一段時間後再下載。
     *
     * 不用 map 的 'load' 事件：動態載入 maplibre 後，風格可能已進入 loaded 狀態，
     * 導致 once('load') 永遠不觸發。改用固定延遲 + 冪等重試。
     */
    const schedule = () => {
      setTimeout(() => {
        load()
      }, 300)
    }

    // 直接排程；冪等性由 appliedRef 與模組層級快取保證
    schedule()
  }, [map])

  // 顯示 / 隱藏
  //
  // v1.0：邊界線必須**常駐顯示**（§2.6「只顯示輪廓」），
  // 因此填色與邊界線分開控制：
  // - 填色受 `enabled`（設定開關）控制
  // - 邊界線受 `lineVisible` 控制，預設 true
  useEffect(() => {
    if (!map) return
    const apply = () => {
      // 填色：跟隨設定開關
      const fillLayer = map.getLayer('districts-fill')
      if (fillLayer) {
        map.setLayoutProperty('districts-fill', 'visibility', enabled ? 'visible' : 'none')
      }
      // 邊界線：常駐
      const lineLayer = map.getLayer('districts-line')
      if (lineLayer) {
        map.setLayoutProperty('districts-line', 'visibility', lineVisible ? 'visible' : 'none')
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
  }, [map, enabled, lineVisible, status])

  return { status, error }
}
