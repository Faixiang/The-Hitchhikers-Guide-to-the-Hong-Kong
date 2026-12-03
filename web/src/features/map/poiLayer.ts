import { CATEGORY_COLORS, PALETTE } from './palette'
import { PoiCategory, type PoiPoint } from '../../core/model/Model'

/**
 * POI 圖層配置（S2）。
 *
 * 視覺語言（對齊 Android 版 GuideMap.kt）：
 * - 未打卡：空心灰點（冷灰描邊）
 * - 已打卡：實心 + 分類色（暖色調）
 *
 * 採雙 source 設計：未打卡與已打卡分開兩個 GeoJSON source，
 * 打卡狀態變化時只需更新對應 source 的資料，不必重建整個圖層。
 */

export const POI_UNLIT_SOURCE = 'poi-unlit'
export const POI_LIT_SOURCE = 'poi-lit'
export const POI_UNLIT_LAYER = 'poi-unlit-layer'
export const POI_LIT_LAYER = 'poi-lit-layer'

/** POI 圓點在參考 zoom 的半徑（像素）。 */
export const POI_RADIUS_UNLIT = 6
export const POI_RADIUS_LIT = 7.5
export const POI_RADIUS_SELECTED = 10

/** 未打卡 POI 的填充色 —— 與 Android 版 `circleColor("#9AA0A8")` 一致。 */
export const UNLIT_FILL = PALETTE.unlitGrey

/** 取分類對應的顏色；未知分類退回灰色。 */
export function categoryColor(category: PoiCategory | string): string {
  return CATEGORY_COLORS[category] ?? UNLIT_FILL
}

/** 依打卡狀態把 POI 分成兩組（保持輸入順序穩定）。 */
export function splitPois(
  points: readonly PoiPoint[],
  checkedInIds: ReadonlySet<string>,
): { lit: PoiPoint[]; unlit: PoiPoint[] } {
  const lit: PoiPoint[] = []
  const unlit: PoiPoint[] = []
  for (const p of points) {
    if (!p.enabled) continue
    if (checkedInIds.has(p.id)) lit.push(p)
    else unlit.push(p)
  }
  return { lit, unlit }
}

/**
 * 把 POI 轉成 GeoJSON FeatureCollection。
 *
 * 每個 feature 攜帶 `id` / `name` / `category`，供點擊命中後取用。
 */
export function toFeatureCollection(points: readonly PoiPoint[]): {
  type: 'FeatureCollection'
  features: Array<{
    type: 'Feature'
    id: string
    properties: { id: string; name: string; category: string }
    geometry: { type: 'Point'; coordinates: [number, number] }
  }>
} {
  return {
    type: 'FeatureCollection',
    features: points.map((p) => ({
      type: 'Feature' as const,
      // 用 POI id 作為 feature id，供 setFeatureState 與查詢使用
      id: p.id,
      properties: { id: p.id, name: p.name, category: p.category },
      geometry: { type: 'Point' as const, coordinates: [p.lng, p.lat] as [number, number] },
    })),
  }
}

/** 未打卡 POI 的圖層定義（空心灰點）。 */
export function unlitLayer(): Record<string, unknown> {
  return {
    id: POI_UNLIT_LAYER,
    type: 'circle',
    source: POI_UNLIT_SOURCE,
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 4, 12, POI_RADIUS_UNLIT, 16, 8],
      'circle-color': '#FFFFFF',
      'circle-opacity': 0.95,
      'circle-stroke-width': 2,
      'circle-stroke-color': UNLIT_FILL,
    },
  }
}

/** 已打卡 POI 的圖層定義（實心 + 分類色）。 */
export function litLayer(): Record<string, unknown> {
  return {
    id: POI_LIT_LAYER,
    type: 'circle',
    source: POI_LIT_SOURCE,
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 5, 12, POI_RADIUS_LIT, 16, 9.5],
      // 顏色取自 feature 的 category 屬性
      'circle-color': ['match', ['get', 'category'], ...categoryColorPairs(), UNLIT_FILL],
      'circle-stroke-width': 2,
      'circle-stroke-color': '#FFFFFF',
    },
  }
}

/** 把分類色表展開成 MapLibre `match` 運算式的參數序列。 */
function categoryColorPairs(): Array<string> {
  const pairs: Array<string> = []
  for (const [category, color] of Object.entries(CATEGORY_COLORS)) {
    pairs.push(category, color)
  }
  return pairs
}

/** POI 名稱標註圖層（放大後才顯示，避免低 zoom 擁擠）。 */
export function poiLabelLayer(): Record<string, unknown> {
  return {
    id: 'poi-labels',
    type: 'symbol',
    source: POI_LIT_SOURCE,
    minzoom: 12,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': 12,
      'text-offset': [0, 1.2],
      'text-anchor': 'top',
      'text-max-width': 8,
      'text-optional': true,
    },
    paint: {
      'text-color': '#3A3A36',
      'text-halo-color': '#FFFFFF',
      'text-halo-width': 1.6,
    },
  }
}

/** 未打卡 POI 的名稱標註。 */
export function poiLabelLayerUnlit(): Record<string, unknown> {
  return {
    id: 'poi-labels-unlit',
    type: 'symbol',
    source: POI_UNLIT_SOURCE,
    minzoom: 12,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': 12,
      'text-offset': [0, 1.2],
      'text-anchor': 'top',
      'text-max-width': 8,
      'text-optional': true,
    },
    paint: {
      'text-color': '#6A6A64',
      'text-halo-color': '#FFFFFF',
      'text-halo-width': 1.6,
    },
  }
}
