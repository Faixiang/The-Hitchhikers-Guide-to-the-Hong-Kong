/** WGS84 坐标点。全工程内部统一使用 WGS84，香港坐标不做 GCJ-02 偏移。 */
export interface LatLng {
  lat: number
  lng: number
}

/** 一次定位结果。 */
export interface GeoFix {
  lat: number
  lng: number
  accuracyM: number
  timestampMs: number
}

export function geoFixPosition(fix: GeoFix): LatLng {
  return { lat: fix.lat, lng: fix.lng }
}

export const GeoMath = {
  /** 地球平均半径（米），IUGG 推荐值。 */
  EARTH_RADIUS_M: 6371008.8,

  /**
   * Haversine 距离（米）。用于判断是否进入 POI 半径。
   * 香港尺度（< 50km）下误差可忽略。
   */
  distanceMeters(a: LatLng, b: LatLng): number {
    const lat1 = (a.lat * Math.PI) / 180
    const lat2 = (b.lat * Math.PI) / 180
    const dLat = lat2 - lat1
    const dLng = ((b.lng - a.lng) * Math.PI) / 180
    const h =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2)
    return 2 * GeoMath.EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
  },

  /** 是否在半径内（含边界：距离恰等于半径算命中）。 */
  isWithinRadius(a: LatLng, b: LatLng, radiusM: number): boolean {
    return GeoMath.distanceMeters(a, b) <= radiusM
  },

  /**
   * 香港坐标不做 GCJ-02 偏移。
   * 这里保留一个显式函数，供将来扩展到内地城市时使用；香港一律返回原坐标。
   */
  toDisplayCoordinate(point: LatLng): LatLng {
    return point
  },

  /** 生成 `geo:` URI，供系统地图 App 打开。WGS84 原样输出。 */
  geoUri(point: LatLng, label?: string | null): string {
    const base = `geo:${formatCoord(point.lat)},${formatCoord(point.lng)}`
    const q = label && label.trim().length > 0 ? `?q=${encodeLabel(label)}` : null
    return q === null ? base : base + q
  },
}

/** 与 Kotlin `String.format(Locale.US, "%.6f", v)` 等价。 */
function formatCoord(v: number): string {
  if (Object.is(v, -0)) return '-0.000000'
  return v.toFixed(6)
}

/**
 * 与 Kotlin `URLEncoder.encode(s, "UTF-8").replace("+", "%20")` 等价。
 * URLEncoder 保留 `A-Za-z0-9` 与 `. - * _`，空格转 `+`（这里已改为 %20），
 * 其余字符按 UTF-8 逐字节转义为大写十六进制。
 */
function encodeLabel(s: string): string {
  const bytes = new TextEncoder().encode(s)
  let out = ''
  for (const byte of bytes) {
    const ch = String.fromCharCode(byte)
    if (/[A-Za-z0-9.\-*_]/.test(ch)) {
      out += ch
    } else if (byte === 0x20) {
      out += '%20'
    } else {
      out += '%' + byte.toString(16).toUpperCase().padStart(2, '0')
    }
  }
  return out
}
