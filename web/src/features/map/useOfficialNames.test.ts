import { describe, expect, it } from 'vitest'
import { NAME_INDEX_URL, nameExpression } from './useOfficialNames'

describe('nameExpression', () => {
  it('falls back to the source field when the index is empty', () => {
    expect(nameExpression({})).toEqual(['get', 'name'])
  })

  it('builds a match expression', () => {
    const expr = nameExpression({ 'Flow books': '流書店' })
    expect(expr[0]).toBe('match')
    expect(expr[1]).toEqual(['get', 'name'])
    expect(expr[2]).toBe('Flow books')
    expect(expr[3]).toBe('流書店')
  })

  it('ends with the fallback so unmatched names still render', () => {
    const expr = nameExpression({ a: '甲' })
    // 結構：['match', key, v1, v2, ..., fallback]
    // fallback 是最後一個元素
    expect(expr[expr.length - 1]).toEqual(['get', 'name'])
  })

  it('handles multiple entries', () => {
    const expr = nameExpression({ a: '甲', b: '乙', c: '丙' })
    // 1(match) + 1(key) + 3*2(entries) + 1(fallback)
    expect(expr).toHaveLength(1 + 1 + 3 * 2 + 1)
  })

  it('preserves entry order', () => {
    const expr = nameExpression({ first: '一', second: '二' })
    expect(expr[2]).toBe('first')
    expect(expr[4]).toBe('second')
  })

  it('supports a custom source field', () => {
    const expr = nameExpression({ a: '甲' }, 'name:en')
    expect(expr[1]).toEqual(['get', 'name:en'])
    expect(expr[expr.length - 1]).toEqual(['get', 'name:en'])
  })
})

describe('name index url', () => {
  it('points to the bundled index', () => {
    expect(NAME_INDEX_URL).toBe('./data/official-name-index.json')
  })
})
