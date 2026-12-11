import { describe, expect, it } from 'vitest'
import {
  buildingColorExpression,
  buildingHeightExpression,
  buildingTint,
  type BuildingTint,
} from './buildingTint'

describe('buildingTint', () => {
  it('兩種主題都有各自的配色', () => {
    const light = buildingTint('tower', 'light')
    const dark = buildingTint('tower', 'dark')
    expect(light).not.toBe(dark)
  })

  it('各類型在同一主題下顏色不同', () => {
    const types: BuildingTint[] = ['tower', 'podium', 'open', 'temporary', 'default']
    for (const theme of ['light', 'dark'] as const) {
      const colors = types.map((t) => buildingTint(t, theme))
      expect(new Set(colors).size).toBe(types.length)
    }
  })

  it('臨時建築是暖色（工地警示）', () => {
    // 橙色的特徵：R > G > B
    const hex = buildingTint('temporary', 'light').replace('#', '')
    const r = parseInt(hex.slice(0, 2), 16)
    const g = parseInt(hex.slice(2, 4), 16)
    const b = parseInt(hex.slice(4, 6), 16)
    expect(r).toBeGreaterThan(g)
    expect(g).toBeGreaterThan(b)
  })
})

describe('buildingColorExpression', () => {
  it('是 match 表達式', () => {
    const e = buildingColorExpression('light')
    expect(e[0]).toBe('match')
    expect(e[1]).toEqual(['get', 'BuildingBlockType'])
  })

  it('涵蓋四種實測類型', () => {
    const e = buildingColorExpression('light')
    const types = e.filter((_, i) => i >= 2 && i % 2 === 0)
    expect(types).toContain('Tower')
    expect(types).toContain('Podium')
    expect(types).toContain('Open-sided Structure')
    expect(types).toContain('Temporary Structure')
  })

  it('有預設色（未知類型不致失效）', () => {
    const e = buildingColorExpression('light')
    // 結尾必須是預設色
    expect(typeof e[e.length - 1]).toBe('string')
    expect(e[e.length - 1]).toBe(buildingTint('default', 'light'))
  })

  it('兩種主題的表達式不同', () => {
    expect(JSON.stringify(buildingColorExpression('light'))).not.toBe(
      JSON.stringify(buildingColorExpression('dark')),
    )
  })
})

describe('buildingHeightExpression', () => {
  it('是 interpolate 表達式', () => {
    const e = buildingHeightExpression('light')
    expect(e[0]).toBe('interpolate')
  })

  it('以 height_m 為依據', () => {
    const e = buildingHeightExpression('light')
    expect(JSON.stringify(e)).toContain('height_m')
  })

  it('高樓比矮樓深', () => {
    const e = buildingHeightExpression('light')
    const last = e[e.length - 1] as string
    const first = e[5] as string
    expect(last).not.toBe(first)
  })
})
