import { useCallback, useEffect, useMemo, useState } from 'react'
import { ExploreCalculator } from '../core/explore/Explore'
import {
  applyUnlock,
  type UnlockCandidate,
} from '../core/explore/UnlockEngine'
import {
  districtRows,
  unlockProgress,
  type DistrictRow,
  type UnlockProgress,
} from '../core/explore/UnlockProgress'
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
  clearUnlockedState,
  loadUnlockedState,
  recomputeExplore,
  saveUnlockedState,
} from '../core/data/unlockStorage'
import { grantMap, loadBundledLandmarks } from '../core/data/landmarks'
import { DISTRICTS } from '../core/data/districts'
import {
  enabledPoints,
  regionById,
  type CheckIn,
  type ExploreProgress,
  type PoiDataset,
} from '../core/model/Model'
import {
  emptyUnlockedState,
  type Landmark,
  type UnlockedState,
} from '../core/model/District'

/**
 * 應用狀態（S2 + v1.0 解鎖機制）。
 *
 * 職責：載入 POI 清單與地標清單、維護打卡記錄與解鎖狀態、計算探索度。
 * 不含任何渲染邏輯 —— 那是 features/ 各模組的事。
 *
 * v1.0 新增：
 * - `landmarks`：地標清單（解鎖的判定對象）
 * - `unlocked`：解鎖狀態（已解鎖地標 / 地區 / 探索度）
 * - `unlockProgress`：全域解鎖進度
 * - `districtRows`：十八區進度列
 * - `unlock(landmark)`：執行解鎖（授予探索度 + 連帶解鎖地區）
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
  /** 全局探索度（v0.2 舊口徑，保留供相容）。 */
  globalProgress: ExploreProgress
  /** 分區域探索度（v0.2 舊口徑，保留供相容）。 */
  regionProgress: Array<{ id: string; name: string; progress: ExploreProgress }>

  // --- v1.0 解鎖機制 ---
  /** 地標清單（解鎖的判定對象）。 */
  landmarks: Landmark[]
  /** 解鎖狀態。 */
  unlocked: UnlockedState
  /** 全域解鎖進度。 */
  unlockProgress: UnlockProgress
  /** 十八區進度列。 */
  districtRows: DistrictRow[]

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

  // --- v1.0 解鎖機制 ---
  /**
   * 解鎖一個地標。
   *
   * 回傳新解鎖的地區清單（供 UI 播放提示）。
   * 已解鎖的地標不會重複授予探索度。
   */
  unlock: (landmarkId: string) => string[]
  /** 取消某個地標的解鎖（探索度同步扣回）。 */
  undoUnlock: (landmarkId: string) => void
  /** 清空全部解鎖狀態。 */
  clearAllUnlocks: () => void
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
    name: regionById(dataset, progress.regionId ?? '' )?.name ?? '—',
    progress,
  }))
}

/**
 * 應用狀態 hook。
 *
 * 載入順序：先讀 localStorage 的打卡記錄與解鎖狀態（同步），
 * 再非同步載入 POI 清單與地標清單（自定義 POI 優先，否則內建）。
 */
export function useAppState(): AppState & AppActions {
  const [dataset, setDataset] = useState<PoiDataset | null>(null)
  const [datasetError, setDatasetError] = useState<string | null>(null)
  const [checkIns, setCheckIns] = useState<CheckIn[]>(() => loadCheckIns())
  const [landmarks, setLandmarks] = useState<Landmark[]>([])
  const [unlocked, setUnlocked] = useState<UnlockedState>(() => emptyUnlockedState())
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

  // 地標清單獨立載入（解鎖機制不依賴 POI 清單）
  useEffect(() => {
    let cancelled = false
    loadBundledLandmarks().then((lms) => {
      if (cancelled) return
      setLandmarks(lms)
      // 地標載入後校正探索度（授予值可能隨資料更新而變動）
      setUnlocked((prev) => {
        const next = recomputeExplore(prev, grantMap(lms))
        saveUnlockedState(next)
        return next
      })
    })
    return () => {
      cancelled = true
    }
  }, [])

  // 初次掛載時讀取解鎖狀態
  useEffect(() => {
    setUnlocked(loadUnlockedState())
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

  const unlockProgressValue = useMemo(
    () => unlockProgress(unlocked, DISTRICTS, landmarks),
    [unlocked, landmarks],
  )

  const districtRowValues = useMemo(
    () => districtRows(unlocked, DISTRICTS, landmarks),
    [unlocked, landmarks],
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
    saveCheckIns(next)
    setCheckIns(next)
  }, [])

  const reloadDataset = useCallback(() => {
    setDatasetReloadKey((k) => k + 1)
  }, [])

  const unlock = useCallback(
    (landmarkId: string): string[] => {
      const lm = landmarks.find((l) => l.id === landmarkId)
      if (!lm) return []
      let newly: string[] = []
      setUnlocked((prev) => {
        const r = applyUnlock(prev, lm, DISTRICTS, landmarks)
        if (r.isNew) {
          newly = r.newlyUnlockedDistricts
          saveUnlockedState(r.state)
        }
        return r.state
      })
      return newly
    },
    [landmarks],
  )

  const undoUnlock = useCallback(
    (landmarkId: string) => {
      setUnlocked((prev) => {
        const lm = landmarks.find((l) => l.id === landmarkId)
        const next: UnlockedState = {
          landmarks: prev.landmarks.filter((id) => id !== landmarkId),
          districts: [],
          explore: Math.max(0, prev.explore - (lm?.grant ?? 0)),
        }
        // 重算各區是否仍達標
        for (const d of DISTRICTS) {
          const earned = next.landmarks.reduce((acc, id) => {
            const l = landmarks.find((x) => x.id === id)
            if (!l) return acc
            return l.unlocks.includes(d.id) ? acc + l.grant : acc
          }, 0)
          if (earned >= d.requiredExplore) next.districts.push(d.id)
        }
        saveUnlockedState(next)
        return next
      })
    },
    [landmarks],
  )

  const clearAllUnlocks = useCallback(() => {
    clearUnlockedState()
    setUnlocked(emptyUnlockedState())
  }, [])

  return {
    dataset,
    datasetError,
    checkIns,
    checkedInIds,
    globalProgress,
    regionProgress,
    landmarks,
    unlocked,
    unlockProgress: unlockProgressValue,
    districtRows: districtRowValues,
    loading,
    checkIn,
    undoCheckIn,
    clearAllCheckIns,
    replaceCheckIns,
    reloadDataset,
    unlock,
    undoUnlock,
    clearAllUnlocks,
  }
}

/** 供圖層使用的已啟用 POI 清單。 */
export function useEnabledPoints(dataset: PoiDataset | null) {
  return useMemo(() => (dataset ? enabledPoints(dataset) : []), [dataset])
}

export type { UnlockCandidate }
