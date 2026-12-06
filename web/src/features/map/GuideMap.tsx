import { useCallback, useEffect, useRef, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { Protocol } from 'pmtiles'
import type { ThemeName } from '../../design/tokens'
import { t, type Lang } from '../../i18n'
import type { BuildingFilterMode } from './buildingFilter'
import {
  DEFAULT_SOURCES,
  HK_CENTER,
  HK_MAX_BOUNDS,
  MAX_ZOOM,
  MIN_ZOOM,
  START_ZOOM,
  buildStyle,
  shouldExtrude,
  type MapSources,
} from './mapStyle'

/** PMTiles 協議註冊須為全域單例，重複註冊會拋錯。 */
let protocolRegistered = false

function ensureProtocol(maplibregl: typeof import('maplibre-gl')): void {
  if (protocolRegistered) return
  const protocol = new Protocol()
  maplibregl.addProtocol('pmtiles', protocol.tile)
  protocolRegistered = true
}

export interface GuideMapProps {
  /** 資料來源；不傳則用預設（全部免費公開源）。 */
  sources?: MapSources
  /** 是否載入地形。 */
  terrain?: boolean
  /** 地名是否雙語（顯示「中文 · English」）。 */
  englishLabels?: boolean
  /** 是否啟用 3D 建築拉伸。 */
  buildings3d?: boolean
  /** 初始中心點。 */
  center?: [number, number]
  /** 初始縮放。 */
  zoom?: number
  /** 初始俯仰角。 */
  pitch?: number
  /** 地圖就緒後的回呼。 */
  onReady?: (map: MapLibreMap) => void
  /** 視角變化時回呼（供外部 UI 同步 3D 按鈕狀態）。 */
  onViewChange?: (view: { zoom: number; pitch: number; bearing: number }) => void
  /**
   * 掛載到 window 的屬性名，供除錯與自動化測試取用 map 實例。
   * 不傳則不掛載（生產環境可保持乾淨）。
   */
  exposeAs?: string
  /** 初始主題（之後由 useMapTheme 動態改 paint）。 */
  theme?: ThemeName
  /** 初始語言（之後由 useMapLanguage 動態改 text-field）。 */
  lang?: Lang
  /** 3D 建築過濾模式（隱藏村屋）。 */
  buildingFilter?: BuildingFilterMode
}

/**
 * 地圖底座（S1）。
 *
 * 職責：MapLibre 實例生命週期、PMTiles 協議註冊、樣式套用、3D 建築
 * 按視角動態啟用（效能分級）。
 *
 * 主題與語言的**後續**變更由 useMapTheme / useMapLanguage 處理（只改屬性），
 * 這裡只負責建立時的初始值。
 */
export function GuideMap({
  sources = DEFAULT_SOURCES,
  terrain = true,
  englishLabels = false,
  buildings3d = true,
  center = HK_CENTER,
  zoom = START_ZOOM,
  pitch = 0,
  onReady,
  onViewChange,
  exposeAs,
  theme = 'light',
  lang = 'zh-Hant',
  buildingFilter = 'hide-village',
}: GuideMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  /** 地圖引擎載入失敗（動態 import 失敗）。 */
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    if (!containerRef.current) return

    let cancelled = false
    let map: MapLibreMap | null = null

    /**
     * 動態載入 maplibre。
     *
     * 理由：maplibre-gl 是 278 KB（gzip）的渲染引擎，static import 會阻塞
     * 首屏的 HTML/JS/CSS 下載。改為動態載入後，主 bundle 降到 ~32 KB，
     * 介面可先渲染出來，地圖引擎在之後並行載入。
     */
    import('maplibre-gl')
      .then((mod) => {
        if (cancelled || !containerRef.current) return
        const maplibregl = mod.default ?? mod
        ensureProtocol(maplibregl)

        map = new maplibregl.Map({
          container: containerRef.current,
          style: buildStyle(sources, terrain, theme, lang, buildingFilter, englishLabels) as never,
          center,
          zoom,
          pitch,
          attributionControl: { compact: true },
          // 保持畫布在裝置像素比下清晰
          canvasContextAttributes: { antialias: true },
          // --- 範圍鎖定（v1.1）---
          // maxBounds = 軟邊界：拖出範圍會被自動拉回（不是硬彈回）。
          // 配合「境外全黑」，防止使用者迷失在純黑的世界裡。
          maxBounds: HK_MAX_BOUNDS,
          // 縮放上限 = 底圖實際可用層級（z14），避免請求不存在的瓦片；
          // 下限 z2 是 ASCII 地球溶解動畫的起點。
          maxZoom: MAX_ZOOM,
          minZoom: MIN_ZOOM,
        })

        mapRef.current = map
        map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
        map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left')

        map.on('load', () => {
          // 地形不在此啟用 —— 改由 useLazyTerrain 在進入 3D 視角時才載入，
          // 避免首屏多出 17 個地形請求（實測最慢 1163ms）。
          if (onReady) onReady(map!)
        })

        // 視角變化時按效能分級切換 3D 建築，並回報視角狀態
        const updateExtrusion = () => {
          if (!map!.getLayer('buildings-3d')) return
          const visible = buildings3d && shouldExtrude(map!.getZoom(), map!.getPitch())
          map!.setLayoutProperty('buildings-3d', 'visibility', visible ? 'visible' : 'none')
        }

        const reportView = () => {
          updateExtrusion()
          if (onViewChange) {
            onViewChange({
              zoom: map!.getZoom(),
              pitch: map!.getPitch(),
              bearing: map!.getBearing(),
            })
          }
        }

        map.on('zoom', reportView)
        map.on('pitch', reportView)
        map.on('move', reportView)

        // 除錯與自動化測試用的實例掛載
        if (exposeAs) {
          ;(window as unknown as Record<string, unknown>)[exposeAs] = map
        }
      })
      .catch(() => {
        // 載入失敗時不應讓整個應用崩潰；地圖保持空白
        if (!cancelled) setLoadFailed(true)
      })

    return () => {
      cancelled = true
      map?.remove()
      mapRef.current = null
      if (exposeAs) {
        delete (window as unknown as Record<string, unknown>)[exposeAs]
      }
    }
    // sources / terrain 為物件，建立時刻意只初始化一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="guide-map-wrap">
      <div ref={containerRef} className="guide-map" data-testid="guide-map" />
      {loadFailed && (
        <div className="guide-map-fallback" role="alert">
          地圖載入失敗，請檢查網路連線後重新整理。
        </div>
      )}
    </div>
  )
}

/**
 * 3D / 2D 視角切換控制。
 *
 * 桌面端與移動端共用：點擊後鏡頭以動畫轉到 3D 視角（中環一帶的俯視角度）。
 */
export function ViewToggle({
  map,
  className,
  lang = 'zh-Hant',
}: {
  map: MapLibreMap | null
  className?: string
  lang?: Lang
}) {
  const [is3d, setIs3d] = useState(false)

  const toggle = useCallback(() => {
    if (!map) return
    if (is3d) {
      map.easeTo({ pitch: 0, bearing: 0, duration: 600 })
      setIs3d(false)
    } else {
      map.easeTo({ pitch: 55, bearing: -20, zoom: Math.max(map.getZoom(), 15), duration: 800 })
      setIs3d(true)
    }
  }, [map, is3d])

  return (
    <button
      type="button"
      className={className ?? 'view-toggle'}
      onClick={toggle}
      aria-pressed={is3d}
      title={is3d ? t('view.to2d', lang) : t('view.to3d', lang)}
    >
      {is3d ? t('view.2d', lang) : t('view.3d', lang)}
    </button>
  )
}
