import {
  emptyUnlockedState,
  type DistrictCode,
  type UnlockedState,
} from '../model/District'

/**
 * 解鎖狀態持久化（v1.0）。
 *
 * 與打卡記錄分離存儲：
 * - `wanyou.checkIns.v1` —— v0.2 的打卡記錄（保留供遷移與相容）
 * - `wanyou.unlocked.v1` —— v1.0 的解鎖狀態（已解鎖地標/地區 + 探索度）
 *
 * 解鎖狀態可由打卡記錄重建（遷移用），但持久化後以本地狀態為準。
 */

const STORAGE_KEY = 'wanyou.unlocked.v1'

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/** 合法的區碼集合（用於過濾損毀資料）。 */
const VALID_CODES = new Set<string>([
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K',
  'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T',
])

/**
 * 正規化解鎖狀態 —— 過濾損毀或舊 schema 的欄位。
 *
 * 規則：
 * - `landmarks`：只保留字串 id，去重
 * - `districts`：只保留合法區碼
 * - `explore`：非負整數；缺失時由 landmarks 的授予值重算不可行（需地標表），
 *   故此處保留原值，呼叫端可用 `recomputeExplore()` 重算
 */
export function normalizeUnlockedState(raw: unknown): UnlockedState {
  if (typeof raw !== 'object' || raw === null) return emptyUnlockedState()
  const o = raw as Record<string, unknown>

  const landmarks: string[] = []
  if (Array.isArray(o.landmarks)) {
    for (const v of o.landmarks) {
      if (typeof v === 'string' && !landmarks.includes(v)) landmarks.push(v)
    }
  }

  const districts: DistrictCode[] = []
  if (Array.isArray(o.districts)) {
    for (const v of o.districts) {
      if (typeof v === 'string' && VALID_CODES.has(v) && !districts.includes(v as DistrictCode)) {
        districts.push(v as DistrictCode)
      }
    }
  }

  const explore =
    typeof o.explore === 'number' && Number.isFinite(o.explore)
      ? Math.max(0, Math.trunc(o.explore))
      : 0

  // 已授予定位探索度的區（v1.1）
  const visitedDistricts: DistrictCode[] = []
  if (Array.isArray(o.visitedDistricts)) {
    for (const v of o.visitedDistricts) {
      if (typeof v === 'string' && VALID_CODES.has(v) && !visitedDistricts.includes(v as DistrictCode)) {
        visitedDistricts.push(v as DistrictCode)
      }
    }
  }

  return { landmarks, districts, explore, visitedDistricts }
}

/** 讀取解鎖狀態。資料損毀時回傳空狀態而非拋錯。 */
export function loadUnlockedState(): UnlockedState {
  return normalizeUnlockedState(readJson(STORAGE_KEYS.unlocked))
}

/** 寫入解鎖狀態。回傳是否成功。 */
export function saveUnlockedState(state: UnlockedState): boolean {
  return writeJson(STORAGE_KEYS.unlocked, state)
}

/**
 * 依已解鎖地標的授予值重算探索度總額。
 *
 * 用於資料損毀、或地標表更新後（授予值變動）的校正。
 *
 * ## 定位授予的探索度（v1.1）
 *
 * 定位所在區也會授予探索度（`grantLocationExplore`），但那筆不在地標清單裡。
 * 因此重算時必須把「已訪問區的授予量」加回去，否則會把定位得來的探索度清零。
 */
export function recomputeExplore(
  state: UnlockedState,
  grants: Readonly<Record<string, number>>,
  locationGrants: Readonly<Record<string, number>> = {},
): UnlockedState {
  let sum = 0
  for (const id of state.landmarks) {
    sum += grants[id] ?? 0
  }
  // 加上定位授予的部分
  for (const code of state.visitedDistricts ?? []) {
    sum += locationGrants[code] ?? 0
  }
  return { ...state, explore: sum }
}

/** 清空解鎖狀態。 */
export function clearUnlockedState(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.unlocked)
  } catch {
    // 無法移除時靜默失敗
  }
}

const STORAGE_KEYS = {
  unlocked: STORAGE_KEY,
} as const
