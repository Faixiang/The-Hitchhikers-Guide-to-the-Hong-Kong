import { useEffect } from 'react'
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'
import { PALETTE } from './palette'
import type { GeoFix } from '../../core/geo/Geo'
import { toUserFeature } from '../location/useLocation'

/**
 * 使用者位置標記（S4）。
 *
 * 視覺：青綠實心點 + 白色描邊 + 半透明精度圈。
 * 精度圈半徑 = 定位精度（米），讓使用者直觀看出「定位有多準」。
 */

export const USER_SOURCE = 'user-location'
export const USER_LAYER = 'user-location-layer'
export const USER_ACCURACY_LAYER = 'user-accuracy-layer'

/** 使用者位置標記的圖層定義（加進樣式）。 */
export function userLayer(): Record<string, unknown> {
  return {
    id: USER_LAYER,
    type: 'circle',
    source: USER_SOURCE,
    paint: {
      'circle-radius': 8,
      'circle-color': PALETTE.userGreen,
      'circle-stroke-width': 3,
      'circle-stroke-color': '#FFFFFF',
    },
  }
}

/** 精度圈圖層（半徑由資料的 accuracyM 決定）。 */
export function userAccuracyLayer(): Record<string, unknown> {
  return {
    id: USER_ACCURACY_LAYER,
    type: 'circle',
    source: USER_SOURCE,
    paint: {
      // 精度圈半徑（像素）≈ 精度（米）在當前 zoom 的像素長度
      'circle-radius': [
        'interpolate',
        ['exponential', 2],
        ['zoom'],
        10,
        ['*', ['get', 'accuracyM'], 0.00012],
        16,
        ['*', ['get', 'accuracyM'], 0.0075],
      ],
      'circle-color': PALETTE.userGreen,
      'circle-opacity': 0.16,
      'circle-stroke-width': 1,
      'circle-stroke-color': PALETTE.userGreen,
      'circle-stroke-opacity': 0.35,
    },
  }
}

/** 使用者位置的 GeoJSON source 定義（加進樣式）。 */
export function userSource(): Record<string, unknown> {
  return {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  }
}

/**
 * 把定位結果寫入地圖的使用者位置 source。
 *
 * fix 為 null 時清空標記。
 */
export function useUserLocationLayer(map: MapLibreMap | null, fix: GeoFix | null): void {
  useEffect(() => {
    if (!map) return

    const apply = () => {
      const src = map.getSource(USER_SOURCE) as GeoJSONSource | undefined
      if (!src) return false
      src.setData(
        fix
          ? ({ type: 'FeatureCollection', features: [toUserFeature(fix)] } as never)
          : ({ type: 'FeatureCollection', features: [] } as never),
      )
      return true
    }

    if (apply()) return

    const onLoad = () => {
      apply()
    }
    map.once('load', onLoad)
    map.once('styledata', onLoad)
    return () => {
      map.off('load', onLoad)
      map.off('styledata', onLoad)
    }
  }, [map, fix])
}
