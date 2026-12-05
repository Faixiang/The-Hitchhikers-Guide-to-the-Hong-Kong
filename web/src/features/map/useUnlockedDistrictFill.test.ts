import { describe, expect, it } from 'vitest'
import {
  buildDistrictFillExpression,
  buildDistrictLineExpression,
} from './useUnlockedDistrictFill'
import { DISTRICT_CODES } from './districts'

describe('buildDistrictFillExpression', () => {
  it('是 case 運算式', () => {
    const e = buildDistrictFillExpression('light', new Set())
    expect(e[0]).toBe('case')
  })

  it('case 至少 3 個參數（MapLibre 驗證要求）', () => {
    // 這是實測抓到的錯誤：只有 2 個參數時 MapLibre 會報錯
    expect(buildDistrictFillExpression('light', new Set()).length).toBeGreaterThanOrEqual(3)
    expect(buildDistrictLineExpression('light', new Set()).length).toBeGreaterThanOrEqual(3)
  })

  it('已解鎖地區給專屬色', () => {
    const e = buildDistrictFillExpression('light', new Set(['A']))
    // 結構：['case', cond, color, fallbackCond, fallback, default]
    expect(e).toHaveLength(6)
    expect(e[1]).toEqual(['==', ['get', 'DC_CODE'], 'A'])
    expect(e[5]).toBe('transparent')
  })

  it('未解鎖地區不列入（透明）', () => {
    const e = buildDistrictFillExpression('light', new Set())
    expect(e).toHaveLength(4)
    expect(e[3]).toBe('transparent')
  })

  it('多個已解鎖地區都列入', () => {
    const e = buildDistrictFillExpression('light', new Set(['A', 'T']))
    // ['case', cond1, color1, cond2, color2, fallbackCond, fallback, default]
    expect(e).toHaveLength(8)
  })

  it('無效區碼被忽略', () => {
    const e = buildDistrictFillExpression('light', new Set(['ZZ']))
    expect(e).toHaveLength(4)
  })
})

describe('buildDistrictLineExpression', () => {
  it('未解鎖地區仍有淡線（輪廓常駐）', () => {
    const e = buildDistrictLineExpression('light', new Set())
    expect(e).toHaveLength(4)
    expect(typeof e[3]).toBe('string')
    expect(e[3]).toContain('rgba')
  })

  it('已解鎖地區用專屬線色', () => {
    const e = buildDistrictLineExpression('light', new Set(['A']))
    expect(e).toHaveLength(6)
  })

  it('深色主題的預設線色較亮', () => {
    const light = buildDistrictLineExpression('light', new Set())
    const dark = buildDistrictLineExpression('dark', new Set())
    expect(light[3]).not.toBe(dark[3])
  })
})

describe('DISTRICT_CODES', () => {
  it('有 18 個區碼', () => {
    expect(DISTRICT_CODES).toHaveLength(18)
  })

  it('不重複', () => {
    expect(new Set(DISTRICT_CODES).size).toBe(18)
  })
})
