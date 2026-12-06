/**
 * 地區（District）與地標（Landmark）—— v1.0 資料模型。
 *
 * 設計依據 `docs/專案計畫書-v1.0.md` §2.8：
 *
 * ```
 * District（地區 · 十八區）
 *   id, name, nameEn, code
 *   boundary        → 十八區邊界（GeoJSON，DC_CODE A–R）
 *   requiredExplore → 解鎖門檻（探索度點數）
 *   landmarks[]     → 該區的地標清單
 *
 * Landmark（地標 · 區的鑰匙）
 *   id, name, nameEn, description
 *   lat, lng, radius   → 判定範圍（預設 100m）
 *   grant             → 解鎖後授予的探索度
 *   unlocks[]         → 可解鎖的地區（通常即自身所屬區）
 *   category          → 分類
 * ```
 *
 * 核心語意：**地標是鑰匙，地區是鎖。**
 * 每區有專屬地標，這些地標被探索後授予探索度；
 * 探索度累積到該區門檻 → 該區地圖解鎖。
 */

import type { PoiCategory } from './Model'

/** 十八區的區碼（民政事務局 DC_CODE）。 */
export type DistrictCode =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'J' | 'K'
  | 'L' | 'M' | 'N' | 'P' | 'Q' | 'R' | 'S' | 'T'

/** 地區（十八區之一）。 */
export interface District {
  /** 穩定唯一 id，與邊界 GeoJSON 的 DC_CODE 一致。 */
  id: DistrictCode
  /** 中文名。 */
  name: string
  /** 英文名。 */
  nameEn: string
  /** 解鎖門檻：需要累積多少探索度才能解鎖此區。 */
  requiredExplore: number
  /** 此區的地標 id 清單。 */
  landmarks: string[]
}

/** 地標（地區的鑰匙）。 */
/**
 * 景觀類型 —— 二元分類，回答「我想看哪一種香港」。
 *
 * 判定準則：以「看的是城市肌理還是山海景象」為準，
 * 而非「人造物 vs 天然物」（那樣寺廟與墟市會誤入自然景觀）。
 *
 * - `urban` 市區景觀：天際線、唐樓、墟市、廟宇、海旁地標
 * - `nature` 自然景觀：山、海灘、草原、溪谷、島嶼、郊野村落
 */
export type LandscapeType = 'urban' | 'nature'

/** 景觀類型的中文名。 */
export const LANDSCAPE_LABELS: Record<LandscapeType, string> = {
  urban: '市區景觀',
  nature: '自然景觀',
}

/** 全部景觀類型（固定順序：市區在前）。 */
export const LANDSCAPE_TYPES: readonly LandscapeType[] = ['urban', 'nature']

/**
 * 地標（地區的鑰匙）。
 */
export interface Landmark {
  id: string
  name: string
  nameEn: string | null
  /** 一句話描述（旅遊內容的主體）。 */
  description: string | null
  lat: number
  lng: number
  /** 判定範圍（公尺）。預設 100。 */
  radius: number
  /** 解鎖後授予的探索度。 */
  grant: number
  /** 此地標可解鎖的地區。 */
  unlocks: DistrictCode[]
  /** 所屬地區（用於分組與顯示）。 */
  district: DistrictCode
  category: PoiCategory
  /** 景觀類型：市區景觀 / 自然景觀。 */
  landscape: LandscapeType
}

/**
 * 取得景觀類型的中文名。
 */
export function landscapeLabel(type: LandscapeType): string {
  return LANDSCAPE_LABELS[type]
}

/** 地標判定範圍的預設值（公尺）。 */
export const DEFAULT_LANDMARK_RADIUS_M = 100

/** 地標解鎖時授予的預設探索度。 */
export const DEFAULT_LANDMARK_GRANT = 1

/**
 * 解鎖狀態。
 *
 * 探索度採 earn / spend 資源模型：
 * - `explore`：未花費的探索度餘額
 * - 解鎖地標 → `explore += landmark.grant`
 * - 地區探索度達門檻 → 該區解鎖（探索度不扣除，僅作解鎖判定）
 */
export interface UnlockedState {
  /** 已解鎖的地標 id。 */
  landmarks: string[]
  /** 已解鎖的地區 id。 */
  districts: DistrictCode[]
  /** 探索度餘額（由已解鎖地標授予的總和）。 */
  explore: number
  /**
   * 已授予定位探索度的地區（v1.1）。
   *
   * 定位所在區時授予一次探索度；記錄於此以避免重複授予。
   * 選填 —— 舊資料（v1.0）沒有此欄位。
   */
  visitedDistricts?: DistrictCode[]
}

/** 建立空的解鎖狀態。 */
export function emptyUnlockedState(): UnlockedState {
  return { landmarks: [], districts: [], explore: 0, visitedDistricts: [] }
}

/**
 * 判斷某地標是否已解鎖。
 */
export function isLandmarkUnlocked(state: UnlockedState, landmarkId: string): boolean {
  return state.landmarks.includes(landmarkId)
}

/**
 * 判斷某地區是否已解鎖。
 */
export function isDistrictUnlocked(state: UnlockedState, districtId: DistrictCode): boolean {
  return state.districts.includes(districtId)
}

/**
 * 取得某地區已解鎖的地標所授予的探索度總和。
 *
 * 這是地區解鎖的判定依據（探索度不扣除，只累積）。
 */
export function districtExplore(
  state: UnlockedState,
  landmarks: readonly Landmark[],
  districtId: DistrictCode,
): number {
  let sum = 0
  for (const id of state.landmarks) {
    const lm = landmarks.find((l) => l.id === id)
    if (!lm) continue
    if (!lm.unlocks.includes(districtId)) continue
    sum += lm.grant
  }
  return sum
}

/**
 * 解鎖一個地標的結果。
 */
export interface UnlockResult {
  /** 更新後的狀態。 */
  state: UnlockedState
  /** 該地標是否為新解鎖（已解鎖則不重複授予）。 */
  isNew: boolean
  /** 這次解鎖新打開的地區。 */
  newlyUnlockedDistricts: DistrictCode[]
}

/**
 * 取得探索度的授予比例（門檻的 60%）。
 */
export function locationExploreGrant(requiredExplore: number): number {
  return Math.max(1, Math.ceil(requiredExplore * 0.6))
}

/**
 * 定位探索度授予（v1.1）。
 *
 * 使用者確認「兩個探索度來源」：地標解鎖 + 定位所在區。
 *
 * 規則：
 * - 首次定位在某區 → 該區獲得 `ceil(requiredExplore × 0.6)` 的探索度
 * - 同一區不重複授予（以 `visitedDistricts` 記錄）
 * - 累積到門檻 → 該區解鎖
 *
 * @param state 目前狀態
 * @param districtCode 定位所在的區
 * @param districts 十八區定義（查門檻）
 * @param landmarks 全部地標（重算各區探索度）
 */
export function grantLocationExplore(
  state: UnlockedState,
  districtCode: DistrictCode,
  districts: readonly District[],
  landmarks: readonly Landmark[],
): { state: UnlockedState; granted: number } {
  // 已授予過 → 不重複
  if ((state.visitedDistricts ?? []).includes(districtCode)) {
    return { state, granted: 0 }
  }

  const district = districts.find((d) => d.id === districtCode)
  if (!district) return { state, granted: 0 }

  const granted = locationExploreGrant(district.requiredExplore)

  // 記錄已訪問 + 累加探索度
  const next: UnlockedState = {
    ...state,
    explore: state.explore + granted,
    visitedDistricts: [...(state.visitedDistricts ?? []), districtCode],
    districts: [...state.districts],
  }

  // 檢查是否因此解鎖該區
  const earned = districtExplore(next, landmarks, districtCode)
  if (earned >= district.requiredExplore && !next.districts.includes(districtCode)) {
    next.districts.push(districtCode)
  }

  return { state: next, granted }
}

/**
 * 解鎖一個地標：授予探索度，並檢查是否連帶解鎖了地區。
 *
 * 規則：
 * 1. 已解鎖的地標不重複授予探索度
 * 2. 授予的探索度計入所有該地標 `unlocks` 指定的地區
 * 3. 任一地區的探索度達門檻 → 該區解鎖
 *
 * @param state 目前狀態
 * @param landmark 要解鎖的地標
 * @param districts 十八區定義（用於查門檻）
 * @param landmarks 全部地標（用於重算各區探索度）
 */
export function unlockLandmark(
  state: UnlockedState,
  landmark: Landmark,
  districts: readonly District[],
  landmarks: readonly Landmark[],
): UnlockResult {
  if (isLandmarkUnlocked(state, landmark.id)) {
    return { state, isNew: false, newlyUnlockedDistricts: [] }
  }

  const next: UnlockedState = {
    landmarks: [...state.landmarks, landmark.id],
    districts: [...state.districts],
    explore: state.explore + landmark.grant,
  }

  const newlyUnlockedDistricts: DistrictCode[] = []
  for (const districtId of landmark.unlocks) {
    if (next.districts.includes(districtId)) continue
    const district = districts.find((d) => d.id === districtId)
    if (!district) continue
    const earned = districtExplore(next, landmarks, districtId)
    if (earned >= district.requiredExplore) {
      next.districts.push(districtId)
      newlyUnlockedDistricts.push(districtId)
    }
  }

  return { state: next, isNew: true, newlyUnlockedDistricts }
}

/**
 * 取得某地區的解鎖進度。
 */
export interface DistrictProgress {
  district: District
  /** 已授予的探索度。 */
  earned: number
  /** 門檻。 */
  required: number
  /** 是否已解鎖。 */
  unlocked: boolean
  /** 進度比例（0–1）。 */
  ratio: number
}

/**
 * 計算十八區的解鎖進度。
 */
export function districtProgress(
  state: UnlockedState,
  districts: readonly District[],
  landmarks: readonly Landmark[],
): DistrictProgress[] {
  return districts.map((district) => {
    const earned = districtExplore(state, landmarks, district.id)
    const required = district.requiredExplore
    return {
      district,
      earned,
      required,
      unlocked: earned >= required,
      ratio: required > 0 ? Math.min(1, earned / required) : 1,
    }
  })
}

/**
 * 找出定位落入判定範圍的地標。
 *
 * @param lat 使用者緯度
 * @param lng 使用者經度
 * @param landmarks 全部地標
 * @param distanceFn 距離計算函式（公尺）
 */
export function findLandmarksAt(
  lat: number,
  lng: number,
  landmarks: readonly Landmark[],
  distanceFn: (lat1: number, lng1: number, lat2: number, lng2: number) => number,
): Landmark[] {
  const hits: Landmark[] = []
  for (const lm of landmarks) {
    const d = distanceFn(lat, lng, lm.lat, lm.lng)
    if (d <= lm.radius) hits.push(lm)
  }
  return hits
}
