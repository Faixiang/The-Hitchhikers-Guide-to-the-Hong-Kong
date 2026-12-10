import type { ReactNode } from 'react'

/**
 * 底部工具列（v1.2）。
 *
 * 三種裝置共用同一組工具，位置隨形態調整：
 *
 * | 形態 | 位置 | 排列 |
 * |---|---|---|
 * | phone | 螢幕底部（拇指可達） | 橫向平鋪 |
 * | tablet | 右下 | 直向堆疊 |
 * | desktop | 右下 | 直向堆疊 |
 *
 * 工具列承載「工具」而非「內容」——
 * 定位、標註、語言、設定都是操作，不是要閱讀的資訊。
 */

export interface ToolBarProps {
  /** 工具項目（或用 children）。 */
  items?: ReactNode
  /** 裝置形態（影響對齊方式）。 */
  align?: 'bottom' | 'corner'
  /** 子項目（作為工具項目）。 */
  children?: ReactNode
}

export function ToolBar({ items, align = 'corner', children }: ToolBarProps) {
  return (
    <div className={`tool-bar tool-bar-${align}`} role="toolbar" aria-label="地圖工具">
      {items}
      {children}
    </div>
  )
}
