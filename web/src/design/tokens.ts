/**
 * 設計 token —— 色彩與尺寸的單一真源。
 *
 * 為什麼需要：先前配色散落兩處（mapStyle.ts 硬編碼地圖色、panels.css 硬編碼
 * 介面色），改主題時必須同步改多個檔案，容易不一致。
 *
 * 這裡定義的是**語意 token**（用途），不是具體色值。
 * 具體色值在 THEMES 裡，依主題切換。
 */

/** 主題代碼。 */
export type ThemeName = 'light' | 'dark'

/** 語意 token 的鍵。 */
export type TokenKey =
  | 'surfaceMap'
  | 'surfacePanel'
  | 'surfaceRaised'
  | 'inkPrimary'
  | 'inkSecondary'
  | 'inkTertiary'
  | 'accentLit'
  | 'accentUser'
  | 'borderSubtle'
  | 'danger'
  | 'shadow'

/** 一個主題的完整 token 值。 */
export type ThemeTokens = Record<TokenKey, string>

/**
 * 明亮主題。
 *
 * surfaceMap 刻意比 surfacePanel 深一階 —— 讓地圖與浮層有明度差，
 * 避免「糊成一片」（勘察時發現的問題）。
 */
export const LIGHT_TOKENS: ThemeTokens = {
  surfaceMap: '#F2EFE8',
  surfacePanel: 'rgba(252, 250, 246, 0.94)',
  surfaceRaised: '#FFFFFF',
  inkPrimary: '#14161A',
  inkSecondary: '#5C5C56',
  inkTertiary: '#8A8A84',
  accentLit: '#E8A33D',
  accentUser: '#2F6F62',
  borderSubtle: 'rgba(20, 22, 26, 0.10)',
  danger: '#9A2A20',
  shadow: 'rgba(20, 22, 26, 0.18)',
}

/**
 * 深色主題。
 *
 * accentLit 提亮為 #F0B254 —— 深底上原色對比不足。
 */
export const DARK_TOKENS: ThemeTokens = {
  surfaceMap: '#0E1014',
  surfacePanel: 'rgba(26, 29, 34, 0.92)',
  surfaceRaised: '#23272E',
  inkPrimary: '#F0EEE9',
  inkSecondary: '#A8A8A2',
  inkTertiary: '#6E6E68',
  accentLit: '#F0B254',
  accentUser: '#5FA893',
  borderSubtle: 'rgba(240, 238, 233, 0.10)',
  danger: '#E57368',
  shadow: 'rgba(0, 0, 0, 0.50)',
}

/** 所有主題。 */
/** 底圖專用色：道路保持中等對比，提示沿用 accentLit。 */
export const CARTOGRAPHY = {
  light: { vegetation: '#A4CE9C', park: '#C7DFC0', road: '#91918C', casing: '#E7E3DA', transit: '#24655F' },
  dark: { vegetation: '#294C38', park: '#203D31', road: '#717E90', casing: '#202833', transit: '#81CDBF' },
} as const

export const THEMES: Record<ThemeName, ThemeTokens> = {
  light: LIGHT_TOKENS,
  dark: DARK_TOKENS,
}

/**
 * POI 六分類色 —— 與 Android 版 `PoiCategory.color()` 一致。
 * 雙主題共用（已驗證深底可辨識）。
 */
export const CATEGORY_COLORS: Record<string, string> = {
  landmark: '#D08B3E',
  temple: '#C05A5A',
  market: '#8B7BC4',
  food: '#5FA36B',
  view: '#4A8FBF',
  trail: '#7A9A4E',
}

/** token 鍵轉 CSS 變數名（camelCase → --kebab-case）。 */
export function cssVarName(key: TokenKey): string {
  return '--' + key.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
}

/** 把一個主題的 token 寫成 CSS 變數對照表。 */
export function toCssVars(tokens: ThemeTokens): Record<string, string> {
  const out: Record<string, string> = {}
  for (const key of Object.keys(tokens) as TokenKey[]) {
    out[cssVarName(key)] = tokens[key]
  }
  return out
}

/** 把 token 套用到 documentElement（供首次載入與主題切換用）。 */
export function applyTokens(tokens: ThemeTokens, root: HTMLElement): void {
  for (const [name, value] of Object.entries(toCssVars(tokens))) {
    root.style.setProperty(name, value)
  }
}

/** 間距（4px 基數）。 */
export const SPACING = [4, 8, 12, 16, 20, 24, 32] as const

/** 圓角。 */
export const RADIUS = {
  control: 10,
  card: 16,
  promptTop: 20,
  promptBottom: 16,
  chip: 4,
} as const

/** 觸控目標最小尺寸（px）。 */
export const TOUCH_TARGET_MIN = 44

/** 字體層級。 */
export const TYPE_SCALE = {
  display: { size: 32, lineHeight: 1.1, weight: 600 },
  title: { size: 22, lineHeight: 1.25, weight: 600 },
  heading: { size: 16, lineHeight: 1.3, weight: 600 },
  section: { size: 13, lineHeight: 1.4, weight: 600, letterSpacing: 0.06 },
  body: { size: 15, lineHeight: 1.5, weight: 400 },
  label: { size: 13, lineHeight: 1.4, weight: 500 },
  caption: { size: 12, lineHeight: 1.5, weight: 400 },
  micro: { size: 11, lineHeight: 1.5, weight: 400 },
} as const

/** 系統字體堆疊（維持系統字體，零額外下載）。 */
export const FONT_STACK =
  "system-ui, -apple-system, 'Segoe UI', 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', sans-serif"
