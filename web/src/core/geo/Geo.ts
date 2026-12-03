/** WGS84 座標點。全工程內部統一使用 WGS84，香港座標不做 GCJ-02 偏移。 */
export interface LatLng {
  lat: number
  lng: number
}

/** 一次定位結果。 */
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
  /** 地球平均半徑（米），IUGG 推薦值。 */
  EARTH_RADIUS_M: 6371008.8,

  /**
   * Haversine 距離（米）。用於判斷是否進入 POI 半徑。
   * 香港尺度（< 50km）下誤差可忽略。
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

  /** 是否在半徑內（含邊界：距離恰等於半徑算命中）。 */
  isWithinRadius(a: LatLng, b: LatLng, radiusM: number): boolean {
    return GeoMath.distanceMeters(a, b) <= radiusM
  },

  /**
   * 香港座標不做 GCJ-02 偏移。
   * 這裏保留一個顯式函數，供將來擴展到內地城市時使用；香港一律返回原座標。
   */
  toDisplayCoordinate(point: LatLng): LatLng {
    return point
  },

  /** 生成 `geo:` URI，供系統地圖 App 打開。WGS84 原樣輸出。 */
  geoUri(point: LatLng, label?: string | null): string {
    const base = `geo:${formatCoord(point.lat)},${formatCoord(point.lng)}`
    const q = label && label.trim().length > 0 ? `?q=${encodeLabel(label)}` : null
    return q === null ? base : base + q
  },
}

/** 與 Kotlin `String.format(Locale.US, "%.6f", v)` 等價。 */
function formatCoord(v: number): string {
  if (Object.is(v, -0)) return '-0.000000'
  return v.toFixed(6)
}

/**
 * 與 Kotlin `URLEncoder.encode(s, "UTF-8").replace("+", "%20")` 等價。
 * URLEncoder 保留 `A-Za-z0-9` 與 `. - * _`，空格轉 `+`（這裏已改為 %20），
 * 其餘字符按 UTF-8 逐字節轉義為大寫十六進制。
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
