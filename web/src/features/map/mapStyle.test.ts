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
  buildingTileZoom,
  buildStyle,
  shouldExtrude,
} from './mapStyle'

import { LABEL_MODE_ORDER, nextLabelMode } from './labelGroups'
import { INFO_LAYERS } from './useBasemapPoiVisibility'
import { MAP_THEMES } from '../../design/mapPaint'

describe('探索底圖與資訊密度', () => {
  type Layer = { id: string; filter?: unknown[]; paint?: Record<string, unknown> }
  const layers = buildStyle().layers as Layer[]
  const ids = layers.map(l => l.id)
  it('只有純地圖與顯示資訊；不關閉道路、建築、綠地或行政界線', () => {
    expect(LABEL_MODE_ORDER).toHaveLength(2)
    expect(nextLabelMode('all')).toBe('none')
    expect(nextLabelMode('none')).toBe('all')
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ['places', 'mountain-peaks', 'tram-stops', 'mtr-stations', 'attraction-hints', 'landmark-labels']) {
      expect(INFO_LAYERS).toContain(id)
      expect(ids).toContain(id)
    }
    for (const id of ['districts-line', 'vegetation', 'roads', 'buildings-3d']) {
      expect(INFO_LAYERS).not.toContain(id)
    }
  })

  it('以水面裁去海上折返的區界，保留陸上界線', () => {
    expect(ids.indexOf('districts-line')).toBeGreaterThan(ids.indexOf('vegetation'))
    expect(ids.indexOf('water')).toBeGreaterThan(ids.indexOf('districts-line'))
    expect(ids.indexOf('roads')).toBeGreaterThan(ids.indexOf('water'))
  })

  it('植被及公園在片區填色之上；步行道僅由來源的明確類別決定', () => {
    const filter = (id: string) => JSON.stringify(layers.find(l => l.id === id)?.filter)
    for (const id of ['vegetation', 'park']) {
      expect(ids.indexOf(id)).toBeGreaterThan(ids.indexOf('districts-fill'))
      expect(filter(id)).toContain('coalesce')
    }
    expect(filter('vegetation')).toContain('wood')
    expect(filter('vegetation')).not.toContain('rock')
    expect(filter('park')).toContain('national_park')
    expect(filter('footways')).toContain('footway')
    expect(filter('footways')).not.toContain('hill')
    expect(filter('tram-stops')).toContain('tram_stop')
    expect(filter('mtr-stations')).toContain('subway')
  })

  it('電車站只畫圖示，不使用站名或巴士站資料', () => {
    expect(ids).not.toContain('bus-stops')
    expect(JSON.stringify(layers)).not.toContain('bus_stop')
    const tram = layers.find(l => l.id === 'tram-stops')!
    expect(tram).toMatchObject({ type: 'symbol', layout: { 'icon-image': 'hk-double-decker-tram' } })
    expect(tram).not.toHaveProperty('layout.text-field')
    expect(JSON.stringify(tram.filter)).not.toContain('name')
  })

  it('日間路線比地面深、夜間路線比地面亮', () => {
    const brightness = (hex: string) => [1, 3, 5].reduce((sum, i) =>
      sum + parseInt(hex.slice(i, i + 2), 16), 0)
    const { light, dark } = MAP_THEMES
    expect(brightness(light.road)).toBeLessThan(brightness(light.background))
    expect(brightness(dark.road)).toBeGreaterThan(brightness(dark.background))
    expect(ids.indexOf('landmark-layer')).toBeGreaterThan(ids.indexOf('roads'))
  })
})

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
    expect(terrain.tiles).toEqual(['hk-dem://{z}/{x}/{y}'])
    expect(terrain.maxzoom).toBe(15)
    expect(style.terrain).toBeUndefined()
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
    expect(extrusion).toMatchObject({ layout: { visibility: 'none' } })
    expect(JSON.stringify(extrusion.paint!['fill-extrusion-height'])).toContain('height_m')
    expect(JSON.stringify(extrusion.paint!['fill-extrusion-base'])).not.toContain('BaseHeight')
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

describe('建築瓦片的遠景層級', () => {
  it('中環 z13 斜視降級時不能跌穿 PMTiles 最小層級', () => {
    expect(buildingTileZoom(13, 12.9)).toBe(13)
    expect(buildingTileZoom(14, 11)).toBe(13)
  })
  it('不影響高層級原有選瓦，也不在全港視角強求 z13', () => {
    expect(buildingTileZoom(16, 14.5)).toBe(14.5)
    expect(buildingTileZoom(11, 10)).toBe(10)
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
