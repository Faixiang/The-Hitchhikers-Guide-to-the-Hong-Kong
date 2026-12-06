import { useEffect, useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'

/**
 * 官方中文名索引（S10）。
 *
 * 問題：底圖 POI 的中文名覆蓋率不足 —— 實測（中環 4 個 z14 瓦片）：
 *   - 全部 POI：16,650 筆，51% 無中文名
 *   - 其中「會被顯示的」pois-important 類別：3,592 筆，11% 無中文名（395 筆、71 個唯一名稱）
 *
 * 官方開放數據（教育局學校、運輸署巴士站、康文署場地）實測只能補 **0.1%**：
 * 官方與底圖是兩套命名體系（「香港站」vs「Hong Kong Station」），
 * 且官方涵蓋的機構類別與底圖缺口（餐廳/商店/閘口）幾乎不重疊。
 *
 * 因此採用 **LLM 批次翻譯**產生的索引（71 筆涵蓋全部顯示缺口）。
 *
 * 實作：以 MapLibre `match` 表達式在 text-field 中回退查詢。
 * 底圖的 `name` 欄位在無中文時即為英文，故以 `name` 為比對鍵。
 */

/** 索引檔路徑（相對於網站根）。 */
export const NAME_INDEX_URL = './data/official-name-index.json'

/** 索引內容：英文名 → 繁體中文名。 */
export type NameIndex = Record<string, string>

/**
 * 建立 MapLibre 的 `match` 表達式：有官方中文名則用之，否則回退底圖原名。
 *
 * @param index 官方中文名索引
 * @param sourceField 底圖用來比對的欄位（`name` 為英文原名）
 */
export function nameExpression(index: NameIndex, sourceField = 'name'): unknown[] {
  const entries = Object.entries(index)
  if (entries.length === 0) {
    return ['get', sourceField]
  }
  const pairs: unknown[] = []
  for (const [en, zh] of entries) {
    pairs.push(en, zh)
  }
  return [
    'match',
    ['get', sourceField],
    ...pairs,
    ['get', sourceField],
  ]
}

/**
 * 載入索引並套用到地圖的標註層。
 *
 * 索引只有 4 KB，延遲載入以免與首屏資源競爭。
 */
export function useOfficialNames(map: MapLibreMap | null): {
  loaded: boolean
  count: number
} {
  const [loaded, setLoaded] = useState(false)
  const [count, setCount] = useState(0)
  const appliedRef = useRef(false)

  useEffect(() => {
    if (!map) return
    if (appliedRef.current) return

    const apply = (index: NameIndex) => {
      let n = 0

      // POI 層：套用官方中文名索引（英文名 → 中文名）
      //
      // 這三層是「應用策展」的 POI，底圖只有英文名，需靠索引補中文。
      for (const id of ['pois-important', 'pois-dining', 'pois-shopping']) {
        if (!map.getLayer(id)) continue
        map.setLayoutProperty(id, 'text-field', nameExpression(index, 'name') as never)
        n++
      }

      // 地名層（places / mountain-peaks）：**不套用索引**
      //
      // 底圖的 place 層本身就有 `name:zh`（實測覆蓋率 96.5%），
      // 套用「英文名 → 中文名」的 match 索引反而會破壞它：
      // 索引只有 257 筆設施類，覆蓋不到山名地名，導致 83% 的地名回退英文。
      //
      // 這正是「中文介面下地區地點仍顯示英文」的根因之一。
      // 地名層改由 labelExpression() 處理（見 useMapLanguage）。
      for (const id of ['places', 'mountain-peaks']) {
        if (!map.getLayer(id)) continue
        n++
      }

      if (n > 0) {
        appliedRef.current = true
        setCount(Object.keys(index).length)
        setLoaded(true)
      }
      return n > 0
    }

    const load = () => {
      fetch(NAME_INDEX_URL)
        .then((res) => (res.ok ? res.json() : {}))
        .then((json: NameIndex) => {
          if (!apply(json)) {
            setTimeout(() => apply(json), 500)
          }
        })
        .catch(() => {
          // 索引載入失敗不應影響地圖本體；標註回退底圖原名
          setLoaded(true)
        })
    }

    // 延遲載入：等樣式就緒後再用，避免與首屏關鍵資源競爭
    setTimeout(() => load(), 300)
  }, [map])

  return { loaded, count }
}
