import { THEMES, applyTokens, type ThemeName } from './tokens'

/**
 * 主題解析（純函數，無 DOM 依賴 → 可直接單元測試）。
 *
 * 三種模式：
 * - auto  ：依本地時間在 dayStart / nightStart 之間切換
 * - light ：永遠明亮
 * - dark  ：永遠深色
 */

export type ThemeMode = 'auto' | 'light' | 'dark'

/** 預設模式。 */
export const DEFAULT_THEME_MODE: ThemeMode = 'auto'

/** 預設日間開始時間（小時，0–23）。 */
export const DEFAULT_DAY_START_HOUR = 6

/** 預設夜間開始時間（小時，0–23）。 */
export const DEFAULT_NIGHT_START_HOUR = 18

/** 小時的合法範圍。 */
export const HOUR_MIN = 0
export const HOUR_MAX = 23

/** 把任意數值夾限到合法小時範圍；非數字則回傳 fallback。 */
export function clampHour(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(HOUR_MAX, Math.max(HOUR_MIN, Math.trunc(value)))
}

/** 模式是否合法。 */
export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'auto' || value === 'light' || value === 'dark'
}

/**
 * 依小時判斷應使用的主題。
 *
 * 規則：`dayStart ≤ hour < nightStart` → 明亮，否則深色。
 * 跨午夜正確處理：dayStart=6、nightStart=18 時，凌晨 02:00 為深色。
 *
 * 若 dayStart === nightStart，視為全天明亮（避免無意義閃爍）。
 */
export function themeForHour(hour: number, dayStart: number, nightStart: number): ThemeName {
  const h = clampHour(hour, 0)
  const d = clampHour(dayStart, DEFAULT_DAY_START_HOUR)
  const n = clampHour(nightStart, DEFAULT_NIGHT_START_HOUR)

  if (d === n) return 'light'
  if (d < n) return h >= d && h < n ? 'light' : 'dark'
  // 跨午夜：例如 dayStart=20、nightStart=6
  return h >= d || h < n ? 'light' : 'dark'
}

export interface ResolveThemeInput {
  mode: ThemeMode
  /** 目前本地時間的小時（0–23）。 */
  hour: number
  dayStartHour: number
  nightStartHour: number
}

/**
 * 解析最終主題。
 *
 * auto 模式依時間判斷；light / dark 直接回傳。
 */
export function resolveTheme(input: ResolveThemeInput): ThemeName {
  const { mode, hour, dayStartHour, nightStartHour } = input
  if (mode === 'light') return 'light'
  if (mode === 'dark') return 'dark'
  return themeForHour(hour, dayStartHour, nightStartHour)
}

/**
 * 把主題套用到 document。
 *
 * 同時設定 `data-theme`（供 CSS 選擇器）與 CSS 變數（供 token 使用）。
 */
export function applyTheme(theme: ThemeName, doc: Document = document): void {
  const root = doc.documentElement
  root.dataset.theme = theme
  applyTokens(THEMES[theme], root)
  // 讓瀏覽器原生控件（捲軸、表單）跟隨主題
  root.style.colorScheme = theme
}

/** 取得目前本地小時。 */
export function currentHour(now: Date = new Date()): number {
  return now.getHours()
}

/**
 * 每分鐘檢查一次是否跨越切換點。
 *
 * 回傳清理函式。切換精度需求為分鐘級，60 秒輪詢足夠。
 */
export function watchThemeChange(
  getInput: () => ResolveThemeInput,
  onChange: (theme: ThemeName) => void,
  intervalMs = 60_000,
): () => void {
  let last = resolveTheme(getInput())
  const timer = setInterval(() => {
    const next = resolveTheme(getInput())
    if (next !== last) {
      last = next
      onChange(next)
    }
  }, intervalMs)
  return () => clearInterval(timer)
}
