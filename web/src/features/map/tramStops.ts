import type { FeatureCollection } from 'geojson'
import type { FilterSpecification, Map as MapLibreMap } from 'maplibre-gl'
import { CARTOGRAPHY, LIGHT_TOKENS } from '../../design/tokens'

export const TRAM_LAYER = 'tram-stops'
export const TRAM_ICON = 'hk-double-decker-tram'

/** 只取港島四區的電車站，不把其他地方的輕鐵或普通鐵路站當成叮叮。 */
export function tramFilter(districts?: FeatureCollection): FilterSpecification {
  const features = districts?.features.filter(f =>
    ['A', 'B', 'C', 'D'].includes(f.properties?.DC_CODE)) ?? []
  return ['all',
    ['==', ['coalesce', ['get', 'class'], ''], 'railway'],
    ['==', ['coalesce', ['get', 'subclass'], ''], 'tram_stop'],
    features.length ? ['within', { type: 'FeatureCollection', features }] : false,
  ]
}

/** 本機繪製雙層電車正面；上下兩排窗、集電桿及車軌，不依賴外部圖示或字形。 */
export function registerTramIcon(map: MapLibreMap) {
  if (map.hasImage(TRAM_ICON)) return
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 48
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(2, 2)
  ctx.fillStyle = LIGHT_TOKENS.surfaceRaised
  ctx.beginPath()
  ctx.arc(12, 12, 12, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = CARTOGRAPHY.light.transit
  ctx.beginPath()
  ctx.arc(12, 12, 10.7, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = ctx.strokeStyle = LIGHT_TOKENS.surfaceRaised
  ctx.lineWidth = 1.5
  ctx.lineCap = 'round'
  ctx.stroke(new Path2D('M11 6 L14 3.5 M9 17 L7 20 M15 17 L17 20'))
  ctx.beginPath()
  ctx.roundRect(6.5, 5.5, 11, 12.5, 2)
  ctx.fill()
  ctx.fillStyle = CARTOGRAPHY.light.transit
  for (const y of [7, 11.5]) {
    ctx.fillRect(8, y, 3.4, 3)
    ctx.fillRect(12.6, y, 3.4, 3)
  }
  ctx.beginPath()
  ctx.arc(12, 16.2, 1, 0, 2 * Math.PI)
  ctx.fill()
  map.addImage(TRAM_ICON, ctx.getImageData(0, 0, 48, 48), { pixelRatio: 2 })
}
