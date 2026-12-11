import { t, type Lang } from '../../i18n'
import type { GuideSettings } from '../../core/data/storage'
import { LanguagePicker } from '../settings/LanguagePicker'

/**
 * 地圖工具列的內容（v1.2）。
 *
 * 四個工具：定位、標註、語言、探索度入口。
 *
 * 探索度入口是「內容」而非「工具」—— 但在窄螢幕（手機）上，
 * 探索度面板由底部抽屜承載，因此入口放在工具列最合理。
 */

export interface ToolBarItemsProps {
  /** 語言。 */
  lang: Lang
  /** 設定。 */
  settings: GuideSettings
  /** 是否正在追蹤定位。 */
  tracking: boolean
  /** 探索度百分比（顯示在入口按鈕上）。 */
  percentLabel: string
  /** 面板是否開啟。 */
  panelOpen: boolean
  /** 切換定位。 */
  onToggleTracking: () => void
  /** 回到香港中心與預設視角。 */
  onRecenter: () => void
  /** 切換標註分組。 */
  onCycleLabelMode: () => void
  /** 切換標註分組的標題。 */
  labelModeTitle: string
  /** 切換語言。 */
  onChangeLang: (lang: Lang) => void
  /** 切換英文標註。 */
  onChangeEnglishLabels: (on: boolean) => void
  /** 切換面板（探索度 / 抽屜）。 */
  onTogglePanel: () => void
}

export function ToolBarItems({
  lang,
  settings,
  tracking,
  percentLabel,
  panelOpen,
  onToggleTracking,
  onRecenter,
  onCycleLabelMode,
  labelModeTitle,
  onChangeLang,
  onChangeEnglishLabels,
  onTogglePanel,
}: ToolBarItemsProps) {
  return (
    <>
      <button
        type="button"
        className={tracking ? 'tool-btn tool-btn-location is-on' : 'tool-btn tool-btn-location'}
        onClick={onToggleTracking}
        aria-pressed={tracking}
        title={t('location.hint', lang)}
        aria-label={tracking ? t('location.tracking', lang) : t('location.enable', lang)}
      >
        <span className="tool-btn-icon" aria-hidden="true">
          ◎
        </span>
        <span className="tool-btn-label">
          {tracking ? t('location.tracking', lang) : t('location.enable', lang)}
        </span>
      </button>

      <button
        type="button"
        className="tool-btn tool-btn-layers"
        onClick={onCycleLabelMode}
        title={labelModeTitle}
        aria-label={labelModeTitle}
      >
        <span className="tool-btn-icon" aria-hidden="true">
          ◈
        </span>
        <span className="tool-btn-label">{t('map.layers', lang)}</span>
      </button>

      <button
        type="button"
        className="tool-btn tool-btn-recenter"
        onClick={onRecenter}
        title={t('map.recenter', lang)}
        aria-label={t('map.recenter', lang)}
      >
        <span className="tool-btn-icon" aria-hidden="true">
          ⌖
        </span>
        <span className="tool-btn-label">{t('map.recenter', lang)}</span>
      </button>

      <LanguagePicker
        lang={lang}
        englishLabels={settings.englishLabels}
        onChangeLang={onChangeLang}
        onChangeEnglishLabels={onChangeEnglishLabels}
      />

      <button
        type="button"
        className={panelOpen ? 'tool-btn tool-btn-explore is-on' : 'tool-btn tool-btn-explore'}
        onClick={onTogglePanel}
        aria-expanded={panelOpen}
        title={
          panelOpen
            ? t('progress.hideHint', lang)
            : t('progress.expandHint', lang, { percent: percentLabel })
        }
        aria-label={
          panelOpen
            ? t('progress.hide', lang)
            : t('progress.show', lang, { percent: percentLabel })
        }
      >
        <span className="tool-btn-icon" aria-hidden="true">
          ◐
        </span>
        <span className="tool-btn-label">{percentLabel}</span>
      </button>
    </>
  )
}
