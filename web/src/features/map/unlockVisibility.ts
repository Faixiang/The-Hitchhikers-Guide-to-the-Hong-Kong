import type { District, Landmark } from '../../core/model/District'

/**
 * 解鎖可見性判定（v1.0 §2.6）。
 *
 * ## 為什麼不用遮罩圖層
 *
 * 初版曾以「反向遮罩」（未解鎖區域覆蓋半透明深色）實作，
 * 實測發現**會把底圖、道路、水一并蓋住**，變成一片漆黑，
 * 喪失地圖的導航價值。
 *
 * §2.6 的原文要求是「POI 全部隱藏」，
 * 底圖與 3D 建築並不在隱藏對象內。
 *
 * ## 現行方案
 *
 * | 元素 | 未解鎖時 | 依據 |
 * |---|---|---|
 * | 底圖 POI 標註 | 隱藏 | §2.6「POI 全部隱藏」 |
 * | 應用 POI 圖層 | 隱藏 | 同上 |
 * | 3D 建築 | 保留 | 城市輪廓，屬導航參考 |
 * | 地區填色 | 暗色（已解鎖才有專屬色） | §2.6 |
 * | 十八區輪廓 | 常駐 | §2.6「只顯示輪廓」 |
 *
 * 判斷方式：
 * - POI 落在**已解鎖地區**內 → 可見
 * - POI 落在**已解鎖地標**的判定範圍內 → 可見（§2.6「開啟定位後解鎖範圍內的部分 POI」）
 *
 * 這是資料層的純計算，不需要地圖渲染層。
 */

/** 最小 GeoJSON 幾何型別（本檔需要的部分）。 */
export interface UnlockGeometry {
  type: 'Polygon' | 'MultiPolygon'
  coordinates: number[][][] | number[][][][]
}

/** 一個地區的特徵。 */
export interface DistrictFeature {
  type: 'Feature'
  properties: Record<string, unknown>
  geometry: UnlockGeometry
}

/** FeatureCollection。 */
export interface FeatureCollection {
  type: 'FeatureCollection'
  features: DistrictFeature[]
}

/**
 * 射線法：點是否在環內。
 */
function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]?.[0] ?? 0
    const yi = ring[i]?.[1] ?? 0
    const xj = ring[j]?.[0] ?? 0
    const yj = ring[j]?.[1] ?? 0
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

/**
 * 判斷某座標是否落在地區幾何內。
 */
export function isInDistricts(
  lat: number,
  lng: number,
  features: readonly DistrictFeature[],
): boolean {
  for (const f of features) {
    const polys =
      f.geometry.type === 'Polygon'
        ? [f.geometry.coordinates as number[][][]]
        : (f.geometry.coordinates as number[][][][])
    for (const poly of polys) {
      if (!pointInRing(lng, lat, poly[0] ?? [])) continue
      let inHole = false
      for (let h = 1; h < poly.length; h++) {
        if (pointInRing(lng, lat, poly[h] ?? [])) {
          inHole = true
          break
        }
      }
      if (!inHole) return true
    }
  }
  return false
}

/**
 * 判斷某座標是否落在地標的判定範圍內（半徑以公尺計）。
 */
export function isInLandmark(
  lat: number,
  lng: number,
  landmark: Landmark,
): boolean {
  const latM = (lat - landmark.lat) * 111_320
  const lngM =
    (lng - landmark.lng) * 111_320 * Math.cos((landmark.lat * Math.PI) / 180)
  return Math.hypot(latM, lngM) <= landmark.radius
}

/**
 * 依 DC_CODE 篩出指定地區的幾何。
 */
export function pickDistrictGeometries(
  features: readonly DistrictFeature[],
  codes: ReadonlySet<string>,
): DistrictFeature[] {
  return features.filter((f) => {
    const code = f.properties.DC_CODE
    return typeof code === 'string' && codes.has(code)
  })
}

/**
 * 依已解鎖狀態計算「可見的 POI id 集合」。
 *
 * @param pois 待判斷的 POI（需有 id / lat / lng）
 * @param unlockedDistrictGeoms 已解鎖地區的幾何
 * @param unlockedLandmarks 已解鎖地標（其範圍內的 POI 亦可見）
 */
export function visiblePoiIds(
  pois: readonly { id: string; lat: number; lng: number }[],
  unlockedDistrictGeoms: readonly DistrictFeature[],
  unlockedLandmarks: readonly Landmark[],
): Set<string> {
  const visible = new Set<string>()
  const anyUnlocked = unlockedDistrictGeoms.length > 0 || unlockedLandmarks.length > 0

  for (const poi of pois) {
    // 在已解鎖地區內 → 可見
    if (isInDistricts(poi.lat, poi.lng, unlockedDistrictGeoms)) {
      visible.add(poi.id)
      continue
    }
    // 在已解鎖地標的範圍內 → 可見
    for (const lm of unlockedLandmarks) {
      if (isInLandmark(poi.lat, poi.lng, lm)) {
        visible.add(poi.id)
        break
      }
    }
  }

  // 尚未解鎖任何東西時，全部隱藏（§2.6）
  if (!anyUnlocked) return visible

  return visible
}

/**
 * 依區碼過濾地區定義。
 */
export function districtsByCode(
  districts: readonly District[],
  codes: ReadonlySet<string>,
): District[] {
  return districts.filter((d) => codes.has(d.id))
}
