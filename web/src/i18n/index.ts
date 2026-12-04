import { zhHant, type MessageKey, type Messages } from './zh-Hant'
import { zhHans } from './zh-Hans'
import { en } from './en'
import { ja } from './ja'

/**
 * 多語言核心。
 *
 * 設計要點：
 * 1. 繁體為基準，缺鍵回退繁體（絕不顯示 key 本身）
 * 2. 底圖標註語言跟隨介面語言
 * 3. POI 與標註一律雙語（該語言 + 英文），英文介面下單語
 */

export type Lang = 'zh-Hant' | 'zh-Hans' | 'en' | 'ja'

/** 所有支援的語言（循環切換順序）。 */
export const LANGS: readonly Lang[] = ['zh-Hant', 'zh-Hans', 'en', 'ja']

/** 語言顯示名稱。 */
export const LANG_NAMES: Record<Lang, string> = {
  'zh-Hant': '繁體中文',
  'zh-Hans': '简体中文',
  en: 'English',
  ja: '日本語',
}

const MESSAGES: Record<Lang, Messages> = {
  'zh-Hant': zhHant,
  'zh-Hans': zhHans,
  en,
  ja,
}

/** 預設語言。 */
export const DEFAULT_LANG: Lang = 'zh-Hant'

/** 值是否為支援的語言代碼。 */
export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && (LANGS as readonly string[]).includes(value)
}

/**
 * 依瀏覽器語言偏好自動偵測。
 *
 * 對應規則：
 *   zh-Hant / zh-TW / zh-HK / zh-MO → zh-Hant
 *   zh-Hans / zh-CN / zh-SG / zh-MY → zh-Hans
 *   en-*                            → en
 *   ja-*                            → ja
 *   其他                             → 預設（zh-Hant）
 */
export function detectLang(languages: readonly string[] | undefined): Lang {
  if (!languages || languages.length === 0) return DEFAULT_LANG

  for (const raw of languages) {
    const tag = raw.toLowerCase()
    if (tag.startsWith('zh')) {
      if (
        tag.includes('hant') ||
        tag.includes('-tw') ||
        tag.includes('-hk') ||
        tag.includes('-mo')
      ) {
        return 'zh-Hant'
      }
      if (
        tag.includes('hans') ||
        tag.includes('-cn') ||
        tag.includes('-sg') ||
        tag.includes('-my')
      ) {
        return 'zh-Hans'
      }
      // 裸 zh 視為繁體（產品面向香港）
      return 'zh-Hant'
    }
    if (tag.startsWith('en')) return 'en'
    if (tag.startsWith('ja')) return 'ja'
  }
  return DEFAULT_LANG
}

/** 從 navigator 取得語言偏好（安全處理 SSR / 測試環境）。 */
export function detectLangFromNavigator(): Lang {
  if (typeof navigator === 'undefined') return DEFAULT_LANG
  const list =
    navigator.languages && navigator.languages.length > 0
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : undefined
  return detectLang(list)
}

/** 替換字串中的 {name} 佔位符。 */
export function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const v = params[key]
    return v === undefined ? match : String(v)
  })
}

/**
 * 取得翻譯字串。
 *
 * 缺鍵時回退繁體；繁體也缺（理論上不會）則回傳 key 本身。
 */
export function t(key: MessageKey, lang: Lang, params?: Record<string, string | number>): string {
  const table = MESSAGES[lang] ?? MESSAGES[DEFAULT_LANG]
  const template = table[key] ?? MESSAGES[DEFAULT_LANG][key] ?? key
  return interpolate(template, params)
}

/** 取得語言的完整訊息表（供 React Context 使用）。 */
export function getMessages(lang: Lang): Messages {
  return MESSAGES[lang] ?? MESSAGES[DEFAULT_LANG]
}

// ---------------------------------------------------------------------------
// 雙語名稱解析
// ---------------------------------------------------------------------------

/** 自建 POI 的多語言欄位。 */
export interface LocalizedPoi {
  name: string
  nameEn: string | null
}

/**
 * 解析自建 POI 的顯示名稱（單語）。
 *
 * 設計變更：內部測試結論 —— 取消雙語，只顯示對應語言。
 *
 * 自建 POI 只有繁體（name）與英文（nameEn）：
 * - zh-Hant → 繁體名
 * - zh-Hans / ja → 無對應資料，fallback 繁體名
 * - en → 英文名（無則 fallback 繁體名）
 *
 * secondary 一律為 null（保留欄位以維持介面相容）。
 */
export function resolvePoiName(
  poi: LocalizedPoi,
  lang: Lang,
): { primary: string; secondary: string | null } {
  const enName = poi.nameEn && poi.nameEn.trim().length > 0 ? poi.nameEn : null

  if (lang === 'en') {
    // 英文介面：單語。沒有英文名時回退繁體
    return { primary: enName ?? poi.name, secondary: null }
  }

  // 中文與日文介面：自建 POI 只有繁體資料
  return { primary: poi.name, secondary: null }
}

/**
 * 產生底圖標註的 MapLibre text-field 表達式（單語）。
 *
 * 只顯示目標語言的名稱，不再附加英文（設計變更：內部測試結論）。
 *
 * 雙語的問題：拼接會讓英文名重複出現（例如「M+」顯示成兩行「M+」），
 * 且在密集區域大幅增加標註高度，難以閱讀。
 *
 * fallback 鏈：`name:<lang>` → `name:en` → `name`
 */
export function labelExpression(lang: Lang): unknown[] {
  return ['coalesce', ['get', `name:${lang}`], ['get', 'name:en'], ['get', 'name']]
}

/** 需隨語言更新 text-field 的圖層 id。 */
export const LABEL_LAYER_IDS: readonly string[] = [
  'places',
  'mountain-peaks',
  'pois-important',
  'pois-dining',
  'pois-shopping',
]

/** 語言循環切換（供地圖上的快速切換按鈕用）。 */
export function nextLang(lang: Lang): Lang {
  const idx = LANGS.indexOf(lang)
  return LANGS[(idx + 1) % LANGS.length] as Lang
}

export type { MessageKey, Messages }
export { zhHant, zhHans, en, ja }
