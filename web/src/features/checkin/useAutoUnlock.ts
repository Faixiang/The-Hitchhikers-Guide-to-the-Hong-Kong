import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_UNLOCK_CONFIG,
  UnlockEngine,
  type UnlockCandidate,
} from '../../core/explore/UnlockEngine'
import type { GeoFix } from '../../core/geo/Geo'
import type { Landmark, UnlockedState } from '../../core/model/District'

/**
 * 自動解鎖偵測（v1.0）。
 *
 * 職責：把定位結果餵給 UnlockEngine，產出「當前應展示的解鎖提示卡」。
 *
 * 規則（計畫書 v1.0 §2.1、§2.3）：
 * - 距離 ≤ 地標半徑 且 精度 ≤ 門限 → AUTO 候選
 * - 距離 ≤ 半徑 但精度不足 → MANUAL 候選（WEAK_ACCURACY）
 * - 已解鎖的地標不再提議
 * - 同一地標冷卻 10 分鐘內不重複提議
 * - **不要求位移累積、不設停留時長門檻**
 *
 * 僅前景運作（定位追蹤本身在頁面隱藏時已停止）。
 */

export interface UseAutoUnlockOptions {
  /** 最新定位結果；null 表示尚未定位。 */
  fix: GeoFix | null
  /** 地標清單。 */
  landmarks: readonly Landmark[]
  /** 解鎖狀態（用於排除已解鎖的地標）。 */
  unlocked: UnlockedState
  /** 定位精度門限（米）。 */
  accuracyThresholdM: number
  /** 是否關閉自動偵測（僅手動模式）。 */
  manualModeOnly: boolean
  /** 是否啟用（未授權定位時為 false）。 */
  enabled: boolean
}

export interface UseAutoUnlockResult {
  /** 當前應展示的提示卡；無候選時為 null。 */
  candidate: UnlockCandidate | null
  /** 使用者略過（該地標進入冷卻）。 */
  dismiss: (candidate: UnlockCandidate) => void
}

/**
 * 自動解鎖偵測 hook。
 *
 * 只回傳「最近的一個」候選（依距離排序），避免同時彈多張卡。
 */
export function useAutoUnlock({
  fix,
  landmarks,
  unlocked,
  accuracyThresholdM,
  manualModeOnly,
  enabled,
}: UseAutoUnlockOptions): UseAutoUnlockResult {
  /** 使用者略過的地標 → 略過時間戳（冷卻用）。 */
  const [dismissedUntil, setDismissedUntil] = useState<Record<string, number>>({})

  const engine = useMemo(
    () => new UnlockEngine({ ...DEFAULT_UNLOCK_CONFIG, accuracyThresholdM }),
    [accuracyThresholdM],
  )

  /**
   * 冷卻對照表。
   *
   * 已解鎖的地標在 `candidates()` 中已被排除，不需額外記錄時間；
   * 此處只需略過記錄。
   */
  const lastSeen = useMemo(() => dismissedUntil, [dismissedUntil])

  const candidate = useMemo(() => {
    if (!enabled || manualModeOnly || !fix) return null
    if (landmarks.length === 0) return null
    return engine.candidates(fix, landmarks, unlocked, lastSeen)[0] ?? null
  }, [enabled, manualModeOnly, fix, landmarks, unlocked, engine, lastSeen])

  // 清理過期的略過記錄，避免無限增長
  useEffect(() => {
    if (!fix) return
    const cutoff = fix.timestampMs - DEFAULT_UNLOCK_CONFIG.cooldownMs
    setDismissedUntil((prev) => {
      const entries = Object.entries(prev).filter(([, t]) => t > cutoff)
      if (entries.length === Object.keys(prev).length) return prev
      return Object.fromEntries(entries)
    })
  }, [fix])

  const dismiss = useCallback((c: UnlockCandidate) => {
    setDismissedUntil((prev) => ({ ...prev, [c.landmark.id]: Date.now() }))
  }, [])

  return { candidate, dismiss }
}
