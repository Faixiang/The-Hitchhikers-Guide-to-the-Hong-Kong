import { useEffect, useState } from 'react'

/**
 * 裝置形態判斷（v1.2）。
 *
 * ## 為何要三態
 *
 * 原本只有 `isDesktop`（900px 門檻），iPad 直向（768px）與橫向（1024px）
 * 會跨過門檻而跳動 —— 面板狀態被強制重設，使用者正在看內容時被踢出來。
 *
 * 三態讓每種裝置有自己的合理形態：
 *
 * | 形態 | 介面 | 理由 |
 * |---|---|---|
 * | `phone` | 底部抽屜 + 底部工具列 | 拇指可達範圍 |
 * | `tablet` | 可摺疊側欄 + 底部工具列 | 觸控但有空間 |
 * | `desktop` | 常駐側欄 + 右下工具列 | 滑鼠操作 |
 *
 * ## 為何 tablet 要看 pointer: coarse
 *
 * iPad Pro 橫向 1194px，若純看寬度會判成 desktop；
 * 但它是觸控裝置 —— 該走 tablet（側欄可摺疊）而非 desktop（側欄常駐）。
 */

/** 裝置形態。 */
export type Breakpoint = 'phone' | 'tablet' | 'desktop'

/** 門檻（px）。 */
export const BREAKPOINTS = {
  /** 低於此寬度為 phone。 */
  phoneMax: 640,
  /** 低於此寬度為 tablet（非觸控時）。 */
  tabletMax: 1024,
  /**
   * 觸控裝置在此寬度以上仍算 tablet。
   *
   * iPad Pro 11" 橫向是 1194×834、iPad Pro 12.9" 橫向是 1366×1024 ——
   * 兩者都超過 1024，但都是觸控裝置，該走 tablet（側欄可摺疊）
   * 而非 desktop（側欄常駐）。
   *
   * 1366 是桌機常見寬度，故取 1366 為界；1366（含）以上視為 desktop。
   */
  touchTabletMax: 1366,
} as const

/**
 * 依寬度與觸控能力判定形態。
 *
 * 純函式（便於單元測試）。
 *
 * @param width 視窗寬度
 * @param coarse 是否為觸控裝置（pointer: coarse）
 */
export function resolveBreakpoint(width: number, coarse: boolean): Breakpoint {
  if (width < BREAKPOINTS.phoneMax) return 'phone'
  if (width < BREAKPOINTS.tabletMax) return 'tablet'
  // 觸控且不夠寬 → 仍是 tablet（iPad Pro 橫向 1194px 會落在此）
  if (coarse && width <= BREAKPOINTS.touchTabletMax) return 'tablet'
  return 'desktop'
}

/**
 * 追蹤目前的裝置形態。
 *
 * 以 `matchMedia` 的 `change` 事件更新（比 resize 更精準，
 * 只在跨越門檻時才觸發）。
 */
export function useBreakpoint(): Breakpoint {
  const [breakpoint, setBreakpoint] = useState<Breakpoint>(() => {
    if (typeof window === 'undefined') return 'desktop'
    return resolveBreakpoint(window.innerWidth, window.matchMedia('(pointer: coarse)').matches)
  })

  useEffect(() => {
    if (typeof window === 'undefined') return

    const widthQuery = window.matchMedia(`(max-width: ${BREAKPOINTS.phoneMax - 1}px)`)
    const tabletQuery = window.matchMedia(`(max-width: ${BREAKPOINTS.tabletMax - 1}px)`)
    const touchQuery = window.matchMedia('(pointer: coarse)')

    const update = () => {
      const width = window.innerWidth
      const coarse = touchQuery.matches
      setBreakpoint((prev) => {
        const next = resolveBreakpoint(width, coarse)
        return next === prev ? prev : next
      })
    }

    const onChange = () => {
      update()
    }

    widthQuery.addEventListener('change', onChange)
    tabletQuery.addEventListener('change', onChange)
    touchQuery.addEventListener('change', onChange)
    update()

    return () => {
      widthQuery.removeEventListener('change', onChange)
      tabletQuery.removeEventListener('change', onChange)
      touchQuery.removeEventListener('change', onChange)
    }
  }, [])

  return breakpoint
}

/**
 * 是否為觸控裝置。
 *
 * 用於決定 hover 效果是否適用（觸控裝置的 hover 會「殘留」）。
 */
export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(pointer: coarse)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(pointer: coarse)')
    const onChange = (e: MediaQueryListEvent) => setCoarse(e.matches)
    mq.addEventListener('change', onChange)
    setCoarse(mq.matches)
    return () => {
      mq.removeEventListener('change', onChange)
    }
  }, [])

  return coarse
}
