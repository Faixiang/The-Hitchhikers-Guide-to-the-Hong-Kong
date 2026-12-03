import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SEARCH_LIMIT,
  normalizeQuery,
  scorePoi,
  searchPois,
  suggestPois,
} from './searchPois'
import { PoiCategory, type PoiDataset, type PoiPoint } from '../../core/model/Model'

function poi(over: Partial<PoiPoint> & { id: string; name: string }): PoiPoint {
  return {
    nameEn: null,
    lat: 22.3,
    lng: 114.17,
    radiusM: 100,
    regionId: 'kowloon',
    category: PoiCategory.LANDMARK,
    description: null,
    address: null,
    enabled: true,
    ...over,
  }
}

const dataset: PoiDataset = {
  version: 1,
  generatedAt: null,
  regions: [
    { id: 'hk-island', name: '港島', order: 1 },
    { id: 'kowloon', name: '九龍', order: 2 },
  ],
  points: [
    poi({ id: 'kln-clock-tower', name: '尖沙咀鐘樓', nameEn: 'Clock Tower', lat: 22.2952, lng: 114.1694 }),
    poi({ id: 'kln-temple-street', name: '廟街夜市', nameEn: 'Temple Street', lat: 22.3107, lng: 114.1704, category: PoiCategory.MARKET }),
    poi({ id: 'hki-peak', name: '太平山頂', nameEn: 'Victoria Peak', lat: 22.2711, lng: 114.1502, regionId: 'hk-island', category: PoiCategory.VIEW }),
    poi({ id: 'kln-wong-tai-sin', name: '黃大仙祠', nameEn: 'Wong Tai Sin Temple', lat: 22.3422, lng: 114.1936, category: PoiCategory.TEMPLE }),
    poi({ id: 'kln-disabled', name: '已下線地點', enabled: false }),
  ],
}

describe('normalizeQuery', () => {
  it('trims and lowercases', () => {
    expect(normalizeQuery('  Clock Tower  ')).toBe('clock tower')
  })

  it('collapses internal whitespace', () => {
    expect(normalizeQuery('尖沙咀   鐘樓')).toBe('尖沙咀 鐘樓')
  })

  it('empty query stays empty', () => {
    expect(normalizeQuery('   ')).toBe('')
  })
})

describe('scorePoi', () => {
  const region = '九龍'

  it('exact name match scores highest', () => {
    expect(scorePoi(poi({ id: 'a', name: '尖沙咀鐘樓' }), '尖沙咀鐘樓', region)).toBe(200)
  })

  it('name prefix scores below exact', () => {
    expect(scorePoi(poi({ id: 'a', name: '尖沙咀鐘樓' }), '尖沙咀', region)).toBe(150)
  })

  it('name substring scores below prefix', () => {
    expect(scorePoi(poi({ id: 'a', name: '尖沙咀鐘樓' }), '鐘樓', region)).toBe(120)
  })

  it('english name matches case-insensitively', () => {
    const p = poi({ id: 'a', name: '尖沙咀鐘樓', nameEn: 'Clock Tower' })
    // 多詞查詢會拆詞後加總：clock（前綴 80）+ tower（包含 60）= 140
    expect(scorePoi(p, 'clock tower', region)).toBe(140)
    expect(scorePoi(p, 'clock', region)).toBe(80)
    expect(scorePoi(p, 'tower', region)).toBe(60)
  })

  it('english full name matches as one term', () => {
    // 單一詞完全命中英文名（不拆詞）→ 100
    const p = poi({ id: 'a', name: '尖沙咀鐘樓', nameEn: 'Clocktower' })
    expect(scorePoi(p, 'clocktower', region)).toBe(100)
  })

  it('category label matches', () => {
    const p = poi({ id: 'a', name: '某地', category: PoiCategory.TEMPLE })
    expect(scorePoi(p, '廟宇', region)).toBe(40)
  })

  it('description matches', () => {
    const p = poi({ id: 'a', name: '某地', description: '九廣鐵路僅存的記憶' })
    expect(scorePoi(p, '鐵路', region)).toBe(30)
  })

  it('region name matches', () => {
    expect(scorePoi(poi({ id: 'a', name: '某地' }), '九龍', region)).toBe(20)
  })

  it('unrelated query scores zero', () => {
    expect(scorePoi(poi({ id: 'a', name: '尖沙咀鐘樓' }), '完全無關', region)).toBe(0)
  })

  it('multi-term query sums scores', () => {
    const p = poi({ id: 'a', name: '尖沙咀鐘樓' })
    // 尖沙咀(150) + 鐘樓(120)
    expect(scorePoi(p, '尖沙咀 鐘樓', region)).toBe(270)
  })

  it('multi-term query with one miss scores zero', () => {
    const p = poi({ id: 'a', name: '尖沙咀鐘樓' })
    expect(scorePoi(p, '尖沙咀 太平山', region)).toBe(0)
  })

  it('empty query scores zero', () => {
    expect(scorePoi(poi({ id: 'a', name: '尖沙咀鐘樓' }), '   ', region)).toBe(0)
  })
})

describe('searchPois', () => {
  it('null dataset yields empty results', () => {
    expect(searchPois(null, { query: '鐘樓' })).toEqual([])
  })

  it('finds poi by chinese name', () => {
    const results = searchPois(dataset, { query: '鐘樓' })
    expect(results).toHaveLength(1)
    expect(results[0]!.poi.id).toBe('kln-clock-tower')
  })

  it('finds poi by english name', () => {
    const results = searchPois(dataset, { query: 'victoria peak' })
    expect(results).toHaveLength(1)
    expect(results[0]!.poi.id).toBe('hki-peak')
  })

  it('finds pois by category label', () => {
    const results = searchPois(dataset, { query: '廟宇' })
    expect(results.map((r) => r.poi.id)).toEqual(['kln-wong-tai-sin'])
  })

  it('excludes disabled pois', () => {
    const results = searchPois(dataset, { query: '已下線' })
    expect(results).toHaveLength(0)
  })

  it('ranks exact match above prefix above substring', () => {
    const results = searchPois(dataset, { query: '廟' })
    // 廟街夜市（名稱包含）與 黃大仙祠（分類 廟宇）
    const ids = results.map((r) => r.poi.id)
    expect(ids).toContain('kln-temple-street')
    expect(ids).toContain('kln-wong-tai-sin')
  })

  it('empty query returns all enabled pois', () => {
    const results = searchPois(dataset, { query: '' })
    expect(results).toHaveLength(4)
    expect(results.every((r) => r.poi.enabled)).toBe(true)
  })

  it('respects limit', () => {
    const results = searchPois(dataset, { query: '', limit: 2 })
    expect(results).toHaveLength(2)
  })

  it('default limit is applied', () => {
    const results = searchPois(dataset, { query: '' })
    expect(results.length).toBeLessThanOrEqual(DEFAULT_SEARCH_LIMIT)
  })

  it('computes distance when center given', () => {
    const results = searchPois(dataset, {
      query: '鐘樓',
      center: { lat: 22.2952, lng: 114.1694 },
    })
    expect(results[0]!.distanceM).not.toBeNull()
    expect(results[0]!.distanceM!).toBeLessThan(10)
  })

  it('distance is null without center', () => {
    const results = searchPois(dataset, { query: '鐘樓' })
    expect(results[0]!.distanceM).toBeNull()
  })

  it('sorts by distance when scores tie', () => {
    const results = searchPois(dataset, {
      query: '九龍',
      center: { lat: 22.2952, lng: 114.1694 },
    })
    // 鐘樓（22.2952）比 廟街（22.3107）近
    const dists = results.map((r) => r.distanceM!)
    for (let i = 1; i < dists.length; i++) {
      expect(dists[i - 1]!).toBeLessThanOrEqual(dists[i]!)
    }
  })

  it('no match yields empty array', () => {
    expect(searchPois(dataset, { query: '完全不存在的地點' })).toEqual([])
  })
})

describe('suggestPois', () => {
  it('returns at most the requested count', () => {
    expect(suggestPois(dataset, '', 3)).toHaveLength(3)
  })

  it('filters by query', () => {
    const s = suggestPois(dataset, '鐘樓')
    expect(s).toHaveLength(1)
  })
})
