import { describe, expect, it } from 'vitest'
import {
  DEFAULT_DAY_START_HOUR,
  DEFAULT_NIGHT_START_HOUR,
  clampHour,
  isThemeMode,
  resolveTheme,
  themeForHour,
} from './theme'
import {
  CATEGORY_COLORS,
  DARK_TOKENS,
  LIGHT_TOKENS,
  THEMES,
  cssVarName,
  toCssVars,
} from './tokens'
import { MAP_THEMES, PAINT_UPDATES, PAINT_UPDATE_LAYER_IDS, applyMapTheme } from './mapPaint'

describe('tokens', () => {
  it('both themes define every token', () => {
    const lightKeys = Object.keys(LIGHT_TOKENS).sort()
    const darkKeys = Object.keys(DARK_TOKENS).sort()
    expect(lightKeys).toEqual(darkKeys)
    expect(lightKeys.length).toBeGreaterThan(8)
  })

  it('both themes are registered', () => {
    expect(THEMES.light).toBe(LIGHT_TOKENS)
    expect(THEMES.dark).toBe(DARK_TOKENS)
  })

  it('dark theme is actually darker than light', () => {
    // surfaceMap 必須是深色
    expect(DARK_TOKENS.surfaceMap.toLowerCase()).toMatch(/^#0|^#1/)
    expect(LIGHT_TOKENS.surfaceMap.toLowerCase()).toMatch(/^#f/)
  })

  it('accent is brightened in dark theme for contrast', () => {
    expect(LIGHT_TOKENS.accentLit).toBe('#E8A33D')
    expect(DARK_TOKENS.accentLit).toBe('#F0B254')
  })

  it('css var names are kebab-case', () => {
    expect(cssVarName('surfaceMap')).toBe('--surface-map')
    expect(cssVarName('inkPrimary')).toBe('--ink-primary')
    expect(cssVarName('borderSubtle')).toBe('--border-subtle')
  })

  it('toCssVars covers all tokens', () => {
    const vars = toCssVars(LIGHT_TOKENS)
    expect(Object.keys(vars)).toHaveLength(Object.keys(LIGHT_TOKENS).length)
    expect(vars['--surface-map']).toBe(LIGHT_TOKENS.surfaceMap)
  })

  it('six category colors are defined', () => {
    expect(Object.keys(CATEGORY_COLORS).sort()).toEqual([
      'food',
      'landmark',
      'market',
      'temple',
      'trail',
      'view',
    ])
  })
})

describe('themeForHour', () => {
  it('defaults are 6 and 18', () => {
    expect(DEFAULT_DAY_START_HOUR).toBe(6)
    expect(DEFAULT_NIGHT_START_HOUR).toBe(18)
  })

  it('daytime hours are light', () => {
    expect(themeForHour(6, 6, 18)).toBe('light')
    expect(themeForHour(12, 6, 18)).toBe('light')
    expect(themeForHour(17, 6, 18)).toBe('light')
  })

  it('night hours are dark', () => {
    expect(themeForHour(18, 6, 18)).toBe('dark')
    expect(themeForHour(23, 6, 18)).toBe('dark')
    expect(themeForHour(2, 6, 18)).toBe('dark')
    expect(themeForHour(5, 6, 18)).toBe('dark')
  })

  it('boundaries are inclusive for day start, exclusive for night start', () => {
    expect(themeForHour(5, 6, 18)).toBe('dark')
    expect(themeForHour(6, 6, 18)).toBe('light')
    expect(themeForHour(17, 6, 18)).toBe('light')
    expect(themeForHour(18, 6, 18)).toBe('dark')
  })

  it('handles midnight-crossing configuration', () => {
    // dayStart=20, nightStart=6 → 夜間時段跨午夜
    expect(themeForHour(20, 20, 6)).toBe('light')
    expect(themeForHour(23, 20, 6)).toBe('light')
    expect(themeForHour(2, 20, 6)).toBe('light')
    expect(themeForHour(5, 20, 6)).toBe('light')
    expect(themeForHour(6, 20, 6)).toBe('dark')
    expect(themeForHour(12, 20, 6)).toBe('dark')
  })

  it('equal start and end yields light to avoid flicker', () => {
    expect(themeForHour(0, 6, 6)).toBe('light')
    expect(themeForHour(12, 6, 6)).toBe('light')
  })

  it('clamps out-of-range hours', () => {
    expect(themeForHour(-5, 6, 18)).toBe('dark')
    expect(themeForHour(99, 6, 18)).toBe('dark')
  })
})

describe('clampHour', () => {
  it('clamps to 0-23', () => {
    expect(clampHour(-1, 6)).toBe(0)
    expect(clampHour(24, 6)).toBe(23)
    expect(clampHour(12, 6)).toBe(12)
  })

  it('falls back for non-numbers', () => {
    expect(clampHour('abc', 6)).toBe(6)
    expect(clampHour(null, 6)).toBe(6)
    expect(clampHour(Number.NaN, 6)).toBe(6)
  })

  it('truncates decimals', () => {
    expect(clampHour(6.9, 0)).toBe(6)
  })
})

describe('isThemeMode', () => {
  it('accepts valid modes', () => {
    expect(isThemeMode('auto')).toBe(true)
    expect(isThemeMode('light')).toBe(true)
    expect(isThemeMode('dark')).toBe(true)
  })

  it('rejects invalid modes', () => {
    expect(isThemeMode('sepia')).toBe(false)
    expect(isThemeMode(null)).toBe(false)
    expect(isThemeMode(1)).toBe(false)
  })
})

describe('resolveTheme', () => {
  it('light mode always returns light', () => {
    expect(resolveTheme({ mode: 'light', hour: 2, dayStartHour: 6, nightStartHour: 18 })).toBe('light')
  })

  it('dark mode always returns dark', () => {
    expect(resolveTheme({ mode: 'dark', hour: 12, dayStartHour: 6, nightStartHour: 18 })).toBe('dark')
  })

  it('auto mode respects time', () => {
    expect(resolveTheme({ mode: 'auto', hour: 12, dayStartHour: 6, nightStartHour: 18 })).toBe('light')
    expect(resolveTheme({ mode: 'auto', hour: 2, dayStartHour: 6, nightStartHour: 18 })).toBe('dark')
  })

  it('auto mode respects custom hours', () => {
    expect(resolveTheme({ mode: 'auto', hour: 8, dayStartHour: 9, nightStartHour: 20 })).toBe('dark')
    expect(resolveTheme({ mode: 'auto', hour: 10, dayStartHour: 9, nightStartHour: 20 })).toBe('light')
  })
})

describe('mapPaint', () => {
  it('both map themes define the same color keys', () => {
    expect(Object.keys(MAP_THEMES.light).sort()).toEqual(Object.keys(MAP_THEMES.dark).sort())
  })

  it('dark map background is dark', () => {
    expect(MAP_THEMES.dark.background.toLowerCase()).toMatch(/^#0/)
    expect(MAP_THEMES.light.background.toLowerCase()).toMatch(/^#f/)
  })

  it('paint updates cover all expected layers', () => {
    const expected = [
      'background',
      'landcover',
      'landuse',
      'park',
      'water',
      'waterway',
      'roads-casing',
      'roads',
      'buildings-flat',
      'buildings-3d',
      'places',
      'mountain-peaks',
      'pois-important',
      'pois-dining',
      'pois-shopping',
      'poi-unlit-layer',
      'poi-lit-layer',
      'poi-labels',
      'poi-labels-unlit',
    ]
    for (const id of expected) {
      expect(PAINT_UPDATE_LAYER_IDS).toContain(id)
    }
  })

  it('paint updates have valid color accessors', () => {
    for (const u of PAINT_UPDATES) {
      expect(typeof u.color(MAP_THEMES.light)).toBe('string')
      expect(typeof u.color(MAP_THEMES.dark)).toBe('string')
      expect(u.layerId.length).toBeGreaterThan(0)
      expect(u.property.length).toBeGreaterThan(0)
    }
  })

  it('applyMapTheme updates existing layers and skips missing ones', () => {
    const calls: Array<[string, string, unknown]> = []
    const existing = new Set(['background', 'water', 'roads'])
    const fakeMap = {
      getLayer: (id: string) => (existing.has(id) ? {} : undefined),
      setPaintProperty: (id: string, prop: string, value: unknown) => {
        calls.push([id, prop, value])
      },
    }
    const applied = applyMapTheme(fakeMap, 'dark')
    expect(applied).toBe(3)
    expect(calls).toHaveLength(3)
    expect(calls.map((c) => c[0]).sort()).toEqual(['background', 'roads', 'water'])
    expect(calls.every((c) => typeof c[2] === 'string')).toBe(true)
  })

  it('applyMapTheme is a no-op when no layers exist', () => {
    const fakeMap = {
      getLayer: () => undefined,
      setPaintProperty: () => {
        throw new Error('should not be called')
      },
    }
    expect(applyMapTheme(fakeMap, 'light')).toBe(0)
  })
})
