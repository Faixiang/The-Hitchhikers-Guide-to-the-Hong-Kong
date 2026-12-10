import type { ReactNode } from 'react'

/**
 * 側欄（v1.2 · iPad / PC）。
 *
 * - **desktop**：常駐展開（320px）
 * - **tablet**：可摺疊 —— 展開 300px，摺疊成 icon rail（56px）
 *
 * 與手機的底部抽屜不同：側欄**不遮住地圖中心**，
 * 因此探索度 / 十八區 / 景觀分類這些「內容」可以直接常駐顯示。
 */

export interface SidePanelProps {
  /** 是否展開。 */
  expanded: boolean
  /** 展開 / 摺疊切換。 */
  onToggle: () => void
  /** 內容。 */
  children: ReactNode
  /** 摺疊時顯示的按鈕（icon rail）。 */
  rail?: ReactNode
  /** 是否可摺疊（desktop 恆展開）。 */
  collapsible?: boolean
  /** aria-label。 */
  label?: string
}

/**
 * 側欄。
 */
export function SidePanel({
  expanded,
  onToggle,
  children,
  rail,
  collapsible = true,
  label,
}: SidePanelProps) {
  return (
    <aside
      className={expanded ? 'side-panel is-expanded' : 'side-panel is-collapsed'}
      aria-label={label}
      aria-hidden={!expanded}
    >
      {collapsible && (
        <button
          type="button"
          className="side-panel-toggle"
          onClick={onToggle}
          aria-label={expanded ? '收合側欄' : '展開側欄'}
          aria-expanded={expanded}
        >
          {expanded ? '‹' : '›'}
        </button>
      )}

      {expanded ? (
        <div className="side-panel-body">{children}</div>
      ) : (
        rail && <div className="side-panel-rail">{rail}</div>
      )}
    </aside>
  )
}
