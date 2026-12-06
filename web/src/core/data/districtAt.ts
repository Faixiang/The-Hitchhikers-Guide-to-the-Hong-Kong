import { useEffect, useMemo, useState } from 'react'
import type { DistrictCode } from '../model/District'
import type { DistrictFeature } from '../../features/map/unlockVisibility'
import { isInDistricts } from '../../features/map/unlockVisibility'

/**
 * 定位所在的地區（v1.1）。
 *
 * 用十八區的邊界資料做點在多邊形內判定 —— 與 POI 可見性判定
 * （`unlockVisibility.ts`）共用同一套演算法。
 */

/** 十八區邊界的路徑（相對於網站根）。 */
export const DISTRICTS_URL = './data/hk-districts.json'

/**
 * 找出座標所在的區。
 *
 * @param lat 緯度
 * @param lng 經度
 * @param features 十八區的幾何
 * @returns 區碼；不在任何區內則為 null
 */
export function findDistrictAt(
  lat: number,
  lng: number,
  features: readonly DistrictFeature[],
): DistrictCode | null {
  for (const f of features) {
    const code = f.properties.DC_CODE
    if (typeof code !== 'string') continue
    if (isInDistricts(lat, lng, [f])) return code as DistrictCode
  }
  return null
}

/**
 * 追蹤目前定位所在的地區。
 *
 * @param lat 緯度；null 表示未定位
 * @param lng 經度；null 表示未定位
 */
export function useDistrictAt(
  lat: number | null,
  lng: number | null,
): DistrictCode | null {
  const [features, setFeatures] = useState<DistrictFeature[] | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(DISTRICTS_URL)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { features?: DistrictFeature[] } | null) => {
        if (cancelled || !json) return
        setFeatures(json.features ?? [])
      })
      .catch(() => {
        // 載入失敗不影響其他功能
      })
    return () => {
      cancelled = true
    }
  }, [])

  return useMemo(() => {
    if (lat === null || lng === null || features === null) return null
    return findDistrictAt(lat, lng, features)
  }, [lat, lng, features])
}
