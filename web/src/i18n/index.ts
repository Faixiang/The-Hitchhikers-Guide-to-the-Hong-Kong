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
/**
 * 各語言的顯示名稱。
 *
 * - `name`：該語言自己的名稱（用母語者看得懂的方式）
 * - `short`：極簡代碼（用於緊湊的按鈕）
 * - `native`：使用者可能會用的第二語言（用於英文介面的參考）
 */
export const LANG_NAMES: Record<
  Lang,
  { name: string; short: string; native: string }
> = {
  'zh-Hant': { name: '繁體中文', short: '繁', native: 'Chinese (Traditional)' },
  'zh-Hans': { name: '简体中文', short: '简', native: 'Chinese (Simplified)' },
  en: { name: 'English', short: 'EN', native: 'English' },
  ja: { name: '日本語', short: '日', native: 'Japanese' },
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
 * 各語言對應的底圖欄位名。
 *
 * ## 為何中文要用 `name:zh` 而非 `name:zh-Hant`
 *
 * 實測（OpenFreeMap planet，中環附近 1733 個 place + 335 個 mountain_peak）：
 *
 * | 欄位 | 有值 | 覆蓋率 |
 * |---|---|---|
 * | `name` | 1733 | 100% |
 * | `name:nonlatin` | 1733 | 100% |
 * | **`name:zh`** | **1672** | **96.5%** |
 * | `name:zh-Hant` | 222 | **12.8%** |
 * | `name:ja` | 265 | 15.3% |
 *
 * 舊版查 `name:zh-Hant`，導致 83% 的地名回退到英文 —— 這就是
 * 「中文介面下地區地點仍顯示英文」的根因。
 *
 * 改用 `name:zh` 後覆蓋率從 12.8% 升到 96.5%。
 *
 * 註：`name:zh` 在 OpenFreeMap 裡是**繁體**（實測「馬鞍山」「柏架山」）。
 * 若將來資料源改用簡體，需改回 `name:zh-Hans`。
 */
export const LANG_NAME_FIELDS: Record<Lang, string[]> = {
  'zh-Hant': ['name:zh', 'name:zh-Hant', 'name:nonlatin'],
  'zh-Hans': ['name:zh-Hans', 'name:zh', 'name:nonlatin'],
  en: ['name:en', 'name:latin'],
  ja: ['name:ja', 'name'],
}

/**
 * 產生底圖標註的 MapLibre text-field 表達式。
 *
 * @param lang 主語言
 * @param withEnglish 是否加上英文名（英文標註開關）
 *
 * ## 「英文標註」的含義
 *
 * 主語言是中文或日文時，可選擇在地名旁加上英文名：
 * `大帽山 · Tai Mo Shan`。
 *
 * **中文介面不需要雙語** —— 中文名永遠是主體，開關只控制「要不要額外加英文」；
 * 簡體介面也是一樣（簡體 + 英文，而非簡繁雙語）。
 *
 * 英文主語言時此開關無作用（本身就是英文）。
 *
 * ## 拼接方式的取捨
 *
 * 舊版（v0.2 之前）曾把中英直接相鄰拼接，實測有兩個問題：
 * 1. 英文名重複出現（例如「M+」顯示成兩行「M+」）
 * 2. 密集區域大幅增加標註高度，難以閱讀
 *
 * 因此改用分隔符拼接（` · `），並且英文只取 `name:latin`（純英文名），
 * 不會出現「馬鞍山 Ma On Shan」這種已含中文的欄位被重複拼接。
 */
export function labelExpression(lang: Lang, withEnglish = false): unknown[] {
  const fields = LANG_NAME_FIELDS[lang]

  // 單語：coalesce 回退鏈
  const single: unknown[] = ['coalesce']
  for (const f of fields) single.push(['get', f])
  single.push(['get', 'name'])

  // 英文主語言：本身就是英文，不需要額外加
  if (!withEnglish || lang === 'en') return single

  const latin = ['coalesce', ['get', 'name:latin'], ['get', 'name:en']]

  return [
    'case',
    // 沒有英文名 → 只顯示主語言
    ['==', ['get', 'name:latin'], ''],
    single,
    // 有英文名 → 「主語言 · English」
    ['concat', single, ' · ', latin],
  ]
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
