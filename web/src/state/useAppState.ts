import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DISTRICTS } from '../core/data/districts'
import { islandPilot as pilot } from '../core/data/islandPilot'
import { loadPilot, mergePilot, savePilot, type PilotData } from '../core/data/explorationStorage'
import { communityLandmarks } from '../core/data/communityBuildings'
import { loadBundledLandmarks } from '../core/data/landmarks'
import { loadBundledDataset, loadCheckIns, loadCustomDataset, clearCheckIns } from '../core/data/storage'
import { explorationProgress, recordFix } from '../core/explore/Exploration'
import { applyAction, type Action } from '../core/explore/ManualActions'
import type { GeoFix } from '../core/geo/Geo'
import type { Landmark } from '../core/model/District'
import { enabledPoints, type PoiDataset } from '../core/model/Model'
import { t, type Lang } from '../i18n'

let landmarksRequest: ReturnType<typeof loadBundledLandmarks> | undefined
let datasetRequest: ReturnType<typeof loadBundledDataset> | undefined

/** v1 解鎖只供歷史及備份。不能再因載入地標清單而重算、覆寫舊資料。 */
export function useAppState(lang: Lang) {
  const [dataset, setDataset] = useState<PoiDataset | null>(null)
  const [datasetError, setDatasetError] = useState(false)
  const [reloadKey, reload] = useState(0)
  const [checkIns, setCheckIns] = useState(loadCheckIns)
  const [bundledGuide, setGuide] = useState<Landmark[]>([])
  const guide = useMemo(() => [...communityLandmarks(lang), ...bundledGuide], [lang, bundledGuide])
  const [data, setData] = useState(() => {
    try { return loadPilot() } catch { return null }
  })
  const current = useRef(data)
  const [saveError, setSaveError] = useState(!data)

  useEffect(() => {
    let cancelled = false
    const custom = loadCustomDataset()
    const source = custom ? Promise.resolve(custom) : (datasetRequest ??= loadBundledDataset())
    source.then(value => {
      if (cancelled) return
      setDataset(value)
      setDatasetError(!value)
    })
    return () => { cancelled = true }
  }, [reloadKey])

  useEffect(() => {
    let cancelled = false
    landmarksRequest ??= loadBundledLandmarks()
    landmarksRequest.then(list => { if (!cancelled) setGuide(list) })
    return () => { cancelled = true }
  }, [])

  // 舊地標保留搜尋、旅遊資料和圖片，但不因已有座標就納入試點分母。
  const landmarks = useMemo<Landmark[]>(() => [
    ...pilot.attractions.map((spot): Landmark => ({
      id: spot.id, district: spot.district, category: spot.category,
      name: t(spot.nameKey, lang), nameEn: t(spot.nameKey, 'en'),
      description: t(spot.clueKey, lang), landscape: 'urban',
      lat: spot.lat, lng: spot.lng, radius: spot.radiusM, grant: 0, unlocks: [],
    })),
    ...guide,
  ], [guide, lang])

  const progress = useMemo(() => explorationProgress(
    data?.exploration ?? { schemaVersion: 2, arrivals: [] }, pilot, DISTRICTS,
  ), [data])

  const commit = useCallback((next: PilotData) => {
    if (!savePilot(next)) {
      setSaveError(true)
      return false
    }
    current.current = next
    setData(next)
    setSaveError(false)
    return true
  }, [])

  const acceptFix = useCallback((fix: GeoFix) => {
    const old = current.current
    if (!old) return
    const exploration = recordFix(old.exploration, pilot, fix, Date.now(),
      document.visibilityState === 'visible')
    if (exploration === old.exploration || !commit({ ...old, exploration })) return
    if (exploration.arrivals.length > old.exploration.arrivals.length) return exploration.arrivals.at(-1)
    return { kind: 'area' as const, targetId: exploration.enteredAreas?.at(-1) }
  }, [commit])

  const dispatch = useCallback((action: Action) => {
    const old = current.current
    if (!old) return false
    const exploration = applyAction(old.exploration, action, pilot, guide, Date.now())
    return exploration !== old.exploration && commit({ ...old, exploration })
  }, [commit, guide])

  const importPilot = useCallback((incoming: PilotData) => {
    const old = current.current
    return !!old && commit(mergePilot(old, incoming))
  }, [commit])

  return {
    dataset, datasetError, checkIns, landmarks, guide, data, progress, acceptFix, importPilot, saveError, dispatch,
    clearAllCheckIns: () => { clearCheckIns(); setCheckIns([]) },
    replaceCheckIns: setCheckIns,
    reloadDataset: () => reload(k => k + 1),
  }
}

export function useEnabledPoints(dataset: PoiDataset | null) {
  return useMemo(() => dataset ? enabledPoints(dataset) : [], [dataset])
}
