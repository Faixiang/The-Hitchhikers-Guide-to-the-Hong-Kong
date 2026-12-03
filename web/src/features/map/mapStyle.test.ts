import { describe, expect, it } from 'vitest'
import {
  ATTRIBUTION,
  BASEMAP_LAYERS,
  BUILDINGS_LAYER,
  CATEGORY_COLORS,
  DEFAULT_SOURCES,
  EXTRUSION_MIN_PITCH,
  EXTRUSION_MIN_ZOOM,
  HK_CENTER,
  PALETTE,
  buildStyle,
  shouldExtrude,
} from './mapStyle'

describe('mapStyle', () => {
  it('style targets openmaptiles layer names used by openfreemap', () => {
    const style = buildStyle()
    const layers = style.layers as Array<{ id: string; 'source-layer'?: string }>
    const sourceLayers = layers.map((l) => l['source-layer']).filter(Boolean)

    // OpenFreeMap 的向量圖層（來自 TileJSON vector_layers）
    for (const name of [
      'landcover',
      'landuse',
      'park',
      'water',
      'waterway',
      'transportation',
      'building',
      'place',
      'poi',
      'mountain_peak',
    ]) {
      expect(sourceLayers).toContain(name)
    }
  })

  it('basemap uses tilejson url and buildings uses pmtiles protocol', () => {
    const style = buildStyle()
    const sources = style.sources as Record<string, { url?: string; type: string }>

    expect(sources.basemap!.type).toBe('vector')
    expect(sources.basemap!.url).toBe(DEFAULT_SOURCES.basemap)
    expect(sources.buildings!.url).toBe(`pmtiles://${DEFAULT_SOURCES.buildings}`)
  })

  it('buildings url uses hf resolve path for cors compatibility', () => {
    // /buckets/... 路徑會 302 到 Xet CDN 後丟失 CORS 標頭
    expect(DEFAULT_SOURCES.buildings).toContain('/resolve/')
    expect(DEFAULT_SOURCES.buildings).toContain('download=true')
  })

  it('no source requires an api key', () => {
    const style = buildStyle()
    const sources = style.sources as Record<string, Record<string, unknown>>
    const serialized = JSON.stringify(sources)

    // 常見商業地圖服務的 key 參數不得出現
    expect(serialized).not.toMatch(/key=|apikey|access_token|token=/i)
    expect(serialized).not.toContain('mapbox.com')
    expect(serialized).not.toContain('maptiler.com')
  })

  it('attribution includes osm and lands department', () => {
    const joined = ATTRIBUTION.join(' ')
    expect(joined).toContain('OpenStreetMap')
    expect(joined).toContain('地政總署')
  })

  it('terrain source is terrarium encoded raster-dem', () => {
    const style = buildStyle()
    const sources = style.sources as Record<string, Record<string, unknown>>
    const terrain = sources.terrain!

    expect(terrain.type).toBe('raster-dem')
    expect(terrain.encoding).toBe('terrarium')
  })

  it('terrain can be omitted', () => {
    const style = buildStyle(DEFAULT_SOURCES, false)
    const sources = style.sources as Record<string, unknown>
    expect(sources.terrain).toBeUndefined()
  })

  it('3d extrusion reads height from hk-buildings field', () => {
    const style = buildStyle()
    const layers = style.layers as Array<{
      id: string
      type: string
      'source-layer'?: string
      paint?: Record<string, unknown>
    }>
    const extrusion = layers.find((l) => l.id === 'buildings-3d')!

    expect(extrusion.type).toBe('fill-extrusion')
    expect(extrusion['source-layer']).toBe(BUILDINGS_LAYER)
    expect(extrusion.paint!['fill-extrusion-height']).toEqual([
      'coalesce',
      ['get', 'height_m'],
      0,
    ])
  })

  it('basemap and buildings are separate sources', () => {
    const style = buildStyle()
    const sources = style.sources as Record<string, unknown>
    // 3D 建築必須來自 hk-buildings，不可誤用底圖的 building 層（無高度）
    const extrusion = (style.layers as Array<{ id: string; source?: string }>).find(
      (l) => l.id === 'buildings-3d',
    )!
    expect(extrusion.source).toBe('buildings')
    expect(sources.basemap).toBeDefined()
    expect(sources.buildings).toBeDefined()
  })

  it('category colors cover all six categories', () => {
    expect(Object.keys(CATEGORY_COLORS).sort()).toEqual([
      'food',
      'landmark',
      'market',
      'temple',
      'trail',
      'view',
    ])
  })

  it('hk center matches android baseline', () => {
    expect(HK_CENTER[0]).toBeCloseTo(114.1772, 4)
    expect(HK_CENTER[1]).toBeCloseTo(22.3027, 4)
  })

  it('palette keeps the lit gold from android theme', () => {
    expect(PALETTE.litGold).toBe('#E8A33D')
    expect(PALETTE.userGreen).toBe('#2F6F62')
  })

  it('layer name constants match openfreemap tilejson', () => {
    expect(BASEMAP_LAYERS.road).toBe('transportation')
    expect(BASEMAP_LAYERS.building).toBe('building')
    expect(BASEMAP_LAYERS.poi).toBe('poi')
    expect(BASEMAP_LAYERS.place).toBe('place')
  })
})

describe('shouldExtrude', () => {
  it('disabled below min zoom', () => {
    expect(shouldExtrude(EXTRUSION_MIN_ZOOM - 0.1, 60)).toBe(false)
  })

  it('disabled below min pitch', () => {
    expect(shouldExtrude(15, EXTRUSION_MIN_PITCH - 1)).toBe(false)
  })

  it('enabled at thresholds', () => {
    expect(shouldExtrude(EXTRUSION_MIN_ZOOM, EXTRUSION_MIN_PITCH)).toBe(true)
  })

  it('enabled above thresholds', () => {
    expect(shouldExtrude(16, 70)).toBe(true)
  })
})
