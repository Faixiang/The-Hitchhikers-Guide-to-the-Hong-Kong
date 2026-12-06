import { useCallback, useEffect, useMemo, useState } from 'react'

/** 十八區總覽的虛擬 districtView 值。 */
const OVERVIEW_ID = '__overview__'
/** 景觀分類頁的虛擬 districtView 值。 */
const LANDSCAPE_ID = '__landscape__'
import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl'
import { GuideMap } from './features/map/GuideMap'
import { usePoiLayer } from './features/map/usePoiLayer'
import { useUserLocationLayer } from './features/map/userLayer'
import {
  use3dBuildings,
  useIs3dView,
  useLabelGroups,
  useLabelVisibility,
  useMapLanguage,
  useMapTheme,
} from './features/map/useMapDisplay'
import { nextLabelMode, type LabelMode } from './features/map/labelGroups'
import { labelModeSettingsChange } from './features/map/useMapDisplay'
import { useDistrictsLayer } from './features/map/useDistrictsLayer'
import { useOutsideMask } from './features/map/useOutsideMask'
import { useOfficialNames } from './features/map/useOfficialNames'
import { useUnlockVisibility } from './features/map/useUnlockVisibility'
import { useCompass } from './features/location/useCompass'
import { useCompassLayer } from './features/map/useCompassLayer'
import { useDistrictTint } from './features/map/useDistrictTint'
import { useDistrictAt } from './core/data/districtAt'
import { useUnlockedDistrictFill } from './features/map/useUnlockedDistrictFill'
import { useMapPitch } from './features/map/useMapDisplay'
import { useBasemapPoiUnlockVisibility } from './features/map/useBasemapPoiVisibility'
import { useLandmarkLayer, LANDMARK_LAYER } from './features/map/useLandmarkLayer'
import { useLazyTerrain } from './features/map/useLazyTerrain'
import { districtInfoMap, loadBundledDistrictInfo } from './core/data/districtInfo'
import { POI_LIT_LAYER, POI_UNLIT_LAYER } from './features/map/poiLayer'
import { UnlockPanel } from './features/progress/UnlockPanel'
import { LandmarkCard } from './features/progress/LandmarkCard'
import { DistrictPage } from './features/district/DistrictPage'
import { DistrictOverview } from './features/district/DistrictOverview'
import { LandscapePage } from './features/district/LandscapePage'
import { LandmarkSearchPanel } from './features/search/LandmarkSearchPanel'
import { SettingsPanel, backupFileName, downloadJson } from './features/settings/SettingsPanel'
import { CheckInPromptCard } from './features/checkin/CheckInPromptCard'
import { useAutoCheckIn } from './features/checkin/useAutoCheckIn'
import { useAutoUnlock } from './features/checkin/useAutoUnlock'
import { UnlockPromptCard } from './features/checkin/UnlockPromptCard'
import { AsciiGlobe } from './features/loader/AsciiGlobe'
import { useMapLoader } from './features/loader/useMapLoader'
import { HK_CENTER, START_ZOOM } from './features/map/mapStyle'
import { useLocation } from './features/location/useLocation'
import { useAppState, useEnabledPoints } from './state/useAppState'
import { CheckInMethod, type PoiPoint } from './core/model/Model'
import type { Landmark, LandscapeType } from './core/model/District'
import { findDistrict } from './core/data/districts'
import { CheckInWriter, type CheckInCandidate } from './core/explore/Explore'
import type { UnlockCandidate } from './core/explore/UnlockEngine'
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
import { applyTheme, currentHour, resolveTheme, watchThemeChange } from './design/theme'
import type { ThemeName } from './design/tokens'
import { detectLangFromNavigator, resolvePoiName, t, type Lang } from './i18n'
import { LanguagePicker } from './features/settings/LanguagePicker'

/** 桌面佈局的最小寬度（px）。低於此值視為行動／平板佈局。 */
export const DESKTOP_MIN_WIDTH = 900

/** 判斷目前是否為桌面佈局。 */
function useIsDesktop(): boolean {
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
  const [selected, setSelected] = useState<PoiPoint | null>(null)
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
  const [labelMode, setLabelMode] = useState<LabelMode>('minimal')

  const isDesktop = useIsDesktop()
  // 桌面預設展開探索度面板；行動預設收合（避免蓋掉地圖）
  const [panelOpen, setPanelOpen] = useState(isDesktop)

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
  const is3dView = useIs3dView(map)
  const mapPitch = useMapPitch(map)
  use3dBuildings(map, settings.show3dBuildings)
  // 地形延後載入：首次進入 3D 視角才請求（v1.0 效能優化）
  useLazyTerrain({ map, enabled: settings.showTerrain })
  const labelGroups = useLabelGroups(labelMode, settings.showDiningLabels, settings.showShoppingLabels)
  useLabelVisibility(map, labelGroups, is3dView)
  // v1.0 §2.6：底圖 POI 標註由策展地標取代（矢量瓦片無法空間過濾）
  useBasemapPoiUnlockVisibility(map, labelGroups, true, mapPitch, is3dView)
  const districts = useDistrictsLayer(map, settings.showDistricts)
  const outsideMask = useOutsideMask(map, settings.dimOutside)
  // 官方中文名索引（S10）：補上底圖缺中文名的 POI
  useOfficialNames(map)
  // 語言表達式在官方名稱索引之後套用 —— 索引只處理 POI 層，
  // 地名層由 labelExpression 處理（底圖 name:zh 覆蓋率 96.5%）
  useMapLanguage(map, lang, settings.englishLabels)

  const {
    dataset,
    datasetError,
    checkIns,
    checkedInIds,
    globalProgress,
    unlockProgress,
    landmarks,
    unlocked,
    districtRows,
    checkIn,
    unlock,
    undoUnlock,
    undoCheckIn,
    clearAllCheckIns,
    replaceCheckIns,
    reloadDataset,
    grantLocationExploreDistrict,
  } = useAppState()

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

  /** 目前地區頁的資料。 */
  const districtViewData = useMemo(() => {
    if (!districtView) return null
    const row = districtRows.find((r) => r.district.id === districtView)
    if (!row) return null
    return {
      info: districtInfos.get(row.district.id),
      row,
      landmarks: landmarks.filter((lm) => lm.district === row.district.id),
    }
  }, [districtView, districtRows, districtInfos, landmarks])

  // --- v1.0 解鎖可見性（§2.6）---
  // 未解鎖地區的 POI 隱藏；已解鎖地區或已解鎖地標範圍內的 POI 顯示。
  const unlockedDistrictCodes = useMemo(
    () => new Set(unlocked.districts),
    [unlocked.districts],
  )
  const unlockedLandmarkList = useMemo(
    () => landmarks.filter((lm) => unlocked.landmarks.includes(lm.id)),
    [landmarks, unlocked.landmarks],
  )
  const unlockedIdSet = useMemo(
    () => new Set(unlocked.landmarks),
    [unlocked.landmarks],
  )
  const { visibleIds } = useUnlockVisibility({
    unlockedDistricts: unlockedDistrictCodes,
    unlockedLandmarks: unlockedLandmarkList,
    pois: points,
  })
  usePoiLayer(map, points, checkedInIds, visibleIds)
  // 地標圖層：只顯示已解鎖的地標（§2.6）
  useLandmarkLayer(map, unlockedLandmarkList)
  // 已解鎖地區才上色；未解鎖地區保留輪廓（§2.6）
  useUnlockedDistrictFill(map, unlockedDistrictCodes, theme)

  // --- 定位（S4）---
  const { state: location, start: startLocation, stop: stopLocation } = useLocation()
  useUserLocationLayer(map, location.fix)

  const tracking = location.status === 'tracking'

  // --- v1.1 指南針（僅顯示方位角，不旋轉地圖）---
  const compass = useCompass({ enabled: settings.showCompass })
  useCompassLayer({ map, fix: location.fix, heading: compass.heading })

  // --- v1.1 定位所在區 ---
  const currentDistrict = useDistrictAt(
    location.fix?.lat ?? null,
    location.fix?.lng ?? null,
  )

  // --- v1.1 定位範圍的區域色光暈 ---
  useDistrictTint({
    map,
    fix: location.fix,
    district: currentDistrict,
    pitch: mapPitch,
    theme,
  })

  // --- v1.1 定位探索度授予 ---
  // 首次定位在某區 → 該區獲得比例探索度（同一區不重複授予）
  useEffect(() => {
    if (!currentDistrict) return
    const granted = grantLocationExploreDistrict(currentDistrict)
    if (granted > 0) {
      const name = findDistrict(currentDistrict)?.name ?? currentDistrict
      setDistrictToast(t('unlock.locationGranted', lang, { amount: String(granted), name }))
    }
  }, [currentDistrict, grantLocationExploreDistrict, lang])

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

  // --- v1.0：自動解鎖偵測（地標解鎖 → 探索度 → 地區解鎖）---
  const { candidate: unlockCandidate, dismiss: dismissUnlock } = useAutoUnlock({
    fix: location.fix,
    landmarks,
    unlocked,
    accuracyThresholdM: settings.accuracyThresholdM,
    manualModeOnly: settings.manualModeOnly,
    enabled: tracking,
  })

  /** 地區解鎖提示（解鎖成功後短暫顯示）。 */
  const [districtToast, setDistrictToast] = useState<string | null>(null)

  const handleConfirmUnlock = useCallback(
    (c: UnlockCandidate) => {
      const newly = unlock(c.landmark.id)
      if (newly.length > 0) {
        const names = newly
          .map((code) => findDistrict(code)?.name)
          .filter((n): n is string => typeof n === 'string')
        if (names.length > 0) {
          setDistrictToast(t('unlock.districtUnlocked', lang, { name: names.join('、') }))
        }
      }
    },
    [unlock, lang],
  )

  /** 地標卡片上的手動解鎖（補登通道）。 */
  const handleManualUnlock = useCallback(
    (landmark: Landmark) => {
      const newly = unlock(landmark.id)
      if (newly.length > 0) {
        const names = newly
          .map((code) => findDistrict(code)?.name)
          .filter((n): n is string => typeof n === 'string')
        if (names.length > 0) {
          setDistrictToast(t('unlock.districtUnlocked', lang, { name: names.join('、') }))
        }
      }
    },
    [unlock, lang],
  )

  /** 地標卡片上顯示的距離（未定位時為 null）。 */
  const selectedLandmarkDistance = useMemo(() => {
    if (!selectedLandmark || !location.fix) return null
    const latM = (location.fix.lat - selectedLandmark.lat) * 111_320
    const lngM =
      (location.fix.lng - selectedLandmark.lng) *
      111_320 *
      Math.cos((selectedLandmark.lat * Math.PI) / 180)
    return Math.hypot(latM, lngM)
  }, [selectedLandmark, location.fix])

  // 地區解鎖提示自動消失
  useEffect(() => {
    if (!districtToast) return
    const timer = setTimeout(() => setDistrictToast(null), 4000)
    return () => clearTimeout(timer)
  }, [districtToast])

  // --- 地圖點擊選取 POI ---
  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      if (!map) return
      // 地標優先（圖層在上）
      const lmFeatures = map.queryRenderedFeatures(e.point, { layers: [LANDMARK_LAYER] })
      const lmId = lmFeatures[0]?.properties?.id
      if (typeof lmId === 'string') {
        const lm = landmarks.find((x) => x.id === lmId)
        if (lm) {
          setSelectedLandmark(lm)
          setSelected(null)
          return
        }
      }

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
    // 主題模式或時間變更時立即重新解析
    setTheme(resolveFromSettings(next))
  }, [])

  const handleExportBackup = useCallback(() => {
    const json = exportBackup(checkIns, settings, loadCustomDatasetRaw())
    downloadJson(json, backupFileName())
  }, [checkIns, settings])

  const handleImportBackup = useCallback(
    (raw: string): { ok: boolean; message: string } => {
      const parsed = parseBackup(raw)
      if (!parsed.ok) {
        return { ok: false, message: parsed.error }
      }
      const { backup } = parsed

      const merged = mergeCheckIns(checkIns, backup.checkIns)
      saveCheckIns(merged)
      replaceCheckIns(merged)

      setSettings(backup.settings)
      saveSettings(backup.settings)
      setTheme(resolveFromSettings(backup.settings))

      const added = merged.length - checkIns.length
      const parts = [t('settings.imported', lang, { count: backup.checkIns.length })]
      if (added > 0) parts.push(t('settings.importedAdded', lang, { count: added }))
      if (backup.customDataset) parts.push(t('settings.importedDataset', lang))
      return { ok: true, message: parts.join('，') }
    },
    [checkIns, replaceCheckIns, lang],
  )

  const handleClearCheckIns = useCallback(() => {
    clearAllCheckIns()
  }, [clearAllCheckIns])

  const handleResetDataset = useCallback(() => {
    clearCustomDataset()
    reloadDataset()
  }, [reloadDataset])

  // --- 快速開關 ---
  // 快速開關是「快捷預設值」：切換時寫入設定頁的餐飲/購物開關。
  const handleCycleLabelMode = useCallback(() => {
    const next = nextLabelMode(labelMode)
    setLabelMode(next)
    const change = labelModeSettingsChange(next)
    if (change) {
      handleSettingsChange({ ...settings, ...change })
    }
  }, [labelMode, settings, handleSettingsChange])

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

  // 佈局切換時同步面板狀態：桌面展開、行動收合
  useEffect(() => {
    setPanelOpen(isDesktop)
  }, [isDesktop])

  const labelModeTitle =
    labelMode === 'minimal'
      ? t('map.layersMinimal', lang)
      : labelMode === 'all'
        ? t('map.layersAll', lang)
        : t('map.layersNone', lang)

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

      {outsideMask.error && (
        <div className="map-overlay toast toast-error" role="alert">
          {outsideMask.error}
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
          onSelect={setSelectedLandmark}
          unlockedIds={unlockedIdSet}
          userLocation={location.fix ? { lat: location.fix.lat, lng: location.fix.lng } : null}
          lang={lang}
        />
      </div>

      <div className="map-overlay view-toggle-wrap">
        <button
          type="button"
          className="view-toggle view-toggle-text"
          onClick={handleCycleLabelMode}
          title={labelModeTitle}
          aria-label={labelModeTitle}
        >
          {t('map.layers', lang)}
        </button>
        <LanguagePicker
          lang={lang}
          englishLabels={settings.englishLabels}
          onChangeLang={handleChangeLang}
          onChangeEnglishLabels={handleChangeEnglishLabels}
        />
      </div>

      <div className="map-overlay panel-toggle-wrap">
        <button
          type="button"
          className={panelOpen ? 'panel-toggle' : 'panel-toggle panel-toggle-prominent'}
          onClick={() => setPanelOpen((v) => !v)}
          aria-expanded={panelOpen}
          title={
            panelOpen
              ? t('progress.hideHint', lang)
              : t('progress.expandHint', lang, { percent: unlockProgress.percentLabel })
          }
        >
          {panelOpen
            ? t('progress.hide', lang)
            : t('progress.show', lang, { percent: unlockProgress.percentLabel })}
        </button>
        <button
          type="button"
          className="panel-toggle"
          onClick={() => setSettingsOpen((v) => !v)}
          aria-expanded={settingsOpen}
        >
          {t('settings.open', lang)}
        </button>
      </div>

      <div className="map-overlay location-toggle-wrap">
        <button
          type="button"
          className={tracking ? 'location-toggle is-on' : 'location-toggle'}
          onClick={handleToggleTracking}
          aria-pressed={tracking}
          title={t('location.hint', lang)}
        >
          {tracking ? t('location.tracking', lang) : t('location.enable', lang)}
        </button>
        {location.error && (
          <p className="location-hint" role="status">
            {location.error}
          </p>
        )}
      </div>

      {panelOpen && !settingsOpen && (
        <div className="map-overlay progress-panel-wrap">
          {districtView === LANDSCAPE_ID && (
            <LandscapePage
              landmarks={landmarks}
              unlockedIds={unlockedIdSet}
              selected={landscapeType}
              onSelectType={setLandscapeType}
              onSelectLandmark={(lm) => {
                setSelectedLandmark(lm)
                setDistrictView(null)
              }}
              onClose={() => setDistrictView(null)}
              lang={lang}
            />
          )}
          {districtView === OVERVIEW_ID && (
            <DistrictOverview
              rows={districtRows}
              infos={districtInfos}
              unlockedIds={unlockedIdSet}
              onSelectDistrict={setDistrictView}
              onClose={() => setDistrictView(null)}
              lang={lang}
            />
          )}
          {districtView !== OVERVIEW_ID && districtView && districtViewData?.info && (
            <DistrictPage
              info={districtViewData.info}
              landmarks={districtViewData.landmarks}
              unlockedIds={unlockedIdSet}
              earned={districtViewData.row.earned}
              required={districtViewData.row.required}
              districtUnlocked={districtViewData.row.unlocked}
              onSelectLandmark={(lm) => {
                setSelectedLandmark(lm)
                setDistrictView(null)
              }}
              onClose={() => setDistrictView(null)}
              lang={lang}
            />
          )}
          {districtView === null && (
            <UnlockPanel
              progress={unlockProgress}
              districts={districtRows}
              onSelectDistrict={setDistrictView}
              onShowOverview={() => setDistrictView(OVERVIEW_ID)}
              onShowLandscape={() => setDistrictView(LANDSCAPE_ID)}
              onClose={() => setPanelOpen(false)}
              lang={lang}
            />
          )}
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
            lang={lang}
          />
        </div>
      )}

      {unlockCandidate ? (
        <div className="map-overlay checkin-card-wrap">
          <UnlockPromptCard
            candidate={unlockCandidate}
            onConfirm={handleConfirmUnlock}
            onDismiss={dismissUnlock}
            lang={lang}
          />
        </div>
      ) : candidate ? (
        <div className="map-overlay checkin-card-wrap">
          <CheckInPromptCard
            candidate={candidate}
            onConfirm={handleConfirmCandidate}
            onDismiss={dismiss}
            lang={lang}
          />
        </div>
      ) : selectedLandmark ? (
        <div className="map-overlay poi-card-wrap">
          <LandmarkCard
            landmark={selectedLandmark}
            unlocked={unlockedIdSet.has(selectedLandmark.id)}
            distanceM={selectedLandmarkDistance}
            tracking={tracking}
            onUnlock={() => handleManualUnlock(selectedLandmark)}
            onUndo={() => undoUnlock(selectedLandmark.id)}
            onClose={() => setSelectedLandmark(null)}
            lang={lang}
          />
        </div>
      ) : (
        selected && (
          <div className="map-overlay poi-card-wrap">
            <article className="poi-card">
              <header className="poi-card-head">
                <div>
                  <h3 className="poi-card-name">
                    {resolvePoiName(selected, lang).primary}
                  </h3>
                  {selected.nameEn && lang !== 'en' && (
                    <p className="poi-card-en">{selected.nameEn}</p>
                  )}
                </div>
                <button
                  type="button"
                  className="panel-close"
                  onClick={() => setSelected(null)}
                  aria-label={t('common.close', lang)}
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
                {selectedChecked ? t('checkin.undo', lang) : t('checkin.title', lang)}
              </button>
            </article>
          </div>
        )
      )}

      {showFirstCheckInTip && (
        <div className="map-overlay toast toast-gold" role="status">
          {t('checkin.firstTip', lang)}
        </div>
      )}

      {districtToast && (
        <div className="map-overlay toast toast-gold" role="status">
          {districtToast}
        </div>
      )}
    </main>
  )
}
