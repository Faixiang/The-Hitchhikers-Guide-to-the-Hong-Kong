import { describe, expect, it } from 'vitest'
import {
  POI_LIT_LAYER,
  POI_LIT_SOURCE,
  POI_UNLIT_LAYER,
  POI_UNLIT_SOURCE,
  categoryColor,
  litLayer,
  poiLabelField,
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

  it('carries id name nameEn category as properties', () => {
    const f = toFeatureCollection([poi('a', PoiCategory.TEMPLE)])!.features[0]!
    expect(f.id).toBe('a')
    expect(f.properties).toEqual({
      id: 'a',
      name: '地點-a',
      nameEn: '',
      category: 'temple',
    })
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
  const lightColors = { unlitFill: '#FFFFFF', unlitStroke: PALETTE.unlitGrey, label: '#4A4A46', labelHalo: '#FFFFFF' }

  it('unlit layer is a hollow circle on the unlit source', () => {
    const layer = unlitLayer(lightColors)
    expect(layer.id).toBe(POI_UNLIT_LAYER)
    expect(layer.type).toBe('circle')
    expect(layer.source).toBe(POI_UNLIT_SOURCE)
    // 空心：底色與描邊不同
    const paint = layer.paint as Record<string, unknown>
    expect(paint['circle-color']).toBe('#FFFFFF')
    expect(paint['circle-stroke-color']).toBe(PALETTE.unlitGrey)
  })

  it('lit layer colours by category via match expression', () => {
    const layer = litLayer(lightColors)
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
    expect(poiLabelLayer('zh-Hant', lightColors).source).toBe(POI_LIT_SOURCE)
    expect(poiLabelLayerUnlit('zh-Hant', lightColors).source).toBe(POI_UNLIT_SOURCE)
  })

  it('labels only appear at higher zoom to avoid clutter', () => {
    expect(poiLabelLayer('zh-Hant', lightColors).minzoom).toBeGreaterThanOrEqual(12)
    expect(poiLabelLayerUnlit('zh-Hant', lightColors).minzoom).toBeGreaterThanOrEqual(12)
  })

  it('label field is single-language for all languages', () => {
    // 設計變更：取消雙語，只顯示對應語言
    for (const lang of ['zh-Hant', 'zh-Hans', 'ja', 'en'] as const) {
      const field = poiLabelField(lang)
      expect(field[0]).toBe('coalesce')
      expect(JSON.stringify(field)).not.toContain('concat')
    }
  })

  it('english label field prefers nameEn', () => {
    expect(JSON.stringify(poiLabelField('en'))).toContain('nameEn')
  })

  it('chinese label field uses name', () => {
    const s = JSON.stringify(poiLabelField('zh-Hant'))
    expect(s).toContain('"name"')
    expect(s).not.toContain('nameEn')
  })

  it('features carry both name and nameEn', () => {
    const fc = toFeatureCollection([
      { ...poi('a'), nameEn: 'Victoria Peak' },
      { ...poi('b'), nameEn: null },
    ])
    expect(fc.features[0]!.properties.nameEn).toBe('Victoria Peak')
    // 無英文名時填空字串（MapLibre 表達式需要字串）
    expect(fc.features[1]!.properties.nameEn).toBe('')
  })
})
