/**
 * 打卡方式。AUTO = 進入半徑後由系統自動提議、用户確認；MANUAL = 用户手動補登。
 */
export enum CheckInMethod {
  AUTO = 'AUTO',
  MANUAL = 'MANUAL',
}

/** POI 六分類，與產品策劃書 5.1 一致。 */
export enum PoiCategory {
  LANDMARK = 'landmark',
  TEMPLE = 'temple',
  MARKET = 'market',
  FOOD = 'food',
  VIEW = 'view',
  TRAIL = 'trail',
}

export const POI_CATEGORIES: readonly PoiCategory[] = [
  PoiCategory.LANDMARK,
  PoiCategory.TEMPLE,
  PoiCategory.MARKET,
  PoiCategory.FOOD,
  PoiCategory.VIEW,
  PoiCategory.TRAIL,
]

const CATEGORY_LABELS: Record<PoiCategory, string> = {
  [PoiCategory.LANDMARK]: '地標',
  [PoiCategory.TEMPLE]: '廟宇',
  [PoiCategory.MARKET]: '街市',
  [PoiCategory.FOOD]: '食肆',
  [PoiCategory.VIEW]: '觀景',
  [PoiCategory.TRAIL]: '山徑',
}

export function categoryLabel(category: PoiCategory): string {
  return CATEGORY_LABELS[category]
}

export function categoryFromId(id: string): PoiCategory | null {
  return POI_CATEGORIES.find((c) => c === id) ?? null
}

/** 探索度區域。POI 只歸屬一個區域，避免重複計數。 */
export interface Region {
  id: string
  name: string
  order: number
}

/** 可打卡地點，座標統一 WGS84。 */
export interface PoiPoint {
  id: string
  name: string
  nameEn: string | null
  lat: number
  lng: number
  radiusM: number
  regionId: string
  category: PoiCategory
  description: string | null
  address: string | null
  enabled: boolean
}

export const DEFAULT_RADIUS_M = 100

/**
 * 一次打卡記錄。每個 POI 只保留一條：重複到訪只更新 lastSeenAt，
 * 這樣 v1.1 才能基於 firstAt / lastSeenAt 做「多日到訪」深度指標。
 */
export interface CheckIn {
  poiId: string
  firstAt: number
  lastSeenAt: number
  lat: number
  lng: number
  accuracyM: number
  method: CheckInMethod
}

/**
 * 探索度進度。regionId 為 null 表示全局。
 * ratio 為 null 表示該範圍內沒有任何 POI —— UI 應顯示「—」而不是 0%。
 */
export interface ExploreProgress {
  regionId: string | null
  visited: number
  total: number
  /** 探索度比例；total 為 0 時為 null。 */
  ratio: number | null
  /** 百分比標籤；無 POI 時為「—」。向下取整，與 Android 版一致。 */
  percentLabel: string
}

/** 構造探索度進度，自動計算 ratio 與 percentLabel。 */
export function makeExploreProgress(
  regionId: string | null,
  visited: number,
  total: number,
): ExploreProgress {
  const ratio = total <= 0 ? null : visited / total
  return {
    regionId,
    visited,
    total,
    ratio,
    percentLabel: ratio === null ? '—' : `${Math.trunc(ratio * 100)}%`,
  }
}

/** 一份 POI 數據集。version 遞增用於跨版本比較探索度。 */
export interface PoiDataset {
  version: number
  generatedAt: string | null
  regions: Region[]
  points: PoiPoint[]
}

export function enabledPoints(dataset: PoiDataset): PoiPoint[] {
  return dataset.points.filter((p) => p.enabled)
}

export function regionById(dataset: PoiDataset, id: string): Region | null {
  return dataset.regions.find((r) => r.id === id) ?? null
}
