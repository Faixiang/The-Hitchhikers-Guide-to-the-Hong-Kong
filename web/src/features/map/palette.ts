/**
 * 配色常數（無依賴，供 mapStyle 與 poiLayer 共用）。
 *
 * 獨立成檔是為了避免 mapStyle ↔ poiLayer 的循環依賴：
 * 兩者都需要色票，但誰也不該依賴誰。
 *
 * 色票沿用 Android 版 core/ui/Theme.kt 與 Components.kt。
 */

/** 全域配色。 */
export const PALETTE = {
  /** 主色：已點亮的暖金。 */
  litGold: '#E8A33D',
  /** 次色：使用者位置（青綠）。 */
  userGreen: '#2F6F62',
  /** 未點亮的 POI：冷灰。 */
  unlitGrey: '#9AA0A8',
  /** 紙張底色。 */
  paperInk: '#FAF7F2',
  /** 深墨底色。 */
  deepInk: '#14161A',
} as const

/** POI 六分類色 —— 與 Android 版 `PoiCategory.color()` 一致。 */
export const CATEGORY_COLORS: Record<string, string> = {
  landmark: '#D08B3E',
  temple: '#C05A5A',
  market: '#8B7BC4',
  food: '#5FA36B',
  view: '#4A8FBF',
  trail: '#7A9A4E',
}
