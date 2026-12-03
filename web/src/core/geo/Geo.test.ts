import { describe, expect, it } from 'vitest'
import { GeoMath, type LatLng } from '../geo/Geo'

describe('GeoMath', () => {
  it('distance between identical points is zero', () => {
    const p: LatLng = { lat: 22.2952, lng: 114.1694 }
    expect(GeoMath.distanceMeters(p, p)).toBe(0)
  })

  it('distance between clock tower and avenue of stars is roughly 500m', () => {
    // 尖沙咀鐘樓 -> 星光大道，实际约 500m 量级
    const a: LatLng = { lat: 22.2952, lng: 114.1694 }
    const b: LatLng = { lat: 22.293, lng: 114.174 }
    const d = GeoMath.distanceMeters(a, b)
    expect(d).toBeGreaterThan(400)
    expect(d).toBeLessThan(600)
  })

  it('distance across harbour is roughly 3km', () => {
    // 尖沙咀 -> 中環，維港寬度約 3km
    const tst: LatLng = { lat: 22.2952, lng: 114.1694 }
    const central: LatLng = { lat: 22.2839, lng: 114.1554 }
    const d = GeoMath.distanceMeters(tst, central)
    expect(d).toBeGreaterThan(1500)
    expect(d).toBeLessThan(4000)
  })

  it('radius boundary is inclusive', () => {
    const a: LatLng = { lat: 22.2952, lng: 114.1694 }
    const b: LatLng = { lat: 22.2952, lng: 114.1704 } // 约 103m 东移
    const d = GeoMath.distanceMeters(a, b)
    const radius = Math.ceil(d)
    expect(GeoMath.isWithinRadius(a, b, radius)).toBe(true)
    expect(GeoMath.isWithinRadius(a, b, radius - 1)).toBe(false)
  })

  it('zero radius only matches identical coordinate', () => {
    const a: LatLng = { lat: 22.2952, lng: 114.1694 }
    const b: LatLng = { lat: 22.2952, lng: 114.1695 }
    expect(GeoMath.isWithinRadius(a, a, 0)).toBe(true)
    expect(GeoMath.isWithinRadius(a, b, 0)).toBe(false)
  })

  it('hong kong coordinates are never offset', () => {
    const p: LatLng = { lat: 22.2952, lng: 114.1694 }
    expect(GeoMath.toDisplayCoordinate(p)).toEqual(p)
  })

  it('geo uri keeps wgs84 precision', () => {
    expect(GeoMath.geoUri({ lat: 22.2952, lng: 114.1694 })).toBe('geo:22.295200,114.169400')
  })

  it('geo uri encodes label', () => {
    const uri = GeoMath.geoUri({ lat: 22.2952, lng: 114.1694 }, '尖沙咀鐘樓')
    expect(uri.startsWith('geo:22.295200,114.169400?q=')).toBe(true)
    expect(uri).not.toContain('+')
  })

  it('geo uri encodes space as %20 not plus', () => {
    const uri = GeoMath.geoUri({ lat: 22.2952, lng: 114.1694 }, 'A B')
    expect(uri).toBe('geo:22.295200,114.169400?q=A%20B')
  })
})
