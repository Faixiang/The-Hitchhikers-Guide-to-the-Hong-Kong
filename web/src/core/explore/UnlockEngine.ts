/**
 * 解鎖引擎 —— v1.0 的核心互動。
 *
 * 依 `docs/專案計畫書-v1.0.md` §2.1–§2.4：
 *
 * ```
 * 定位落入某地標的判定範圍
 *    ↓
 * 解鎖該地標
 *    ├─→ 授予 grant 探索度（指定給 unlocks[] 的地區）
 *    └─→ 該地標範圍內 POI + 建築浮現
 *          ↓
 *    該區探索度 ≥ 門檻 → 該區解鎖
 * ```
 *
 * 與 v0.2 `CheckInEngine` 的差異：
 * - 判定對象由「POI」改為「Landmark（地標）」
 * - 判定範圍由 `poi.radiusM` 改為 `landmark.radius`
 * - 不要求位移累積、不設停留時長門檻（§2.1）
 * - 解鎖後產生探索度授予與地區連帶解鎖
 */

import { GeoMath, type GeoFix, type LatLng } from '../geo/Geo'
import {
  isLandmarkUnlocked,
  type DistrictCode,
  unlockLandmark,
  type District,
  type Landmark,
  type UnlockedState,
} from '../model/District'

/** 解鎖判定參數。 */
export interface UnlockConfig {
  /** 定位精度門限（米）。超過此精度不自動提議解鎖。 */
  accuracyThresholdM: number
  /** 冷卻時間（毫秒）—— 同一地標在此期間內不重複提議。 */
  cooldownMs: number
}

export const DEFAULT_UNLOCK_CONFIG: UnlockConfig = {
  accuracyThresholdM: 150,
  cooldownMs: 10 * 60 * 1000,
}

/** 解鎖候選。 */
export type UnlockCandidate =
  | { kind: 'auto'; landmark: Landmark; distanceM: number }
  | { kind: 'manual'; landmark: Landmark; distanceM: number; reason: ManualUnlockReason }

export enum ManualUnlockReason {
  /** 定位精度不足，無法確認是否真的到達。 */
  WEAK_ACCURACY = 'WEAK_ACCURACY',
  /** 用戶主動在範圍外補登。 */
  OUT_OF_RADIUS = 'OUT_OF_RADIUS',
}

/** 手動補登判定結果。 */
export type ManualUnlockDecision =
  | { kind: 'allowed'; reason: ManualUnlockReason; distanceM: number }
  | { kind: 'rejected'; rejection: ManualUnlockRejection }

export enum ManualUnlockRejection {
  ALREADY_UNLOCKED = 'ALREADY_UNLOCKED',
  NEEDS_LONG_PRESS = 'NEEDS_LONG_PRESS',
}

/**
 * 解鎖判定引擎。純函數，不持有狀態，便於單元測試。
 *
 * 規則：
 * 1. 只考慮已解鎖狀態中尚未出現的地標；
 * 2. 距離 ≤ 地標半徑 且 定位精度 ≤ 門限 → auto 候選；
 * 3. 距離 ≤ 地標半徑 但 精度不足 → manual 候選（WEAK_ACCURACY）；
 * 4. 距離 > 半徑 → 不出現在自動候選中，用戶可在詳情頁長按補登；
 * 5. 同一地標冷卻期內不重複提議。
 */
export class UnlockEngine {
  constructor(private readonly config: UnlockConfig = DEFAULT_UNLOCK_CONFIG) {}

  candidates(
    fix: GeoFix,
    landmarks: readonly Landmark[],
    state: UnlockedState,
    lastSeenByLandmark: Readonly<Record<string, number>> = {},
  ): UnlockCandidate[] {
    const here: LatLng = { lat: fix.lat, lng: fix.lng }
    const result: UnlockCandidate[] = []
    // 以 id 去重：資料中若出現重複地標（或兩個地標落在同一位置），
    // 使用者只應收到一次提議。
    const seen = new Set<string>()
    for (const lm of landmarks) {
      if (seen.has(lm.id)) continue
      if (isLandmarkUnlocked(state, lm.id)) continue
      const distanceM = GeoMath.distanceMeters(here, { lat: lm.lat, lng: lm.lng })
      if (distanceM > lm.radius) continue
      if (this.isCoolingDown(lm.id, fix.timestampMs, lastSeenByLandmark)) continue
      seen.add(lm.id)
      if (fix.accuracyM <= this.config.accuracyThresholdM) {
        result.push({ kind: 'auto', landmark: lm, distanceM })
      } else {
        result.push({ kind: 'manual', landmark: lm, distanceM, reason: ManualUnlockReason.WEAK_ACCURACY })
      }
    }
    // 穩定排序：距離升序，同距按 id 升序，保證結果可復現。
    result.sort((a, b) => a.distanceM - b.distanceM || a.landmark.id.localeCompare(b.landmark.id))
    return result
  }

  /**
   * 手動補登是否允許。範圍內直接允許；範圍外要求 force = true
   * （UI 層表現為長按 2 秒確認）。
   */
  manualUnlockAllowed(
    landmark: Landmark,
    state: UnlockedState,
    fix: GeoFix,
    force: boolean,
  ): ManualUnlockDecision {
    const distanceM = GeoMath.distanceMeters(
      { lat: fix.lat, lng: fix.lng },
      { lat: landmark.lat, lng: landmark.lng },
    )
    if (isLandmarkUnlocked(state, landmark.id)) {
      return { kind: 'rejected', rejection: ManualUnlockRejection.ALREADY_UNLOCKED }
    }
    if (distanceM <= landmark.radius) {
      return { kind: 'allowed', reason: ManualUnlockReason.WEAK_ACCURACY, distanceM }
    }
    if (force) return { kind: 'allowed', reason: ManualUnlockReason.OUT_OF_RADIUS, distanceM }
    return { kind: 'rejected', rejection: ManualUnlockRejection.NEEDS_LONG_PRESS }
  }

  private isCoolingDown(
    landmarkId: string,
    nowMs: number,
    lastSeen: Readonly<Record<string, number>>,
  ): boolean {
    const last = lastSeen[landmarkId]
    if (last === undefined) return false
    return nowMs - last < this.config.cooldownMs
  }
}

/**
 * 執行解鎖：授予探索度，並連帶解鎖達標的地區。
 *
 * @param state 目前狀態
 * @param landmark 要解鎖的地標
 * @param districts 十八區定義（查門檻）
 * @param landmarks 全部地標（重算各區探索度）
 */
export function applyUnlock(
  state: UnlockedState,
  landmark: Landmark,
  districts: readonly District[],
  landmarks: readonly Landmark[],
): { state: UnlockedState; isNew: boolean; newlyUnlockedDistricts: DistrictCode[] } {
  return unlockLandmark(state, landmark, districts, landmarks)
}
