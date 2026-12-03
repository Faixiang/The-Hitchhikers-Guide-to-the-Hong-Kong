import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl'
import { GuideMap, ViewToggle } from './features/map/GuideMap'
import { usePoiLayer } from './features/map/usePoiLayer'
import { useUserLocationLayer } from './features/map/userLayer'
import { POI_LIT_LAYER, POI_UNLIT_LAYER } from './features/map/poiLayer'
import { ProgressPanel } from './features/progress/ProgressPanel'
import { SearchPanel } from './features/search/SearchPanel'
import { SettingsPanel, backupFileName, downloadJson } from './features/settings/SettingsPanel'
import { CheckInPromptCard } from './features/checkin/CheckInPromptCard'
import { useAutoCheckIn } from './features/checkin/useAutoCheckIn'
import { useLocation } from './features/location/useLocation'
import { useAppState, useEnabledPoints } from './state/useAppState'
import { CheckInMethod, type PoiPoint } from './core/model/Model'
import { CheckInWriter, type CheckInCandidate } from './core/explore/Explore'
import {
  clearCustomDataset,
  exportBackup,
  loadCustomDatasetRaw,
  loadSettings,
  mergeCheckIns,
  parseBackup,
  saveCheckIns,
  saveSettings,
  type GuideSettings,
} from './core/data/storage'

/** 桌面佈局的最小寬度（px）。低於此值視為行動／平板佈局。 */
export const DESKTOP_MIN_WIDTH = 900

/**
 * 判斷目前是否為桌面佈局。
 *
 * 用 matchMedia 而非 resize 事件，避免每次視窗變化都重繪。
 */
export function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= DESKTOP_MIN_WIDTH : true,
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia(`(min-width: ${DESKTOP_MIN_WIDTH}px)`)
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches)
    setIsDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => {
      mq.removeEventListener('change', onChange)
    }
  }, [])

  return isDesktop
}

/**
 * 應用入口（S5）。
 *
 * S1：地圖底座（矢量底圖 + 3D 建築 + 地形）
 * S2：POI 圖層 + 探索度面板 + 打卡互動
 * S3：地點檢索
 * S4：GPS 自動打卡
 * S5：設定與資料管理（匯出/匯入備份）
 * S6：響應式雙佈局（桌面展開面板、行動收合）
 */
export function App() {
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [selected, setSelected] = useState<PoiPoint | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const isDesktop = useIsDesktop()
  // 桌面預設展開探索度面板；行動預設收合（避免蓋掉地圖）
  const [panelOpen, setPanelOpen] = useState(isDesktop)
  const [settings, setSettings] = useState<GuideSettings>(() => loadSettings())

  const {
    dataset,
    datasetError,
    checkIns,
    checkedInIds,
    globalProgress,
    regionProgress,
    checkIn,
    undoCheckIn,
    clearAllCheckIns,
    replaceCheckIns,
    reloadDataset,
  } = useAppState()

  const points = useEnabledPoints(dataset)
  usePoiLayer(map, points, checkedInIds)

  // --- 定位（S4）---
  const { state: location, start: startLocation, stop: stopLocation } = useLocation()
  useUserLocationLayer(map, location.fix)

  const tracking = location.status === 'tracking'

  // --- 自動到達偵測（S4）---
  const { candidate, dismiss } = useAutoCheckIn({
    fix: location.fix,
    points,
    checkIns,
    accuracyThresholdM: settings.accuracyThresholdM,
    manualModeOnly: settings.manualModeOnly,
    enabled: tracking,
  })

  const handleConfirmCandidate = useCallback(
    (c: CheckInCandidate) => {
      const fix = location.fix
      if (!fix) return
      const method = c.kind === 'auto' ? CheckInMethod.AUTO : CheckInMethod.MANUAL
      checkIn(CheckInWriter.record(null, c.poi, fix, method))
      setSelected(null)
    },
    [location.fix, checkIn],
  )

  // --- 地圖點擊選取 POI ---
  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      if (!map) return
      const features = map.queryRenderedFeatures(e.point, {
        layers: [POI_UNLIT_LAYER, POI_LIT_LAYER],
      })
      const hit = features[0]
      if (!hit) {
        setSelected(null)
        return
      }
      const id = hit.properties?.id
      const poi = points.find((p) => p.id === id)
      setSelected(poi ?? null)
    },
    [map, points],
  )

  useEffect(() => {
    if (!map) return
    map.on('click', handleMapClick)
    return () => {
      map.off('click', handleMapClick)
    }
  }, [map, handleMapClick])

  const selectedChecked = selected !== null && checkedInIds.has(selected.id)

  /** 手動打卡。 */
  const handleToggleCheckIn = useCallback(() => {
    if (!selected) return
    if (selectedChecked) {
      undoCheckIn(selected.id)
      return
    }
    const now = Date.now()
    checkIn(
      CheckInWriter.record(
        null,
        selected,
        { lat: selected.lat, lng: selected.lng, accuracyM: 0, timestampMs: now },
        CheckInMethod.MANUAL,
      ),
    )
  }, [selected, selectedChecked, checkIn, undoCheckIn])

  const showFirstCheckInTip = useMemo(
    () => checkIns.length === 1 && globalProgress.visited === 1,
    [checkIns.length, globalProgress.visited],
  )

  const handleToggleTracking = useCallback(() => {
    if (tracking) stopLocation()
    else startLocation()
  }, [tracking, startLocation, stopLocation])

  // --- S5：設定與資料管理 ---

  const handleSettingsChange = useCallback((next: GuideSettings) => {
    setSettings(next)
    saveSettings(next)
  }, [])

  /** 匯出完整備份（瀏覽器直接下載，不經伺服器）。 */
  const handleExportBackup = useCallback(() => {
    const json = exportBackup(checkIns, settings, loadCustomDatasetRaw())
    downloadJson(json, backupFileName())
  }, [checkIns, settings])

  /** 匯入備份：打卡記錄合併、設置與清單覆蓋。 */
  const handleImportBackup = useCallback(
    (raw: string): { ok: boolean; message: string } => {
      const parsed = parseBackup(raw)
      if (!parsed.ok) {
        return { ok: false, message: parsed.error }
      }
      const { backup } = parsed

      // 打卡記錄：合併（不覆蓋）
      const merged = mergeCheckIns(checkIns, backup.checkIns)
      saveCheckIns(merged)
      replaceCheckIns(merged)

      // 設置：覆蓋
      setSettings(backup.settings)
      saveSettings(backup.settings)

      const added = merged.length - checkIns.length
      const parts = [`已匯入 ${backup.checkIns.length} 筆打卡記錄`]
      if (added > 0) parts.push(`新增 ${added} 個地點`)
      if (backup.customDataset) parts.push('已套用自訂地點清單')
      return { ok: true, message: parts.join('，') }
    },
    [checkIns, replaceCheckIns],
  )

  const handleClearCheckIns = useCallback(() => {
    clearAllCheckIns()
  }, [clearAllCheckIns])

  const handleResetDataset = useCallback(() => {
    clearCustomDataset()
    reloadDataset()
  }, [reloadDataset])

  // 佈局切換時同步面板狀態：桌面展開、行動收合
  useEffect(() => {
    setPanelOpen(isDesktop)
  }, [isDesktop])

  return (
    <main className={panelOpen ? 'app-shell has-panel' : 'app-shell'}>
      <GuideMap onReady={setMap} exposeAs="__wanyouMap" />

      {datasetError && (
        <div className="map-overlay toast toast-error" role="alert">
          {datasetError}
        </div>
      )}

      <div className="map-overlay search-panel-wrap">
        <SearchPanel dataset={dataset} map={map} onSelect={setSelected} />
      </div>

      <div className="map-overlay view-toggle-wrap">
        <ViewToggle map={map} />
      </div>

      <div className="map-overlay panel-toggle-wrap">
        <button
          type="button"
          className={panelOpen ? 'panel-toggle' : 'panel-toggle panel-toggle-prominent'}
          onClick={() => setPanelOpen((v) => !v)}
          aria-expanded={panelOpen}
          title={panelOpen ? '隱藏探索度面板' : `探索度 ${globalProgress.percentLabel}（點擊展開）`}
        >
          {panelOpen ? '隱藏探索度' : `探索度 ${globalProgress.percentLabel}`}
        </button>
        <button
          type="button"
          className="panel-toggle"
          onClick={() => setSettingsOpen((v) => !v)}
          aria-expanded={settingsOpen}
        >
          設定
        </button>
      </div>

      <div className="map-overlay location-toggle-wrap">
        <button
          type="button"
          className={tracking ? 'location-toggle is-on' : 'location-toggle'}
          onClick={handleToggleTracking}
          aria-pressed={tracking}
          title="開啟後，系統會在你到達地點時提示打卡。定位只在你開啟時運作。"
        >
          {tracking ? '定位中' : '開啟定位'}
        </button>
        {location.error && (
          <p className="location-hint" role="status">
            {location.error}
          </p>
        )}
      </div>

      {panelOpen && !settingsOpen && (
        <div className="map-overlay progress-panel-wrap">
          <ProgressPanel
            global={globalProgress}
            regions={regionProgress}
            onClose={() => setPanelOpen(false)}
          />
        </div>
      )}

      {settingsOpen && (
        <div className="map-overlay settings-panel-wrap">
          <SettingsPanel
            settings={settings}
            checkInCount={checkIns.length}
            poiCount={points.length}
            datasetVersion={dataset?.version ?? 0}
            usingCustomDataset={loadCustomDatasetRaw() !== null}
            onSettingsChange={handleSettingsChange}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onClearCheckIns={handleClearCheckIns}
            onResetDataset={handleResetDataset}
            onClose={() => setSettingsOpen(false)}
          />
        </div>
      )}

      {candidate ? (
        <div className="map-overlay checkin-card-wrap">
          <CheckInPromptCard
            candidate={candidate}
            onConfirm={handleConfirmCandidate}
            onDismiss={dismiss}
          />
        </div>
      ) : (
        selected && (
          <div className="map-overlay poi-card-wrap">
            <article className="poi-card">
              <header className="poi-card-head">
                <div>
                  <h3 className="poi-card-name">{selected.name}</h3>
                  {selected.nameEn && <p className="poi-card-en">{selected.nameEn}</p>}
                </div>
                <button
                  type="button"
                  className="panel-close"
                  onClick={() => setSelected(null)}
                  aria-label="關閉"
                >
                  ✕
                </button>
              </header>
              {selected.description && <p className="poi-card-desc">{selected.description}</p>}
              <button
                type="button"
                className={selectedChecked ? 'poi-action poi-action-undo' : 'poi-action'}
                onClick={handleToggleCheckIn}
              >
                {selectedChecked ? '取消打卡' : '打卡'}
              </button>
            </article>
          </div>
        )
      )}

      {showFirstCheckInTip && (
        <div className="map-overlay toast toast-gold" role="status">
          你的香港開始了
        </div>
      )}
    </main>
  )
}
