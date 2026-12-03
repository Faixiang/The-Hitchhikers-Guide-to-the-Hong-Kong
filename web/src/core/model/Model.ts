/**
 * 打卡方式。AUTO = 进入半径后由系统自动提议、用户确认；MANUAL = 用户手动补登。
 */
export enum CheckInMethod {
  AUTO = 'AUTO',
  MANUAL = 'MANUAL',
}

/** POI 六分类，与产品策划书 5.1 一致。 */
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

/** 探索度区域。POI 只归属一个区域，避免重复计数。 */
export interface Region {
  id: string
  name: string
  order: number
}

/** 可打卡地点，坐标统一 WGS84。 */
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
 * 一次打卡记录。每个 POI 只保留一条：重复到访只更新 lastSeenAt，
 * 这样 v1.1 才能基于 firstAt / lastSeenAt 做「多日到访」深度指标。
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
 * 探索度进度。regionId 为 null 表示全局。
 * ratio 为 null 表示该范围内没有任何 POI —— UI 应显示「—」而不是 0%。
 */
export interface ExploreProgress {
  regionId: string | null
  visited: number
  total: number
  /** 探索度比例；total 为 0 时为 null。 */
  ratio: number | null
  /** 百分比标签；无 POI 时为「—」。向下取整，与 Android 版一致。 */
  percentLabel: string
}

/** 构造探索度进度，自动计算 ratio 与 percentLabel。 */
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

/** 一份 POI 数据集。version 递增用于跨版本比较探索度。 */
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
