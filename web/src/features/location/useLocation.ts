import { useCallback, useEffect, useRef, useState } from 'react'
import type { GeoFix } from '../../core/geo/Geo'

/**
 * 瀏覽器定位追蹤（S4）。
 *
 * 邊界（策劃書 §1.2 / AGENTS.md §4.10）：
 * - 僅前景定位：頁面隱藏時立即停止，不做持續後台定位
 * - 必須明示用途後才請求權限，不自動彈權限窗
 * - 拒絕權限時不影響任何功能（地圖、檢索、手動打卡皆可用）
 */

/** 定位狀態。 */
export type LocationStatus =
  | 'idle'        // 尚未請求
  | 'requesting'  // 權限請求中
  | 'tracking'    // 追蹤中
  | 'denied'      // 使用者拒絕權限
  | 'unavailable' // 瀏覽器不支援或定位服務關閉
  | 'error'       // 其他錯誤（如逾時）

export interface LocationState {
  status: LocationStatus
  /** 最新定位結果；尚未取得時為 null。 */
  fix: GeoFix | null
  /** 錯誤訊息（供 UI 顯示）。 */
  error: 'location.unavailable' | 'location.denied' | 'location.noSignal' | 'location.timeout' | null
}

export interface UseLocationOptions {
  /** 定位更新間隔（毫秒）。預設 5 秒，與策劃書 4.4 一致。 */
  intervalMs?: number
  /** 是否啟用高精度（GPS）。預設 true。 */
  enableHighAccuracy?: boolean
  /** 單次定位逾時（毫秒）。 */
  timeoutMs?: number
  /** 權限被拒絕時是否自動降級為僅手動模式。 */
  onDenied?: () => void
}

/** 預設定位間隔（毫秒）。 */
export const DEFAULT_LOCATION_INTERVAL_MS = 5000

/**
 * 定位追蹤 hook。
 *
 * 使用方式：
 * ```tsx
 * const { state, start, stop } = useLocation()
 * // 使用者點「開啟定位」後才 start()
 * ```
 *
 * 頁面隱藏（切到背景分頁）時自動停止，恢復前景時不自動重啟——
 * 避免使用者以為已關閉卻仍在耗電。
 */
export function useLocation(options: UseLocationOptions = {}): {
  state: LocationState
  start: () => void
  stop: () => void
} {
  const {
    intervalMs = DEFAULT_LOCATION_INTERVAL_MS,
    enableHighAccuracy = true,
    timeoutMs = 15000,
    onDenied,
  } = options

  const [state, setState] = useState<LocationState>({
    status: 'idle',
    fix: null,
    error: null,
  })

  const watchIdRef = useRef<number | null>(null)
  const session = useRef(0)

  const stop = useCallback(() => {
    session.current++
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }
    setState({ status: 'idle', fix: null, error: null })
  }, [])

  const start = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setState({ status: 'unavailable', fix: null, error: 'location.unavailable' })
      return
    }
    if (watchIdRef.current !== null || document.visibilityState !== 'visible') return
    const token = ++session.current
    const startedAt = Date.now()

    setState((prev) => ({ ...prev, status: 'requesting', error: null }))

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        if (token !== session.current || document.visibilityState !== 'visible' ||
            pos.timestamp < startedAt) return
        setState({
          status: 'tracking',
          fix: {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            // 瀏覽器未提供精度時視為不可信
            accuracyM: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 9999,
            timestampMs: pos.timestamp,
          },
          error: null,
        })
      },
      (err) => {
        if (token !== session.current) return
        // GeolocationPositionError: 1=PERMISSION_DENIED, 2=POSITION_UNAVAILABLE, 3=TIMEOUT
        if (err.code === 1) {
          session.current++
          setState({ status: 'denied', fix: null, error: 'location.denied' })
          if (watchIdRef.current !== null) {
            navigator.geolocation.clearWatch(watchIdRef.current)
            watchIdRef.current = null
          }
          if (onDenied) onDenied()
          return
        }
        if (err.code === 2) {
          setState({ fix: null, status: 'unavailable', error: 'location.noSignal' })
          return
        }
        setState({ fix: null, status: 'error', error: 'location.timeout' })
      },
      {
        enableHighAccuracy,
        timeout: timeoutMs,
        maximumAge: Math.min(intervalMs, 5000),
      },
    )

    watchIdRef.current = id
  }, [intervalMs, enableHighAccuracy, timeoutMs, onDenied])

  // 頁面隱藏時停止追蹤（不做持續後台定位）
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      session.current++
      document.removeEventListener('visibilitychange', onVisibility)
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current)
        watchIdRef.current = null
      }
    }
  }, [stop])

  return { state, start, stop }
}

/** 使用者位置標記的 GeoJSON（供地圖顯示藍點）。 */
export function toUserFeature(fix: GeoFix): {
  type: 'Feature'
  properties: { accuracyM: number }
  geometry: { type: 'Point'; coordinates: [number, number] }
} {
  return {
    type: 'Feature',
    properties: { accuracyM: fix.accuracyM },
    geometry: { type: 'Point', coordinates: [fix.lng, fix.lat] },
  }
}
