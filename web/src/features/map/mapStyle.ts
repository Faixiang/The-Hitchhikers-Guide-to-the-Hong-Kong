/**
 * 地圖樣式與圖層配置（純資料，無 DOM 依賴，可單獨測試）。
 *
 * 設計原則：
 * 1. 底圖用 OpenFreeMap（OpenMapTiles 圖層命名）。
 * 2. 3D 建築不依賴底圖的 `building` 圖層（那層無高度資料），
 *    而是另接 `hk-buildings` PMTiles（地政總署 CSDI，含真實高度）。
 * 3. POI 圖層（S2）分未打卡 / 已打卡兩個 GeoJSON source，
 *    打卡狀態變化時只更新資料、不重建圖層。
 * 4. 底圖 POI 標註分三組（設計規格 §7）：important / dining / shopping。
 * 5. 配色來自 `design/mapPaint` 的 MAP_THEMES；主題切換只改 paint，
 *    不重建樣式（見 `design/mapPaint.ts`）。
 */
import { MAP_THEMES, type MapThemeColors } from '../../design/mapPaint'
import type { ThemeName } from '../../design/tokens'
import { labelExpression, type Lang } from '../../i18n'
import {
  POI_LIT_SOURCE,
  POI_UNLIT_SOURCE,
  litLayer,
  poiLabelLayer,
  poiLabelLayerUnlit,
  unlitLayer,
} from './poiLayer'
import { mtrLabel } from './useBasemapPoiVisibility'
import { TRAM_ICON, TRAM_LAYER, tramFilter } from './tramStops'
import { GUIDE_SOURCE, GUIDE_LAYER, GUIDE_NAMES, HINT_LAYER, LANDMARK_LABEL_LAYER, LANDMARK_LAYER, LANDMARK_SOURCE } from './useLandmarkLayer'
import { labelGroupLayer } from './labelGroups'
import { buildingFilter, type BuildingFilterMode } from './buildingFilter'
import {
  DISTRICT_CODES,
  districtColor,
  districtLineColor,
} from './districts'
import {
  USER_SOURCE,
  userAccuracyLayer,
  userLayer,
  userSource,
} from './userLayer'
import { COMPASS_LAYER } from './useCompassLayer'
import { DISTRICT_TINT_LAYER, DISTRICT_TINT_SOURCE } from './useDistrictTint'
import { buildingColorExpression } from './buildingTint'
import { buildingHeightPaint } from './buildingHeight'
import { TERRARIUM_URL } from './terrainTiles'

/** 香港中心點（參考 Android 版 GuideMap 的 HK_CENTER_*）。 */
export const HK_CENTER: [number, number] = [114.1772, 22.3027]

/** 初始縮放級別。 */
export const START_ZOOM = 11

/**
 * 預設視角（v1.2）。
 *
 * 「回到香港」按鈕用它把地圖調回預設狀態。
 *
 * pitch = 0（2D 俯視）、bearing = 0（正北）——
 * 完整回到「剛打開網頁時看到的那個畫面」。
 */
export const DEFAULT_VIEW = {
  center: HK_CENTER,
  zoom: START_ZOOM,
  pitch: 0,
  bearing: 0,
} as const

/** 「回到香港」的動畫時長（毫秒）。 */
export const RECENTER_DURATION_MS = 900

/**
 * 地圖範圍鎖定（v1.1）。
 *
 * ## 縮放上下限
 *
 * - 上限 z14：底圖（OpenFreeMap planet）實際只到 z14，超過會請求不存在的瓦片。
 * - 下限 z2：ASCII 地球溶解動畫的起點（世界視角）。
 *
 * ## 軟邊界
 *
 * `maxBounds` 是**軟邊界** —— 拖出範圍時地圖會自動拉回，
 * 而不是硬彈回去。因此邊界要比香港實際範圍略寬，
 * 否則使用者會覺得「地圖卡住」。
 *
 * 範圍取香港陸地界線的外接矩形再放大：
 * 陸地 lng[113.817, 114.502] lat[22.137, 22.568]
 * → 加上 0.15° 的緩衝 → lng[113.67, 114.65] lat[21.99, 22.72]
 */
export const MIN_ZOOM = 2

/**
 * 最大縮放級別。
 *
 * v1.2：原設為 14（底圖的實際上限），但使用者反饋「想看地圖細節卻被鎖住」。
 *
 * 實測 PMTiles（hk-buildings）實際支援 **z13–z16**，
 * 而 3D 建築正是要看細節的地方 —— 鎖在 z14 等於看不到建築細節。
 *
 * 底圖（OpenFreeMap planet）只到 z14，超過時 MapLibre 會放大 z14 瓦片
 * 而不會請求不存在的層級（實測確認，無 404）。
 */
export const MAX_ZOOM = 16

/** 地圖的軟邊界（[西南角, 東北角]）。 */
export const HK_MAX_BOUNDS: [[number, number], [number, number]] = [
  [113.67, 21.99],
  [114.65, 22.72],
]

/** 3D 俯仰視角的預設角度。 */
export const DEFAULT_PITCH = 55

/** 建築拉伸啟用的最小縮放級別。低於此級不渲染，避免低端裝置卡頓。 */
export const EXTRUSION_MIN_ZOOM = 13

/** 建築拉伸啟用的最小俯仰角度。低於此角度視覺收益低，徒增耗電。 */
export const EXTRUSION_MIN_PITCH = 30

/** 斜視的遠景不可低於建築來源的最小層級；未進入建築縮放範圍時不強求精細瓦片。 */
export function buildingTileZoom(centerZoom: number, desired: number): number {
  return centerZoom >= EXTRUSION_MIN_ZOOM ? Math.max(EXTRUSION_MIN_ZOOM, desired) : desired
}

/** 點擊命中的最大距離（米）。與 Android 版 TAP_TOLERANCE_M 一致。 */
export const TAP_TOLERANCE_M = 60

// 色票（PALETTE / CATEGORY_COLORS）定義於 palette.ts，此處轉出以維持既有呼叫端。
export { PALETTE, CATEGORY_COLORS } from './palette'

/**
 * 資料來源設定。
 *
 * 全部為免費、可署名來源；不含任何需要 API key 的商業服務。
 *
 * 底圖選型說明：
 * - OpenFreeMap：免 key、無請求限制、無註冊，資料源為 OSM（ODbL）。
 *   maxzoom = 14，適合城市尺度瀏覽與路網閱讀。
 * - Protomaps daily build 雖更完整，但單檔 130 GiB 且官方明言
 *   「hotlinking is discouraged」，不適合純前端直連，故不採用。
 */
export interface MapSources {
  /** 底圖 TileJSON（向量）。 */
  basemap: string
  /** 香港建築 3D PMTiles（含真實高度，地政總署 CSDI 資料）。 */
  buildings: string
  /** 地形 DEM 瓦片（Terrarium 格式）。 */
  terrain: string
  /** 底圖最大縮放級別。 */
  basemapMaxZoom: number
}

/**
 * 預設資料來源 —— 全部公開可取，無需 key。
 *
 * buildings 走 HuggingFace 的 `resolve` 直鏈：該路徑回應帶
 * `access-control-allow-origin: *`，而 `/buckets/...` 路徑會 302 到
 * Xet CDN 後丟失 CORS 標頭，瀏覽器會直接攔截。
 *
 * terrain 說明：
 * - Mapterhorn 僅覆蓋到 z12（z13+ 回 404），只適合全域低 zoom 檢視。
 * - AWS elevation-tiles（Nextzen 公開 Terrarium 資料集）覆蓋到 z15，
 *   適合城市尺度。
 * - 兩者皆為 30m 全球資料；香港官方 5m DTM（地政總署）需離線切片，
 *   屬後續構建階段（見 agent-project/PLAN-S0-測試基線.md §6.1）。
 */
export const DEFAULT_SOURCES: MapSources = {
  basemap: 'https://tiles.openfreemap.org/planet',
  buildings:
    'https://huggingface.co/buckets/milleleaf/hk-buildings/resolve/buildings.pmtiles?download=true',
  terrain: TERRARIUM_URL,
  basemapMaxZoom: 14,
}

/** 署名文字 —— 必須顯示，不可隱藏（OSM ODbL + 政府資料條款）。 */
export const ATTRIBUTION = [
  '© OpenStreetMap 貢獻者',
  '資料來源：香港特區政府地政總署',
  '地形：Nextzen Elevation Tiles',
] as const

/** 底圖基礎層 —— OpenFreeMap 用 OpenMapTiles 圖層命名。 */
export const BASEMAP_LAYERS = {
  landcover: 'landcover',
  landuse: 'landuse',
  water: 'water',
  road: 'transportation',
  roadMajor: 'transportation',
  building: 'building',
  place: 'place',
  poi: 'poi',
  park: 'park',
  boundary: 'boundary',
  mountainPeak: 'mountain_peak',
  waterName: 'water_name',
  waterway: 'waterway',
} as const

/** hk-buildings 的圖層名。 */
export const BUILDINGS_LAYER = 'buildings'

/**
 * 展開十八區的填色對照表（MapLibre `match` 運算式參數）。
 */
function districtColorPairs(theme: ThemeName): Array<string> {
  const pairs: Array<string> = []
  for (const code of DISTRICT_CODES) {
    pairs.push(code, districtColor(code, theme))
  }
  return pairs
}

/**
 * 展開十八區的邊界線對照表。
 */
function districtLinePairs(theme: ThemeName): Array<string> {
  const pairs: Array<string> = []
  for (const code of DISTRICT_CODES) {
    pairs.push(code, districtLineColor(code, theme))
  }
  return pairs
}

/**
 * 建立 MapLibre style 物件。
 *
 * @param sources 資料來源設定
 * @param terrain 是否載入地形（可依效能需求關閉）
 * @param theme 主題（決定配色）；切換主題時用 applyMapTheme 改 paint，不重建
 * @param lang 顯示語言（決定標註 text-field）；切換時用 setLayoutProperty
 */
export function buildStyle(
  sources: MapSources = DEFAULT_SOURCES,
  terrain = true,
  theme: ThemeName = 'light',
  lang: Lang = 'zh-Hant',
  buildingFilterMode: BuildingFilterMode = 'hide-village',
  englishLabels = false,
): Record<string, unknown> {
  const c: MapThemeColors = MAP_THEMES[theme]
  const labelField = labelExpression(lang, englishLabels)
  const village = buildingFilter(buildingFilterMode)

  const roadFilter = ['in', ['coalesce', ['get', 'class'], ''],
    ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'residential', 'unclassified']]]
  const guideFilter = ['==', ['coalesce', ['get', 'kind'], ''], 'guide']
  const pointFilter = ['in', ['coalesce', ['get', 'kind'], ''], ['literal', ['station', 'attraction']]]
  const style: Record<string, unknown> = {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      basemap: {
        type: 'vector',
        url: sources.basemap,
        attribution: ATTRIBUTION.join(' · '),
      },
      buildings: {
        type: 'vector',
        url: `pmtiles://${sources.buildings}`,
        attribution: '資料來源：香港特區政府地政總署',
      },
      // POI 資料由 usePoiLayer 動態寫入（打卡狀態變化時只更新資料）
      [POI_UNLIT_SOURCE]: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      [POI_LIT_SOURCE]: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      // 車站、策劃片區及景點提示共用 source
      [GUIDE_SOURCE]: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      [LANDMARK_SOURCE]: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      // 使用者位置（S4）：由 useUserLocationLayer 動態寫入
      [USER_SOURCE]: userSource(),
      // 指南針（v1.1）：由 useCompassLayer 動態寫入
      compass: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      // 定位範圍的區域色光暈（v1.1）：由 useDistrictTint 動態寫入
      [DISTRICT_TINT_SOURCE]: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
      // 十八區邊界（S8）：由 useDistrictsLayer 動態寫入
      districts: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      },
    },
    layers: [
      // --- 底圖基礎層 ---
      { id: 'background', type: 'background', paint: { 'background-color': c.background } },
      // 先畫片區，植被與郊野公園在其上，保留真實地貌。
      {
        id: 'districts-fill',
        type: 'fill',
        source: LANDMARK_SOURCE,
        filter: ['in', ['coalesce', ['get', 'kind'], ''], ['literal', ['exploration', 'residential']]],
        paint: {
          'fill-color': [
            'match',
            ['coalesce', ['get', 'DC_CODE'], ''],
            ...districtColorPairs(theme),
            'transparent',
          ],
          'fill-opacity': ['case', ['==', ['coalesce', ['get', 'kind'], ''], 'residential'], 0.16, 0.34],
        },
      },
      {
        id: 'landcover',
        type: 'fill',
        source: 'basemap',
        'source-layer': BASEMAP_LAYERS.landcover,
        paint: { 'fill-color': c.landcover, 'fill-opacity': 0.6 },
      },
      {
        id: 'landuse',
        type: 'fill',
        source: 'basemap',
        'source-layer': BASEMAP_LAYERS.landuse,
        paint: { 'fill-color': c.landuse, 'fill-opacity': 0.5 },
      },
      // 只將瓦片明確標示的植被與保育類別呈現為綠色；山峰或裸岩不自動當作林地。
      {
        id: 'park', type: 'fill', source: 'basemap', 'source-layer': BASEMAP_LAYERS.park,
        filter: ['in', ['coalesce', ['get', 'class'], ''], ['literal', ['national_park', 'nature_reserve', 'conservation', 'park']]],
        paint: { 'fill-color': c.park, 'fill-opacity': 0.8 },
      },
      {
        id: 'vegetation', type: 'fill', source: 'basemap', 'source-layer': BASEMAP_LAYERS.landcover,
        filter: ['in', ['coalesce', ['get', 'class'], ''], ['literal', ['wood', 'grass', 'forest', 'scrub']]],
        paint: { 'fill-color': c.vegetation, 'fill-opacity': 0.88 },
      },
      // --- 十八區（S8）---
      // 填色 + 邊界線；顏色按 DC_CODE 對應（見 districts.ts）。
      // 位置：底圖地表層之上、道路之下。
      // 必須在 POI 與 3D 建築之下，否則會遮住建築。
      {
        id: 'districts-line',
        type: 'line',
        source: 'districts',
        paint: {
          'line-color': [
            'match',
            ['get', 'DC_CODE'],
            ...districtLinePairs(theme),
            'transparent',
          ],
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.2, 12, 2, 16, 3],
          'line-opacity': 0.9,
        },
      },
      // 區界座標經量化，碼頭附近會折返到海中；水面覆蓋越界線段，不改行政區判定資料。
      {
        id: 'water',
        type: 'fill',
        source: 'basemap',
        'source-layer': BASEMAP_LAYERS.water,
        paint: { 'fill-color': c.water },
      },
      {
        id: 'waterway',
        type: 'line',
        source: 'basemap',
        'source-layer': BASEMAP_LAYERS.waterway,
        paint: { 'line-color': c.waterway, 'line-width': 1 },
      },
      {
        id: 'roads-casing',
        type: 'line', filter: roadFilter,
        source: 'basemap',
        'source-layer': BASEMAP_LAYERS.road,
        paint: {
          'line-color': c.roadCasing,
          'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.5, 12, 1.5, 16, 6],
        },
      },
      {
        id: 'roads',
        type: 'line', filter: roadFilter,
        source: 'basemap',
        'source-layer': BASEMAP_LAYERS.road,
        paint: {
          'line-color': c.road,
          'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.3, 12, 1.1, 16, 4.5],
        },
      },
      {
        id: 'footways', type: 'line', source: 'basemap', 'source-layer': BASEMAP_LAYERS.road,
        minzoom: 14,
        filter: ['all', ['==', ['coalesce', ['get', 'class'], ''], 'path'],
          ['in', ['coalesce', ['get', 'subclass'], ''], ['literal', ['footway', 'pedestrian', 'steps']]]],
        paint: { 'line-color': c.road, 'line-opacity': 0.72, 'line-width': 1.2, 'line-dasharray': [2, 2] },
      },
      {
        id: 'buildings-flat',
        type: 'fill',
        source: 'basemap',
        'source-layer': BASEMAP_LAYERS.building,
        minzoom: 13,
        paint: { 'fill-color': c.building, 'fill-outline-color': c.buildingOutline },
      },
      // --- 3D 建築拉伸 ---
      // 高度讀自 hk-buildings 的 height_m 欄位（TopHeight - BaseHeight）。
      // filter：隱藏無名且低層的村屋（見 buildingFilter.ts）。
      {
        id: 'buildings-3d',
        type: 'fill-extrusion',
        source: 'buildings',
        'source-layer': BUILDINGS_LAYER,
        minzoom: EXTRUSION_MIN_ZOOM,
        layout: { visibility: 'none' },
        ...(village ? { filter: village } : {}),
        paint: {
          // 分層配色（依 BuildingBlockType）—— 見 buildingTint.ts
          'fill-extrusion-color': buildingColorExpression(theme),
          ...buildingHeightPaint(),
          'fill-extrusion-opacity': 0.92,
        },
      },
      // --- 地名（行政區）---
      // 只顯示行政區與聚落（locality / neighbourhood 等），
      // 地標交給 pois-important，否則兩層會重複渲染同名標註。
      {
        id: 'places',
        type: 'symbol',
        source: 'basemap',
        'source-layer': BASEMAP_LAYERS.place,
        filter: ['in', ['get', 'class'], ['literal', ['country', 'region', 'locality', 'macrohood', 'neighbourhood', 'suburb', 'quarter']]],
        layout: {
          'text-field': labelField,
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 8, 10, 14, 15],
          'text-max-width': 8,
          // 抑制跨 tile 的重複標註
          'text-allow-overlap': false,
          'text-optional': true,
        },
        paint: {
          'text-color': c.label,
          'text-halo-color': c.labelHalo,
          'text-halo-width': 1.4,
        },
      },
      // --- 底圖 POI 標註（三組，設計規格 §7）---
      labelGroupLayer('important', lang, c),
      labelGroupLayer('dining', lang, c),
      labelGroupLayer('shopping', lang, c),
      {
        id: 'mountain-peaks',
        type: 'symbol',
        source: 'basemap',
        'source-layer': BASEMAP_LAYERS.mountainPeak,
        layout: {
          'text-field': labelField,
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
        },
        paint: {
          'text-color': c.label,
          'text-halo-color': c.labelHalo,
          'text-halo-width': 1.2,
        },
      },
      // --- POI 圖層（S2）---
      // 必須置於底圖與地名之上，否則會被 3D 建築遮擋。
      poiLabelLayerUnlit(lang, c),
      unlitLayer(c),
      poiLabelLayer(lang, c),
      litLayer(c),
      // 電車站僅顯示圖示；港鐵站沿用原有文字標註。
      {
        id: TRAM_LAYER, type: 'symbol', source: 'basemap',
        'source-layer': BASEMAP_LAYERS.poi, minzoom: 14,
        filter: tramFilter(),
        layout: {
          'icon-image': TRAM_ICON,
          'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.75, 16, 1],
          'icon-padding': 2,
        },
      },
      {
        id: 'mtr-stations', type: 'symbol', source: 'basemap',
        'source-layer': BASEMAP_LAYERS.poi, minzoom: 13,
        filter: ['all', ['==', ['coalesce', ['get', 'class'], ''], 'railway'],
          ['in', ['coalesce', ['get', 'subclass'], ''], ['literal', ['subway', 'station']]],
          ['!=', ['coalesce', ['get', 'name'], ''], '']],
        layout: {
          'text-field': mtrLabel(lang), 'text-font': ['Noto Sans Regular'],
          'text-size': 12, 'text-padding': 5, 'text-offset': [0, 1.7],
        },
        paint: { 'text-color': c.transit, 'text-halo-color': c.labelHalo, 'text-halo-width': 1.5 },
      },
      {
        id: GUIDE_LAYER, type: 'circle', source: GUIDE_SOURCE, minzoom: 12, filter: guideFilter,
        paint: { 'circle-radius': ['case', ['==', ['get', 'unlocked'], true], 7, 4],
          'circle-color': c.transit, 'circle-stroke-width': 1.5, 'circle-stroke-color': c.labelHalo },
      },
      {
        id: GUIDE_NAMES, type: 'symbol', source: GUIDE_SOURCE, minzoom: 13, filter: guideFilter,
        layout: {
          'text-field': ['coalesce', ['get', 'name'], ''], 'text-font': ['Noto Sans Regular'],
          'text-size': 12, 'text-offset': [0, 1.3], 'text-anchor': 'top',
        },
        paint: { 'text-color': c.label, 'text-halo-color': c.labelHalo, 'text-halo-width': 1.4 },
      },
      // 讓已到訪標記位於定位藍點之上，抵達當刻也看得見 ✓。
      userAccuracyLayer(),
      userLayer(),
      // 提示圈為實際米制幾何；M / ! / ✓ 保持可點擊的螢幕尺寸。
      {
        id: HINT_LAYER, type: 'fill', source: LANDMARK_SOURCE, minzoom: 13,
        filter: ['==', ['coalesce', ['get', 'kind'], ''], 'hint'],
        paint: {
          'fill-color': ['match', ['coalesce', ['get', 'DC_CODE'], ''], ...districtLinePairs(theme), 'transparent'],
          'fill-opacity': 0.34,
        },
      },
      {
        id: LANDMARK_LAYER, type: 'circle', source: LANDMARK_SOURCE, minzoom: 11,
        filter: pointFilter,
        paint: {
          'circle-color': c.accentLit, 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 6, 15, 14],
          'circle-stroke-color': c.labelHalo, 'circle-stroke-width': 2,
        },
      },
      {
        id: LANDMARK_LABEL_LAYER, type: 'symbol', source: LANDMARK_SOURCE, minzoom: 12,
        filter: pointFilter,
        layout: {
          'icon-image': ['concat', 'explore-', ['coalesce', ['get', 'symbol'], '']],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 15, 1],
          // 探索入口與景點提示優先佔位，避免電車圖示被蓋住一半。
          'icon-allow-overlap': true, 'icon-ignore-placement': false,
        },
      },
      // --- 定位光暈（v1.1）---
      // 疊在 3D 建築之上：讓定位範圍內的建築呈現地區色。
      {
        id: DISTRICT_TINT_LAYER,
        type: 'fill',
        source: DISTRICT_TINT_SOURCE,
        paint: {
          'fill-color': c.accentLit,
          'fill-opacity': 0.28,
        },
      },
      // --- 指南針（v1.1）---
      // 小圓盤 + N 字，依裝置方位角旋轉。
      // 偏移到使用者位置的正上方（symbol-placement: point + offset）。
      {
        id: COMPASS_LAYER,
        type: 'symbol',
        source: 'compass',
        layout: {
          'text-field': 'N',
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-rotate': ['-', ['get', 'heading']],
          'text-rotation-alignment': 'map',
          'text-allow-overlap': true,
          'text-ignore-placement': true,
          'text-offset': [0, -1.4],
        },
        paint: {
          'text-color': c.accentLit,
          'text-halo-color': c.labelHalo,
          'text-halo-width': 1.4,
        },
      },
    ],
  }

  if (terrain) {
    ;(style.sources as Record<string, unknown>).terrain = {
      type: 'raster-dem',
      tiles: [sources.terrain === TERRARIUM_URL ? 'hk-dem://{z}/{x}/{y}' : sources.terrain],
      tileSize: 256,
      // Nextzen 地形覆蓋到 z15；超過會回 404（實測確認）。
      // 限制 maxzoom 後 MapLibre 會放大 z15 瓦片而非請求不存在的層級。
      maxzoom: 15,
      encoding: 'terrarium',
      attribution: '地形：Nextzen Elevation Tiles',
    }
  }

  return style
}

/**
 * 判斷當前視角是否應啟用建築拉伸。
 *
 * 效能策略：低 zoom 或低 pitch 不渲染 3D，減少 fill-extrusion 的 GPU 負擔。
 */
export function shouldExtrude(zoom: number, pitch: number): boolean {
  return zoom >= EXTRUSION_MIN_ZOOM && pitch >= EXTRUSION_MIN_PITCH
}
