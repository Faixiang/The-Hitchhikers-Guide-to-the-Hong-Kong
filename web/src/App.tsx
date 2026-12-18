import { useCallback, useEffect, useRef, useState } from 'react'

import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl'
import { GuideMap } from './features/map/GuideMap'
import { useUserLocationLayer } from './features/map/userLayer'
import {
  use3dBuildings,
  useIs3dView,
  useLabelGroups,
  useLabelVisibility,
  useMapLanguage,
  useMapTheme,
} from './features/map/useMapDisplay'
import { ExplorationControls } from './features/settings/ExplorationControls'
import { useDistrictsLayer } from './features/map/useDistrictsLayer'
import { useOfficialNames } from './features/map/useOfficialNames'
import { useBuildingTint } from './features/map/useBuildingTint'
import { BottomSheet, type SheetSnap } from './features/layout/BottomSheet'
import { SidePanel } from './features/layout/SidePanel'
import { ToolBar } from './features/layout/ToolBar'
import { ToolBarItems } from './features/layout/ToolBarItems'
import { ContentPanel, contentPanelTitle } from './features/layout/ContentPanel'
import { useBreakpoint } from './features/layout/useBreakpoint'
import { useCompass } from './features/location/useCompass'
import { useCompassLayer } from './features/map/useCompassLayer'
import { islandPilot as pilot, explorationAreas } from './core/data/islandPilot'
import { communityBuildings } from './core/data/communityBuildings'
import { IslandExplorer } from './features/progress/IslandExplorer'
import type { Area } from './core/explore/Exploration'
import { confirmedTarget, usableFix } from './core/explore/Exploration'
import { GeoMath } from './core/geo/Geo'
import { useMapPitch } from './features/map/useMapDisplay'
import { useInformationLayers } from './features/map/useBasemapPoiVisibility'
import { useLandmarkLayer, LANDMARK_LAYER, HINT_LAYER, GUIDE_LAYER, GUIDE_NAMES } from './features/map/useLandmarkLayer'
import { useLazyTerrain } from './features/map/useLazyTerrain'
import { districtInfoMap, loadBundledDistrictInfo } from './core/data/districtInfo'
import { LandmarkCard } from './features/progress/LandmarkCard'
import { LandmarkSearchPanel } from './features/search/LandmarkSearchPanel'
import { SettingsPanel, backupFileName, downloadJson } from './features/settings/SettingsPanel'
import { AsciiGlobe } from './features/loader/AsciiGlobe'
import { useMapLoader } from './features/loader/useMapLoader'
import { DEFAULT_VIEW, HK_CENTER, RECENTER_DURATION_MS, START_ZOOM } from './features/map/mapStyle'
import { useLocation } from './features/location/useLocation'
import { useAppState, useEnabledPoints } from './state/useAppState'
import type { Landmark, LandscapeType } from './core/model/District'
import {
  clearCustomDataset,
  exportBackup,
  loadCustomDatasetRaw,
  loadSettings,
  mergeCheckIns,
  parseBackup,
  saveCheckIns, saveCustomDataset,
  saveSettings,
  type GuideSettings,
} from './core/data/storage'
import { applyTheme, currentHour, resolveTheme, watchThemeChange } from './design/theme'
import type { ThemeName } from './design/tokens'
import { detectLangFromNavigator, t, type Lang } from './i18n'

/** 桌面佈局的最小寬度（px）。低於此值視為行動／平板佈局。 */
export const DESKTOP_MIN_WIDTH = 900

/** 依設定解析目前應使用的主題。 */
function resolveFromSettings(s: GuideSettings): ThemeName {
  return resolveTheme({
    mode: s.themeMode,
    hour: currentHour(),
    dayStartHour: s.dayStartHour,
    nightStartHour: s.nightStartHour,
  })
}

/**
 * 應用入口（S6 + 設計系統）。
 *
 * S1：地圖底座（矢量底圖 + 3D 建築 + 地形）
 * S2：POI 圖層 + 探索度面板 + 打卡互動
 * S3：地點檢索
 * S4：GPS 自動打卡
 * S5：設定與資料管理（匯出/匯入備份）
 * S6：響應式雙佈局
 * 設計：雙主題 + 時間自動切換、四語言、標註分級
 */
export function App() {
  const [map, setMap] = useState<MapLibreMap | null>(null)
  /** v1.1：載入器是否已完全結束（可隱藏）。 */
  const [loaderDone, setLoaderDone] = useState(false)
  // undefined：關閉；null：港島總覽；字串：當前片區。
  const [areaView, setAreaView] = useState<string | null>()
  /** v1.0：選取的地標（顯示地標卡片）。 */
  const [selectedLandmark, setSelectedLandmark] = useState<Landmark | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  /**
   * v1.0 旅遊化：面板檢視狀態。
   * null = 解鎖進度面板；'__overview__' = 十八區總覽；其他 = 該區的地區頁。
   */
  const [districtView, setDistrictView] = useState<string | null>(null)
  /** v1.0 旅遊化：景觀分類頁目前選取的類型。 */
  const [landscapeType, setLandscapeType] = useState<LandscapeType>('urban')
  const [settings, setSettings] = useState<GuideSettings>(() => loadSettings())
  const labelMode = settings.showInformation ? 'all' : 'none'

  // --- 裝置形態（v1.2）---
  const breakpoint = useBreakpoint()
  // 手機：底部抽屜的段位（peek / half / full）
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('half')
  // 平板：側欄是否展開（可摺疊成 icon rail）
  const [sideExpanded, setSideExpanded] = useState(true)
  // 內容面板是否開啟
  const [panelOpen, setPanelOpen] = useState(breakpoint !== 'phone')

  // --- 主題（設計規格 §5）---
  const [theme, setTheme] = useState<ThemeName>(() => resolveFromSettings(loadSettings()))

  // 套用主題到 document（CSS 變數 + data-theme）
  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // auto 模式：每分鐘檢查是否跨越切換點
  useEffect(() => {
    if (settings.themeMode !== 'auto') return
    return watchThemeChange(
      () => ({
        mode: settings.themeMode,
        hour: currentHour(),
        dayStartHour: settings.dayStartHour,
        nightStartHour: settings.nightStartHour,
      }),
      setTheme,
    )
  }, [settings.themeMode, settings.dayStartHour, settings.nightStartHour])

  // --- 語言（設計規格 §6）---
  const lang: Lang = settings.lang ?? detectLangFromNavigator()

  // --- 地圖顯示控制 ---
  useMapTheme(map, theme)
  // 3D 建築分層配色（依 BuildingBlockType）
  useBuildingTint(map, theme)
  const is3dView = useIs3dView(map)
  const mapPitch = useMapPitch(map)
  use3dBuildings(map, settings.show3dBuildings)
  // 地形延後載入：首次進入 3D 視角才請求（v1.0 效能優化）
  useLazyTerrain({ map, enabled: settings.showTerrain })
  const labelGroups = useLabelGroups(labelMode, settings.showDiningLabels, settings.showShoppingLabels)
  useLabelVisibility(map, labelGroups, is3dView)
  useInformationLayers(map, settings.showInformation, settings.showLandmarks, mapPitch, is3dView, lang)
  const districts = useDistrictsLayer(map, settings.showDistricts)
  // 官方中文名索引（S10）：補上底圖缺中文名的 POI
  useOfficialNames(map)
  // 語言表達式在官方名稱索引之後套用 —— 索引只處理 POI 層，
  // 地名層由 labelExpression 處理（底圖 name:zh 覆蓋率 96.5%）
  useMapLanguage(map, lang, settings.englishLabels)

  const {
    dataset, datasetError, checkIns, landmarks, guide, data, progress, acceptFix, importPilot, dispatch,
    saveError, clearAllCheckIns, replaceCheckIns, reloadDataset,
  } = useAppState(lang)
  const selectedSpot = pilot.attractions.find(a => a.id === selectedLandmark?.id)
  const cardWrap = useRef<HTMLDivElement>(null)
  // 街坊建築卡在窄螢幕會蓋住地圖中心。以實際剩餘高度聚焦，不改變後續拖曳的內距。
  useEffect(() => {
    if (!map || !selectedLandmark || !cardWrap.current ||
        !communityBuildings.some(b => b.id === selectedLandmark.id)) return
    const canvas = map.getContainer().getBoundingClientRect()
    const available = cardWrap.current.getBoundingClientRect().top - canvas.top
    const top = Math.min(116, available / 2)
    const y = Math.min(canvas.height / 2, (available + top) / 2)
    map.easeTo({
      center: [selectedLandmark.lng, selectedLandmark.lat],
      offset: [0, y - canvas.height / 2], zoom: 16, duration: 600,
    })
  }, [map, selectedLandmark, breakpoint, lang])
  const handleSettingsChange = useCallback((next: GuideSettings) => {
    setSettings(next)
    saveSettings(next)
    // 主題模式或時間變更時立即重新解析
    setTheme(resolveFromSettings(next))
  }, [])

  const updateDisplay = (lm: Landmark, action: 'toggle' | 'again') => {
    const hiddenIds = settings.hiddenIds.filter(id => id !== lm.id)
    const revisitIds = settings.revisitIds.filter(id => id !== lm.id)
    if (action === 'again') {
      revisitIds.push(lm.id)
      setSelectedLandmark(null)
      map?.easeTo({ center: [lm.lng, lm.lat], zoom: 16, duration: 600 })
    } else if (!settings.hiddenIds.includes(lm.id)) hiddenIds.push(lm.id)
    handleSettingsChange({ ...settings, hiddenIds, revisitIds,
      showInformation: action === 'again' || settings.showInformation })
  }
  const openLandmark = useCallback((lm: Landmark) => {
    setAreaView(undefined)
    setSelectedLandmark(lm)
    if (breakpoint === 'phone') setPanelOpen(false)
  }, [breakpoint])
  const focusArea = useCallback((area: Area) => {
    const lngs = area.ring.map(p => p[0])
    const lats = area.ring.map(p => p[1])
    map?.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], {
      padding: {
        left: panelOpen && breakpoint !== 'phone' ? (sideExpanded ? 350 : 90) : 36,
        right: breakpoint === 'phone' ? 44 : 92, top: 120, bottom: 96,
      },
      maxZoom: 16, duration: 600,
    })
  }, [map, panelOpen, breakpoint, sideExpanded])
  const showArea = useCallback((area: Area | null) => {
    setSelectedLandmark(null)
    setAreaView(area?.id ?? null)
    if (breakpoint === 'phone') setPanelOpen(false)
    if (area) focusArea(area)
  }, [focusArea, breakpoint])
  const showStation = useCallback((stationId: string) => {
    const station = pilot.stations.find(s => s.id === stationId)
    const area = station && explorationAreas.find(a => station.reveals.includes(a.id))
    if (area) showArea(area)
  }, [showArea])

  const points = useEnabledPoints(dataset)

  // --- v1.0 旅遊化：地區資訊 ---
  const [districtInfos, setDistrictInfos] = useState<ReturnType<typeof districtInfoMap>>(new Map())
  useEffect(() => {
    let cancelled = false
    loadBundledDistrictInfo().then((infos) => {
      if (cancelled) return
      setDistrictInfos(districtInfoMap(infos))
    })
    return () => {
      cancelled = true
    }
  }, [])

  useLandmarkLayer(map, pilot, progress, theme, settings, guide, lang)

  // --- 定位（S4）---
  const { state: location, start: startLocation, stop: stopLocation } = useLocation()
  useUserLocationLayer(map, location.fix)

  const tracking = location.status === 'tracking'

  // --- v1.1 指南針（僅顯示方位角，不旋轉地圖）---
  const compass = useCompass({ enabled: settings.showCompass })
  useCompassLayer({ map, fix: location.fix, heading: compass.heading })

  // 只消費新的前景定位。不能因為切換標註、匯入或語言變更而重播上次到訪。
  const lastFix = useRef<typeof location.fix>(null)
  useEffect(() => {
    if (!tracking || !location.fix || lastFix.current === location.fix) return
    lastFix.current = location.fix
    const newVisit = acceptFix(location.fix)
    if (settings.revisitIds.length) {
      const hit = confirmedTarget(pilot, location.fix, Date.now(), document.visibilityState === 'visible')
      if (hit && settings.revisitIds.includes(hit.id)) {
        handleSettingsChange({ ...settings, revisitIds: settings.revisitIds.filter(id => id !== hit.id) })
      }
    }
    if (!newVisit || !settings.showInformation || settingsOpen) return
    if (newVisit.kind === 'area') {
      // 片區揭示不開車站卡，不遮擋地圖上的線索。
      const area = explorationAreas.find(a => a.id === newVisit.targetId)
      if (area) focusArea(area)
    } else if (newVisit.kind === 'station') {
      showStation(newVisit.targetId)
    } else {
      if (settings.hiddenIds.includes(newVisit.targetId)) return
      const lm = landmarks.find(l => l.id === newVisit.targetId)
      if (lm) {
        openLandmark(lm)
        map?.easeTo({ center: [lm.lng, lm.lat], zoom: 15, duration: 600 })
      }
    }
  }, [tracking, location.fix, acceptFix, settings, settingsOpen, landmarks, openLandmark, showStation, focusArea, map, handleSettingsChange])

  // --- v1.1 載入流程：ASCII 地球 → 溶解 → 地圖 ---
  const { loaded: mapLoaded } = useMapLoader({ map })
  const [dissolving, setDissolving] = useState(false)

  useEffect(() => {
    if (mapLoaded && !dissolving && !loaderDone) {
      setDissolving(true)
    }
  }, [mapLoaded, dissolving, loaderDone])

  /** 溶解完成 → 鏡頭從世界視角緩動到香港，並隱藏載入器。 */
  const handleDissolveComplete = useCallback(() => {
    if (map) {
      map.easeTo({ center: HK_CENTER, zoom: START_ZOOM, duration: 2000, essential: true })
    }
    setLoaderDone(true)
  }, [map])

  const selectedLandmarkDistance = selectedLandmark && tracking && location.fix
    ? GeoMath.distanceMeters(location.fix, selectedLandmark) : null
  const weak = tracking && !usableFix(location.fix, Date.now())

  useEffect(() => {
    if (!map) return
    const select = (event: MapMouseEvent) => {
      if (!settings.showInformation) return
      const hits = map.queryRenderedFeatures(event.point, { layers: [LANDMARK_LAYER, HINT_LAYER, GUIDE_LAYER, GUIDE_NAMES] })
      const id = hits[0]?.properties?.id
      if (!id || settings.hiddenIds.includes(id)) return
      if (pilot.stations.some(s => s.id === id)) return showStation(id)
      const spot = landmarks.find(l => l.id === id)
      if (spot) openLandmark(spot)
    }
    map.on('click', select)
    return () => { map.off('click', select) }
  }, [map, landmarks, openLandmark, showStation, settings])

  const locating = tracking || ['requesting', 'error', 'unavailable'].includes(location.status)
  const handleToggleTracking = useCallback(() => {
    if (locating) stopLocation()
    else if (window.confirm(t('np.permission', lang))) startLocation()
  }, [locating, stopLocation, startLocation, lang])

  // --- S5：設定與資料管理 ---

  const handleExportBackup = useCallback(() => {
    if (!data) return
    downloadJson(exportBackup(checkIns, settings, loadCustomDatasetRaw(), Date.now(), data), backupFileName())
  }, [checkIns, settings, data])

  const handleImportBackup = useCallback(
    (raw: string): { ok: boolean; message: string } => {
      const parsed = parseBackup(raw, guide)
      if (!parsed.ok) {
        return { ok: false, message: t('settings.importBadJson', lang) }
      }
      const { backup } = parsed

      const merged = mergeCheckIns(checkIns, backup.checkIns)
      if ((backup.pilot && !importPilot(backup.pilot)) ||
          !saveCheckIns(merged) || !saveSettings(backup.settings) ||
          (backup.customDataset && !saveCustomDataset(backup.customDataset))) {
        return { ok: false, message: t('np.saveError', lang) }
      }
      replaceCheckIns(merged)
      setSettings(backup.settings)
      setTheme(resolveFromSettings(backup.settings))
      if (backup.customDataset) reloadDataset()
      return { ok: true, message: t('np.restored', lang) }
    },
    [checkIns, replaceCheckIns, importPilot, reloadDataset, lang, guide],
  )

  const handleClearCheckIns = useCallback(() => {
    clearAllCheckIns()
  }, [clearAllCheckIns])

  const handleResetDataset = useCallback(() => {
    clearCustomDataset()
    reloadDataset()
  }, [reloadDataset])

  /**
   * 回到香港中心與預設視角（v1.2）。
   *
   * 完整回到「剛打開網頁時的畫面」：香港中心 + 預設縮放 + 2D 俯視 + 正北。
   * 不影響解鎖狀態與面板開闔。
   */
  const handleRecenter = useCallback(() => {
    if (!map) return
    map.easeTo({
      center: DEFAULT_VIEW.center,
      zoom: DEFAULT_VIEW.zoom,
      pitch: DEFAULT_VIEW.pitch,
      bearing: DEFAULT_VIEW.bearing,
      duration: RECENTER_DURATION_MS,
      essential: true,
    })
  }, [map])

  const handleCycleLabelMode = useCallback(() => {
    setAreaView(undefined)
    setSelectedLandmark(null)
    handleSettingsChange({ ...settings, showInformation: !settings.showInformation })
  }, [settings, handleSettingsChange])

  /** 切換內容面板（工具列上的探索度入口）。 */
  const handleTogglePanel = useCallback(() => {
    setPanelOpen((v) => !v)
    // 重新開啟時回到探索度首頁
    if (panelOpen) setDistrictView(null)
  }, [panelOpen])

  /** 切換語言（語言選擇器）。 */
  const handleChangeLang = useCallback(
    (next: Lang) => {
      handleSettingsChange({ ...settings, lang: next })
    },
    [settings, handleSettingsChange],
  )

  /** 切換雙語標註。 */
  const handleChangeEnglishLabels = useCallback(
    (englishLabels: boolean) => {
      handleSettingsChange({ ...settings, englishLabels: englishLabels })
    },
    [settings, handleSettingsChange],
  )

  // 裝置形態改變時：手機預設收合（抽屜不擋地圖），寬螢幕預設展開
  //
  // ⚠️ 舊版無條件重設面板狀態，導致 iPad 旋轉螢幕時
  // 使用者正在看的內容被強制關閉。
  useEffect(() => {
    setPanelOpen(breakpoint !== 'phone')
  }, [breakpoint])

  const labelModeTitle = t(settings.showInformation ? 'manage.info' : 'manage.plain', lang)

  return (
    <main className={panelOpen ? 'app-shell has-panel' : 'app-shell'}>
      <GuideMap
        terrain={settings.showTerrain}
        englishLabels={settings.englishLabels}
        onReady={setMap}
        exposeAs="__wanyouMap"
        theme={theme}
        lang={lang}
        buildingFilter={settings.buildingFilter}
      />

      {!loaderDone && (
        <AsciiGlobe
          lang={lang}
          dissolving={dissolving}
          onDissolveComplete={handleDissolveComplete}
        />
      )}

      {districts.error && (
        <div className="map-overlay toast toast-error" role="alert">
          {districts.error}
        </div>
      )}

      {datasetError && (
        <div className="map-overlay toast toast-error" role="alert">
          {t('common.datasetLoadFailed', lang)}
        </div>
      )}

      <div className="map-overlay search-panel-wrap">
        <LandmarkSearchPanel
          landmarks={landmarks}
          map={map}
          onSelect={openLandmark}
          unlockedIds={progress.visited}
          userLocation={location.fix ? { lat: location.fix.lat, lng: location.fix.lng } : null}
          lang={lang}
        />
      </div>

      <div className="pilot-tools">
        <button type="button" onClick={() => showArea(null)}>{t('np.pilot', lang)}</button>
        <button type="button" onClick={() => {
          setSettingsOpen(true)
          setAreaView(undefined)
          setSelectedLandmark(null)
          if (breakpoint === 'phone') setPanelOpen(false)
        }}>{t('settings.title', lang)}</button>
      </div>
      {/* 工具列承載「操作」而非「內容」；探索度面板在窄螢幕改由底部抽屜承載。 */}
      <ToolBar align={breakpoint === 'phone' ? 'bottom' : 'corner'}>
        <ToolBarItems
          lang={lang}
          settings={settings}
          tracking={locating}
          percentLabel={progress.percentLabel}
          panelOpen={panelOpen}
          onToggleTracking={handleToggleTracking}
          onRecenter={handleRecenter}
          onCycleLabelMode={handleCycleLabelMode}
          labelModeTitle={labelModeTitle}
          onChangeLang={handleChangeLang}
          onChangeEnglishLabels={handleChangeEnglishLabels}
          onTogglePanel={handleTogglePanel}
        />
      </ToolBar>

      {(saveError || location.error || weak) && (
        <p className="location-hint location-hint-float" role="status">
          {t(saveError ? 'np.saveError' : location.error ?? 'np.weak', lang)}
        </p>
      )}

      {/* --- 內容面板（v1.2）--- */}
      {/* 手機：底部抽屜；iPad/PC：側欄 */}
      {panelOpen && !settingsOpen && breakpoint === 'phone' && (
        <BottomSheet
          open={panelOpen}
          snap={sheetSnap}
          onSnapChange={setSheetSnap}
          onClose={() => setPanelOpen(false)}
          title={contentPanelTitle(districtView, lang)}
        >
          <ContentPanel
            lang={lang}
            progress={progress}
            districts={progress.rows}
            districtInfos={districtInfos}
            landmarks={landmarks}
            unlockedIds={progress.visited}
            view={districtView}
            onChangeView={setDistrictView}
            landscapeType={landscapeType}
            onChangeLandscapeType={setLandscapeType}
            onSelectLandmark={(lm) => {
              openLandmark(lm)
              setDistrictView(null)
            }}
            onClose={() => setPanelOpen(false)}
          />
        </BottomSheet>
      )}

      {panelOpen && !settingsOpen && breakpoint !== 'phone' && (
        <SidePanel
          expanded={sideExpanded}
          onToggle={() => setSideExpanded((v) => !v)}
          collapsible={breakpoint === 'tablet'}
          label={contentPanelTitle(districtView, lang)}
          rail={
            <button
              type="button"
              className="tool-btn tool-btn-explore"
              onClick={() => setSideExpanded(true)}
              aria-label={t('progress.title', lang)}
            >
              <span className="tool-btn-icon" aria-hidden="true">
                ◐
              </span>
            </button>
          }
        >
          <ContentPanel
            lang={lang}
            progress={progress}
            districts={progress.rows}
            districtInfos={districtInfos}
            landmarks={landmarks}
            unlockedIds={progress.visited}
            view={districtView}
            onChangeView={setDistrictView}
            landscapeType={landscapeType}
            onChangeLandscapeType={setLandscapeType}
            onSelectLandmark={(lm) => {
              openLandmark(lm)
              setDistrictView(null)
            }}
            onClose={() => setPanelOpen(false)}
          />
        </SidePanel>
      )}

      {settingsOpen && (
        <div className="map-overlay settings-panel-wrap">
          <SettingsPanel
            settings={settings}
            legacy={data?.legacyUnlocked}
            explorationControls={data && <ExplorationControls
              lang={lang} state={data.exploration} settings={settings} change={handleSettingsChange}
              guide={guide} landmarks={landmarks} dispatch={dispatch}
            />}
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
            lang={lang}
          />
        </div>
      )}

      {areaView !== undefined && !settingsOpen && (
        <IslandExplorer
          lang={lang}
          areaId={areaView}
          progress={progress}
          state={data?.exploration}
          onClose={() => setAreaView(undefined)}
          onSelect={showArea}
          onMap={area => {
            setAreaView(undefined)
            focusArea(area)
          }}
          onSpot={id => {
            const spot = landmarks.find(l => l.id === id)
            if (!spot) return
            openLandmark(spot)
            if (!communityBuildings.some(b => b.id === id)) {
              map?.easeTo({ center: [spot.lng, spot.lat], zoom: 16, duration: 600 })
            }
          }}
        />
      )}
      {selectedLandmark && !settingsOpen && (
        <div ref={cardWrap} className="map-overlay poi-card-wrap landmark-card-wrap">
          <LandmarkCard
            key={selectedLandmark.id}
            landmark={landmarks.find(l => l.id === selectedLandmark.id) ?? selectedLandmark}
            eligible={!!selectedSpot}
            state={data?.exploration}
            hidden={settings.hiddenIds.includes(selectedLandmark.id)}
            onHide={() => updateDisplay(selectedLandmark, 'toggle')}
            onMark={() => dispatch({ type: 'mark', id: selectedLandmark.id })}
            onRevisit={() => updateDisplay(selectedLandmark, 'again')}
            percent={progress.rows.find(row => row.district.id === selectedSpot?.district)?.percentLabel}
            distanceM={selectedLandmarkDistance}
            tracking={tracking}
            weak={weak}
            onClose={() => setSelectedLandmark(null)}
            lang={lang}
          />
        </div>
      )}

    </main>
  )
}
