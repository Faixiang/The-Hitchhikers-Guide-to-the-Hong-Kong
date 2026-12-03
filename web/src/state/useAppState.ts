import { useCallback, useEffect, useMemo, useState } from 'react'
import { ExploreCalculator } from '../core/explore/Explore'
import {
  loadBundledDataset,
  loadCheckIns,
  loadCustomDataset,
  upsertCheckIn,
  removeCheckIn,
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

  useEffect(() => {
    let cancelled = false

    // 用戶導入的自定義清單優先
    const custom = loadCustomDataset()
    if (custom) {
      setDataset(custom)
      setLoading(false)
      return
    }

    loadBundledDataset().then((ds) => {
      if (cancelled) return
      if (ds) {
        setDataset(ds)
        setDatasetError(null)
      } else {
        setDatasetError('無法載入地點清單')
      }
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [])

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
  }
}

/** 供圖層使用的已啟用 POI 清單。 */
export function useEnabledPoints(dataset: PoiDataset | null) {
  return useMemo(() => (dataset ? enabledPoints(dataset) : []), [dataset])
}
