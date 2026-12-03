import { describe, expect, it } from 'vitest'
import {
  CheckInEngine,
  CheckInWriter,
  ExploreCalculator,
  ManualReason,
  ManualRejection,
} from '../explore/Explore'
import { GeoMath, type GeoFix } from '../geo/Geo'
import {
  CheckInMethod,
  PoiCategory,
  type PoiDataset,
  type PoiPoint,
  type Region,
} from '../model/Model'

const island: Region = { id: 'hk-island', name: '港島', order: 1 }
const kowloon: Region = { id: 'kowloon', name: '九龍', order: 2 }
const outlying: Region = { id: 'outlying', name: '離島', order: 3 }

function poi(
  id: string,
  regionId: string,
  enabled = true,
  lat = 22.29,
  lng = 114.17,
): PoiPoint {
  return {
    id,
    name: id,
    nameEn: null,
    lat,
    lng,
    radiusM: 100,
    regionId,
    category: PoiCategory.LANDMARK,
    description: null,
    address: null,
    enabled,
  }
}

function dataset(points: PoiPoint[]): PoiDataset {
  return {
    version: 1,
    generatedAt: null,
    regions: [island, kowloon, outlying],
    points,
  }
}

describe('ExploreCalculator', () => {
  it('empty dataset yields null ratio instead of zero', () => {
    const progress = ExploreCalculator.global(dataset([]), new Set())
    expect(progress.total).toBe(0)
    expect(progress.ratio).toBeNull()
  })

  it('all checked in yields one hundred percent', () => {
    const ds = dataset([poi('a', 'hk-island'), poi('b', 'hk-island')])
    const progress = ExploreCalculator.global(ds, new Set(['a', 'b']))
    expect(progress.visited).toBe(2)
    expect(progress.total).toBe(2)
    expect(progress.ratio).toBe(1)
  })

  it('partial progress is rounded down in label', () => {
    const ds = dataset([1, 2, 3].map((i) => poi(`p${i}`, 'hk-island')))
    const progress = ExploreCalculator.global(ds, new Set(['p1']))
    expect(progress.ratio).toBeCloseTo(1 / 3, 9)
    expect(progress.percentLabel).toBe('33%')
  })

  it('duplicate check in ids never double count', () => {
    const ds = dataset([poi('a', 'hk-island'), poi('b', 'hk-island')])
    const progress = ExploreCalculator.global(ds, new Set(['a']))
    expect(progress.visited).toBe(1)
  })

  it('disabled poi is excluded from denominator', () => {
    const ds = dataset([poi('a', 'hk-island'), poi('b', 'hk-island', false)])
    const progress = ExploreCalculator.global(ds, new Set(['a']))
    expect(progress.total).toBe(1)
    expect(progress.visited).toBe(1)
    expect(progress.ratio).toBe(1)
  })

  it('check in on a disabled poi is not counted so ratio never exceeds one', () => {
    const ds = dataset([poi('a', 'hk-island'), poi('b', 'hk-island', false)])
    const progress = ExploreCalculator.global(ds, new Set(['a', 'b']))
    expect(progress.visited).toBe(1)
    expect(progress.ratio).toBe(1)
  })

  it('per region progress splits by region', () => {
    const ds = dataset([
      poi('a', 'hk-island'),
      poi('b', 'hk-island'),
      poi('c', 'kowloon'),
    ])
    const byRegion = ExploreCalculator.byRegion(ds, new Set(['a', 'c']))
    expect(byRegion).toHaveLength(3)

    const islandProgress = byRegion.find((p) => p.regionId === 'hk-island')!
    expect(islandProgress.visited).toBe(1)
    expect(islandProgress.total).toBe(2)

    const kowloonProgress = byRegion.find((p) => p.regionId === 'kowloon')!
    expect(kowloonProgress.visited).toBe(1)
    expect(kowloonProgress.total).toBe(1)
  })

  it('region without any poi reports null ratio', () => {
    const ds = dataset([poi('a', 'hk-island')])
    const outlyingProgress = ExploreCalculator.byRegion(ds, new Set(['a'])).find(
      (p) => p.regionId === 'outlying',
    )!
    expect(outlyingProgress.total).toBe(0)
    expect(outlyingProgress.ratio).toBeNull()
    expect(outlyingProgress.percentLabel).toBe('—')
  })

  it('regions are ordered by declared order', () => {
    const ds = dataset([poi('a', 'kowloon')])
    const ids = ExploreCalculator.byRegion(ds, new Set()).map((p) => p.regionId)
    expect(ids).toEqual(['hk-island', 'kowloon', 'outlying'])
  })

  it('all returns global first then regions', () => {
    const ds = dataset([poi('a', 'hk-island')])
    const all = ExploreCalculator.all(ds, new Set(['a']))
    expect(all).toHaveLength(4)
    expect(all[0]!.regionId).toBeNull()
    expect(all[0]!.visited).toBe(1)
  })

  it('check in on unknown region poi does not break region aggregation', () => {
    const ds = dataset([poi('a', 'hk-island'), poi('ghost', 'no-such-region')])
    const global = ExploreCalculator.global(ds, new Set(['a', 'ghost']))
    expect(global.total).toBe(2)
    expect(global.visited).toBe(2)
    const byRegion = ExploreCalculator.byRegion(ds, new Set(['a', 'ghost']))
    expect(byRegion.map((p) => p.visited)).toEqual([1, 0, 0])
  })
})

const clockTower: PoiPoint = {
  id: 'clock-tower',
  name: '尖沙咀鐘樓',
  nameEn: null,
  lat: 22.2952,
  lng: 114.1694,
  radiusM: 100,
  regionId: 'kowloon',
  category: PoiCategory.LANDMARK,
  description: null,
  address: null,
  enabled: true,
}

function fix(lat = clockTower.lat, lng = clockTower.lng, accuracy = 10, at = 1_000_000): GeoFix {
  return { lat, lng, accuracyM: accuracy, timestampMs: at }
}

describe('CheckInEngine', () => {
  const engine = new CheckInEngine()

  it('good accuracy inside radius produces auto candidate', () => {
    const candidates = engine.candidates(fix(), [clockTower])
    expect(candidates).toHaveLength(1)
    expect(candidates[0]!.kind).toBe('auto')
  })

  it('weak accuracy inside radius produces manual candidate', () => {
    const candidates = engine.candidates(fix(clockTower.lat, clockTower.lng, 400), [clockTower])
    expect(candidates).toHaveLength(1)
    const manual = candidates[0]!
    expect(manual.kind).toBe('manual')
    expect(manual.kind === 'manual' && manual.reason).toBe(ManualReason.WEAK_ACCURACY)
  })

  it('outside radius produces no candidate', () => {
    const candidates = engine.candidates(fix(22.3, 114.17), [clockTower])
    expect(candidates).toHaveLength(0)
  })

  it('disabled poi produces no candidate', () => {
    const candidates = engine.candidates(fix(), [{ ...clockTower, enabled: false }])
    expect(candidates).toHaveLength(0)
  })

  it('cooldown suppresses candidate within ten minutes', () => {
    const lastSeen = { [clockTower.id]: 1_000_000 }
    const candidates = engine.candidates(fix(clockTower.lat, clockTower.lng, 10, 1_000_000 + 60_000), [clockTower], lastSeen)
    expect(candidates).toHaveLength(0)
  })

  it('cooldown expires after ten minutes', () => {
    const lastSeen = { [clockTower.id]: 1_000_000 }
    const candidates = engine.candidates(
      fix(clockTower.lat, clockTower.lng, 10, 1_000_000 + 11 * 60_000),
      [clockTower],
      lastSeen,
    )
    expect(candidates).toHaveLength(1)
  })

  it('candidates are sorted by distance', () => {
    const near = { ...clockTower, id: 'near', lat: 22.2952, lng: 114.1695 }
    const far = { ...clockTower, id: 'far', lat: 22.2952, lng: 114.1701 }
    const candidates = engine.candidates(fix(), [far, near])
    expect(candidates.map((c) => c.poi.id)).toEqual(['near', 'far'])
  })

  it('candidate distance reflects actual haversine distance', () => {
    // 向東偏移約 60m（半徑 100m 之內），驗證 distanceM 反映真實距離。
    const here = { lat: 22.2952, lng: 114.1699 }
    const candidates = engine.candidates(fix(here.lat, here.lng), [clockTower])
    expect(candidates).toHaveLength(1)
    const expected = GeoMath.distanceMeters(here, {
      lat: clockTower.lat,
      lng: clockTower.lng,
    })
    expect(candidates[0]!.distanceM).toBeCloseTo(expected, 6)
    expect(expected).toBeGreaterThan(30)
    expect(expected).toBeLessThan(clockTower.radiusM)
  })

  it('candidate on radius boundary is included (inclusive radius)', () => {
    // 以 POI 為圓心向東偏移，使距離恰為 radiusM；邊界應算命中。
    const radius = clockTower.radiusM
    const metersPerDegLng = 111_320 * Math.cos((clockTower.lat * Math.PI) / 180)
    const boundaryLng = clockTower.lng + radius / metersPerDegLng
    const atBoundary = { ...clockTower, id: 'boundary' }

    const candidates = engine.candidates(fix(atBoundary.lat, boundaryLng), [atBoundary])
    expect(candidates).toHaveLength(1)
    expect(candidates[0]!.distanceM).toBeLessThanOrEqual(radius)
  })

  it('candidate just outside radius is excluded', () => {
    const radius = clockTower.radiusM
    const metersPerDegLng = 111_320 * Math.cos((clockTower.lat * Math.PI) / 180)
    const outsideLng = clockTower.lng + (radius + 10) / metersPerDegLng
    const outside = { ...clockTower, id: 'outside' }

    const candidates = engine.candidates(fix(outside.lat, outsideLng), [outside])
    expect(candidates).toHaveLength(0)
  })

  it('manual check in inside radius is allowed without force', () => {
    const decision = engine.manualCheckInAllowed(clockTower, fix(), false)
    expect(decision.kind).toBe('allowed')
  })

  it('manual check in outside radius needs long press', () => {
    const decision = engine.manualCheckInAllowed(clockTower, fix(22.31, 114.18), false)
    expect(decision).toEqual({
      kind: 'rejected',
      rejection: ManualRejection.NEEDS_LONG_PRESS,
    })
  })

  it('manual check in outside radius succeeds when forced', () => {
    const decision = engine.manualCheckInAllowed(clockTower, fix(22.31, 114.18), true)
    expect(decision.kind).toBe('allowed')
    expect(decision.kind === 'allowed' && decision.reason).toBe(ManualReason.OUT_OF_RADIUS)
  })

  it('manual check in on disabled poi is rejected', () => {
    const decision = engine.manualCheckInAllowed({ ...clockTower, enabled: false }, fix(), true)
    expect(decision).toEqual({ kind: 'rejected', rejection: ManualRejection.DISABLED })
  })
})

describe('CheckInWriter', () => {
  it('first check in creates record with same first and last time', () => {
    const p = poi('a', 'hk-island')
    const record = CheckInWriter.record(null, p, { lat: 22.29, lng: 114.17, accuracyM: 8, timestampMs: 5_000 }, CheckInMethod.AUTO)
    expect(record.firstAt).toBe(5_000)
    expect(record.lastSeenAt).toBe(5_000)
    expect(record.method).toBe(CheckInMethod.AUTO)
  })

  it('repeat visit keeps first time and advances last seen', () => {
    const p = poi('a', 'hk-island')
    const first = CheckInWriter.record(null, p, { lat: 22.29, lng: 114.17, accuracyM: 8, timestampMs: 5_000 }, CheckInMethod.AUTO)
    const second = CheckInWriter.record(first, p, { lat: 22.29, lng: 114.17, accuracyM: 9, timestampMs: 9_000 }, CheckInMethod.AUTO)
    expect(second.firstAt).toBe(5_000)
    expect(second.lastSeenAt).toBe(9_000)
  })

  it('manual record upgrades to auto when later truly arrived', () => {
    const p = poi('a', 'hk-island')
    const manual = CheckInWriter.record(null, p, { lat: 22.29, lng: 114.17, accuracyM: 400, timestampMs: 5_000 }, CheckInMethod.MANUAL)
    const auto = CheckInWriter.record(manual, p, { lat: 22.29, lng: 114.17, accuracyM: 8, timestampMs: 9_000 }, CheckInMethod.AUTO)
    expect(auto.method).toBe(CheckInMethod.AUTO)
    expect(auto.firstAt).toBe(5_000)
  })

  it('auto record never downgrades to manual', () => {
    const p = poi('a', 'hk-island')
    const auto = CheckInWriter.record(null, p, { lat: 22.29, lng: 114.17, accuracyM: 8, timestampMs: 5_000 }, CheckInMethod.AUTO)
    const manual = CheckInWriter.record(auto, p, { lat: 22.29, lng: 114.17, accuracyM: 400, timestampMs: 9_000 }, CheckInMethod.MANUAL)
    expect(manual.method).toBe(CheckInMethod.AUTO)
  })
})
