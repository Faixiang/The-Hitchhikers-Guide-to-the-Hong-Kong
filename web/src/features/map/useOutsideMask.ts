import { useEffect, useRef, useState } from 'react'
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'

/**
 * 香港以外淡化層（S9）。
 *
 * 需求：主題是香港，視線應聚焦在香港，境外需淡化。
 *
 * v1.1：使用者反饋「海面不用劃入，黑色區域太突入了」——
 * 因此遮罩改用**香港管轄範圍**（hk-land.json，OSM relation 913110）。
 *
 * v1.3：使用者再反饋「除香港地區以外的**海洋也是黑色**」——
 * 根因是遮罩層在底圖的 water 圖層**之前**，把境外海面一併塗黑。
 * 修正：把 water / waterway 移到遮罩層**之後**，
 *       讓底圖把海面畫回藍色 —— 境外只剩「陸地」是黑的。
 *       （洞仍用含海域的管轄範圍；境外海變藍靠的是圖層順序，不是洞的形狀。）
 *
 * 實作手法：MapLibre 的 fill-extrusion 不支援圖案，無法直接畫「黑白條紋」。
 * 因此採用**反向遮罩**策略：
 *
 *   1. 建立一個涵蓋全球的巨大矩形（-180 ~ 180 / -85 ~ 85）
 *   2. 用香港管轄範圍作為「洞」（Polygon 的內環）
 *   3. 該多邊形以 fill 渲染在底圖之上 → 香港被挖空，其餘區域被覆蓋
 *
 * 覆蓋層用半透明深色 + 邊界線，達到「境外淡化、香港突出」的效果。
 *
 * 若要真正的黑白條紋圖案，需自備 sprite 圖片（MapLibre 的 fill 圖案
 * 需 sprite 支援），目前的半透明遮罩已達成視覺目的且零額外資源。
 */

/**
 * 香港**管轄範圍** GeoJSON 的路徑（相對於網站根）。
 *
 * 含海域（OSM relation 913110，含「粤港界」20 條 maritime way）。
 *
 * 為何不用「純陸地」界線：
 *   曾試過用 OSM natural=coastline 產生純陸地外框，但新界 mainland 的
 *   海岸線在與深圳接壤處中斷（OSM 該段是 boundary=administrative 而非
 *   coastline），無法閉合成環 —— 缺了 1000+ km² 的新界。
 *   而本遮罩的最終效果**不取決於**洞是「陸地」還是「陸地+海域」：
 *   只要底圖的 water 圖層位於遮罩**之後**，境外海面就會被畫回藍色。
 *   （實測：關掉 water 圖層時連境外海都變成米色背景 → 海洋確實由 water 層畫）
 */
export const HK_LAND_URL = './data/hk-land.json'

/** 遮罩 source 與圖層 id。 */
export const OUTSIDE_SOURCE = 'hk-outside-mask'
export const OUTSIDE_LAYER = 'hk-outside-mask-layer'
/** 香港管轄範圍（正形）source 與圖層 id。 */
export const INSIDE_SOURCE = 'hk-inside'
export const INSIDE_LAYER = 'hk-inside-lift-layer'

/** 全球矩形（Web Mercator 的有效緯度範圍約 ±85）。 */
const WORLD_BOUNDS = [-180, -85, 180, 85]

export type OutsideMaskStatus = 'idle' | 'loading' | 'ready' | 'error'

/**
 * 建立反向遮罩多邊形：世界矩形挖掉香港陸地。
 *
 * @param hkLand FeatureCollection（hk-land.json，含多個陸地環）
 * @param singleGeometry 相容舊的單一 geometry 輸入
 *
 * 回傳 GeoJSON FeatureCollection。
 *
 * ## 多環的處理
 *
 * 香港陸地由多個環組成（香港島、九龍、新界、東涌、大嶼山⋯）。
 * 全部作為**世界矩形的洞** —— 一次挖多個洞，得到一���挖掉所有陸地的多邊形。
 */
export function buildOutsideMask(
  hkLand: unknown,
  singleGeometry?: unknown,
): Record<string, unknown> {
  // 收集所有環
  const rings: number[][][] = []

  const collect = (geom: unknown) => {
    if (!geom || typeof geom !== 'object') return
    const g = geom as {
      type?: string
      coordinates?: number[][][] | number[][][][]
      features?: unknown[]
    }
    if (g.features !== undefined) {
      // FeatureCollection → 逐個 feature 的 geometry
      for (const f of g.features) {
        collect((f as { geometry?: unknown }).geometry)
      }
      return
    }
    if (g.type === 'Polygon') {
      rings.push(...(g.coordinates as number[][][]))
    } else if (g.type === 'MultiPolygon') {
      for (const poly of g.coordinates as number[][][][]) {
        rings.push(...poly)
      }
    }
  }

  collect(singleGeometry ?? hkLand)

  // 外環 = 世界矩形；內環 = 香港陸地（挖洞）
  const worldRing: number[][] = [
    [WORLD_BOUNDS[0]!, WORLD_BOUNDS[1]!],
    [WORLD_BOUNDS[2]!, WORLD_BOUNDS[1]!],
    [WORLD_BOUNDS[2]!, WORLD_BOUNDS[3]!],
    [WORLD_BOUNDS[0]!, WORLD_BOUNDS[3]!],
    [WORLD_BOUNDS[0]!, WORLD_BOUNDS[1]!],
  ]

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [worldRing, ...rings],
        },
      },
    ],
  }
}

/**
 * 載入香港管轄範圍並套用境外遮罩。
 *
 * @param map 地圖實例
 * @param enabled 是否顯示遮罩
 */
/**
 * 模組層級的載入快取（理由同 useDistrictsLayer）。
 */
let landPromise: Promise<unknown> | null = null

function fetchLand(): Promise<unknown> {
  if (!landPromise) {
    landPromise = fetch(HK_LAND_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .catch((e: unknown) => {
        landPromise = null
        throw e
      })
  }
  return landPromise
}

/**
 * 載入香港管轄範圍並套用境外遮罩。
 *
 * @param map 地圖實例
 * @param enabled 是否顯示遮罩
 */
export function useOutsideMask(
  map: MapLibreMap | null,
  enabled: boolean,
): { status: OutsideMaskStatus; error: string | null } {
  const [status, setStatus] = useState<OutsideMaskStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const appliedRef = useRef(false)

  useEffect(() => {
    if (!map) return
    if (appliedRef.current) return

    const apply = (hkGeojson: unknown) => {
      const src = map.getSource(OUTSIDE_SOURCE) as GeoJSONSource | undefined
      const insideSrc = map.getSource(INSIDE_SOURCE) as GeoJSONSource | undefined
      if (!src) return false

      // 正形（香港陸地本身）—— 供深色模式提亮層使用
      const features = (hkGeojson as { features?: unknown[] }).features ?? []
      const landFeatures = features.filter((f) => {
        const g = (f as { geometry?: { type?: string } }).geometry
        return g !== undefined && g !== null
      })

      src.setData(buildOutsideMask(hkGeojson) as never)
      if (insideSrc) {
        insideSrc.setData({
          type: 'FeatureCollection',
          features: landFeatures,
        } as never)
      }
      appliedRef.current = true
      setStatus('ready')
      setError(null)
      return true
    }

    const load = () => {
      fetchLand()
        .then((json) => {
          const geometry = (json as { features: Array<{ geometry: unknown }> }).features[0]?.geometry
          if (!geometry) throw new Error('香港陸地界線資料格式不符')
          if (!apply(geometry)) {
            setTimeout(() => {
              apply(geometry)
            }, 500)
          }
        })
        .catch((e: unknown) => {
          setStatus('error')
          setError(e instanceof Error ? e.message : '無法載入香港陸地界線')
        })
    }

    /**
     * 延遲載入：等一段時間後再下載。
     *
     * 不用 map 的 'load' 事件：動態載入 maplibre 後，風格可能已進入 loaded 狀態，
     * 導致 once('load') 永遠不觸發。
     */
    setTimeout(() => {
      load()
    }, 300)
  }, [map])

  // 顯示 / 隱藏
  useEffect(() => {
    if (!map) return
    const apply = () => {
      if (!map.getLayer(OUTSIDE_LAYER)) return false
      map.setLayoutProperty(OUTSIDE_LAYER, 'visibility', enabled ? 'visible' : 'none')
      // 提亮層與遮罩層同步（關閉境外淡化時也不需要提亮）
      if (map.getLayer(INSIDE_LAYER)) {
        map.setLayoutProperty(INSIDE_LAYER, 'visibility', enabled ? 'visible' : 'none')
      }
      return true
    }
    if (apply()) return
    const onLoad = () => {
      apply()
    }
    map.once('load', onLoad)
    map.once('styledata', onLoad)
    return () => {
      map.off('load', onLoad)
      map.off('styledata', onLoad)
    }
  }, [map, enabled, status])

  return { status, error }
}
