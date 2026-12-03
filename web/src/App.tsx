import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl'
import { GuideMap, ViewToggle } from './features/map/GuideMap'
import { usePoiLayer } from './features/map/usePoiLayer'
import { useUserLocationLayer } from './features/map/userLayer'
import { POI_LIT_LAYER, POI_UNLIT_LAYER } from './features/map/poiLayer'
import { ProgressPanel } from './features/progress/ProgressPanel'
import { SearchPanel } from './features/search/SearchPanel'
import { CheckInPromptCard } from './features/checkin/CheckInPromptCard'
import { useAutoCheckIn } from './features/checkin/useAutoCheckIn'
import { useLocation } from './features/location/useLocation'
import { useAppState, useEnabledPoints } from './state/useAppState'
import { CheckInMethod, type PoiPoint } from './core/model/Model'
import { CheckInWriter, type CheckInCandidate } from './core/explore/Explore'
import { loadSettings } from './core/data/storage'

/**
 * 應用入口（S4）。
 *
 * S1：地圖底座（矢量底圖 + 3D 建築 + 地形）
 * S2：POI 圖層 + 探索度面板 + 打卡互動
 * S3：地點檢索
 * S4：GPS 自動打卡（進入半徑 + 精度達標 → 確認卡）
 */
export function App() {
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [selected, setSelected] = useState<PoiPoint | null>(null)
  const [panelOpen, setPanelOpen] = useState(true)
  const [accuracyThresholdM] = useState(() => loadSettings().accuracyThresholdM)

  const {
    dataset,
    datasetError,
    checkIns,
    checkedInIds,
    globalProgress,
    regionProgress,
    checkIn,
    undoCheckIn,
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
    accuracyThresholdM,
    manualModeOnly: false,
    enabled: tracking,
  })

  /** 確認打卡：依候選種類記為 AUTO 或 MANUAL。 */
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

  /** 手動打卡（點 POI → 打卡按鈕）。 */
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

  /** 首次打卡提示（策劃書 §3.5）。 */
  const showFirstCheckInTip = useMemo(
    () => checkIns.length === 1 && globalProgress.visited === 1,
    [checkIns.length, globalProgress.visited],
  )

  const handleToggleTracking = useCallback(() => {
    if (tracking) {
      stopLocation()
    } else {
      startLocation()
    }
  }, [tracking, startLocation, stopLocation])

  return (
    <main className="app-shell">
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
          className="panel-toggle"
          onClick={() => setPanelOpen((v) => !v)}
          aria-expanded={panelOpen}
        >
          {panelOpen ? '隱藏探索度' : `探索度 ${globalProgress.percentLabel}`}
        </button>
      </div>

      {/* 定位開關（S4）：明示用途，不自動請求權限 */}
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

      {panelOpen && (
        <div className="map-overlay progress-panel-wrap">
          <ProgressPanel
            global={globalProgress}
            regions={regionProgress}
            onClose={() => setPanelOpen(false)}
          />
        </div>
      )}

      {/* 到達確認卡（S4）：優先於 POI 卡片 */}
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
              {selected.description && (
                <p className="poi-card-desc">{selected.description}</p>
              )}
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
