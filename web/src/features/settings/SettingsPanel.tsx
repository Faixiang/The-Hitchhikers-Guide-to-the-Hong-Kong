import { useCallback, useRef, useState } from 'react'
import {
  ACCURACY_MAX_M,
  ACCURACY_MIN_M,
  DEFAULT_SETTINGS,
  type GuideSettings,
} from '../../core/data/storage'

/**
 * 設定與資料管理面板（S5）。
 *
 * 純遊客模式下的關鍵職責：
 * 1. **明示資料只存本機**的風險（無雲端同步）
 * 2. 提供匯出/匯入作為唯一備份手段
 * 3. 清空打卡記錄需二次確認
 * 4. 署名常駐顯示（OSM ODbL + 政府資料條款要求）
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
}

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
}: SettingsPanelProps) {
  const [accuracyText, setAccuracyText] = useState(String(settings.accuracyThresholdM))
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleAccuracySave = useCallback(() => {
    const n = Number.parseInt(accuracyText, 10)
    if (!Number.isFinite(n)) {
      setMessage({ ok: false, text: '請輸入數字' })
      return
    }
    const clamped = Math.min(ACCURACY_MAX_M, Math.max(ACCURACY_MIN_M, n))
    setAccuracyText(String(clamped))
    onSettingsChange({ ...settings, accuracyThresholdM: clamped })
    setMessage({
      ok: true,
      text: clamped !== n ? `已調整為 ${clamped} 公尺（允許範圍 ${ACCURACY_MIN_M}–${ACCURACY_MAX_M}）` : `已儲存：${clamped} 公尺`,
    })
  }, [accuracyText, settings, onSettingsChange])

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
        setMessage({ ok: false, text: '無法讀取檔案' })
      }
    },
    [onImportBackup],
  )

  return (
    <section className="settings-panel" aria-label="設定">
      <header className="settings-head">
        <h2>設定</h2>
        <button type="button" className="panel-close" onClick={onClose} aria-label="關閉">
          ✕
        </button>
      </header>

      <div className="settings-body">
        {/* 資料儲存說明 —— 純遊客模式最重要的提示 */}
        <section className="settings-section">
          <h3>資料儲存</h3>
          <p className="settings-note settings-note-warn">
            資料只儲存在此裝置的瀏覽器中，不會上傳到任何伺服器。
            <br />
            清除瀏覽器資料、更換裝置或使用無痕模式，都會遺失打卡記錄。
            <br />
            建議定期匯出備份。
          </p>
          <dl className="settings-stats">
            <div>
              <dt>打卡記錄</dt>
              <dd>{checkInCount} 筆</dd>
            </div>
            <div>
              <dt>地點清單</dt>
              <dd>
                v{datasetVersion} · {poiCount} 個
                {usingCustomDataset && <span className="settings-badge">自訂</span>}
              </dd>
            </div>
          </dl>
        </section>

        <section className="settings-section">
          <h3>備份</h3>
          <div className="settings-actions">
            <button type="button" className="settings-btn" onClick={onExportBackup}>
              匯出備份
            </button>
            <button
              type="button"
              className="settings-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              匯入備份
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="settings-file-input"
              onChange={handleFileChange}
              aria-label="選擇備份檔"
            />
          </div>
          <p className="settings-hint">
            匯入會與現有記錄合併，不會覆蓋；同一地點保留較早的首次打卡時間。
          </p>
          {usingCustomDataset && (
            <button type="button" className="settings-btn settings-btn-ghost" onClick={onResetDataset}>
              還原為內建地點清單
            </button>
          )}
        </section>

        <section className="settings-section">
          <h3>打卡</h3>
          <label className="settings-field">
            <span>定位精度門限（公尺）</span>
            <div className="settings-field-row">
              <input
                type="text"
                inputMode="numeric"
                className="settings-input"
                value={accuracyText}
                onChange={(e) => setAccuracyText(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                aria-label="定位精度門限"
              />
              <button type="button" className="settings-btn" onClick={handleAccuracySave}>
                儲存
              </button>
            </div>
            <span className="settings-hint">
              超過此精度只允許手動打卡。建議 150（允許範圍 {ACCURACY_MIN_M}–{ACCURACY_MAX_M}）。
            </span>
          </label>

          <label className="settings-switch">
            <span>
              <span className="settings-switch-label">僅手動打卡</span>
              <span className="settings-hint">關閉自動到達偵測</span>
            </span>
            <input
              type="checkbox"
              checked={settings.manualModeOnly}
              onChange={(e) =>
                onSettingsChange({ ...settings, manualModeOnly: e.target.checked })
              }
            />
          </label>
        </section>

        <section className="settings-section">
          <h3>清除資料</h3>
          {!confirmClear ? (
            <button
              type="button"
              className="settings-btn settings-btn-danger"
              onClick={() => setConfirmClear(true)}
              disabled={checkInCount === 0}
            >
              清空打卡記錄
            </button>
          ) : (
            <div className="settings-confirm">
              <p className="settings-note settings-note-warn">
                確定要清空全部 {checkInCount} 筆打卡記錄？此操作無法復原。
              </p>
              <div className="settings-actions">
                <button
                  type="button"
                  className="settings-btn"
                  onClick={() => setConfirmClear(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="settings-btn settings-btn-danger"
                  onClick={() => {
                    onClearCheckIns()
                    setConfirmClear(false)
                    setMessage({ ok: true, text: '已清空打卡記錄' })
                  }}
                >
                  確定清空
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

        <section className="settings-section">
          <h3>關於</h3>
          <p className="settings-about">香港萬遊指南 Beta · 把香港變成一張可以一點點點亮的地圖。</p>
          <ul className="settings-credits">
            <li>地圖資料 © OpenStreetMap 貢獻者（ODbL）</li>
            <li>建築資料來源：香港特區政府地政總署</li>
            <li>地形：Nextzen Elevation Tiles</li>
            <li>底圖：OpenFreeMap</li>
          </ul>
          <p className="settings-hint">
            本應用與 MG Aide 無任何關聯；未使用其程式碼、素材或資料。
          </p>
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

export { DEFAULT_SETTINGS }
