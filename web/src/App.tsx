import { useCallback, useEffect, useState } from 'react'
import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl'
import { GuideMap, ViewToggle } from './features/map/GuideMap'
import { usePoiLayer } from './features/map/usePoiLayer'
import { POI_LIT_LAYER, POI_UNLIT_LAYER } from './features/map/poiLayer'
import { ProgressPanel } from './features/progress/ProgressPanel'
import { SearchPanel } from './features/search/SearchPanel'
import { useAppState, useEnabledPoints } from './state/useAppState'
import { CheckInMethod, type PoiPoint } from './core/model/Model'
import { CheckInWriter } from './core/explore/Explore'

/**
 * 應用入口（S3）。
 *
 * S1：地圖底座（矢量底圖 + 3D 建築 + 地形）
 * S2：POI 圖層 + 探索度面板 + 打卡互動
 * S3：地點檢索（路線規劃待 routing tiles 就緒）
 */
export function App() {
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [selected, setSelected] = useState<PoiPoint | null>(null)
  const [panelOpen, setPanelOpen] = useState(true)

  const {
    dataset,
    datasetError,
    checkedInIds,
    globalProgress,
    regionProgress,
    checkIn,
    undoCheckIn,
  } = useAppState()

  const points = useEnabledPoints(dataset)
  usePoiLayer(map, points, checkedInIds)

  // 點擊 POI 圓點 → 選取該地點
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

  // 掛載點擊事件（map 就緒或 handler 變更時重掛）
  useEffect(() => {
    if (!map) return
    map.on('click', handleMapClick)
    return () => {
      map.off('click', handleMapClick)
    }
  }, [map, handleMapClick])

  const selectedChecked = selected !== null && checkedInIds.has(selected.id)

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

      {panelOpen && (
        <div className="map-overlay progress-panel-wrap">
          <ProgressPanel
            global={globalProgress}
            regions={regionProgress}
            onClose={() => setPanelOpen(false)}
          />
        </div>
      )}

      {selected && (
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
      )}
    </main>
  )
}
