import { labelExpression, type Lang } from '../../i18n'

/**
 * 底圖 POI 標註分級（設計規格 §7）。
 *
 * 依據 OpenMapTiles 官方 POI 重要性分級（`layers/poi/class.sql`），
 * 把標註拆成三個獨立圖層，各有 `class` 白名單 filter：
 *
 * - important：公共服務 / 交通 / 景點 —— 預設顯示
 * - dining   ：餐飲 —— 預設隱藏，使用者可開
 * - shopping ：購物 —— 預設隱藏，使用者可開
 *
 * 這解決了勘察時發現的問題：3D 視角下便利店、餐廳等標註密密麻麻，
 * 蓋掉 3D 建築與用戶自己的打卡點。
 */

/** OpenMapTiles POI 重要性分級（官方 class.sql 的 rank 值）。 */
export const POI_IMPORTANT_CLASSES: readonly string[] = [
  'hospital', // 20
  'railway', // 40
  'bus', // 50
  'attraction', // 70
  'harbor', // 75
  'college', // 80
  'school', // 85
  'stadium', // 90
  'zoo', // 95
  'town_hall', // 100
  'campsite', // 110
  'cemetery', // 115
  'park', // 120
  'library', // 130
  'police', // 135
  'post', // 140
  'golf', // 150
]

/** 餐飲類。 */
export const POI_DINING_CLASSES: readonly string[] = [
  'fast_food',
  'bar',
  'cafe',
  'ice_cream',
  'beer',
  'restaurant',
]

/** 購物類。 */
export const POI_SHOPPING_CLASSES: readonly string[] = [
  'shop',
  'grocery',
  'clothing_store',
  'mall',
]

/** 標註分組。 */
export type LabelGroup = 'important' | 'dining' | 'shopping'

/** 各分組的圖層 id。 */
export const LABEL_GROUP_LAYERS: Record<LabelGroup, string> = {
  important: 'pois-important',
  dining: 'pois-dining',
  shopping: 'pois-shopping',
}

/** 各分組的 class 白名單。 */
export const LABEL_GROUP_CLASSES: Record<LabelGroup, readonly string[]> = {
  important: POI_IMPORTANT_CLASSES,
  dining: POI_DINING_CLASSES,
  shopping: POI_SHOPPING_CLASSES,
}

/** 各分組的最小縮放級別。 */
export const LABEL_GROUP_MINZOOM: Record<LabelGroup, number> = {
  important: 13,
  dining: 14,
  shopping: 14,
}

/** 各分組的預設可見性。 */
export const LABEL_GROUP_DEFAULT_VISIBLE: Record<LabelGroup, boolean> = {
  important: true,
  dining: false,
  shopping: false,
}

/** 產生 MapLibre 的 `in` filter（class 白名單）。 */
export function classFilter(classes: readonly string[]): unknown[] {
  return ['in', ['get', 'class'], ['literal', [...classes]]]
}

/** 產生一個標註分組的 symbol 圖層定義。 */
export function labelGroupLayer(
  group: LabelGroup,
  lang: Lang,
  colors: { label: string; labelHalo: string },
): Record<string, unknown> {
  return {
    id: LABEL_GROUP_LAYERS[group],
    type: 'symbol',
    source: 'basemap',
    'source-layer': 'poi',
    minzoom: LABEL_GROUP_MINZOOM[group],
    filter: classFilter(LABEL_GROUP_CLASSES[group]),
    layout: {
      'text-field': labelExpression(lang),
      'text-font': ['Noto Sans Regular'],
      'text-size': 11,
      'text-offset': [0, 0.9],
      'text-anchor': 'top',
      'text-max-width': 9,
      'text-optional': true,
      // 預設可見性由 useLabelControl 動態控制
      visibility: LABEL_GROUP_DEFAULT_VISIBLE[group] ? 'visible' : 'none',
    },
    paint: {
      'text-color': colors.label,
      'text-halo-color': colors.labelHalo,
      'text-halo-width': 1.2,
    },
  }
}

/** 需隨語言更新 text-field 的標註圖層（places 與三個分組）。 */
export const ALL_LABEL_LAYER_IDS: readonly string[] = [
  'places',
  'mountain-peaks',
  LABEL_GROUP_LAYERS.important,
  LABEL_GROUP_LAYERS.dining,
  LABEL_GROUP_LAYERS.shopping,
]

/** 快速開關的三段循環狀態。 */
export type LabelMode = 'minimal' | 'all' | 'none'

/** 快速開關的循環順序。 */
export const LABEL_MODE_ORDER: readonly LabelMode[] = ['minimal', 'all', 'none']

/** 依模式決定各分組是否顯示。 */
export function labelVisibility(mode: LabelMode): Record<LabelGroup, boolean> {
  if (mode === 'all') return { important: true, dining: true, shopping: true }
  if (mode === 'none') return { important: false, dining: false, shopping: false }
  return { important: true, dining: false, shopping: false }
}

/** 模式循環切換。 */
export function nextLabelMode(mode: LabelMode): LabelMode {
  const idx = LABEL_MODE_ORDER.indexOf(mode)
  return LABEL_MODE_ORDER[(idx + 1) % LABEL_MODE_ORDER.length] as LabelMode
}

/**
 * 3D 視角時是否應淡化次要標註（設計規格 §7.3）。
 *
 * 3D 視角下建築立面是視覺重點，餐飲與購物標註會遮擋。
 * 與現有「3D 建築按 pitch 分級」設計一致。
 */
export function shouldFadeSecondaryLabels(pitch: number, is3d: boolean): boolean {
  return is3d && pitch > 30
}

/**
 * 3D 視角時是否應隱藏底圖 POI 標註（v1.0 效能優化）。
 *
 * ## 問題
 *
 * 3D 俯視下，底圖的 `pois-important` 標註會密集地鋪滿畫面
 * （實測可見上百個英文地名），把 3D 建築與策展地標完全蓋住。
 *
 * ## 處理
 *
 * v1.0 已用**策展地標**（52 個，帶中文名與描述）取代底圖 POI 標註
 * —— 見 `useBasemapPoiUnlockVisibility`。在 3D 視角下底圖標註
 * 尤其沒有價值（使用者看的是天際線，不是店名），因此一律隱藏。
 *
 * 2D 俯視則保留底圖標註（此時它們提供有價值的資訊密度）。
 */
export function shouldHideBasemapLabels(pitch: number, is3d: boolean): boolean {
  return is3d && pitch > 15
}

/**
 * 3D 視角時地名的最小层级（v1.0 效能優化）。
 *
 * ## 問題
 *
 * `places` 層在 2D 下包含 `neighbourhood` / `quarter` / `suburb` 等
 * 細分地名（「深水埗」「官涌」「紅磡」…），在 3D 俯視下密集鋪滿畫面，
 * 把 3D 建築與策展地標完全蓋住（實測可見上百個地名）。
 *
 * ## 處理
 *
 * 3D 視角時只保留較粗的層級（`country` / `region` / `locality` /
 * `macrohood`），讓天際線清楚可見。2D 俯視則維持全部層級。
 */
export function placeClassesForPitch(pitch: number, is3d: boolean): string[] {
  if (is3d && pitch > 15) {
    return ['country', 'region', 'locality', 'macrohood']
  }
  return ['country', 'region', 'locality', 'macrohood', 'neighbourhood', 'suburb', 'quarter']
}
