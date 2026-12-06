import { useEffect, useRef, useState } from 'react'
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl'

/**
 * 香港以外淡化層（S9）。
 *
 * 需求：主題是香港，視線應聚焦在香港，境外需淡化。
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

/** 香港管轄範圍（含海域）GeoJSON 的路徑（相對於網站根）。 */
export const HK_JURISDICTION_URL = './data/hk-jurisdiction.json'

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
 * 建立反向遮罩多邊形：世界矩形挖掉香港。
 *
 * 回傳 GeoJSON FeatureCollection。
 */
export function buildOutsideMask(hkGeometry: unknown): Record<string, unknown> {
  const hk = hkGeometry as {
    type: string
    coordinates: number[][][] | number[][][][]
  }
  const rings: number[][][] =
    hk.type === 'Polygon' ? (hk.coordinates as number[][][]) : (hk.coordinates as number[][][][]).flat()

  // 外環 = 世界矩形；內環 = 香港（挖洞）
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
let jurisdictionPromise: Promise<unknown> | null = null

function fetchJurisdiction(): Promise<unknown> {
  if (!jurisdictionPromise) {
    jurisdictionPromise = fetch(HK_JURISDICTION_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .catch((e: unknown) => {
        jurisdictionPromise = null
        throw e
      })
  }
  return jurisdictionPromise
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
      src.setData(buildOutsideMask(hkGeojson) as never)
      // 香港管轄範圍本身（正形）—— 供深色模式提亮層使用
      if (insideSrc) {
        insideSrc.setData({
          type: 'FeatureCollection',
          features: [{ type: 'Feature', properties: {}, geometry: hkGeojson }],
        } as never)
      }
      appliedRef.current = true
      setStatus('ready')
      setError(null)
      return true
    }

    const load = () => {
      fetchJurisdiction()
        .then((json) => {
          const geometry = (json as { features: Array<{ geometry: unknown }> }).features[0]?.geometry
          if (!geometry) throw new Error('香港範圍資料格式不符')
          if (!apply(geometry)) {
            setTimeout(() => {
              apply(geometry)
            }, 500)
          }
        })
        .catch((e: unknown) => {
          setStatus('error')
          setError(e instanceof Error ? e.message : '無法載入香港範圍')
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
