import { useEffect, useMemo, useState } from 'react'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { applyMapTheme } from '../../design/mapPaint'
import type { ThemeName } from '../../design/tokens'
import { labelExpression, LABEL_LAYER_IDS, type Lang } from '../../i18n'
import {
  LABEL_GROUP_LAYERS,
  shouldFadeSecondaryLabels,
  type LabelGroup,
  type LabelMode,
} from './labelGroups'
import { poiLabelField } from './poiLayer'

/**
 * 地圖顯示控制（設計規格 §5、§6、§7）。
 *
 * 三件事，全部用「只改屬性、不重建樣式」的方式：
 * 1. 主題切換 → setPaintProperty（design/mapPaint.ts 的對照表）
 * 2. 語言切換 → setLayoutProperty 的 text-field
 * 3. 標註分組可見性 → setLayoutProperty 的 visibility
 */

export interface MapDisplayState {
  theme: ThemeName
  lang: Lang
  /** 各標註分組是否顯示（使用者設定）。 */
  labelGroups: Record<LabelGroup, boolean>
  /** 是否顯示 3D 建築。 */
  show3dBuildings: boolean
  /** 目前是否處於 3D 視角（pitch > 30°）。 */
  is3dView: boolean
}

/**
 * 套用主題到地圖。
 *
 * 圖層尚未載入時會在 load / styledata 事件後重試。
 */
export function useMapTheme(map: MapLibreMap | null, theme: ThemeName): void {
  useEffect(() => {
    if (!map) return

    const apply = () => {
      const n = applyMapTheme(map, theme)
      return n > 0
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
  }, [map, theme])
}

/**
 * 套用語言到地圖標註。
 *
 * 更新底圖標註（places / mountain-peaks / pois-*）與自建 POI 標註的 text-field。
 */
export function useMapLanguage(
  map: MapLibreMap | null,
  lang: Lang,
  englishLabels = false,
): void {
  useEffect(() => {
    if (!map) return

    const apply = () => {
      let n = 0
      for (const id of LABEL_LAYER_IDS) {
        if (!map.getLayer(id)) continue
        // POI 層（pois-*）由官方中文名索引處理（useOfficialNames），
        // 這裡只改地名層 —— 否則會覆蓋掉索引的 match 表達式。
        if (id.startsWith('pois-')) continue
        map.setLayoutProperty(id, 'text-field', labelExpression(lang, englishLabels))
        n += 1
      }
      // 自建 POI 標註（已打卡 / 未打卡）
      for (const id of ['poi-labels', 'poi-labels-unlit']) {
        if (!map.getLayer(id)) continue
        map.setLayoutProperty(id, 'text-field', poiLabelField(lang))
        n += 1
      }
      return n > 0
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
  }, [map, lang, englishLabels])
}

/**
 * 套用標註分組可見性。
 *
 * 3D 視角時自動淡化次要標註（設計規格 §7.3）：
 * 即使使用者已開啟餐飲/購物標註，3D 視角下也會隱藏，避免遮擋建築立面。
 */
export function useLabelVisibility(
  map: MapLibreMap | null,
  groups: Record<LabelGroup, boolean>,
  is3dView: boolean,
): void {
  const groupKey = `${groups.important}|${groups.dining}|${groups.shopping}`

  useEffect(() => {
    if (!map) return

    const apply = () => {
      const fade = shouldFadeSecondaryLabels(is3dView ? 60 : 0, is3dView)
      let n = 0
      for (const group of Object.keys(LABEL_GROUP_LAYERS) as LabelGroup[]) {
        const id = LABEL_GROUP_LAYERS[group]
        if (!map.getLayer(id)) continue
        let visible = groups[group]
        // 3D 視角淡化次要標註
        if (fade && group !== 'important') visible = false
        map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none')
        n += 1
      }
      return n > 0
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
    // groupKey 用於穩定依賴（groups 物件每次渲染都是新參考）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, groupKey, is3dView])
}

/**
 * 套用 3D 建築開關。
 *
 * 與既有的 pitch 分級機制整合：使用者關閉時完全隱藏。
 */
export function use3dBuildings(map: MapLibreMap | null, enabled: boolean): void {
  useEffect(() => {
    if (!map) return
    const apply = () => {
      if (!map.getLayer('buildings-3d')) return false
      map.setLayoutProperty('buildings-3d', 'visibility', enabled ? 'visible' : 'none')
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
  }, [map, enabled])
}

/**
 * 依快速開關模式與細項設定，計算各分組可見性。
 *
 * 使用者決策：**快速開關優先**，但快速開關的「minimal」不是硬性隱藏，
 * 而是「回到精簡狀態」—— 若使用者已在設定頁明確開啟某組，尊重該設定。
 *
 * - none    ：全部隱藏（暫時效果，不寫入設定）
 * - minimal ：重要類別顯示；次要類別依設定頁的開關
 * - all     ：全部顯示
 *
 * 實際可見性 = 設定頁開關（minimal 模式下）或全部開啟（all 模式下）。
 */
export function useLabelGroups(
  mode: LabelMode,
  showDining: boolean,
  showShopping: boolean,
): Record<LabelGroup, boolean> {
  return useMemo(() => {
    if (mode === 'none') return { important: false, dining: false, shopping: false }
    if (mode === 'all') return { important: true, dining: true, shopping: true }
    // minimal：重要類別顯示；次要類別依設定頁開關
    return { important: true, dining: showDining, shopping: showShopping }
  }, [mode, showDining, showShopping])
}

/**
 * 快速開關切換時應寫入的設定變更。
 *
 * - minimal → 關閉餐飲與購物
 * - all    → 開啟餐飲與購物
 * - none   → 不變更設定（暫時效果）
 */
export function labelModeSettingsChange(
  mode: LabelMode,
): { showDiningLabels: boolean; showShoppingLabels: boolean } | null {
  if (mode === 'none') return null
  if (mode === 'minimal') return { showDiningLabels: false, showShoppingLabels: false }
  return { showDiningLabels: true, showShoppingLabels: true }
}

/** 追蹤是否處於 3D 視角（pitch > 30°）。 */
export function useIs3dView(map: MapLibreMap | null): boolean {
  const [is3d, setIs3d] = useState(false)

  useEffect(() => {
    if (!map) return
    const check = () => {
      const next = map.getPitch() > 30
      // 只在狀態變化時更新，避免每次 move 都重繪
      setIs3d((prev) => (prev === next ? prev : next))
    }
    map.on('pitch', check)
    map.on('move', check)
    check()
    return () => {
      map.off('pitch', check)
      map.off('move', check)
    }
  }, [map])

  return is3d
}

/**
 * 目前俯仰角（v1.0 效能優化）。
 *
 * 用於判斷是否進入 3D 視角（3D 時隱藏底圖 POI 標註）。
 * 以整數度為單位回傳，避免 pitch 微小變動造成過多重繪。
 */
export function useMapPitch(map: MapLibreMap | null): number {
  const [pitch, setPitch] = useState(0)

  useEffect(() => {
    if (!map) return
    const check = () => {
      const next = Math.round(map.getPitch())
      setPitch((prev) => (prev === next ? prev : next))
    }
    map.on('pitch', check)
    map.on('move', check)
    check()
    return () => {
      map.off('pitch', check)
      map.off('move', check)
    }
  }, [map])

  return pitch
}
