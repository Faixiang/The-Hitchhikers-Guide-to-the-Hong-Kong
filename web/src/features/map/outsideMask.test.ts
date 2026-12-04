import { describe, expect, it } from 'vitest'
import { buildOutsideMask, HK_JURISDICTION_URL, OUTSIDE_LAYER, OUTSIDE_SOURCE } from './useOutsideMask'

describe('buildOutsideMask', () => {
  const hkPolygon = {
    type: 'Polygon',
    coordinates: [
      [
        [113.9, 22.2],
        [114.4, 22.2],
        [114.4, 22.5],
        [113.9, 22.5],
        [113.9, 22.2],
      ],
    ],
  }

  it('produces a feature collection', () => {
    const mask = buildOutsideMask(hkPolygon)
    expect(mask.type).toBe('FeatureCollection')
    expect((mask.features as unknown[]).length).toBe(1)
  })

  it('punches a hole for hong kong', () => {
    const mask = buildOutsideMask(hkPolygon) as {
      features: Array<{ geometry: { type: string; coordinates: number[][][] } }>
    }
    const geom = mask.features[0]!.geometry
    expect(geom.type).toBe('Polygon')
    // 外環 = 世界矩形；內環 = 香港
    expect(geom.coordinates).toHaveLength(2)
  })

  it('outer ring spans the world', () => {
    const mask = buildOutsideMask(hkPolygon) as {
      features: Array<{ geometry: { coordinates: number[][][] } }>
    }
    const outer = mask.features[0]!.geometry.coordinates[0]!
    const lons = outer.map((p) => p[0]!)
    const lats = outer.map((p) => p[1]!)
    expect(Math.min(...lons)).toBe(-180)
    expect(Math.max(...lons)).toBe(180)
    expect(Math.min(...lats)).toBeLessThan(0)
    expect(Math.max(...lats)).toBeGreaterThan(0)
  })

  it('outer ring is closed', () => {
    const mask = buildOutsideMask(hkPolygon) as {
      features: Array<{ geometry: { coordinates: number[][][] } }>
    }
    const outer = mask.features[0]!.geometry.coordinates[0]!
    expect(outer[0]).toEqual(outer[outer.length - 1])
  })

  it('inner ring is the hong kong geometry', () => {
    const mask = buildOutsideMask(hkPolygon) as {
      features: Array<{ geometry: { coordinates: number[][][] } }>
    }
    const inner = mask.features[0]!.geometry.coordinates[1]!
    expect(inner[0]).toEqual([113.9, 22.2])
    expect(inner.length).toBe(hkPolygon.coordinates[0]!.length)
  })

  it('handles multipolygon hong kong', () => {
    const hkMulti = {
      type: 'MultiPolygon',
      coordinates: [
        [[[113.9, 22.2], [114.0, 22.2], [114.0, 22.3], [113.9, 22.3], [113.9, 22.2]]],
        [[[114.2, 22.4], [114.3, 22.4], [114.3, 22.5], [114.2, 22.5], [114.2, 22.4]]],
      ],
    }
    const mask = buildOutsideMask(hkMulti) as {
      features: Array<{ geometry: { coordinates: number[][][] } }>
    }
    // 外環 + 2 個內環
    expect(mask.features[0]!.geometry.coordinates).toHaveLength(3)
  })

  it('exposes stable layer and source ids', () => {
    expect(OUTSIDE_SOURCE).toBe('hk-outside-mask')
    expect(OUTSIDE_LAYER).toBe('hk-outside-mask-layer')
    expect(HK_JURISDICTION_URL).toBe('./data/hk-jurisdiction.json')
  })
})
