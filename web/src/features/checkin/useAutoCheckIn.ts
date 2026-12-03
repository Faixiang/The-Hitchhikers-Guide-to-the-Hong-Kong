import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckInEngine,
  DEFAULT_CHECK_IN_CONFIG,
  type CheckInCandidate,
} from '../../core/explore/Explore'
import type { GeoFix } from '../../core/geo/Geo'
import type { CheckIn, PoiPoint } from '../../core/model/Model'

/**
 * 自動到達偵測（S4）。
 *
 * 職責：把定位結果餵給 CheckInEngine，產出「當前應展示的確認卡」。
 *
 * 規則（策劃書 §3.4）：
 * - 距離 ≤ POI 半徑 且 精度 ≤ 門限 → AUTO 候選
 * - 距離 ≤ 半徑 但精度不足 → MANUAL 候選（WEAK_ACCURACY）
 * - 同一 POI 冷卻 10 分鐘內不重複提議
 * - 使用者「略過」的 POI 冷卻期內不再提議
 *
 * 僅前景運作（定位追蹤本身在頁面隱藏時已停止）。
 */

export interface UseAutoCheckInOptions {
  /** 最新定位結果；null 表示尚未定位。 */
  fix: GeoFix | null
  /** 已啟用的 POI 清單。 */
  points: readonly PoiPoint[]
  /** 打卡記錄（用於冷卻判定）。 */
  checkIns: readonly CheckIn[]
  /** 定位精度門限（米）。 */
  accuracyThresholdM: number
  /** 是否關閉自動偵測（僅手動模式）。 */
  manualModeOnly: boolean
  /** 是否啟用（未授權定位時為 false）。 */
  enabled: boolean
}

export interface UseAutoCheckInResult {
  /** 當前應展示的確認卡；無候選時為 null。 */
  candidate: CheckInCandidate | null
  /** 使用者確認打卡。 */
  confirm: (candidate: CheckInCandidate) => CheckInCandidate['poi'] | null
  /** 使用者略過（該 POI 進入冷卻）。 */
  dismiss: (candidate: CheckInCandidate) => void
}

/**
 * 自動到達偵測 hook。
 *
 * 只回傳「最近的一個」候選（依距離排序），避免同時彈多張卡。
 */
export function useAutoCheckIn({
  fix,
  points,
  checkIns,
  accuracyThresholdM,
  manualModeOnly,
  enabled,
}: UseAutoCheckInOptions): UseAutoCheckInResult {
  /** 使用者略過的 POI → 略過時間戳（冷卻用）。 */
  const [dismissedUntil, setDismissedUntil] = useState<Record<string, number>>({})

  const engine = useMemo(
    () => new CheckInEngine({ ...DEFAULT_CHECK_IN_CONFIG, accuracyThresholdM }),
    [accuracyThresholdM],
  )

  /** 打卡記錄的 lastSeenAt 對照表 + 略過記錄合併。 */
  const lastSeen = useMemo(() => {
    const map: Record<string, number> = {}
    for (const c of checkIns) {
      map[c.poiId] = c.lastSeenAt
    }
    return { ...map, ...dismissedUntil }
  }, [checkIns, dismissedUntil])

  const candidate = useMemo(() => {
    if (!enabled || manualModeOnly || !fix) return null
    if (points.length === 0) return null
    return engine.candidates(fix, points, lastSeen)[0] ?? null
  }, [enabled, manualModeOnly, fix, points, engine, lastSeen])

  // 清理過期的略過記錄，避免無限增長
  useEffect(() => {
    if (!fix) return
    const cutoff = fix.timestampMs - DEFAULT_CHECK_IN_CONFIG.cooldownMs
    setDismissedUntil((prev) => {
      const entries = Object.entries(prev).filter(([, t]) => t > cutoff)
      if (entries.length === Object.keys(prev).length) return prev
      return Object.fromEntries(entries)
    })
  }, [fix])

  const confirm = useCallback(
    (c: CheckInCandidate) => {
      if (!fix) return null
      return c.poi
    },
    [fix],
  )

  const dismiss = useCallback((c: CheckInCandidate) => {
    setDismissedUntil((prev) => ({ ...prev, [c.poi.id]: Date.now() }))
  }, [])

  return { candidate, confirm, dismiss }
}

/** 供 UI 顯示用的定位精度描述。 */
export function accuracyLabel(accuracyM: number): string {
  if (accuracyM >= 9999) return '定位精度未知'
  if (accuracyM <= 20) return '定位精準'
  if (accuracyM <= 150) return '定位可用'
  return '定位較弱'
}

/** 判斷定位是否足以支援自動打卡。 */
export function isAccuracySufficient(accuracyM: number, thresholdM: number): boolean {
  return accuracyM <= thresholdM
}

/** 供測試與除錯用：回傳完整候選清單（不只第一個）。 */
export function debugCandidates(
  fix: GeoFix | null,
  points: readonly PoiPoint[],
  lastSeen: Readonly<Record<string, number>>,
  accuracyThresholdM: number,
): CheckInCandidate[] {
  if (!fix) return []
  const engine = new CheckInEngine({ ...DEFAULT_CHECK_IN_CONFIG, accuracyThresholdM })
  return engine.candidates(fix, points, lastSeen)
}

/** 避免重複渲染的穩定參考（供 deps 使用）。 */
export function useStablePoints(points: readonly PoiPoint[]): readonly PoiPoint[] {
  const ref = useRef(points)
  if (ref.current !== points) {
    // 內容相同時保持舊參考，避免 useMemo 失效
    const same =
      ref.current.length === points.length &&
      ref.current.every((p, i) => p.id === points[i]?.id)
    if (!same) ref.current = points
  }
  return ref.current
}
