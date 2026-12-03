import { useCallback, useEffect, useMemo, useState } from 'react'
import { ExploreCalculator } from '../core/explore/Explore'
import {
  clearCheckIns,
  loadBundledDataset,
  loadCheckIns,
  loadCustomDataset,
  removeCheckIn,
  saveCheckIns,
  upsertCheckIn,
} from '../core/data/storage'
import {
  enabledPoints,
  regionById,
  type CheckIn,
  type ExploreProgress,
  type PoiDataset,
} from '../core/model/Model'

/**
 * 應用狀態（S2）。
 *
 * 職責：載入 POI 清單、維護打卡記錄、計算探索度。
 * 不含任何渲染邏輯 —— 那是 features/ 各模組的事。
 */

export interface AppState {
  /** POI 清單；尚未載入完成時為 null。 */
  dataset: PoiDataset | null
  /** 載入失敗的錯誤訊息。 */
  datasetError: string | null
  /** 全部打卡記錄。 */
  checkIns: CheckIn[]
  /** 已打卡 POI id 集合（供圖層與面板快速查詢）。 */
  checkedInIds: Set<string>
  /** 全局探索度。 */
  globalProgress: ExploreProgress
  /** 分區域探索度（含區域名稱，依 region.order 排序）。 */
  regionProgress: Array<{ id: string; name: string; progress: ExploreProgress }>
  /** 是否仍在載入。 */
  loading: boolean
}

export interface AppActions {
  /** 新增或更新打卡記錄。 */
  checkIn: (checkIn: CheckIn) => void
  /** 取消某個 POI 的打卡。 */
  undoCheckIn: (poiId: string) => void
  /** 清空全部打卡記錄。 */
  clearAllCheckIns: () => void
  /** 整批替換打卡記錄（匯入備份時用；已先寫入 localStorage）。 */
  replaceCheckIns: (checkIns: CheckIn[]) => void
  /** 重新載入 POI 清單（還原為內建清單時用）。 */
  reloadDataset: () => void
}

const EMPTY_PROGRESS: ExploreProgress = {
  regionId: null,
  visited: 0,
  total: 0,
  ratio: null,
  percentLabel: '—',
}

/** 依 region.order 排序的區域探索度，附區域名稱。 */
function buildRegionProgress(
  dataset: PoiDataset | null,
  checkedInIds: ReadonlySet<string>,
): Array<{ id: string; name: string; progress: ExploreProgress }> {
  if (!dataset) return []
  return ExploreCalculator.byRegion(dataset, checkedInIds).map((progress) => ({
    id: progress.regionId ?? '',
    name: regionById(dataset, progress.regionId ?? '')?.name ?? '—',
    progress,
  }))
}

/**
 * 應用狀態 hook。
 *
 * 載入順序：先讀 localStorage 的打卡記錄（同步），
 * 再非同步載入 POI 清單（自定義優先，否則內建）。
 */
export function useAppState(): AppState & AppActions {
  const [dataset, setDataset] = useState<PoiDataset | null>(null)
  const [datasetError, setDatasetError] = useState<string | null>(null)
  const [checkIns, setCheckIns] = useState<CheckIn[]>(() => loadCheckIns())
  const [loading, setLoading] = useState(true)
  /** 重新載入資料集的觸發計數。 */
  const [datasetReloadKey, setDatasetReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    // 用戶導入的自定義清單優先
    const custom = loadCustomDataset()
    if (custom) {
      setDataset(custom)
      setDatasetError(null)
      setLoading(false)
      return
    }

    setLoading(true)
    loadBundledDataset().then((ds) => {
      if (cancelled) return
      if (ds) {
        setDataset(ds)
        setDatasetError(null)
      } else {
        setDataset(null)
        setDatasetError('無法載入地點清單')
      }
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [datasetReloadKey])

  const checkedInIds = useMemo(() => new Set(checkIns.map((c) => c.poiId)), [checkIns])

  const globalProgress = useMemo(() => {
    if (!dataset) return EMPTY_PROGRESS
    return ExploreCalculator.global(dataset, checkedInIds)
  }, [dataset, checkedInIds])

  const regionProgress = useMemo(
    () => buildRegionProgress(dataset, checkedInIds),
    [dataset, checkedInIds],
  )

  const checkIn = useCallback((record: CheckIn) => {
    setCheckIns(upsertCheckIn(record))
  }, [])

  const undoCheckIn = useCallback((poiId: string) => {
    setCheckIns(removeCheckIn(poiId))
  }, [])

  const clearAllCheckIns = useCallback(() => {
    clearCheckIns()
    setCheckIns([])
  }, [])

  const replaceCheckIns = useCallback((next: CheckIn[]) => {
    // 呼叫端已寫入 localStorage；此處只同步 React 狀態
    saveCheckIns(next)
    setCheckIns(next)
  }, [])

  const reloadDataset = useCallback(() => {
    setDatasetReloadKey((k) => k + 1)
  }, [])

  return {
    dataset,
    datasetError,
    checkIns,
    checkedInIds,
    globalProgress,
    regionProgress,
    loading,
    checkIn,
    undoCheckIn,
    clearAllCheckIns,
    replaceCheckIns,
    reloadDataset,
  }
}

/** 供圖層使用的已啟用 POI 清單。 */
export function useEnabledPoints(dataset: PoiDataset | null) {
  return useMemo(() => (dataset ? enabledPoints(dataset) : []), [dataset])
}
