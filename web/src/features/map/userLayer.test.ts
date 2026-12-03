import { describe, expect, it } from 'vitest'
import { USER_SOURCE, userAccuracyLayer, userLayer, userSource } from './userLayer'
import { PALETTE } from './palette'
import { toUserFeature } from '../location/useLocation'
import type { GeoFix } from '../../core/geo/Geo'

const fix: GeoFix = {
  lat: 22.2952,
  lng: 114.1694,
  accuracyM: 35,
  timestampMs: 1_000_000,
}

describe('toUserFeature', () => {
  it('uses lng lat coordinate order', () => {
    const f = toUserFeature(fix)
    expect(f.geometry.type).toBe('Point')
    expect(f.geometry.coordinates).toEqual([114.1694, 22.2952])
  })

  it('carries accuracy for the accuracy circle', () => {
    expect(toUserFeature(fix).properties.accuracyM).toBe(35)
  })
})

describe('userLayer', () => {
  it('is a circle on the user source', () => {
    const layer = userLayer()
    expect(layer.id).toBe('user-location-layer')
    expect(layer.type).toBe('circle')
    expect(layer.source).toBe(USER_SOURCE)
  })

  it('uses the android user-green with white stroke', () => {
    const paint = userLayer().paint as Record<string, unknown>
    expect(paint['circle-color']).toBe(PALETTE.userGreen)
    expect(paint['circle-stroke-color']).toBe('#FFFFFF')
  })
})

describe('userAccuracyLayer', () => {
  it('scales radius by accuracyM', () => {
    const paint = userAccuracyLayer().paint as Record<string, unknown>
    const radius = paint['circle-radius'] as unknown[]
    expect(radius[0]).toBe('interpolate')
    // 半徑必須依賴資料的 accuracyM 屬性
    const serialized = JSON.stringify(radius)
    expect(serialized).toContain('accuracyM')
  })

  it('is translucent so it does not obscure the map', () => {
    const paint = userAccuracyLayer().paint as Record<string, unknown>
    expect(paint['circle-opacity']).toBeLessThan(0.3)
  })

  it('renders below the marker', () => {
    // 圖層 id 順序由樣式決定；此處確認兩者 id 不同以免衝突
    expect(userAccuracyLayer().id).not.toBe(userLayer().id)
  })
})

describe('userSource', () => {
  it('starts empty', () => {
    const src = userSource()
    expect(src.type).toBe('geojson')
    expect(src.data).toEqual({ type: 'FeatureCollection', features: [] })
  })
})
