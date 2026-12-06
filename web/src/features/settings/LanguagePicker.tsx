import { useEffect, useRef, useState } from 'react'
import { LANG_NAMES, t, type Lang } from '../../i18n'

/**
 * 語言選擇器（v1.0）。
 *
 * 取代原本的「循環切換」按鈕（繁 → 簡 → EN → JA → 繁）。
 * 循環切換在四個語言下需要點擊才能知道目前在哪一項，且無法直接選。
 *
 * ## 設計
 *
 * - 點擊按鈕 → 展開選單（不是原生 select，避免與地圖樣式衝突）
 * - 選單列出四個語言（附 native 標示）
 * - 清單底部有「雙語標註」開關 —— 顯示「中文 · English」
 * - 點擊外部或按 Escape 關閉
 */

export interface LanguagePickerProps {
  /** 目前語言。 */
  lang: Lang
  /** 是否雙語標註。 */
  englishLabels: boolean
  /** 切換語言。 */
  onChangeLang: (lang: Lang) => void
  /** 切換雙語標註。 */
  onChangeEnglishLabels: (englishLabels: boolean) => void
}

/** 語言在選單中的顯示順序。 */
const LANG_ORDER: readonly Lang[] = ['zh-Hant', 'zh-Hans', 'en', 'ja']

export function LanguagePicker({
  lang,
  englishLabels,
  onChangeLang,
  onChangeEnglishLabels,
}: LanguagePickerProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  // 點擊外部關閉
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="lang-picker" ref={rootRef}>
      <button
        type="button"
        className="lang-picker-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t('lang.choose', lang)}
        title={t('lang.choose', lang)}
      >
        {LANG_NAMES[lang].short}
      </button>

      {open && (
        <div className="lang-picker-menu" role="menu">
          {LANG_ORDER.map((code) => (
            <button
              key={code}
              type="button"
              role="menuitemradio"
              aria-checked={lang === code}
              className={
                lang === code
                  ? 'lang-picker-item is-active'
                  : 'lang-picker-item'
              }
              onClick={() => {
                onChangeLang(code)
                setOpen(false)
              }}
            >
              <span className="lang-picker-item-name">{LANG_NAMES[code].name}</span>
              <span className="lang-picker-item-native">{LANG_NAMES[code].native}</span>
              {lang === code && <span className="lang-picker-check">✓</span>}
            </button>
          ))}

          <div className="lang-picker-divider" role="separator" />

          <label className="lang-picker-english">
            <span className="lang-picker-item-name">
              {t('lang.englishLabels', lang)}
            </span>
            <input
              type="checkbox"
              checked={englishLabels}
              onChange={(e) => onChangeEnglishLabels(e.target.checked)}
            />
          </label>
          <p className="lang-picker-english-hint">{t('lang.englishLabelsHint', lang)}</p>
        </div>
      )}
    </div>
  )
}
