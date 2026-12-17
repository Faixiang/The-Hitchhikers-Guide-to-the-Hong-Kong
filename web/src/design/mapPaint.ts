import { CARTOGRAPHY, type ThemeName } from './tokens'

/**
 * 地圖圖層的 paint 對照表 —— 主題切換只改 paint，不重建樣式。
 *
 * 為什麼不重建樣式：setStyle 會丟失 POI source 資料、使用者位置、
 * 3D 開關狀態，且會閃爍。改 paint 則無這些副作用。
 */

/** 地圖主題色（與 tokens 分開，因為地圖需要不透明的具體色值）。 */
export interface MapThemeColors {
  background: string
  landcover: string
  landuse: string
  park: string
  vegetation: string
  transit: string
  water: string
  waterway: string
  roadCasing: string
  road: string
  building: string
  buildingOutline: string
  building3d: string
  label: string
  labelHalo: string
  /** 未打卡 POI 的描邊色（空心灰點）。 */
  unlitStroke: string
  /** 未打卡 POI 的填色（空心效果）。 */
  unlitFill: string
  /** 已解鎖地標的圓點色（呼應 accentLit）。 */
  accentLit: string
}

export const MAP_THEMES: Record<ThemeName, MapThemeColors> = {
  light: {
    background: '#F2EFE8',
    landcover: '#F0EDE4',
    landuse: '#EAE7DC',
    park: CARTOGRAPHY.light.park,
    vegetation: CARTOGRAPHY.light.vegetation,
    transit: CARTOGRAPHY.light.transit,
    water: '#A8CBDE',
    waterway: '#A8CBDE',
    roadCasing: CARTOGRAPHY.light.casing,
    road: CARTOGRAPHY.light.road,
    building: '#E4E0D5',
    buildingOutline: '#D5D0C2',
    building3d: '#DCD6C8',
    label: '#4A4A46',
    labelHalo: '#FFFFFF',
    unlitStroke: '#9AA0A8',
    unlitFill: '#FFFFFF',
    accentLit: '#E8A33D',
  },
  dark: {
    background: '#0E1014',
    landcover: '#15181D',
    landuse: '#171B21',
    park: CARTOGRAPHY.dark.park,
    vegetation: CARTOGRAPHY.dark.vegetation,
    transit: CARTOGRAPHY.dark.transit,
    water: '#16242E',
    waterway: '#16242E',
    roadCasing: CARTOGRAPHY.dark.casing,
    road: CARTOGRAPHY.dark.road,
    building: '#1E2229',
    buildingOutline: '#191D23',
    building3d: '#262B33',
    label: '#C8C8C2',
    labelHalo: '#0E1014',
    unlitStroke: '#7A8088',
    unlitFill: '#1A1D22',
    accentLit: '#F0B254',
  },
}

/** 單一 paint 屬性更新。 */
export interface PaintUpdate {
  layerId: string
  property: string
  /** 依主題取得色值。 */
  color: (c: MapThemeColors) => string
}

/**
 * 所有需要隨主題更新的 paint 屬性。
 *
 * 圖層 id 必須與 mapStyle.ts 的定義一致；
 * mapPaint.test.ts 會驗證兩者無遺漏。
 */
export const PAINT_UPDATES: readonly PaintUpdate[] = [
  { layerId: 'background', property: 'background-color', color: (c) => c.background },
  { layerId: 'landcover', property: 'fill-color', color: (c) => c.landcover },
  { layerId: 'landuse', property: 'fill-color', color: (c) => c.landuse },
  { layerId: 'park', property: 'fill-color', color: (c) => c.park },
  { layerId: 'vegetation', property: 'fill-color', color: c => c.vegetation },
  { layerId: 'footways', property: 'line-color', color: c => c.road },
  { layerId: 'guide-markers', property: 'circle-color', color: c => c.transit },
  { layerId: 'guide-markers', property: 'circle-stroke-color', color: c => c.labelHalo },
  { layerId: 'guide-names', property: 'text-color', color: c => c.label },
  { layerId: 'guide-names', property: 'text-halo-color', color: c => c.labelHalo },
  { layerId: 'mtr-stations', property: 'text-color', color: c => c.transit },
  { layerId: 'mtr-stations', property: 'text-halo-color', color: c => c.labelHalo },
  { layerId: 'water', property: 'fill-color', color: (c) => c.water },
  { layerId: 'waterway', property: 'line-color', color: (c) => c.waterway },
  { layerId: 'roads-casing', property: 'line-color', color: (c) => c.roadCasing },
  { layerId: 'roads', property: 'line-color', color: (c) => c.road },
  { layerId: 'buildings-flat', property: 'fill-color', color: (c) => c.building },
  { layerId: 'buildings-flat', property: 'fill-outline-color', color: (c) => c.buildingOutline },
  { layerId: 'buildings-3d', property: 'fill-extrusion-color', color: (c) => c.building3d },
  { layerId: 'places', property: 'text-color', color: (c) => c.label },
  { layerId: 'places', property: 'text-halo-color', color: (c) => c.labelHalo },
  { layerId: 'mountain-peaks', property: 'text-color', color: (c) => c.label },
  { layerId: 'mountain-peaks', property: 'text-halo-color', color: (c) => c.labelHalo },
  { layerId: 'pois-important', property: 'text-color', color: (c) => c.label },
  { layerId: 'pois-important', property: 'text-halo-color', color: (c) => c.labelHalo },
  { layerId: 'pois-dining', property: 'text-color', color: (c) => c.label },
  { layerId: 'pois-dining', property: 'text-halo-color', color: (c) => c.labelHalo },
  { layerId: 'pois-shopping', property: 'text-color', color: (c) => c.label },
  { layerId: 'pois-shopping', property: 'text-halo-color', color: (c) => c.labelHalo },
  { layerId: 'poi-unlit-layer', property: 'circle-color', color: (c) => c.unlitFill },
  { layerId: 'poi-unlit-layer', property: 'circle-stroke-color', color: (c) => c.unlitStroke },
  { layerId: 'poi-lit-layer', property: 'circle-stroke-color', color: (c) => c.labelHalo },
  { layerId: 'poi-labels', property: 'text-color', color: (c) => c.label },
  { layerId: 'poi-labels', property: 'text-halo-color', color: (c) => c.labelHalo },
  { layerId: 'poi-labels-unlit', property: 'text-color', color: (c) => c.label },
  { layerId: 'poi-labels-unlit', property: 'text-halo-color', color: (c) => c.labelHalo },
  { layerId: 'landmark-layer', property: 'circle-color', color: (c) => c.accentLit },
  { layerId: 'landmark-layer', property: 'circle-stroke-color', color: (c) => c.labelHalo },
]

/** 需隨主題調整可見度的圖層（未打卡點在深色底需不同處理）。 */
export const PAINT_UPDATE_LAYER_IDS: readonly string[] = [
  ...new Set(PAINT_UPDATES.map((u) => u.layerId)),
]

/**
 * 把主題套用到地圖。
 *
 * 逐層呼叫 setPaintProperty；圖層不存在時靜默跳過
 * （樣式可能尚未載入完成，或該圖層被停用）。
 */
export function applyMapTheme(
  map: {
    getLayer(id: string): unknown
    setPaintProperty(id: string, prop: string, value: unknown): void
  },
  theme: ThemeName,
): number {
  const colors = MAP_THEMES[theme]
  let applied = 0
  for (const u of PAINT_UPDATES) {
    if (!map.getLayer(u.layerId)) continue
    map.setPaintProperty(u.layerId, u.property, u.color(colors))
    applied += 1
  }
  return applied
}
