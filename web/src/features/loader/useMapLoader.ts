import { useEffect, useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'

/**
 * 地圖載入狀態（v1.1）。
 *
 * 監聽地圖的 `idle`（所有瓦片載入完畢）與 `styledata`（樣式就緒），
 * 兩者皆完成時觸發 ASCII 地球的溶解過渡。
 *
 * ## 逾時保護
 *
 * 8 秒後強制觸發 —— 避免某個瓦片 404 或網路異常導致永遠卡在 loader。
 */

/** 強制觸發的逾時（毫秒）。 */
export const LOADER_TIMEOUT_MS = 8000

/**
 * 最短顯示時間（毫秒）。
 *
 * 網路快時地圖可能 1 秒內就載好 —— 那時 ASCII 地球一閃而過，
 * 使用者根本來不及看。因此強制至少顯示這麼久。
 */
export const LOADER_MIN_MS = 1600

export interface UseMapLoaderOptions {
  /** 地圖實例。 */
  map: MapLibreMap | null
  /** 地圖載入失敗（動態 import 失敗）時呼叫。 */
  onFailed?: () => void
}

export interface UseMapLoaderResult {
  /** 地圖是否已完全載入（可開始溶解）。 */
  loaded: boolean
}

/**
 * 追蹤地圖載入狀態。
 */
export function useMapLoader({ map, onFailed }: UseMapLoaderOptions): UseMapLoaderResult {
  const [loaded, setLoaded] = useState(false)
  const styleReadyRef = useRef(false)
  const idleRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const minTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const readyRef = useRef(false)
  const startedRef = useRef(Date.now())

  useEffect(() => {
    if (!map) return

    const finish = () => {
      if (readyRef.current) return
      readyRef.current = true
      // 最短顯示時間到了才真正觸發
      const elapsed = Date.now() - startedRef.current
      const remaining = Math.max(0, LOADER_MIN_MS - elapsed)
      minTimerRef.current = setTimeout(() => setLoaded(true), remaining)
    }

    const check = () => {
      if (styleReadyRef.current && idleRef.current) {
        finish()
      }
    }

    const onStyleData = () => {
      styleReadyRef.current = true
      check()
    }

    const onIdle = () => {
      idleRef.current = true
      check()
    }

    const onError = () => {
      if (onFailed) onFailed()
    }

    map.on('styledata', onStyleData)
    map.on('idle', onIdle)
    map.on('error', onError)

    // 逾時保護
    timerRef.current = setTimeout(() => {
      finish()
    }, LOADER_TIMEOUT_MS)

    return () => {
      map.off('styledata', onStyleData)
      map.off('idle', onIdle)
      map.off('error', onError)
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
      if (minTimerRef.current !== null) {
        clearTimeout(minTimerRef.current)
        minTimerRef.current = null
      }
    }
  }, [map, onFailed])

  return { loaded }
}
