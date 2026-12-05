import { useEffect, useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'

/**
 * 地形延後載入（v1.0 效能優化）。
 *
 * ## 為何要延後
 *
 * 地形（Nextzen elevation-tiles）對 **2D 俯視地圖幾乎沒有視覺貢獻**，
 * 但實測它佔了首屏 **17 個 PNG 請求**，最慢 1163ms —— 是首屏最慢的一批資源。
 *
 * 地形只有在使用者進入 **3D 視角（pitch > 0）** 時才看得出效果，
 * 因此把它延後到那個時刻才載入：
 *
 * ```
 * 首屏（2D）      → 不請求地形，載入快
 * 第一次轉 3D     → 才 setTerrain()，此時才開始請求
 * ```
 *
 * ## 與「地形開關」的分工
 *
 * - `settings.showTerrain` —— 使用者設定，決定「要不要地形」（可在設定頁關閉）
 * - 本 hook —— 決定「什麼時候載入」（延後到需要時）
 *
 * 兩者都成立才載入。
 */

/** 觸發地形的俯仰角門檻。 */
export const TERRAIN_PITCH_THRESHOLD = 1

export interface UseLazyTerrainOptions {
  /** 地圖實例。 */
  map: MapLibreMap | null
  /** 使用者是否開啟地形。 */
  enabled: boolean
  /** 起始俯仰角（用來判斷初始狀態是否已需要地形）。 */
  initialPitch?: number
}

/**
 * 依需載入地形。
 *
 * @returns 地形是否已啟用（供 UI 顯示「載入地形中…」）
 */
export function useLazyTerrain({
  map,
  enabled,
  initialPitch = 0,
}: UseLazyTerrainOptions): { active: boolean; loading: boolean } {
  const [active, setActive] = useState(false)
  const [loading, setLoading] = useState(false)
  /** 已啟用過就不再卸載（避免反覆請求）。 */
  const activatedRef = useRef(false)

  useEffect(() => {
    if (!map) return
    // 設定關閉 → 不載入
    if (!enabled) {
      activatedRef.current = false
      setActive(false)
      setLoading(false)
      return
    }

    const enable = () => {
      if (activatedRef.current) return
      const source = map.getSource('terrain')
      if (!source) return
      activatedRef.current = true
      setLoading(true)
      map.setTerrain({ source: 'terrain' })
      setActive(true)
      // 地形請求是漸進的，等第一個 terrain 事件後收起 loading
      map.once('terrain', () => setLoading(false))
      // 若地形事件未觸發（例如來源失敗），8 秒後收起 loading 以免卡住
      setTimeout(() => setLoading(false), 8000)
    }

    // 初始俯仰角已大於門檻 → 直接載入
    if (initialPitch > TERRAIN_PITCH_THRESHOLD) {
      enable()
      return
    }

    // 否則等第一次進入 3D 視角
    const onMove = () => {
      if (map.getPitch() > TERRAIN_PITCH_THRESHOLD) {
        enable()
      }
    }
    map.on('move', onMove)
    return () => {
      map.off('move', onMove)
    }
  }, [map, enabled, initialPitch])

  return { active, loading }
}
