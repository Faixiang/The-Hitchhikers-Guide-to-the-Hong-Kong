import { PoiDatasetParser } from '../poi/PoiDatasetParser'
import { CheckInMethod, type CheckIn, type PoiDataset } from '../model/Model'

/**
 * 本地持久化（S2）。
 *
 * 邊界（策劃書 §1.2 / AGENTS.md §4.6）：本地優先，無賬號、無雲同步。
 * 打卡記錄與設置只存 localStorage，提供 JSON 導入導出供用戶自行備份。
 *
 * 存儲鍵帶版本前綴，日後 schema 變更可平滑遷移。
 */

const STORAGE_KEYS = {
  checkIns: 'wanyou.checkIns.v1',
  settings: 'wanyou.settings.v1',
  dataset: 'wanyou.dataset.v1',
} as const

/** 讀寫 localStorage 的安全封裝：私密瀏覽模式或配額滿時不拋錯。 */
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

function removeKey(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // 無法移除時靜默失敗（不影響本次操作）
  }
}

// ---------------------------------------------------------------------------
// 打卡記錄
// ---------------------------------------------------------------------------

/** 從 localStorage 讀取全部打卡記錄。資料損毀時回傳空陣列而非拋錯。 */
export function loadCheckIns(): CheckIn[] {
  const rows = readJson<unknown>(STORAGE_KEYS.checkIns)
  if (!Array.isArray(rows)) return []
  // 逐筆校验基本形狀，過濾掉損毀或舊 schema 的資料
  return rows.filter((r): r is CheckIn => {
    if (typeof r !== 'object' || r === null) return false
    const c = r as Record<string, unknown>
    return (
      typeof c.poiId === 'string' &&
      typeof c.firstAt === 'number' &&
      typeof c.lastSeenAt === 'number'
    )
  })
}

/** 寫入全部打卡記錄。回傳是否成功（配額滿或隱私模式時可能失敗）。 */
export function saveCheckIns(checkIns: readonly CheckIn[]): boolean {
  return writeJson(STORAGE_KEYS.checkIns, checkIns)
}

/** 新增或更新單筆打卡記錄（以 poiId 為鍵，同一 POI 只保留一條）。 */
export function upsertCheckIn(checkIn: CheckIn): CheckIn[] {
  const all = loadCheckIns()
  const idx = all.findIndex((c) => c.poiId === checkIn.poiId)
  if (idx >= 0) {
    all[idx] = checkIn
  } else {
    all.push(checkIn)
  }
  saveCheckIns(all)
  return all
}

/** 刪除單筆打卡記錄。 */
export function removeCheckIn(poiId: string): CheckIn[] {
  const all = loadCheckIns().filter((c) => c.poiId !== poiId)
  saveCheckIns(all)
  return all
}

/** 清空全部打卡記錄。 */
export function clearCheckIns(): void {
  removeKey(STORAGE_KEYS.checkIns)
}

// ---------------------------------------------------------------------------
// 用戶設置
// ---------------------------------------------------------------------------

/** 用戶可調設置。預設值即產品策劃書 4.4 的參數。 */
export interface GuideSettings {
  /** 定位精度門限（米）。超過此精度只允許手動打卡。 */
  accuracyThresholdM: number
  /** 僅手動打卡：關閉自動到達偵測。 */
  manualModeOnly: boolean
}

export const DEFAULT_SETTINGS: GuideSettings = {
  accuracyThresholdM: 150,
  manualModeOnly: false,
}

/** 精度門限的允許範圍（米）。 */
export const ACCURACY_MIN_M = 20
export const ACCURACY_MAX_M = 500

export function loadSettings(): GuideSettings {
  const raw = readJson<Partial<GuideSettings>>(STORAGE_KEYS.settings)
  if (raw === null) return { ...DEFAULT_SETTINGS }
  const accuracy =
    typeof raw.accuracyThresholdM === 'number' && Number.isFinite(raw.accuracyThresholdM)
      ? Math.min(ACCURACY_MAX_M, Math.max(ACCURACY_MIN_M, Math.trunc(raw.accuracyThresholdM)))
      : DEFAULT_SETTINGS.accuracyThresholdM
  return {
    accuracyThresholdM: accuracy,
    manualModeOnly: raw.manualModeOnly === true,
  }
}

export function saveSettings(settings: GuideSettings): boolean {
  return writeJson(STORAGE_KEYS.settings, settings)
}

// ---------------------------------------------------------------------------
// POI 數據集
// ---------------------------------------------------------------------------

/** 內建 POI 清單的路徑（相對於網站根）。 */
export const BUNDLED_DATASET_URL = './poi/hk_v1.json'

/**
 * 載入內建 POI 清單。
 *
 * 回傳 null 表示載入或校驗失敗；呼叫端應據此顯示錯誤。
 */
export async function loadBundledDataset(
  fetchImpl: typeof fetch = fetch,
): Promise<PoiDataset | null> {
  try {
    const res = await fetchImpl(BUNDLED_DATASET_URL)
    if (!res.ok) return null
    return PoiDatasetParser.parse(await res.text())
  } catch {
    return null
  }
}

/**
 * 讀取用戶導入的自定義清單（優先於內建清單）。
 *
 * 存的是原始 JSON 字串；載入時重新走 Parser 校驗，
 * 確保舊版本遺留的損毀資料不會直接進系統。
 */
export function loadCustomDataset(): PoiDataset | null {
  const raw = readJson<string>(STORAGE_KEYS.dataset)
  if (typeof raw !== 'string') return null
  try {
    return PoiDatasetParser.parse(raw)
  } catch {
    return null
  }
}

/** 儲存用戶導入的清單（原始 JSON 字串）。 */
export function saveCustomDataset(rawJson: string): boolean {
  return writeJson(STORAGE_KEYS.dataset, rawJson)
}

/** 移除自定義清單，回到內建清單。 */
export function clearCustomDataset(): void {
  removeKey(STORAGE_KEYS.dataset)
}

// ---------------------------------------------------------------------------
// 導入 / 導出
// ---------------------------------------------------------------------------

/** 導出打卡記錄為 JSON 字串（含導出時間）。 */
export function exportCheckInsJson(checkIns: readonly CheckIn[], nowMs = Date.now()): string {
  return JSON.stringify(
    {
      exportedAt: nowMs,
      checkIns: [...checkIns],
    },
    null,
    2,
  )
}

/**
 * 從匯入的 JSON 解析打卡記錄。
 *
 * 回傳 null 表示格式不符；不修改現有資料（由呼叫端決定是否覆蓋）。
 */
export function parseImportedCheckIns(raw: string): CheckIn[] | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null) return null
  const rows = (parsed as { checkIns?: unknown }).checkIns
  if (!Array.isArray(rows)) return null

  const result: CheckIn[] = []
  for (const r of rows) {
    if (typeof r !== 'object' || r === null) continue
    const c = r as Record<string, unknown>
    if (
      typeof c.poiId === 'string' &&
      typeof c.firstAt === 'number' &&
      typeof c.lastSeenAt === 'number' &&
      typeof c.lat === 'number' &&
      typeof c.lng === 'number' &&
      typeof c.accuracyM === 'number' &&
      (c.method === CheckInMethod.AUTO || c.method === CheckInMethod.MANUAL)
    ) {
      result.push({
        poiId: c.poiId,
        firstAt: c.firstAt,
        lastSeenAt: c.lastSeenAt,
        lat: c.lat,
        lng: c.lng,
        accuracyM: c.accuracyM,
        method: c.method,
      })
    }
  }
  return result
}
