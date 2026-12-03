import { describe, expect, it } from 'vitest'
import {
  POI_LIT_LAYER,
  POI_LIT_SOURCE,
  POI_UNLIT_LAYER,
  POI_UNLIT_SOURCE,
  categoryColor,
  litLayer,
  poiLabelLayer,
  poiLabelLayerUnlit,
  splitPois,
  toFeatureCollection,
  unlitLayer,
} from './poiLayer'
import { CATEGORY_COLORS, PALETTE } from './palette'
import { PoiCategory, type PoiPoint } from '../../core/model/Model'

function poi(id: string, category: PoiCategory = PoiCategory.LANDMARK, enabled = true): PoiPoint {
  return {
    id,
    name: `地點-${id}`,
    nameEn: null,
    lat: 22.3,
    lng: 114.17,
    radiusM: 100,
    regionId: 'hk-island',
    category,
    description: null,
    address: null,
    enabled,
  }
}

describe('splitPois', () => {
  it('separates lit from unlit', () => {
    const { lit, unlit } = splitPois([poi('a'), poi('b'), poi('c')], new Set(['b']))
    expect(lit.map((p) => p.id)).toEqual(['b'])
    expect(unlit.map((p) => p.id)).toEqual(['a', 'c'])
  })

  it('excludes disabled pois from both groups', () => {
    const { lit, unlit } = splitPois([poi('a'), poi('b', PoiCategory.VIEW, false)], new Set(['b']))
    expect(lit).toHaveLength(0)
    expect(unlit.map((p) => p.id)).toEqual(['a'])
  })

  it('empty input yields empty groups', () => {
    const { lit, unlit } = splitPois([], new Set())
    expect(lit).toEqual([])
    expect(unlit).toEqual([])
  })

  it('preserves input order within each group', () => {
    const { unlit } = splitPois([poi('z'), poi('a'), poi('m')], new Set())
    expect(unlit.map((p) => p.id)).toEqual(['z', 'a', 'm'])
  })
})

describe('toFeatureCollection', () => {
  it('produces point features with lng lat order', () => {
    const fc = toFeatureCollection([poi('a')])
    expect(fc.type).toBe('FeatureCollection')
    expect(fc.features).toHaveLength(1)
    const f = fc.features[0]!
    expect(f.geometry.type).toBe('Point')
    // GeoJSON 座標順序為 [經度, 緯度]
    expect(f.geometry.coordinates).toEqual([114.17, 22.3])
  })

  it('carries id name category as properties', () => {
    const f = toFeatureCollection([poi('a', PoiCategory.TEMPLE)])!.features[0]!
    expect(f.id).toBe('a')
    expect(f.properties).toEqual({ id: 'a', name: '地點-a', category: 'temple' })
  })

  it('empty input yields empty features array', () => {
    expect(toFeatureCollection([]).features).toEqual([])
  })
})

describe('categoryColor', () => {
  it('returns the android palette for all six categories', () => {
    expect(categoryColor(PoiCategory.LANDMARK)).toBe('#D08B3E')
    expect(categoryColor(PoiCategory.TEMPLE)).toBe('#C05A5A')
    expect(categoryColor(PoiCategory.MARKET)).toBe('#8B7BC4')
    expect(categoryColor(PoiCategory.FOOD)).toBe('#5FA36B')
    expect(categoryColor(PoiCategory.VIEW)).toBe('#4A8FBF')
    expect(categoryColor(PoiCategory.TRAIL)).toBe('#7A9A4E')
  })

  it('falls back to grey for unknown category', () => {
    expect(categoryColor('castle')).toBe(PALETTE.unlitGrey)
  })
})

describe('layer definitions', () => {
  it('unlit layer is a hollow circle on the unlit source', () => {
    const layer = unlitLayer()
    expect(layer.id).toBe(POI_UNLIT_LAYER)
    expect(layer.type).toBe('circle')
    expect(layer.source).toBe(POI_UNLIT_SOURCE)
    // 空心：白底 + 灰描邊
    const paint = layer.paint as Record<string, unknown>
    expect(paint['circle-color']).toBe('#FFFFFF')
    expect(paint['circle-stroke-color']).toBe(PALETTE.unlitGrey)
  })

  it('lit layer colours by category via match expression', () => {
    const layer = litLayer()
    expect(layer.id).toBe(POI_LIT_LAYER)
    expect(layer.source).toBe(POI_LIT_SOURCE)
    const color = (layer.paint as Record<string, unknown>)['circle-color'] as unknown[]
    expect(color[0]).toBe('match')
    expect(color[1]).toEqual(['get', 'category'])
    // 六個分類都必須出現在 match 分支中
    const keys = color.slice(2, -1).filter((_, i) => i % 2 === 0)
    expect(keys.sort()).toEqual(Object.keys(CATEGORY_COLORS).sort())
  })

  it('label layers reference their own sources', () => {
    expect(poiLabelLayer().source).toBe(POI_LIT_SOURCE)
    expect(poiLabelLayerUnlit().source).toBe(POI_UNLIT_SOURCE)
  })

  it('labels only appear at higher zoom to avoid clutter', () => {
    expect(poiLabelLayer().minzoom).toBeGreaterThanOrEqual(12)
    expect(poiLabelLayerUnlit().minzoom).toBeGreaterThanOrEqual(12)
  })
})
