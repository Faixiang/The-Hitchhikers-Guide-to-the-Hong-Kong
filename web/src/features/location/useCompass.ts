import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * 手機指南針（DeviceOrientation）。
 *
 * ## 為何需要瀏覽器授權
 *
 * iOS 13+ 的 Safari 要求 `DeviceOrientationEvent.requestPermission()`
 * 必須由**使用者手勢直接觸發**（點擊事件中），不能自動請求。
 * 因此本 hook 提供 `requestPermission()`，由設定頁的開關呼叫。
 *
 * Android Chrome 與桌面版不需要授權，但需要 HTTPS（非 localhost）。
 *
 * ## 只顯示方位角，不旋轉地圖
 *
 * 使用者明確要求「僅顯示方位角」。改變地圖朝向會與使用者手動拖曳衝突，
 * 且會讓「相機跟隨」的行為難以預期。
 *
 * ## 降級
 *
 * 不支援或被拒絕時回傳 `supported: false` / `denied: true`，
 * UI 隱藏指示器，不影響其他功能。
 */

/** 指南針狀態。 */
export type CompassStatus = 'unsupported' | 'idle' | 'requesting' | 'active' | 'denied'

export interface CompassState {
  status: CompassStatus
  /** 方位角（0–360，0 = 正北，順時針）。null 表示未取得。 */
  heading: number | null
  /** 請求權限（iOS 需要，使用者手勢觸發）。 */
  requestPermission: () => void
}

/** 正規化方位角到 0–360（360 視為 0）。 */
export function normalizeHeading(deg: number): number {
  if (!Number.isFinite(deg)) return 0
  const n = deg % 360
  if (n === 0) return 0
  return n < 0 ? n + 360 : n
}

/**
 * 由 DeviceOrientationEvent 計算方位角。
 *
 * iOS Safari 提供 `webkitCompassHeading`（已是絕對方位角）；
 * 其他平台需由 `alpha`（繞 Z 軸的角度）換算。
 */
export function headingFromEvent(e: DeviceOrientationEvent): number | null {
  // iOS：webkitCompassHeading 直接可用
  const webkit = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading
  if (typeof webkit === 'number' && Number.isFinite(webkit)) {
    return normalizeHeading(webkit)
  }

  // 其他平台：alpha 是繞 Z 軸的角度（0 = 正北，逆時針）
  if (typeof e.alpha === 'number' && Number.isFinite(e.alpha)) {
    return normalizeHeading(360 - e.alpha)
  }

  return null
}

export interface UseCompassOptions {
  /** 是否啟用（設定頁的開關）。 */
  enabled: boolean
}

/**
 * 追蹤裝置方位角。
 */
export function useCompass({ enabled }: UseCompassOptions): CompassState {
  const [status, setStatus] = useState<CompassStatus>('idle')
  const [heading, setHeading] = useState<number | null>(null)
  const handlerRef = useRef<((e: DeviceOrientationEvent) => void) | null>(null)

  const requestPermission = useCallback(() => {
    if (typeof window === 'undefined') {
      setStatus('unsupported')
      return
    }
    if (!('DeviceOrientationEvent' in window)) {
      setStatus('unsupported')
      return
    }

    const DOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>
    }

    if (typeof DOE.requestPermission === 'function') {
      // iOS：必須在使用者手勢中呼叫
      setStatus('requesting')
      DOE.requestPermission()
        .then((result) => {
          setStatus(result === 'granted' ? 'idle' : 'denied')
        })
        .catch(() => {
          setStatus('denied')
        })
      return
    }

    // 其他平台：不需要授權，直接監聽
    setStatus('idle')
  }, [])

  useEffect(() => {
    if (!enabled) {
      setStatus('idle')
      setHeading(null)
      return
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setStatus('unsupported')
      return
    }

    const handler = (e: DeviceOrientationEvent) => {
      const h = headingFromEvent(e)
      if (h !== null) {
        setHeading(h)
        setStatus('active')
      }
    }
    handlerRef.current = handler

    window.addEventListener('deviceorientation', handler, true)
    // 若已取得權限，直接啟用
    const DOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>
      permissionState?: string
    }
    if (typeof DOE.requestPermission !== 'function') {
      setStatus('active')
    }

    return () => {
      window.removeEventListener('deviceorientation', handler, true)
      handlerRef.current = null
    }
  }, [enabled])

  return { status, heading, requestPermission }
}

/**
 * 方位角 → 方位名稱（中文）。
 */
export function headingLabel(heading: number | null): string {
  if (heading === null) return '—'
  const names = ['北', '東北偏北', '東北', '東北偏東', '東', '東南偏東', '東南', '東南偏南',
    '南', '西南偏南', '西南', '西南偏西', '西', '西北偏西', '西北', '西北偏北']
  const idx = Math.round(heading / 22.5) % 16
  return names[idx] ?? '—'
}
