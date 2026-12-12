import { describe, expect, it } from 'vitest'
import { buildOutsideMask, HK_LAND_URL, OUTSIDE_LAYER, OUTSIDE_SOURCE } from './useOutsideMask'

describe('buildOutsideMask', () => {
  /** 舊格式：單一 geometry。 */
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

  /** 新格式：FeatureCollection（hk-land.json 的實際格式）。 */
  const hkFeatureCollection = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: {}, geometry: hkPolygon },
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [113.8, 22.2],
              [113.9, 22.2],
              [113.9, 22.3],
              [113.8, 22.3],
              [113.8, 22.2],
            ],
          ],
        },
      },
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

  it('accepts a feature collection and punches all land rings', () => {
    const mask = buildOutsideMask(hkFeatureCollection) as {
      features: Array<{ geometry: { coordinates: number[][][] } }>
    }
    const coords = mask.features[0]!.geometry.coordinates
    // 外環 + 2 個陸地環
    expect(coords).toHaveLength(3)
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
    expect(Math.min(...lats)).toBeLessThan(-80)
    expect(Math.max(...lats)).toBeGreaterThan(80)
  })

  it('handles empty input without throwing', () => {
    expect(() => buildOutsideMask({ features: [] })).not.toThrow()
    expect(() => buildOutsideMask(null)).not.toThrow()
  })
})

describe('遮罩常數', () => {
  it('使用香港管轄範圍（含海域）', () => {
    // 遮罩的「洞」用 relation 913110（含海域）。
    //
    // 曾試過改用純陸地界線（OSM coastline），但新界 mainland 的海岸線
    // 在與深圳接壤處中斷，無法閉合成環（缺 1000+ km²）。
    // 境外海要變藍，靠的是圖層順序（water 在遮罩之後），不是靠洞的形狀。
    expect(HK_LAND_URL).toBe('./data/hk-land.json')
  })

  it('source 與 layer id 已定義', () => {
    expect(OUTSIDE_SOURCE).toBe('hk-outside-mask')
    expect(OUTSIDE_LAYER).toBe('hk-outside-mask-layer')
  })
})
