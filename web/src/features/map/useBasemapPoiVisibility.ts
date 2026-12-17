import { useEffect } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { labelExpression, t, type Lang } from '../../i18n'
import { TRAM_LAYER } from './tramStops'
import { placeClassesForPitch } from './labelGroups'
import { GUIDE_LAYER, GUIDE_NAMES, HINT_LAYER, LANDMARK_LAYER, LANDMARK_LABEL_LAYER } from './useLandmarkLayer'

export const INFO_LAYERS = [
  'places', 'mountain-peaks', 'poi-labels', 'poi-labels-unlit', 'poi-lit-layer', 'poi-unlit-layer',
  TRAM_LAYER, 'mtr-stations', HINT_LAYER, LANDMARK_LAYER, LANDMARK_LABEL_LAYER,
]

export function mtrLabel(lang: Lang) {
  return ['concat', t('manage.mtr', lang), ' · ', labelExpression(lang)]
}

/** 不動底圖、行政界線或到訪資料。餐飲、購物及一般 POI 由 useLabelVisibility 處理。 */
export function useInformationLayers(map: MapLibreMap | null, info: boolean, guides: boolean,
  pitch: number, is3d: boolean, lang: Lang) {
  useEffect(() => {
    if (!map) return
    for (const id of INFO_LAYERS) map.setLayoutProperty(id, 'visibility', info ? 'visible' : 'none')
    for (const id of [GUIDE_LAYER, GUIDE_NAMES]) {
      map.setLayoutProperty(id, 'visibility', info && guides ? 'visible' : 'none')
    }
  }, [map, info, guides])

  useEffect(() => {
    if (!map) return
    map.setFilter('places', ['in', ['coalesce', ['get', 'class'], ''], ['literal', placeClassesForPitch(pitch, is3d)]])
  }, [map, pitch, is3d])

  useEffect(() => {
    if (!map) return
    map.setLayoutProperty('mtr-stations', 'text-field', mtrLabel(lang))
  }, [map, lang])
}
