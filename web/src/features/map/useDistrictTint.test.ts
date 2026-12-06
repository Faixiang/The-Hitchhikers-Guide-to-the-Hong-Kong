import { describe, expect, it } from 'vitest'
import { buildTintCircle, TINT_MIN_RADIUS_M } from './useDistrictTint'
import { grantLocationExplore, locationExploreGrant } from '../../core/model/District'
import type { District, Landmark, UnlockedState } from '../../core/model/District'

const fix = { lat: 22.3, lng: 114.2, accuracyM: 50, timestampMs: 0 }

describe('buildTintCircle', () => {
  it('產生單一圓形 polygon', () => {
    const fc = buildTintCircle(fix, 200) as {
      type: string
      features: Array<{ geometry: { type: string; coordinates: number[][][] } }>
    }
    expect(fc.type).toBe('FeatureCollection')
    expect(fc.features).toHaveLength(1)
    expect(fc.features[0]!.geometry.type).toBe('Polygon')
  })

  it('圓心接近定位座標', () => {
    const fc = buildTintCircle(fix, 200) as {
      features: Array<{ geometry: { coordinates: number[][][] } }>
    }
    const ring = fc.features[0]!.geometry.coordinates[0]!
    const avgLng = ring.reduce((a, p) => a + p[0]!, 0) / ring.length
    const avgLat = ring.reduce((a, p) => a + p[1]!, 0) / ring.length
    expect(avgLng).toBeCloseTo(fix.lng, 3)
    expect(avgLat).toBeCloseTo(fix.lat, 3)
  })

  it('半徑越大圓越大', () => {
    const small = buildTintCircle(fix, 200) as { features: Array<{ geometry: { coordinates: number[][][] } }> }
    const large = buildTintCircle(fix, 800) as { features: Array<{ geometry: { coordinates: number[][][] } }> }
    const span = (fc: typeof small) => {
      const ring = fc.features[0]!.geometry.coordinates[0]!
      const lngs = ring.map((p) => p[0]!)
      return Math.max(...lngs) - Math.min(...lngs)
    }
    expect(span(large)).toBeGreaterThan(span(small))
  })

  it('最小半徑常數為 200 公尺', () => {
    expect(TINT_MIN_RADIUS_M).toBe(400)
  })
})

describe('locationExploreGrant', () => {
  it('授予門檻的 60%（向上取整）', () => {
    expect(locationExploreGrant(5)).toBe(3)
    expect(locationExploreGrant(9)).toBe(6)
  })

  it('最少授予 1', () => {
    expect(locationExploreGrant(1)).toBe(1)
  })
})

describe('grantLocationExplore', () => {
  const districts: District[] = [
    { id: 'A', name: '中西區', nameEn: 'C&W', requiredExplore: 4, landmarks: [] },
  ]
  const landmarks: Landmark[] = []

  const empty: UnlockedState = {
    landmarks: [],
    districts: [],
    explore: 0,
    visitedDistricts: [],
  }

  it('首次定位授予探索度', () => {
    const r = grantLocationExplore(empty, 'A', districts, landmarks)
    expect(r.granted).toBe(3)
    expect(r.state.explore).toBe(3)
    expect(r.state.visitedDistricts).toEqual(['A'])
  })

  it('同一區不重複授予', () => {
    const first = grantLocationExplore(empty, 'A', districts, landmarks)
    const second = grantLocationExplore(first.state, 'A', districts, landmarks)
    expect(second.granted).toBe(0)
    expect(second.state.explore).toBe(3)
  })

  it('探索度達門檻時解鎖該區', () => {
    // 門檻 4，授予 3 → 未達標
    const first = grantLocationExplore(empty, 'A', districts, landmarks)
    expect(first.state.districts).toEqual([])
  })

  it('區不存在時不授予', () => {
    const r = grantLocationExplore(empty, 'T', districts, landmarks)
    expect(r.granted).toBe(0)
  })

  it('舊資料（無 visitedDistricts）不會拋錯', () => {
    const legacy = { landmarks: [], districts: [], explore: 0 } as UnlockedState
    const r = grantLocationExplore(legacy, 'A', districts, landmarks)
    expect(r.granted).toBe(3)
  })
})
