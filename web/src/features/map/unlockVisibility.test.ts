import { describe, expect, it } from 'vitest'
import {
  isInDistricts,
  isInLandmark,
  pickDistrictGeometries,
  visiblePoiIds,
  type DistrictFeature,
} from './unlockVisibility'
import { PoiCategory } from '../../core/model/Model'
import type { Landmark } from '../../core/model/District'

const rect = (
  code: string,
  minLng: number,
  minLat: number,
  maxLng: number,
  maxLat: number,
): DistrictFeature => ({
  type: 'Feature',
  properties: { DC_CODE: code },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [minLng, minLat],
        [maxLng, minLat],
        [maxLng, maxLat],
        [minLng, maxLat],
        [minLng, minLat],
      ],
    ],
  },
})

const A = rect('A', 113.9, 22.25, 114.0, 22.32)
const B = rect('B', 114.0, 22.25, 114.1, 22.32)

const lm = (over: Partial<Landmark> = {}): Landmark => ({
  id: 'lm-1',
  name: '測試地標',
  nameEn: null,
  description: null,
  lat: 22.28,
  lng: 113.95,
  radius: 100,
  grant: 2,
  unlocks: ['A'],
  district: 'A',
  category: PoiCategory.LANDMARK,
  landscape: 'urban' as Landmark['landscape'],
  ...over,
})

describe('pickDistrictGeometries', () => {
  it('依 DC_CODE 篩選', () => {
    const r = pickDistrictGeometries([A, B], new Set(['B']))
    expect(r).toHaveLength(1)
    expect(r[0]?.properties.DC_CODE).toBe('B')
  })
})

describe('isInDistricts', () => {
  it('點在區內', () => {
    expect(isInDistricts(22.28, 113.95, [A])).toBe(true)
  })

  it('點在區外', () => {
    expect(isInDistricts(22.5, 113.95, [A])).toBe(false)
  })

  it('空集合為 false', () => {
    expect(isInDistricts(22.28, 113.95, [])).toBe(false)
  })
})

describe('isInLandmark', () => {
  it('在半徑內', () => {
    expect(isInLandmark(22.28, 113.95, lm())).toBe(true)
  })

  it('在半徑外', () => {
    expect(isInLandmark(22.3, 113.95, lm())).toBe(false)
  })

  it('邊界值算在內（閉合）', () => {
    // 99m（略小於 100m 半徑）應算在內 —— 避免浮點誤差影響邊界斷言
    expect(isInLandmark(22.28 + 99 / 111320, 113.95, lm())).toBe(true)
    // 101m 應在外
    expect(isInLandmark(22.28 + 101 / 111320, 113.95, lm())).toBe(false)
  })
})

describe('visiblePoiIds', () => {
  const pois = [
    { id: 'in-a', lat: 22.28, lng: 113.95 },
    { id: 'in-b', lat: 22.28, lng: 114.05 },
    { id: 'outside', lat: 22.5, lng: 114.05 },
  ]

  it('完全未解鎖時全部隱藏', () => {
    const v = visiblePoiIds(pois, [], [])
    expect(v.size).toBe(0)
  })

  it('已解鎖地區內的 POI 可見', () => {
    const v = visiblePoiIds(pois, [A], [])
    expect(v.has('in-a')).toBe(true)
    expect(v.has('in-b')).toBe(false)
    expect(v.has('outside')).toBe(false)
  })

  it('已解鎖地標範圍內的 POI 可見', () => {
    const v = visiblePoiIds(pois, [], [lm()])
    expect(v.has('in-a')).toBe(true)
    expect(v.has('outside')).toBe(false)
  })

  it('多區同時解鎖', () => {
    const v = visiblePoiIds(pois, [A, B], [])
    expect(v.has('in-a')).toBe(true)
    expect(v.has('in-b')).toBe(true)
    expect(v.has('outside')).toBe(false)
  })
})
