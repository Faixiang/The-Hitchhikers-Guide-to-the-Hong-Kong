import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * 底部抽屜（v1.2 · 手機）。
 *
 * ## 三段吸附
 *
 * | 段位 | 高度 | 用途 |
 * |---|---|---|
 * | `peek` | 38% | 只看圓環與進度摘要 |
 * | `half` | 65% | 看十八區 / 景觀分類清單 |
 * | `full` | 92% | 完整閱讀 |
 *
 * ## 拖曳手感
 *
 * - 用 Pointer Events（同時支援觸控與滑鼠）
 * - `touch-action: none` 避免瀏覽器在拖曳時捲動頁面
 * - 跟手：拖曳時直接跟著手指走，松手才吸附
 * - 下滑超過 60px 或速度 > 0.5px/ms → 關閉
 * - 點擊遮罩 → 關閉
 *
 * ## 無障礙
 *
 * - `role="dialog"` + `aria-modal`
 * - Esc 關閉
 * - 開啟時把焦點移入抽屜，關閉時還給觸發元素
 */

/** 抽屜段位。 */
export type SheetSnap = 'peek' | 'half' | 'full'

/** 各段位的高度比例。 */
export const SNAP_HEIGHTS: Record<SheetSnap, number> = {
  peek: 0.38,
  half: 0.65,
  full: 0.92,
}

/** 段位順序（由小到大）。 */
const SNAP_ORDER: SheetSnap[] = ['peek', 'half', 'full']

export interface BottomSheetProps {
  /** 是否開啟。 */
  open: boolean
  /** 目前的段位。 */
  snap: SheetSnap
  /** 段位變更（拖曳結束時）。 */
  onSnapChange: (snap: SheetSnap) => void
  /** 關閉。 */
  onClose: () => void
  /** 抽屜內容。 */
  children: ReactNode
  /** 頂部標題（顯示在拖曳把手旁）。 */
  title?: string
}

/**
 * 底部抽屜。
 */
export function BottomSheet({
  open,
  snap,
  onSnapChange,
  onClose,
  children,
  title,
}: BottomSheetProps) {
  const [dragY, setDragY] = useState<number | null>(null)
  const startYRef = useRef(0)
  const currentYRef = useRef(0)
  const startTimeRef = useRef(0)
  const sheetRef = useRef<HTMLDivElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)

  const heightPct = SNAP_HEIGHTS[snap] * 100

  // 開啟時記住觸發元素（關閉時還回焦點）
  useEffect(() => {
    if (open) {
      restoreFocusRef.current = document.activeElement as HTMLElement | null
      // 焦點移入抽屜
      const timer = setTimeout(() => {
        sheetRef.current?.focus()
      }, 60)
      return () => clearTimeout(timer)
    }
    restoreFocusRef.current?.focus?.()
    return undefined
  }, [open])

  // Esc 關閉
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // 開啟時鎖住背景捲動
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      startYRef.current = e.clientY
      currentYRef.current = 0
      startTimeRef.current = Date.now()
      ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
    },
    [],
  )

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const dy = e.clientY - startYRef.current
    // 只允許往下拖（往上拖時阻擋，避免與內容捲動衝突）
    if (dy < 0) return
    currentYRef.current = dy
    setDragY(dy)
  }, [])

  const onPointerUp = useCallback(() => {
    const dy = currentYRef.current
    const dt = Date.now() - startTimeRef.current
    const velocity = dt > 0 ? dy / dt : 0
    setDragY(null)

    // 快速下滑 → 關閉
    if (dy > 60 || velocity > 0.5) {
      onClose()
      return
    }

    // 依拖曳距離決定目標段位
    const vh = window.innerHeight
    const draggedPct = (dy / vh) * 100

    let target = snap
    if (draggedPct > 12) {
      // 往下拖 → 下一段
      const idx = SNAP_ORDER.indexOf(snap)
      target = SNAP_ORDER[Math.min(idx + 1, SNAP_ORDER.length - 1)]!
    } else if (draggedPct < -12) {
      // 往上拖 → 上一段
      const idx = SNAP_ORDER.indexOf(snap)
      target = SNAP_ORDER[Math.max(idx - 1, 0)]!
    } else if (Math.abs(velocity) > 0.3) {
      // 快速滑動 → 依方向跳一段
      const idx = SNAP_ORDER.indexOf(snap)
      target =
        velocity > 0
          ? SNAP_ORDER[Math.min(idx + 1, SNAP_ORDER.length - 1)]!
          : SNAP_ORDER[Math.max(idx - 1, 0)]!
    }

    if (target !== snap) onSnapChange(target)
  }, [snap, onClose, onSnapChange])

  if (!open) return null

  // 拖曳時直接跟著走；否則用 CSS transition 到段位
  const style: React.CSSProperties = {
    height: dragY !== null ? `calc(${heightPct}% - ${dragY}px)` : `${heightPct}%`,
    transform: dragY !== null ? 'none' : undefined,
    transition: dragY !== null ? 'none' : undefined,
  }

  return (
    <div className="sheet-layer" role="presentation">
      <button
        type="button"
        className="sheet-backdrop"
        onClick={onClose}
        aria-label="關閉"
        tabIndex={-1}
      />
      <div
        ref={sheetRef}
        className="bottom-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        style={style}
      >
        <div
          className="sheet-handle-zone"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="sheet-handle" aria-hidden="true" />
          {title && <p className="sheet-handle-title">{title}</p>}
        </div>
        <div className="sheet-content">{children}</div>
      </div>
    </div>
  )
}
