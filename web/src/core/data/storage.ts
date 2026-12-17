import { PoiDatasetParser } from '../poi/PoiDatasetParser'
import type { Landmark } from '../model/District'
import { loadPilot, parsePilot, type PilotData } from './explorationStorage'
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

/** 主題模式。 */
export type ThemeMode = 'auto' | 'light' | 'dark'

/** 支援的顯示語言。 */
export type Lang = 'zh-Hant' | 'zh-Hans' | 'en' | 'ja'

/** 3D 建築過濾模式。 */
export type BuildingFilterMode = 'all' | 'hide-village'

/** 用戶可調設置。預設值即產品策劃書 4.4 的參數。 */
export interface GuideSettings {
  /** 定位精度門限（米）。超過此精度只允許手動打卡。 */
  accuracyThresholdM: number
  /** 僅手動打卡：關閉自動到達偵測。 */
  manualModeOnly: boolean

  // --- 主題（設計規格 §5）---
  /** 主題模式；auto 依時間在 dayStartHour / nightStartHour 之間切換。 */
  themeMode: ThemeMode
  /** 日間開始時間（小時，0–23）。 */
  dayStartHour: number
  /** 夜間開始時間（小時，0–23）。 */
  nightStartHour: number

  // --- 地圖顯示（設計規格 §7）---
  /** 是否顯示 3D 建築拉伸。 */
  show3dBuildings: boolean
  /** 是否顯示餐飲標註。 */
  showDiningLabels: boolean
  /** 是否顯示購物標註。 */
  showShoppingLabels: boolean
  /** 3D 建築過濾：隱藏無名且低層的村屋。 */
  buildingFilter: BuildingFilterMode
  /** 是否顯示十八區分區上色。 */
  showDistricts: boolean
  showInformation: boolean
  showLandmarks: boolean
  hiddenIds: string[]
  revisitIds: string[]
  /**
   * 設置結構版本（用於一次性遷移）。
   *
   * v2：2026-12-12 —— 移除「淡化香港以外」功能。
   *     讀到 v1（無版本號）的舊設置時，丟棄殘留的 dimOutside 欄位。
   */
  settingsVersion: number
  /** 是否載入地形（3D 視角的山巒起伏）。關閉可省下約 17 個請求。 */
  showTerrain: boolean
  /** 地名是否雙語（顯示「中文 · English」）。僅對非英文主語言有效。 */
  englishLabels: boolean
  /** 是否啟用指南針（顯示裝置方位角）。預設關閉 —— iOS 需使用者授權。 */
  showCompass: boolean

  // --- 語言（設計規格 §6）---
  /** 手動指定的語言；null 表示依瀏覽器自動偵測。 */
  lang: Lang | null
}

/**
 * 設置結構版本。
 *
 * v2 = 境外淡化預設關閉（2026-12-12）。
 */
export const SETTINGS_VERSION = 2

export const DEFAULT_SETTINGS: GuideSettings = {
  accuracyThresholdM: 150,
  manualModeOnly: false,
  themeMode: 'auto',
  dayStartHour: 6,
  nightStartHour: 18,
  show3dBuildings: true,
  showDiningLabels: false,
  showShoppingLabels: false,
  buildingFilter: 'hide-village',
  showDistricts: true,
  showInformation: true,
  showLandmarks: true,
  hiddenIds: [],
  revisitIds: [],
  showTerrain: true,
  englishLabels: false,
  showCompass: false,
  lang: null,
  settingsVersion: SETTINGS_VERSION,
}

/** 精度門限的允許範圍（米）。 */
export const ACCURACY_MIN_M = 20
export const ACCURACY_MAX_M = 500

/** 小時的允許範圍。 */
export const HOUR_MIN = 0
export const HOUR_MAX = 23

const THEME_MODES: readonly ThemeMode[] = ['auto', 'light', 'dark']
const LANGS: readonly Lang[] = ['zh-Hant', 'zh-Hans', 'en', 'ja']
const BUILDING_FILTERS: readonly BuildingFilterMode[] = ['hide-village', 'all']

function isThemeMode(v: unknown): v is ThemeMode {
  return typeof v === 'string' && (THEME_MODES as readonly string[]).includes(v)
}

function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v)
}

function isBuildingFilterMode(v: unknown): v is BuildingFilterMode {
  return typeof v === 'string' && (BUILDING_FILTERS as readonly string[]).includes(v)
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(v)))
}

/**
 * 把任意輸入正規化為合法設定。
 *
 * 單一真源：loadSettings 與 parseBackup 都走這裡，
 * 避免兩處的夾限與 fallback 邏輯不一致。
 */
function displayIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return []
  return [...new Set(ids.filter((id): id is string => typeof id === 'string' && /^[a-z0-9-]+$/.test(id)))]
}

export function normalizeSettings(raw: Partial<GuideSettings> | null | undefined): GuideSettings {
  if (raw === null || raw === undefined) return { ...DEFAULT_SETTINGS }

  /**
   * 一次性遷移：v1 → v2。
   *
   * v2（2026-12-12）：移除「淡化香港以外」功能（使用者要求整張地圖正常顯示）。
   *
   * 舊用戶的 localStorage 裡會殘留 dimOutside 欄位 ——
   * normalizeSettings 只取用已知的欄位，那個殘留值會被自然丟棄。
   * 寫回版本號由 loadSettings 負責。
   */

  return {
    accuracyThresholdM: clampInt(
      raw.accuracyThresholdM,
      ACCURACY_MIN_M,
      ACCURACY_MAX_M,
      DEFAULT_SETTINGS.accuracyThresholdM,
    ),
    manualModeOnly: raw.manualModeOnly === true,
    themeMode: isThemeMode(raw.themeMode) ? raw.themeMode : DEFAULT_SETTINGS.themeMode,
    dayStartHour: clampInt(raw.dayStartHour, HOUR_MIN, HOUR_MAX, DEFAULT_SETTINGS.dayStartHour),
    nightStartHour: clampInt(
      raw.nightStartHour,
      HOUR_MIN,
      HOUR_MAX,
      DEFAULT_SETTINGS.nightStartHour,
    ),
    show3dBuildings:
      typeof raw.show3dBuildings === 'boolean'
        ? raw.show3dBuildings
        : DEFAULT_SETTINGS.show3dBuildings,
    showDiningLabels:
      typeof raw.showDiningLabels === 'boolean'
        ? raw.showDiningLabels
        : DEFAULT_SETTINGS.showDiningLabels,
    showShoppingLabels:
      typeof raw.showShoppingLabels === 'boolean'
        ? raw.showShoppingLabels
        : DEFAULT_SETTINGS.showShoppingLabels,
    buildingFilter: isBuildingFilterMode(raw.buildingFilter)
      ? raw.buildingFilter
      : DEFAULT_SETTINGS.buildingFilter,
    showInformation: raw.showInformation !== false,
    showLandmarks: raw.showLandmarks !== false,
    hiddenIds: displayIds(raw.hiddenIds),
    revisitIds: displayIds(raw.revisitIds),
    showDistricts:
      typeof raw.showDistricts === 'boolean' ? raw.showDistricts : DEFAULT_SETTINGS.showDistricts,
    showTerrain:
      typeof raw.showTerrain === 'boolean' ? raw.showTerrain : DEFAULT_SETTINGS.showTerrain,
    englishLabels:
      typeof raw.englishLabels === 'boolean'
        ? raw.englishLabels
        : DEFAULT_SETTINGS.englishLabels,
    showCompass:
      typeof raw.showCompass === 'boolean' ? raw.showCompass : DEFAULT_SETTINGS.showCompass,
    // lang 允許 null（自動偵測）；其他非法值一律回退 null
    lang: isLang(raw.lang) ? raw.lang : null,
    settingsVersion: SETTINGS_VERSION,
  }
}

/**
 * 讀取設置。
 *
 * 對缺欄位補預設值 —— 舊用戶的設定不會因為新增欄位而失效。
 * 非法值一律回退預設，不拋錯。
 */
export function loadSettings(): GuideSettings {
  const raw = readJson<Partial<GuideSettings>>(STORAGE_KEYS.settings)
  const normalized = normalizeSettings(raw)
  /**
   * 一次性遷移需要寫回。
   *
   * 若舊設置（無 settingsVersion）被降級過，寫回後就會帶上版本號，
   * 下次載入不會重複遷移 —— 使用者之後的選擇也不會被覆蓋。
   */
  if (typeof raw?.settingsVersion !== 'number' || raw.settingsVersion < SETTINGS_VERSION) {
    writeJson(STORAGE_KEYS.settings, normalized)
  }
  return normalized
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

/** 完整備份的格式版本。 */
export const BACKUP_FORMAT_VERSION = 2

/** 完整備份檔的內容。 */
export interface BackupFile {
  pilot?: PilotData
  /** 格式版本；用於日後相容性判斷。 */
  formatVersion: number
  /** 匯出時間（毫秒）。 */
  exportedAt: number
  /** 應用版本，供人工識別。 */
  appVersion: string
  checkIns: CheckIn[]
  settings: GuideSettings
  /** 自定義 POI 清單的原始 JSON；未自定義時為 null。 */
  customDataset: string | null
}

/**
 * 匯出完整備份（含打卡記錄、設置、自定義清單）。
 *
 * 純遊客模式下這是唯一的跨裝置與備份手段，故必須完整。
 */
export function exportBackup(
  checkIns: readonly CheckIn[],
  settings: GuideSettings,
  customDatasetRaw: string | null,
  nowMs = Date.now(),
  pilot: PilotData = loadPilot(),
): string {
  const payload: BackupFile = {
    pilot,
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: nowMs,
    appVersion: '0.2.0-beta',
    checkIns: [...checkIns],
    settings,
    customDataset: customDatasetRaw,
  }
  return JSON.stringify(payload, null, 2)
}

/** 解析備份檔的結果。 */
export type BackupParseResult =
  | { ok: true; backup: BackupFile }
  | { ok: false; error: string }

/**
 * 解析完整備份檔。
 *
 * 不修改任何現有資料；由呼叫端決定如何套用。
 * 格式不符或版本過新時回傳錯誤，不做部分解析（避免半套用）。
 */
export function parseBackup(raw: string, guide: readonly Landmark[] = []): BackupParseResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, error: '檔案不是合法的 JSON' }
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: '檔案格式不符（根節點應為物件）' }
  }

  const obj = parsed as Record<string, unknown>

  // 格式版本檢查
  const version = obj.formatVersion
  if (typeof version !== 'number') {
    return { ok: false, error: '缺少 formatVersion 欄位' }
  }
  if (version > BACKUP_FORMAT_VERSION) {
    return {
      ok: false,
      error: `備份檔版本（v${version}）比目前支援的（v${BACKUP_FORMAT_VERSION}）新，請更新應用`,
    }
  }

  if (version !== 1 && version !== 2) return { ok: false, error: 'formatVersion' }
  const pilot = version === 2 ? parsePilot(obj.pilot, true, guide) : null
  if (version === 2 && !pilot) return { ok: false, error: 'pilot' }

  // 打卡記錄
  if (!Array.isArray(obj.checkIns)) {
    return { ok: false, error: '缺少 checkIns 欄位或格式不符' }
  }
  const checkIns: CheckIn[] = []
  for (const r of obj.checkIns) {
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
      checkIns.push({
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

  // 設置（缺省時用預設值，容忍舊版備份）
  const settings = normalizeSettings(obj.settings as Partial<GuideSettings> | undefined)

  // 自定義清單（選用）
  let customDataset: string | null = null
  if (typeof obj.customDataset === 'string') {
    // 匯入前先校驗；不合格的清單視為未提供（不阻止打卡記錄的匯入）
    try {
      PoiDatasetParser.parse(obj.customDataset)
      customDataset = obj.customDataset
    } catch {
      customDataset = null
    }
  }

  return {
    ok: true,
    backup: {
      formatVersion: version,
      ...(pilot ? { pilot } : {}),
      exportedAt: typeof obj.exportedAt === 'number' ? obj.exportedAt : 0,
      appVersion: typeof obj.appVersion === 'string' ? obj.appVersion : 'unknown',
      checkIns,
      settings,
      customDataset,
    },
  }
}

/**
 * 合併匯入的打卡記錄與現有記錄。
 *
 * 規則與 CheckInWriter.record() 一致：
 * - firstAt 取較早（首次打卡不變）
 * - lastSeenAt 取較晚
 * - method 只能由 MANUAL 升級為 AUTO，不可降級
 * - 座標與精度取 lastSeenAt 較晚者那筆
 *
 * 回傳合併後的完整清單（不修改 localStorage，由呼叫端決定）。
 */
export function mergeCheckIns(
  existing: readonly CheckIn[],
  incoming: readonly CheckIn[],
): CheckIn[] {
  const byPoi = new Map<string, CheckIn>()
  for (const c of existing) {
    byPoi.set(c.poiId, c)
  }

  for (const inc of incoming) {
    const cur = byPoi.get(inc.poiId)
    if (!cur) {
      byPoi.set(inc.poiId, inc)
      continue
    }
    // 以 lastSeenAt 較晚者為基準
    const later = inc.lastSeenAt >= cur.lastSeenAt ? inc : cur
    byPoi.set(inc.poiId, {
      poiId: cur.poiId,
      firstAt: Math.min(cur.firstAt, inc.firstAt),
      lastSeenAt: Math.max(cur.lastSeenAt, inc.lastSeenAt),
      lat: later.lat,
      lng: later.lng,
      accuracyM: later.accuracyM,
      // MANUAL → AUTO 可升級，不可降級
      method:
        cur.method === CheckInMethod.MANUAL && inc.method === CheckInMethod.AUTO
          ? CheckInMethod.AUTO
          : cur.method === CheckInMethod.AUTO
            ? CheckInMethod.AUTO
            : inc.method,
    })
  }

  return [...byPoi.values()]
}

/** 讀取自定義清單的原始 JSON 字串（供匯出使用）。 */
export function loadCustomDatasetRaw(): string | null {
  const raw = readJson<string>(STORAGE_KEYS.dataset)
  return typeof raw === 'string' ? raw : null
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
