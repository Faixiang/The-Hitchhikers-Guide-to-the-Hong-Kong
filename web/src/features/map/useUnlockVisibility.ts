import { useEffect, useMemo, useState } from 'react'
import { DISTRICTS_URL } from './districts'
import {
  pickDistrictGeometries,
  visiblePoiIds,
  type DistrictFeature,
  type FeatureCollection,
} from './unlockVisibility'
import type { Landmark } from '../../core/model/District'

/**
 * 已解鎖可見性（v1.0 §2.6）。
 *
 * 職責：載入十八區邊界，算出「目前可見的 POI id 集合」。
 *
 * 這是**資料層**的計算（純函數），不需地圖渲染層。
 * POI 圖層與底圖標註層據此過濾。
 */

/** 模組層級的載入快取（StrictMode double-invoke 與多實例共用）。 */
let districtsPromise: Promise<FeatureCollection> | null = null

function fetchDistricts(): Promise<FeatureCollection> {
  if (!districtsPromise) {
    districtsPromise = fetch(DISTRICTS_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<FeatureCollection>
      })
      .catch((e: unknown) => {
        districtsPromise = null
        throw e
      })
  }
  return districtsPromise
}

export interface UseUnlockVisibilityOptions {
  /** 已解鎖的地區 DC_CODE 集合。 */
  unlockedDistricts: ReadonlySet<string>
  /** 已解鎖的地標清單。 */
  unlockedLandmarks: readonly Landmark[]
  /** 待判斷的 POI。 */
  pois: readonly { id: string; lat: number; lng: number }[]
}

export interface UseUnlockVisibilityResult {
  /** 可見的 POI id 集合。 */
  visibleIds: Set<string>
  /** 十八區邊界是否已載入。 */
  ready: boolean
  /** 載入錯誤。 */
  error: string | null
}

/**
 * 計算目前可見的 POI 集合。
 */
export function useUnlockVisibility({
  unlockedDistricts,
  unlockedLandmarks,
  pois,
}: UseUnlockVisibilityOptions): UseUnlockVisibilityResult {
  const [geometries, setGeometries] = useState<DistrictFeature[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchDistricts()
      .then((fc) => {
        if (cancelled) return
        setGeometries(fc.features)
        setError(null)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : '無法載入區域邊界')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const visibleIds = useMemo(() => {
    // 邊界尚未載入 → 全部隱藏（§2.6）
    if (!geometries) return new Set<string>()

    const unlockedGeoms = pickDistrictGeometries(geometries, unlockedDistricts)
    return visiblePoiIds(pois, unlockedGeoms, unlockedLandmarks)
  }, [geometries, unlockedDistricts, unlockedLandmarks, pois])

  return { visibleIds, ready: geometries !== null, error }
}
