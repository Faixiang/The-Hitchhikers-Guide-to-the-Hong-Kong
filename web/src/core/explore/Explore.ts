import { GeoMath, type GeoFix, type LatLng } from '../geo/Geo'
import {
  CheckInMethod,
  enabledPoints,
  makeExploreProgress,
  type CheckIn,
  type ExploreProgress,
  type PoiDataset,
  type PoiPoint,
} from '../model/Model'

/** 打卡判定参数，与产品策划书 4.4 一致。 */
export interface CheckInConfig {
  accuracyThresholdM: number
  cooldownMs: number
}

export const DEFAULT_CHECK_IN_CONFIG: CheckInConfig = {
  accuracyThresholdM: 150,
  cooldownMs: 10 * 60 * 1000,
}

/** 打卡候选。Auto 表示定位可信、可一键确认；Manual 表示定位弱，只能手动补登。 */
export type CheckInCandidate =
  | { kind: 'auto'; poi: PoiPoint; distanceM: number }
  | { kind: 'manual'; poi: PoiPoint; distanceM: number; reason: ManualReason }

export enum ManualReason {
  /** 定位精度不足，无法确认是否真的到达。 */
  WEAK_ACCURACY = 'WEAK_ACCURACY',
  /** 用户主动在半径外补登。 */
  OUT_OF_RADIUS = 'OUT_OF_RADIUS',
}

/**
 * 打卡判定引擎。纯函数，不持有状态，便于单元测试。
 *
 * 规则：
 * 1. 只考虑 `enabled = true` 的 POI；
 * 2. 距离 ≤ POI 半径 且 定位精度 ≤ 门限 → auto 候选；
 * 3. 距离 ≤ POI 半径 但 精度不足 → manual 候选（WEAK_ACCURACY）；
 * 4. 距离 > 半径 → 不出现在自动候选中，用户可在详情页长按补登；
 * 5. 同一 POI 冷却期内不重复提议。
 */
export class CheckInEngine {
  constructor(private readonly config: CheckInConfig = DEFAULT_CHECK_IN_CONFIG) {}

  candidates(
    fix: GeoFix,
    points: readonly PoiPoint[],
    lastSeenByPoi: Readonly<Record<string, number>> = {},
  ): CheckInCandidate[] {
    const here: LatLng = { lat: fix.lat, lng: fix.lng }
    const result: CheckInCandidate[] = []
    for (const poi of points) {
      if (!poi.enabled) continue
      const distanceM = GeoMath.distanceMeters(here, { lat: poi.lat, lng: poi.lng })
      if (distanceM > poi.radiusM) continue
      if (this.isCoolingDown(poi.id, fix.timestampMs, lastSeenByPoi)) continue
      if (fix.accuracyM <= this.config.accuracyThresholdM) {
        result.push({ kind: 'auto', poi, distanceM })
      } else {
        result.push({ kind: 'manual', poi, distanceM, reason: ManualReason.WEAK_ACCURACY })
      }
    }
    // 稳定排序：距离升序，同距按 id 升序，保证结果可复现。
    result.sort((a, b) => a.distanceM - b.distanceM || a.poi.id.localeCompare(b.poi.id))
    return result
  }

  /**
   * 手动补登是否允许。半径内直接允许；半径外要求 force = true
   * （UI 层表现为长按 2 秒确认）。
   */
  manualCheckInAllowed(poi: PoiPoint, fix: GeoFix, force: boolean): ManualDecision {
    const distanceM = GeoMath.distanceMeters(
      { lat: fix.lat, lng: fix.lng },
      { lat: poi.lat, lng: poi.lng },
    )
    if (!poi.enabled) return { kind: 'rejected', rejection: ManualRejection.DISABLED }
    if (distanceM <= poi.radiusM) {
      return { kind: 'allowed', reason: ManualReason.WEAK_ACCURACY, distanceM }
    }
    if (force) return { kind: 'allowed', reason: ManualReason.OUT_OF_RADIUS, distanceM }
    return { kind: 'rejected', rejection: ManualRejection.NEEDS_LONG_PRESS }
  }

  private isCoolingDown(
    poiId: string,
    nowMs: number,
    lastSeen: Readonly<Record<string, number>>,
  ): boolean {
    const last = lastSeen[poiId]
    if (last === undefined) return false
    return nowMs - last < this.config.cooldownMs
  }
}

export type ManualDecision =
  | { kind: 'allowed'; reason: ManualReason; distanceM: number }
  | { kind: 'rejected'; rejection: ManualRejection }

export enum ManualRejection {
  DISABLED = 'DISABLED',
  NEEDS_LONG_PRESS = 'NEEDS_LONG_PRESS',
}

/** 探索度计算。分母 = 范围内 enabled 的 POI 数。 */
export const ExploreCalculator = {
  global(dataset: PoiDataset, checkedInPoiIds: ReadonlySet<string>): ExploreProgress {
    return progressFor(enabledPoints(dataset), checkedInPoiIds, null)
  },

  byRegion(dataset: PoiDataset, checkedInPoiIds: ReadonlySet<string>): ExploreProgress[] {
    const enabled = enabledPoints(dataset)
    const regions = [...dataset.regions].sort((a, b) => a.order - b.order)
    return regions.map((region) =>
      progressFor(
        enabled.filter((p) => p.regionId === region.id),
        checkedInPoiIds,
        region.id,
      ),
    )
  },

  all(dataset: PoiDataset, checkedInPoiIds: ReadonlySet<string>): ExploreProgress[] {
    return [ExploreCalculator.global(dataset, checkedInPoiIds), ...ExploreCalculator.byRegion(dataset, checkedInPoiIds)]
  },
}

function progressFor(
  points: readonly PoiPoint[],
  checkedInPoiIds: ReadonlySet<string>,
  regionId: string | null,
): ExploreProgress {
  // 分子只统计「范围内、且启用」的已打卡点，避免分母收缩后出现 > 100%。
  const visited = points.reduce((acc, p) => (checkedInPoiIds.has(p.id) ? acc + 1 : acc), 0)
  return makeExploreProgress(regionId, visited, points.length)
}

/**
 * 生成/更新打卡记录：同一 POI 只保留一条，重复到访仅推进 lastSeenAt。
 */
export const CheckInWriter = {
  record(
    existing: CheckIn | null,
    poi: PoiPoint,
    fix: GeoFix,
    method: CheckInMethod,
  ): CheckIn {
    if (existing === null) {
      return {
        poiId: poi.id,
        firstAt: fix.timestampMs,
        lastSeenAt: fix.timestampMs,
        lat: fix.lat,
        lng: fix.lng,
        accuracyM: fix.accuracyM,
        method,
      }
    }
    return {
      ...existing,
      lastSeenAt: Math.max(existing.lastSeenAt, fix.timestampMs),
      // 若先前是手动补登，之后又真正到达，升级为 AUTO，保留 firstAt。
      method:
        existing.method === CheckInMethod.MANUAL && method === CheckInMethod.AUTO
          ? CheckInMethod.AUTO
          : existing.method,
    }
  },
}

export { makeExploreProgress }
