import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LANG,
  LANGS,
  LABEL_LAYER_IDS,
  LANG_NAMES,
  LANG_NAME_FIELDS,
  detectLang,
  getMessages,
  interpolate,
  isLang,
  labelExpression,
  nextLang,
  resolvePoiName,
  t,
} from './index'
import { zhHant, type MessageKey } from './zh-Hant'
import { zhHans } from './zh-Hans'
import { en } from './en'
import { ja } from './ja'

describe('language registry', () => {
  it('four languages are supported', () => {
    expect(LANGS).toEqual(['zh-Hant', 'zh-Hans', 'en', 'ja'])
  })

  it('every language has a display name', () => {
    for (const lang of LANGS) {
      expect(LANG_NAMES[lang]).toBeTruthy()
    }
  })

  it('isLang accepts supported codes only', () => {
    expect(isLang('zh-Hant')).toBe(true)
    expect(isLang('ja')).toBe(true)
    expect(isLang('ko')).toBe(false)
    expect(isLang(null)).toBe(false)
  })

  it('nextLang cycles through all four', () => {
    expect(nextLang('zh-Hant')).toBe('zh-Hans')
    expect(nextLang('zh-Hans')).toBe('en')
    expect(nextLang('en')).toBe('ja')
    expect(nextLang('ja')).toBe('zh-Hant')
  })
})

describe('message tables', () => {
  it('all languages have the same key set as the base', () => {
    const baseKeys = Object.keys(zhHant).sort()
    expect(Object.keys(zhHans).sort()).toEqual(baseKeys)
    expect(Object.keys(en).sort()).toEqual(baseKeys)
    expect(Object.keys(ja).sort()).toEqual(baseKeys)
  })

  it('no translation is empty', () => {
    for (const table of [zhHant, zhHans, en, ja]) {
      for (const [key, value] of Object.entries(table)) {
        expect(value.length, `${key} is empty`).toBeGreaterThan(0)
      }
    }
  })

  it('placeholder sets match across languages', () => {
    const placeholders = (s: string) => (s.match(/\{(\w+)\}/g) ?? []).sort()
    for (const key of Object.keys(zhHant) as MessageKey[]) {
      const base = placeholders(zhHant[key])
      for (const [name, table] of Object.entries({ zhHans, en, ja })) {
        expect(placeholders(table[key]), `${name}.${key}`).toEqual(base)
      }
    }
  })
})

describe('t()', () => {
  it('returns the translation for a language', () => {
    expect(t('progress.title', 'zh-Hant')).toBe('探索度')
    expect(t('progress.title', 'en')).toBe('Exploration')
    expect(t('progress.title', 'ja')).toBe('探索度')
  })

  it('interpolates parameters', () => {
    expect(t('progress.show', 'zh-Hant', { percent: '37%' })).toBe('探索度 37%')
    expect(t('progress.show', 'en', { percent: '37%' })).toBe('Exploration 37%')
  })

  it('interpolates multiple parameters', () => {
    expect(t('settings.clearConfirm', 'zh-Hant', { count: 5 })).toContain('5')
  })

  it('leaves unknown placeholders untouched', () => {
    expect(interpolate('a {x} b', { y: 1 })).toBe('a {x} b')
  })

  it('falls back to base language for unknown language', () => {
    // @ts-expect-error 故意傳入不支援的語言
    expect(t('progress.title', 'ko')).toBe('探索度')
  })

  it('getMessages returns the correct table', () => {
    expect(getMessages('en')).toBe(en)
    // @ts-expect-error 故意傳入不支援的語言
    expect(getMessages('ko')).toBe(zhHant)
  })
})

describe('detectLang', () => {
  it('detects traditional chinese variants', () => {
    expect(detectLang(['zh-Hant'])).toBe('zh-Hant')
    expect(detectLang(['zh-TW'])).toBe('zh-Hant')
    expect(detectLang(['zh-HK'])).toBe('zh-Hant')
    expect(detectLang(['zh-MO'])).toBe('zh-Hant')
    expect(detectLang(['zh'])).toBe('zh-Hant')
  })

  it('detects simplified chinese variants', () => {
    expect(detectLang(['zh-Hans'])).toBe('zh-Hans')
    expect(detectLang(['zh-CN'])).toBe('zh-Hans')
    expect(detectLang(['zh-SG'])).toBe('zh-Hans')
  })

  it('detects english and japanese', () => {
    expect(detectLang(['en-US'])).toBe('en')
    expect(detectLang(['en'])).toBe('en')
    expect(detectLang(['ja-JP'])).toBe('ja')
    expect(detectLang(['ja'])).toBe('ja')
  })

  it('is case-insensitive', () => {
    expect(detectLang(['ZH-HANT'])).toBe('zh-Hant')
    expect(detectLang(['EN-us'])).toBe('en')
  })

  it('falls back to default for unsupported languages', () => {
    expect(detectLang(['ko-KR'])).toBe(DEFAULT_LANG)
    expect(detectLang(['fr'])).toBe(DEFAULT_LANG)
    expect(detectLang([])).toBe(DEFAULT_LANG)
    expect(detectLang(undefined)).toBe(DEFAULT_LANG)
  })

  it('uses the first supported language in the preference list', () => {
    expect(detectLang(['ko-KR', 'ja-JP', 'en'])).toBe('ja')
    expect(detectLang(['fr', 'en-US'])).toBe('en')
  })
})

describe('resolvePoiName', () => {
  const poi = { name: '太平山頂', nameEn: 'Victoria Peak' }

  it('traditional chinese shows the traditional name only', () => {
    expect(resolvePoiName(poi, 'zh-Hant')).toEqual({
      primary: '太平山頂',
      secondary: null,
    })
  })

  it('simplified chinese falls back to traditional', () => {
    expect(resolvePoiName(poi, 'zh-Hans')).toEqual({
      primary: '太平山頂',
      secondary: null,
    })
  })

  it('japanese falls back to traditional', () => {
    expect(resolvePoiName(poi, 'ja')).toEqual({
      primary: '太平山頂',
      secondary: null,
    })
  })

  it('english shows the english name', () => {
    expect(resolvePoiName(poi, 'en')).toEqual({
      primary: 'Victoria Peak',
      secondary: null,
    })
  })

  it('handles missing english name', () => {
    expect(resolvePoiName({ name: '某地', nameEn: null }, 'zh-Hant')).toEqual({
      primary: '某地',
      secondary: null,
    })
    expect(resolvePoiName({ name: '某地', nameEn: '  ' }, 'ja')).toEqual({
      primary: '某地',
      secondary: null,
    })
  })

  it('english mode falls back to traditional when no english name', () => {
    expect(resolvePoiName({ name: '某地', nameEn: null }, 'en')).toEqual({
      primary: '某地',
      secondary: null,
    })
  })
})

describe('labelExpression', () => {
  it('yields a single-language coalesce', () => {
    for (const lang of ['zh-Hant', 'zh-Hans', 'en', 'ja'] as const) {
      const expr = labelExpression(lang)
      expect(expr[0]).toBe('coalesce')
      // 單語：不得出現 concat（否則會拼接成雙行）
      expect(JSON.stringify(expr)).not.toContain('concat')
    }
  })

  it('prefers the target language then falls back', () => {
    for (const lang of ['zh-Hant', 'zh-Hans', 'en', 'ja'] as const) {
      const serialized = JSON.stringify(labelExpression(lang))
      expect(serialized).toContain('"name"')
      // 每個語言至少有一個對應欄位
      expect(LANG_NAME_FIELDS[lang].length).toBeGreaterThan(0)
      for (const field of LANG_NAME_FIELDS[lang]) {
        expect(serialized).toContain(field)
      }
    }
  })

  it('繁體中文優先用 name:zh（實測覆蓋率 96.5%，非 name:zh-Hant 的 12.8%）', () => {
    const serialized = JSON.stringify(labelExpression('zh-Hant'))
    expect(serialized).toContain('name:zh')
    // name:zh-Hant 只是次要備援
    expect(LANG_NAME_FIELDS['zh-Hant'][0]).toBe('name:zh')
    expect(LANG_NAME_FIELDS['zh-Hant']).toContain('name:zh-Hant')
  })

  it('未開啟英文標註時不得出現 concat', () => {
    for (const lang of ['zh-Hant', 'zh-Hans', 'en', 'ja'] as const) {
      expect(JSON.stringify(labelExpression(lang, false))).not.toContain('concat')
    }
  })

  it('英文標註以分隔符拼接，且僅非英文語言生效', () => {
    const zh = JSON.stringify(labelExpression('zh-Hant', true))
    expect(zh).toContain('concat')
    expect(zh).toContain('name:latin')
    // 英文主語言不需要雙語（本身就是英文）
    expect(JSON.stringify(labelExpression('en', true))).not.toContain('concat')
  })

  it('label layer ids are declared', () => {
    expect(LABEL_LAYER_IDS).toContain('places')
    expect(LABEL_LAYER_IDS).toContain('pois-important')
    expect(LABEL_LAYER_IDS).toContain('pois-dining')
    expect(LABEL_LAYER_IDS).toContain('pois-shopping')
  })
})
