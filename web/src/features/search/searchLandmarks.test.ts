import { describe, expect, it } from 'vitest'
import {
  countByDistrict,
  normalizeLandmarkQuery,
  scoreLandmark,
  searchLandmarks,
} from './searchLandmarks'
import { PoiCategory } from '../../core/model/Model'
import type { Landmark } from '../../core/model/District'

function lm(over: Partial<Landmark> = {}): Landmark {
  return {
    id: 'lm-1',
    name: '太平山頂',
    nameEn: 'Victoria Peak',
    description: '一眼看完維港兩岸的天際線',
    lat: 22.2711,
    lng: 114.1502,
    radius: 100,
    grant: 2,
    unlocks: ['A'],
    district: 'A',
    category: PoiCategory.VIEW,
    landscape: 'urban' as Landmark['landscape'],
    ...over,
  }
}

describe('normalizeLandmarkQuery', () => {
  it('轉小寫、去空白、壓縮內部空白', () => {
    expect(normalizeLandmarkQuery('  Peak   Tower ')).toBe('peak tower')
  })
})

describe('scoreLandmark', () => {
  it('名稱完全相同最高分', () => {
    expect(scoreLandmark(lm(), '太平山頂')).toBe(200)
  })

  it('名稱開頭次之', () => {
    expect(scoreLandmark(lm(), '太平')).toBe(150)
  })

  it('名稱包含', () => {
    expect(scoreLandmark(lm(), '山頂')).toBe(120)
  })

  it('英文名命中', () => {
    // 拆詞後：victoria 命中英文名開頭(80) + peak 命中英文名包含(60)
    expect(scoreLandmark(lm(), 'Victoria Peak')).toBe(80 + 60)
  })

  it('分類命中', () => {
    expect(scoreLandmark(lm(), '觀景')).toBe(50)
  })

  it('描述命中', () => {
    expect(scoreLandmark(lm(), '天際線')).toBe(40)
  })

  it('地區命中', () => {
    expect(scoreLandmark(lm(), '中西區')).toBe(30)
  })

  it('不相關為 0', () => {
    expect(scoreLandmark(lm(), '北京')).toBe(0)
  })

  it('多詞需全部命中', () => {
    expect(scoreLandmark(lm(), '太平 山頂')).toBe(150 + 120)
    expect(scoreLandmark(lm(), '太平 北京')).toBe(0)
  })

  it('空查詢為 0', () => {
    expect(scoreLandmark(lm(), '  ')).toBe(0)
  })
})

describe('searchLandmarks', () => {
  const landmarks = [
    lm({ id: 'a', name: '太平山頂' }),
    lm({ id: 'b', name: '中環街市', nameEn: 'Central Market' }),
    lm({ id: 'c', name: '廟街夜市', district: 'E', category: PoiCategory.MARKET }),
  ]

  it('空查詢回傳全部', () => {
    const r = searchLandmarks(landmarks, { query: '' })
    expect(r).toHaveLength(3)
  })

  it('依相關度排序', () => {
    const r = searchLandmarks(landmarks, { query: '太平山頂' })
    expect(r[0]?.landmark.id).toBe('a')
    expect(r).toHaveLength(1)
  })

  it('未解鎖的排在已解鎖之前', () => {
    const r = searchLandmarks(landmarks, {
      query: '',
      unlockedIds: new Set(['a']),
    })
    expect(r[0]?.landmark.id).not.toBe('a')
    // 已解鎖的排在最後
    expect(r[r.length - 1]?.landmark.id).toBe('a')
  })

  it('回傳解鎖狀態', () => {
    const r = searchLandmarks(landmarks, {
      query: '太平山頂',
      unlockedIds: new Set(['a']),
    })
    expect(r[0]?.unlocked).toBe(true)
  })

  it('有中心時計算距離', () => {
    const r = searchLandmarks(landmarks, {
      query: '',
      center: { lat: 22.2711, lng: 114.1502 },
    })
    expect(r[0]?.distanceM).toBeCloseTo(0, 0)
  })

  it('限制筆數', () => {
    const r = searchLandmarks(landmarks, { query: '', limit: 2 })
    expect(r).toHaveLength(2)
  })

  it('無結果回傳空陣列', () => {
    expect(searchLandmarks(landmarks, { query: 'xyzzy' })).toHaveLength(0)
  })
})

describe('countByDistrict', () => {
  it('統計各區地標數', () => {
    const landmarks = [
      lm({ id: 'a', district: 'A' }),
      lm({ id: 'b', district: 'A' }),
      lm({ id: 'c', district: 'T' }),
    ]
    const r = searchLandmarks(landmarks, { query: '' })
    const counts = countByDistrict(r)
    expect(counts.get('A')).toBe(2)
    expect(counts.get('T')).toBe(1)
  })
})
