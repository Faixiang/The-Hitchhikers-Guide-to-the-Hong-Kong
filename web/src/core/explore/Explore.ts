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

/** 打卡判定參數，與產品策劃書 4.4 一致。 */
export interface CheckInConfig {
  accuracyThresholdM: number
  cooldownMs: number
}

export const DEFAULT_CHECK_IN_CONFIG: CheckInConfig = {
  accuracyThresholdM: 150,
  cooldownMs: 10 * 60 * 1000,
}

/** 打卡候選。Auto 表示定位可信、可一鍵確認；Manual 表示定位弱，只能手動補登。 */
export type CheckInCandidate =
  | { kind: 'auto'; poi: PoiPoint; distanceM: number }
  | { kind: 'manual'; poi: PoiPoint; distanceM: number; reason: ManualReason }

export enum ManualReason {
  /** 定位精度不足，無法確認是否真的到達。 */
  WEAK_ACCURACY = 'WEAK_ACCURACY',
  /** 用户主動在半徑外補登。 */
  OUT_OF_RADIUS = 'OUT_OF_RADIUS',
}

/**
 * 打卡判定引擎。純函數，不持有狀態，便於單元測試。
 *
 * 規則：
 * 1. 只考慮 `enabled = true` 的 POI；
 * 2. 距離 ≤ POI 半徑 且 定位精度 ≤ 門限 → auto 候選；
 * 3. 距離 ≤ POI 半徑 但 精度不足 → manual 候選（WEAK_ACCURACY）；
 * 4. 距離 > 半徑 → 不出現在自動候選中，用户可在詳情頁長按補登；
 * 5. 同一 POI 冷卻期內不重複提議。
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
    // 穩定排序：距離升序，同距按 id 升序，保證結果可復現。
    result.sort((a, b) => a.distanceM - b.distanceM || a.poi.id.localeCompare(b.poi.id))
    return result
  }

  /**
   * 手動補登是否允許。半徑內直接允許；半徑外要求 force = true
   * （UI 層表現為長按 2 秒確認）。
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

/** 探索度計算。分母 = 範圍內 enabled 的 POI 數。 */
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
  // 分子只統計「範圍內、且啓用」的已打卡點，避免分母收縮後出現 > 100%。
  const visited = points.reduce((acc, p) => (checkedInPoiIds.has(p.id) ? acc + 1 : acc), 0)
  return makeExploreProgress(regionId, visited, points.length)
}

/**
 * 生成/更新打卡記錄：同一 POI 只保留一條，重複到訪僅推進 lastSeenAt。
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
      // 若先前是手動補登，之後又真正到達，升級為 AUTO，保留 firstAt。
      method:
        existing.method === CheckInMethod.MANUAL && method === CheckInMethod.AUTO
          ? CheckInMethod.AUTO
          : existing.method,
    }
  },
}
