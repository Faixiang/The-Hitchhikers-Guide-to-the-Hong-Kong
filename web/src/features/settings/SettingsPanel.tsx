import { useCallback, useRef, useState } from 'react'
import {
  ACCURACY_MAX_M,
  ACCURACY_MIN_M,
  HOUR_MAX,
  HOUR_MIN,
  type GuideSettings,
  type ThemeMode,
} from '../../core/data/storage'
import { LANGS, LANG_NAMES, t, type Lang } from '../../i18n'

/**
 * 設定與資料管理面板（S5 + 設計規格 §5/§6/§7）。
 *
 * 純遊客模式下的關鍵職責：
 * 1. **明示資料只存本機**的風險（無雲端同步）
 * 2. 提供匯出/匯入作為唯一備份手段
 * 3. 清空打卡記錄需二次確認
 * 4. 主題、語言、地圖顯示控制
 * 5. 署名常駐顯示（OSM ODbL + 政府資料條款要求）
 */

export interface SettingsPanelProps {
  settings: GuideSettings
  /** 打卡記錄數。 */
  checkInCount: number
  /** 已啟用的 POI 數。 */
  poiCount: number
  /** 資料集版本。 */
  datasetVersion: number
  /** 是否使用自定義清單。 */
  usingCustomDataset: boolean
  /** 套用設定變更。 */
  onSettingsChange: (settings: GuideSettings) => void
  /** 匯出完整備份。 */
  onExportBackup: () => void
  /** 匯入備份檔（呼叫端負責解析與套用）。 */
  onImportBackup: (raw: string) => { ok: boolean; message: string }
  /** 清空打卡記錄。 */
  onClearCheckIns: () => void
  /** 還原為內建 POI 清單。 */
  onResetDataset: () => void
  /** 關閉面板。 */
  onClose: () => void
  /** 顯示語言。 */
  lang?: Lang
}

/** 主題模式的選項順序。 */
const THEME_MODES: readonly ThemeMode[] = ['auto', 'light', 'dark']

/** 小時選項（0–23）。 */
const HOURS: readonly number[] = Array.from({ length: 24 }, (_, i) => i)

export function SettingsPanel({
  settings,
  checkInCount,
  poiCount,
  datasetVersion,
  usingCustomDataset,
  onSettingsChange,
  onExportBackup,
  onImportBackup,
  onClearCheckIns,
  onResetDataset,
  onClose,
  lang = 'zh-Hant',
}: SettingsPanelProps) {
  const [accuracyText, setAccuracyText] = useState(String(settings.accuracyThresholdM))
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleAccuracySave = useCallback(() => {
    const n = Number.parseInt(accuracyText, 10)
    if (!Number.isFinite(n)) {
      setMessage({ ok: false, text: t('settings.notANumber', lang) })
      return
    }
    const clamped = Math.min(ACCURACY_MAX_M, Math.max(ACCURACY_MIN_M, n))
    setAccuracyText(String(clamped))
    onSettingsChange({ ...settings, accuracyThresholdM: clamped })
    setMessage({
      ok: true,
      text:
        clamped !== n
          ? t('settings.accuracyClamped', lang, {
              value: clamped,
              min: ACCURACY_MIN_M,
              max: ACCURACY_MAX_M,
            })
          : t('settings.accuracySaved', lang, { value: clamped }),
    })
  }, [accuracyText, settings, onSettingsChange, lang])

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      // 清空 input，讓同一檔案可重複選取
      e.target.value = ''
      if (!file) return

      try {
        const raw = await file.text()
        const result = onImportBackup(raw)
        setMessage({ ok: result.ok, text: result.message })
      } catch {
        setMessage({ ok: false, text: t('settings.cannotReadFile', lang) })
      }
    },
    [onImportBackup, lang],
  )

  const handleExport = useCallback(() => {
    onExportBackup()
    setMessage({ ok: true, text: t('settings.export', lang) })
  }, [onExportBackup, lang])

  return (
    <section className="settings-panel" aria-label={t('settings.title', lang)}>
      <header className="settings-head">
        <h2>{t('settings.title', lang)}</h2>
        <button
          type="button"
          className="panel-close"
          onClick={onClose}
          aria-label={t('settings.close', lang)}
        >
          ✕
        </button>
      </header>

      <div className="settings-body">
        {/* 資料儲存說明 —— 純遊客模式最重要的提示 */}
        <section className="settings-section">
          <h3>{t('settings.storage', lang)}</h3>
          <p className="settings-note settings-note-warn">
            {t('settings.storageWarn', lang).split('\n').map((line, i) => (
              <span key={i}>
                {i > 0 && <br />}
                {line}
              </span>
            ))}
          </p>
          <dl className="settings-stats">
            <div>
              <dt>{t('settings.checkInCount', lang)}</dt>
              <dd>{t('settings.checkInCountUnit', lang, { count: checkInCount })}</dd>
            </div>
            <div>
              <dt>{t('settings.dataset', lang)}</dt>
              <dd>
                v{datasetVersion} · {poiCount}
                {usingCustomDataset && (
                  <span className="settings-badge">{t('settings.custom', lang)}</span>
                )}
              </dd>
            </div>
          </dl>
        </section>

        {/* 主題（設計規格 §5）*/}
        <section className="settings-section">
          <h3>{t('settings.theme', lang)}</h3>
          <div className="settings-segmented" role="radiogroup" aria-label={t('settings.theme', lang)}>
            {THEME_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={settings.themeMode === mode}
                className={
                  settings.themeMode === mode
                    ? 'settings-seg is-active'
                    : 'settings-seg'
                }
                onClick={() => onSettingsChange({ ...settings, themeMode: mode })}
              >
                {mode === 'auto'
                  ? t('settings.themeAuto', lang)
                  : mode === 'light'
                    ? t('settings.themeLight', lang)
                    : t('settings.themeDark', lang)}
              </button>
            ))}
          </div>

          {settings.themeMode === 'auto' && (
            <div className="settings-hours">
              <label className="settings-hour">
                <span>{t('settings.dayStart', lang)}</span>
                <select
                  value={settings.dayStartHour}
                  onChange={(e) =>
                    onSettingsChange({ ...settings, dayStartHour: Number(e.target.value) })
                  }
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {t('settings.hourUnit', lang, { hour: String(h).padStart(2, '0') })}
                    </option>
                  ))}
                </select>
              </label>
              <label className="settings-hour">
                <span>{t('settings.nightStart', lang)}</span>
                <select
                  value={settings.nightStartHour}
                  onChange={(e) =>
                    onSettingsChange({ ...settings, nightStartHour: Number(e.target.value) })
                  }
                >
                  {HOURS.map((h) => (
                    <option key={h} value={h}>
                      {t('settings.hourUnit', lang, { hour: String(h).padStart(2, '0') })}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </section>

        {/* 語言（設計規格 §6）*/}
        <section className="settings-section">
          <h3>{t('settings.language', lang)}</h3>
          <div className="settings-segmented" role="radiogroup" aria-label={t('settings.language', lang)}>
            {LANGS.map((code) => (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={lang === code}
                className={lang === code ? 'settings-seg is-active' : 'settings-seg'}
                onClick={() => onSettingsChange({ ...settings, lang: code })}
              >
                {LANG_NAMES[code].name}
              </button>
            ))}
          </div>
          <p className="settings-hint">{t('settings.language', lang)}：{LANG_NAMES[lang].name}</p>
        </section>

        {/* 地圖顯示（設計規格 §7）*/}
        <section className="settings-section">
          <h3>{t('settings.mapDisplay', lang)}</h3>
          <label className="settings-switch">
            <span>
              <span className="settings-switch-label">{t('settings.show3d', lang)}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.show3dBuildings}
              onChange={(e) =>
                onSettingsChange({ ...settings, show3dBuildings: e.target.checked })
              }
            />
          </label>
          <label className="settings-switch">
            <span>
              <span className="settings-switch-label">{t('settings.showDining', lang)}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.showDiningLabels}
              onChange={(e) =>
                onSettingsChange({ ...settings, showDiningLabels: e.target.checked })
              }
            />
          </label>
          <label className="settings-switch">
            <span>
              <span className="settings-switch-label">{t('settings.showShopping', lang)}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.showShoppingLabels}
              onChange={(e) =>
                onSettingsChange({ ...settings, showShoppingLabels: e.target.checked })
              }
            />
          </label>
          <label className="settings-switch">
            <span>
              <span className="settings-switch-label">{t('settings.hideVillage', lang)}</span>
              <span className="settings-hint">{t('settings.hideVillageHint', lang)}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.buildingFilter === 'hide-village'}
              onChange={(e) =>
                onSettingsChange({
                  ...settings,
                  buildingFilter: e.target.checked ? 'hide-village' : 'all',
                })
              }
            />
          </label>
          <label className="settings-switch">
            <span>
              <span className="settings-switch-label">{t('settings.showDistricts', lang)}</span>
              <span className="settings-hint">{t('settings.showDistrictsHint', lang)}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.showDistricts}
              onChange={(e) => onSettingsChange({ ...settings, showDistricts: e.target.checked })}
            />
          </label>
          <label className="settings-switch">
            <span>
              <span className="settings-switch-label">{t('settings.dimOutside', lang)}</span>
              <span className="settings-hint">{t('settings.dimOutsideHint', lang)}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.dimOutside}
              onChange={(e) => onSettingsChange({ ...settings, dimOutside: e.target.checked })}
            />
          </label>
          <label className="settings-switch">
            <span>
              <span className="settings-switch-label">{t('settings.showTerrain', lang)}</span>
              <span className="settings-hint">{t('settings.showTerrainHint', lang)}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.showTerrain}
              onChange={(e) => onSettingsChange({ ...settings, showTerrain: e.target.checked })}
            />
          </label>
          <label className="settings-switch">
            <span>
              <span className="settings-switch-label">{t('settings.showCompass', lang)}</span>
              <span className="settings-hint">{t('settings.showCompassHint', lang)}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.showCompass}
              onChange={(e) => onSettingsChange({ ...settings, showCompass: e.target.checked })}
            />
          </label>
        </section>

        {/* 備份 */}
        <section className="settings-section">
          <h3>{t('settings.backup', lang)}</h3>
          <div className="settings-actions">
            <button type="button" className="settings-btn" onClick={handleExport}>
              {t('settings.export', lang)}
            </button>
            <button
              type="button"
              className="settings-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              {t('settings.import', lang)}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="settings-file-input"
              onChange={handleFileChange}
              aria-label={t('settings.chooseFile', lang)}
            />
          </div>
          <p className="settings-hint">{t('settings.importHint', lang)}</p>
          {usingCustomDataset && (
            <button
              type="button"
              className="settings-btn settings-btn-ghost"
              onClick={onResetDataset}
            >
              {t('settings.resetDataset', lang)}
            </button>
          )}
        </section>

        {/* 打卡 */}
        <section className="settings-section">
          <h3>{t('settings.checkin', lang)}</h3>
          <label className="settings-field">
            <span>{t('settings.accuracy', lang)}</span>
            <div className="settings-field-row">
              <input
                type="text"
                inputMode="numeric"
                className="settings-input"
                value={accuracyText}
                onChange={(e) => setAccuracyText(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                aria-label={t('settings.accuracy', lang)}
              />
              <button type="button" className="settings-btn" onClick={handleAccuracySave}>
                {t('settings.save', lang)}
              </button>
            </div>
            <span className="settings-hint">
              {t('settings.accuracyHint', lang, { min: ACCURACY_MIN_M, max: ACCURACY_MAX_M })}
            </span>
          </label>

          <label className="settings-switch">
            <span>
              <span className="settings-switch-label">{t('settings.manualOnly', lang)}</span>
              <span className="settings-hint">{t('settings.manualOnlyHint', lang)}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.manualModeOnly}
              onChange={(e) => onSettingsChange({ ...settings, manualModeOnly: e.target.checked })}
            />
          </label>
        </section>

        {/* 清除資料 */}
        <section className="settings-section">
          <h3>{t('settings.clear', lang)}</h3>
          {!confirmClear ? (
            <button
              type="button"
              className="settings-btn settings-btn-danger"
              onClick={() => setConfirmClear(true)}
              disabled={checkInCount === 0}
            >
              {t('settings.clearCheckIns', lang)}
            </button>
          ) : (
            <div className="settings-confirm">
              <p className="settings-note settings-note-warn">
                {t('settings.clearConfirm', lang, { count: checkInCount })}
              </p>
              <div className="settings-actions">
                <button
                  type="button"
                  className="settings-btn"
                  onClick={() => setConfirmClear(false)}
                >
                  {t('settings.clearCancel', lang)}
                </button>
                <button
                  type="button"
                  className="settings-btn settings-btn-danger"
                  onClick={() => {
                    onClearCheckIns()
                    setConfirmClear(false)
                    setMessage({ ok: true, text: t('settings.cleared', lang) })
                  }}
                >
                  {t('settings.clearConfirmBtn', lang)}
                </button>
              </div>
            </div>
          )}
        </section>

        {message && (
          <p
            className={message.ok ? 'settings-message is-ok' : 'settings-message is-error'}
            role="status"
          >
            {message.text}
          </p>
        )}

        {/* 關於 */}
        <section className="settings-section">
          <h3>{t('settings.about', lang)}</h3>
          <p className="settings-about">{t('settings.aboutLine', lang)}</p>
          <ul className="settings-credits">
            <li>{t('settings.creditOsm', lang)}</li>
            <li>{t('settings.creditLands', lang)}</li>
            <li>{t('settings.creditTerrain', lang)}</li>
            <li>{t('settings.creditBasemap', lang)}</li>
          </ul>
          <p className="settings-hint">{t('settings.disclaimer', lang)}</p>
        </section>
      </div>
    </section>
  )
}

/** 匯出備份檔的建議檔名。 */
export function backupFileName(nowMs = Date.now()): string {
  const d = new Date(nowMs)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `wanyou-backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`
}

/**
 * 觸發瀏覽器下載（不經過任何伺服器）。
 *
 * 注意：`revokeObjectURL` 必須延遲執行 —— 立即撤銷會讓瀏覽器在開始下載前
 * 就失去 blob 參照，導致下載失敗（實測確認）。
 */
export function downloadJson(content: string, filename: string): boolean {
  try {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    // 延遲清理：給瀏覽器足夠時間讀取 blob
    setTimeout(() => {
      a.remove()
      URL.revokeObjectURL(url)
    }, 1000)
    return true
  } catch {
    return false
  }
}

export { HOUR_MIN, HOUR_MAX }
