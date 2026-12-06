import { useEffect } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { districtColor, districtLineColor, DISTRICT_CODES } from './districts'
import type { ThemeName } from '../../design/tokens'

/**
 * 已解鎖地區的填色（v1.0 §2.6）。
 *
 * v0.2：十八區全部上淡色，邊界線依區碼微調 alpha。
 * v1.0：**只有已解鎖的地區上色**；未解鎖地區維持背景色（淡），
 *       但邊界線仍常駐顯示（§2.6「只顯示輪廓」）。
 *
 * 實作：用 MapLibre 的 `case` 運算式依已解鎖集合決定填色，
 *       setPaintProperty 動態更新，不重建樣式。
 */

/** 未解鎖地區的填色（幾乎透明，只留一點底層色）。 */
const UNLOCKED_FILL_FALLBACK = 'transparent'

/**
 * 建立填色運算式：已解鎖 → 該區專屬色；未解鎖 → 透明。
 *
 * ⚠️ MapLibre 的 `case` 至少需要 3 個參數（至少一個 condition 配對）。
 * 因此無論有無已解鎖地區，都必須帶一組「永不命中」的條件 + 預設值。
 */
export function buildDistrictFillExpression(
  theme: ThemeName,
  unlocked: ReadonlySet<string>,
): unknown[] {
  const cases: unknown[] = ['case']
  for (const code of DISTRICT_CODES) {
    if (unlocked.has(code)) {
      cases.push(['==', ['get', 'DC_CODE'], code], districtColor(code, theme))
    }
  }
  // 保底條件（永不命中）—— 滿足 case 至少 3 個參數的要求
  cases.push(['==', ['get', 'DC_CODE'], ''], UNLOCKED_FILL_FALLBACK)
  // 預設（未解鎖或未知區碼）
  cases.push(UNLOCKED_FILL_FALLBACK)
  return cases
}

/**
 * 建立邊界線運算式：已解鎖 → 專屬線色；未解鎖 → 統一的淡線（輪廓常駐）。
 */
/**
 * 建立邊界線運算式。
 *
 * v1.1：十八區**一律使用各自的專屬邊界色**（使用者反饋「給 18 區每個區的
 * 邊界加上屬於自己的顏色，方便區分」）。
 *
 * 已解鎖與未解鎖的區別改由**填色**表達（已解鎖才有專屬填色），
 * 邊界線則一律可見且各區有別 —— 這也符合 §2.6「只顯示輪廓」。
 */
export function buildDistrictLineExpression(
  theme: ThemeName,
  _unlocked: ReadonlySet<string>,
): unknown[] {
  const cases: unknown[] = ['case']
  for (const code of DISTRICT_CODES) {
    cases.push(['==', ['get', 'DC_CODE'], code], districtLineColor(code, theme))
  }
  // 保底條件（永不命中）—— 滿足 case 至少 3 個參數的要求
  cases.push(['==', ['get', 'DC_CODE'], ''], districtLineColor(DISTRICT_CODES[0]!, theme))
  // 未知區碼：淡灰
  cases.push(theme === 'dark' ? 'rgba(240, 238, 233, 0.35)' : 'rgba(90, 90, 84, 0.30)')
  return cases
}

/**
 * 把已解鎖地區的填色套用到地圖。
 *
 * @param map 地圖實例
 * @param unlocked 已解鎖的 DC_CODE 集合
 * @param theme 目前主題
 */
export function useUnlockedDistrictFill(
  map: MapLibreMap | null,
  unlocked: ReadonlySet<string>,
  theme: ThemeName,
): void {
  useEffect(() => {
    if (!map) return

    const apply = () => {
      const fillLayer = map.getLayer('districts-fill')
      const lineLayer = map.getLayer('districts-line')
      if (!fillLayer || !lineLayer) return false

      map.setPaintProperty(
        'districts-fill',
        'fill-color',
        buildDistrictFillExpression(theme, unlocked) as never,
      )
      map.setPaintProperty(
        'districts-line',
        'line-color',
        buildDistrictLineExpression(theme, unlocked) as never,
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
  }, [map, unlocked, theme])
}
