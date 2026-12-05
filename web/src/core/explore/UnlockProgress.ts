/**
 * v1.0 探索度計算 —— 地區解鎖進度。
 *
 * 依 `docs/專案計畫書-v1.0.md` §2.5 與 §2.8：
 *
 * ```
 * 探索度（earn）
 *   由「已解鎖地標」授予 —— 每個地標的 grant 值指定給它的 unlocks[] 地區
 *   地區探索度 = 該區所有已解鎖地標的 grant 總和
 *   地區探索度 ≥ 門檻 → 該區解鎖
 *
 * 全域指標
 *   地區解鎖進度 = 已解鎖地區數 ÷ 十八區總數
 *   地標收集進度 = 已解鎖地標數 ÷ 地標總數
 * ```
 *
 * ⚠️ 與 v0.2 的差異（AGENTS.md §4.9 口徑鎖定之變更）：
 * - v0.2：全局 = 已打卡 POI ÷ 已收錄 POI；分區 = 該區已打卡 ÷ 該區 POI
 * - v1.0：全局 = 已解鎖地區 ÷ 18；分區 = 該區探索度 ÷ 門檻
 *
 * 探索度點數**只累積不扣除**：地標解鎖時授予，指定給它能解鎖的地區。
 */

import {
  districtExplore,
  isDistrictUnlocked,
  type District,
  type DistrictCode,
  type Landmark,
  type UnlockedState,
} from '../model/District'

/** 全域解鎖進度。 */
export interface UnlockProgress {
  /** 已解鎖的地區數。 */
  unlockedDistricts: number
  /** 地區總數（十八區）。 */
  totalDistricts: number
  /** 已解鎖的地標數。 */
  unlockedLandmarks: number
  /** 地標總數。 */
  totalLandmarks: number
  /** 探索度總餘額（所有已解鎖地標授予值之和）。 */
  explore: number
  /** 地區解鎖比例；totalDistricts 為 0 時為 null。 */
  districtRatio: number | null
  /** 地標收集比例；totalLandmarks 為 0 時為 null。 */
  landmarkRatio: number | null
  /** 地區解鎖百分比標籤（向下取整）。 */
  percentLabel: string
  /** 地標收集百分比標籤（向下取整）。 */
  landmarkPercentLabel: string
}

/** 單一地區的進度列資料。 */
export interface DistrictRow {
  district: District
  /** 該區已授予的探索度。 */
  earned: number
  /** 門檻。 */
  required: number
  /** 是否已解鎖。 */
  unlocked: boolean
  /** 進度比例 0–1。 */
  ratio: number
  /** 該區地標總數。 */
  landmarkCount: number
  /** 該區已解鎖地標數。 */
  unlockedLandmarkCount: number
}

/** 空狀態。 */
export function emptyUnlockProgress(): UnlockProgress {
  return {
    unlockedDistricts: 0,
    totalDistricts: 0,
    unlockedLandmarks: 0,
    totalLandmarks: 0,
    explore: 0,
    districtRatio: null,
    landmarkRatio: null,
    percentLabel: '—',
    landmarkPercentLabel: '—',
  }
}

function percentLabel(ratio: number | null): string {
  return ratio === null ? '—' : `${Math.trunc(ratio * 100)}%`
}

/**
 * 計算全域解鎖進度。
 *
 * @param state 解鎖狀態
 * @param districts 十八區定義
 * @param landmarks 全部地標（用於總數與分區統計）
 */
export function unlockProgress(
  state: UnlockedState,
  districts: readonly District[],
  landmarks: readonly Landmark[],
): UnlockProgress {
  const totalDistricts = districts.length
  const unlockedDistricts = districts.filter((d) => isDistrictUnlocked(state, d.id)).length

  const unlockedLandmarks = state.landmarks.filter((id) =>
    landmarks.some((l) => l.id === id),
  ).length

  const districtRatio = totalDistricts > 0 ? unlockedDistricts / totalDistricts : null
  const landmarkRatio = landmarks.length > 0 ? unlockedLandmarks / landmarks.length : null

  return {
    unlockedDistricts,
    totalDistricts,
    unlockedLandmarks,
    totalLandmarks: landmarks.length,
    explore: state.explore,
    districtRatio,
    landmarkRatio,
    percentLabel: percentLabel(districtRatio),
    landmarkPercentLabel: percentLabel(landmarkRatio),
  }
}

/**
 * 計算十八區的進度列（依區碼排序）。
 */
export function districtRows(
  state: UnlockedState,
  districts: readonly District[],
  landmarks: readonly Landmark[],
): DistrictRow[] {
  return [...districts]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((district) => {
      const earned = districtExplore(state, landmarks, district.id)
      const required = district.requiredExplore
      const districtLandmarks = landmarks.filter((l) => l.district === district.id)
      const unlockedLandmarkCount = districtLandmarks.filter((l) =>
        state.landmarks.includes(l.id),
      ).length
      return {
        district,
        earned,
        required,
        unlocked: earned >= required,
        ratio: required > 0 ? Math.min(1, earned / required) : 1,
        landmarkCount: districtLandmarks.length,
        unlockedLandmarkCount,
      }
    })
}

/**
 * 已解鎖的地區 id 清單。
 */
export function unlockedDistricts(state: UnlockedState): DistrictCode[] {
  return [...state.districts]
}

/**
 * 已解鎖的地標 id 清單。
 */
export function unlockedLandmarks(state: UnlockedState): string[] {
  return [...state.landmarks]
}
