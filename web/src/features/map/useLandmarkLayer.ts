import type { Landmark } from '../../core/model/District'
import type { GuideSettings } from '../../core/data/storage'
import type { Lang } from '../../i18n'
import type { Feature } from 'geojson'
import { useEffect, useMemo } from 'react'
import type { Map as MapLibreMap, GeoJSONSource } from 'maplibre-gl'
import type { Catalog, ExplorationProgress } from '../../core/explore/Exploration'
import { buildTintCircle } from './useDistrictTint'
import { districtColor, districtLineColor, DISTRICT_CODES } from './districts'
import { LIGHT_TOKENS, type ThemeName } from '../../design/tokens'

export const LANDMARK_SOURCE = 'landmarks'
export const LANDMARK_LAYER = 'landmark-layer'
export const LANDMARK_LABEL_LAYER = 'landmark-labels'
export const HINT_LAYER = 'attraction-hints'
export const GUIDE_SOURCE = 'guide-landmarks'
export const GUIDE_LAYER = 'guide-markers'
export const GUIDE_NAMES = 'guide-names'

/** 只輸出已揭示片區的提示，不把整個行政區或 GPS 判定半徑畫上去。 */
export function explorationFeatures(catalog: Catalog, progress: ExplorationProgress,
  display: Pick<GuideSettings, 'hiddenIds' | 'revisitIds'> = { hiddenIds: [], revisitIds: [] },
  guide: readonly Landmark[] = [], lang: Lang = 'zh-Hant') {
  const hidden = new Set(display.hiddenIds)
  const features: Feature[] = []
  for (const area of catalog.areas) {
    if (!progress.areas.has(area.id)) continue
    features.push({ type: 'Feature', properties: { kind: area.kind, id: area.id, DC_CODE: area.district },
      geometry: { type: 'Polygon', coordinates: [area.ring] } })
  }
  for (const lm of guide) {
    if (hidden.has(lm.id)) continue
    features.push({ type: 'Feature', properties: {
      kind: 'guide', id: lm.id, name: lang === 'en' && lm.nameEn ? lm.nameEn : lm.name,
      unlocked: progress.unlockedLandmarks.has(lm.id),
    }, geometry: { type: 'Point', coordinates: [lm.lng, lm.lat] } })
  }
  for (const target of [...catalog.stations, ...catalog.attractions]) {
    if (hidden.has(target.id)) continue
    const station = target.kind === 'station'
    const visited = (station ? progress.stations : progress.visited).has(target.id)
    const properties = { id: target.id, DC_CODE: target.district }
    const again = visited && display.revisitIds.includes(target.id)
    if (!station && (!visited || again)) {
      if (!again && !progress.areas.has(target.areaId)) continue
      const ring = buildTintCircle(target, target.hintRadiusM)
      features.push({ type: 'Feature', properties: { ...properties, kind: 'hint' },
        geometry: ring.features[0]!.geometry })
    }
    features.push({ type: 'Feature',
      properties: { ...properties, kind: target.kind, symbol: station ? 'M' : visited && !again ? '✓' : '!' },
      geometry: { type: 'Point', coordinates: [target.lng, target.lat] } })
  }
  return features
}

/** 自繪圖示；避免等待遠端字型的勾號字集才更新整個 GeoJSON 瓦片。 */
function registerSymbols(map: MapLibreMap) {
  const paths = {
    M: 'M5 19 V5 L12 14 L19 5 V19',
    '!': 'M12 4 V13 M12 18 V19',
    '✓': 'M4 12 L10 18 L20 5',
  }
  for (const [symbol, path] of Object.entries(paths)) {
    const id = 'explore-' + symbol
    if (map.hasImage(id)) continue
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 48
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(2, 2)
    ctx.lineWidth = symbol === '!' ? 3.5 : 2.5
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.strokeStyle = LIGHT_TOKENS.inkPrimary
    ctx.stroke(new Path2D(path))
    map.addImage(id, ctx.getImageData(0, 0, 48, 48), { pixelRatio: 2 })
  }
}

export function useLandmarkLayer(map: MapLibreMap | null, catalog: Catalog,
  progress: ExplorationProgress, theme: ThemeName, settings: GuideSettings,
  guide: readonly Landmark[], lang: Lang): void {
  const { hiddenIds, revisitIds } = settings
  const features = useMemo(() => explorationFeatures(catalog, progress, { hiddenIds, revisitIds }, guide, lang),
    [catalog, progress, hiddenIds, revisitIds, guide, lang])
  useEffect(() => {
    if (!map) return
    const apply = () => {
      const src = map.getSource<GeoJSONSource>(LANDMARK_SOURCE)
      const guides = map.getSource<GeoJSONSource>(GUIDE_SOURCE)
      if (!src || !guides) return false
      registerSymbols(map)
      // 地標名稱需下載字形，分開來源，避免網絡慢時拖住片區與 ! 的更新。
      src.setData({ type: 'FeatureCollection', features: features.filter(f => f.properties?.kind !== 'guide') })
      guides.setData({ type: 'FeatureCollection', features: features.filter(f => f.properties?.kind === 'guide') })
      return true
    }
    if (apply()) return
    map.once('load', apply)
    return () => { map.off('load', apply) }
  }, [map, features])
  useEffect(() => {
    if (!map) return
    const update = () => {
      if (!map.getLayer('districts-line')) return false
      const colors = DISTRICT_CODES.flatMap(id => [id, districtColor(id, theme)])
      const lines = DISTRICT_CODES.flatMap(id => [id, districtLineColor(id, theme)])
      const code = ['coalesce', ['get', 'DC_CODE'], '']
      map.setPaintProperty('districts-fill', 'fill-color', ['match', code, ...colors, 'transparent'])
      map.setPaintProperty('districts-line', 'line-color', ['match', code, ...lines, 'transparent'])
      map.setPaintProperty(HINT_LAYER, 'fill-color', ['match', code, ...lines, 'transparent'])
      return true
    }
    if (update()) return
    map.once('load', update)
    return () => { map.off('load', update) }
  }, [map, theme])
}
