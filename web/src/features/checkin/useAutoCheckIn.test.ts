import { describe, expect, it } from 'vitest'
import {
  accuracyLabel,
  debugCandidates,
  isAccuracySufficient,
} from './useAutoCheckIn'
import { ManualReason } from '../../core/explore/Explore'
import { PoiCategory, type PoiPoint } from '../../core/model/Model'
import type { GeoFix } from '../../core/geo/Geo'

const clockTower: PoiPoint = {
  id: 'kln-clock-tower',
  name: '尖沙咀鐘樓',
  nameEn: 'Clock Tower',
  lat: 22.2952,
  lng: 114.1694,
  radiusM: 100,
  regionId: 'kowloon',
  category: PoiCategory.LANDMARK,
  description: null,
  address: null,
  enabled: true,
}

function fix(over: Partial<GeoFix> = {}): GeoFix {
  return {
    lat: clockTower.lat,
    lng: clockTower.lng,
    accuracyM: 12,
    timestampMs: 1_000_000,
    ...over,
  }
}

describe('accuracyLabel', () => {
  it('describes precision bands', () => {
    expect(accuracyLabel(10)).toBe('定位精準')
    expect(accuracyLabel(100)).toBe('定位可用')
    expect(accuracyLabel(300)).toBe('定位較弱')
    expect(accuracyLabel(9999)).toBe('定位精度未知')
  })

  it('boundary at 20m and 150m', () => {
    expect(accuracyLabel(20)).toBe('定位精準')
    expect(accuracyLabel(21)).toBe('定位可用')
    expect(accuracyLabel(150)).toBe('定位可用')
    expect(accuracyLabel(151)).toBe('定位較弱')
  })
})

describe('isAccuracySufficient', () => {
  it('inclusive at threshold', () => {
    expect(isAccuracySufficient(150, 150)).toBe(true)
    expect(isAccuracySufficient(151, 150)).toBe(false)
  })

  it('unknown accuracy is never sufficient', () => {
    expect(isAccuracySufficient(9999, 150)).toBe(false)
  })
})

describe('debugCandidates（整合驗證：定位 → 判定引擎）', () => {
  const threshold = 150

  it('no fix yields no candidates', () => {
    expect(debugCandidates(null, [clockTower], {}, threshold)).toEqual([])
  })

  it('good accuracy inside radius yields auto candidate', () => {
    const c = debugCandidates(fix(), [clockTower], {}, threshold)
    expect(c).toHaveLength(1)
    expect(c[0]!.kind).toBe('auto')
  })

  it('weak accuracy inside radius yields manual candidate', () => {
    const c = debugCandidates(fix({ accuracyM: 400 }), [clockTower], {}, threshold)
    expect(c).toHaveLength(1)
    expect(c[0]!.kind).toBe('manual')
    expect(c[0]!.kind === 'manual' && c[0]!.reason).toBe(ManualReason.WEAK_ACCURACY)
  })

  it('outside radius yields nothing', () => {
    const c = debugCandidates(fix({ lat: 22.31, lng: 114.18 }), [clockTower], {}, threshold)
    expect(c).toEqual([])
  })

  it('cooldown suppresses within ten minutes', () => {
    const lastSeen = { [clockTower.id]: 1_000_000 }
    const c = debugCandidates(
      fix({ timestampMs: 1_000_000 + 60_000 }),
      [clockTower],
      lastSeen,
      threshold,
    )
    expect(c).toEqual([])
  })

  it('cooldown expires after ten minutes', () => {
    const lastSeen = { [clockTower.id]: 1_000_000 }
    const c = debugCandidates(
      fix({ timestampMs: 1_000_000 + 11 * 60_000 }),
      [clockTower],
      lastSeen,
      threshold,
    )
    expect(c).toHaveLength(1)
  })

  it('dismissed poi enters cooldown', () => {
    // 使用者按「略過」→ 該 POI 在冷卻期內不再提議
    const dismissedAt = 1_000_000
    const c = debugCandidates(
      fix({ timestampMs: dismissedAt + 30_000 }),
      [clockTower],
      { [clockTower.id]: dismissedAt },
      threshold,
    )
    expect(c).toEqual([])
  })

  it('threshold change affects candidate kind', () => {
    // 精度 100m：門限 150 → auto；門限 50 → manual
    const f = fix({ accuracyM: 100 })
    expect(debugCandidates(f, [clockTower], {}, 150)[0]!.kind).toBe('auto')
    expect(debugCandidates(f, [clockTower], {}, 50)[0]!.kind).toBe('manual')
  })

  it('candidates sorted by distance', () => {
    const near = { ...clockTower, id: 'near', lng: 114.1695 }
    const far = { ...clockTower, id: 'far', lng: 114.1701 }
    const c = debugCandidates(fix(), [far, near], {}, threshold)
    expect(c.map((x) => x.poi.id)).toEqual(['near', 'far'])
  })

  it('disabled poi never becomes candidate', () => {
    const c = debugCandidates(fix(), [{ ...clockTower, enabled: false }], {}, threshold)
    expect(c).toEqual([])
  })
})
