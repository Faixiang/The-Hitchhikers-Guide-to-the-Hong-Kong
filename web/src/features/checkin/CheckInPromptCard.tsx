import { categoryLabel, type PoiPoint } from '../../core/model/Model'
import type { CheckInCandidate } from '../../core/explore/Explore'
import { ManualReason } from '../../core/explore/Explore'
import { categoryColor } from '../map/poiLayer'

/**
 * 到達確認卡（S4）。
 *
 * 對齊 Android 版 CheckInUi.kt 的 CheckInPromptCard：
 * - AUTO 候選：定位可信 → 「打卡」一鍵確認
 * - MANUAL 候選：定位較弱 → 提示將記為「手動」
 *
 * 設計取捨（策劃書 §3.3）：不做靜默自動打卡。打卡是儀式感，
 * 確認動作本身就是產品體驗的一部分。
 */

export interface CheckInPromptCardProps {
  candidate: CheckInCandidate
  onConfirm: (candidate: CheckInCandidate) => void
  onDismiss: (candidate: CheckInCandidate) => void
}

export function CheckInPromptCard({
  candidate,
  onConfirm,
  onDismiss,
}: CheckInPromptCardProps) {
  const poi: PoiPoint = candidate.poi
  const isWeak =
    candidate.kind === 'manual' && candidate.reason === ManualReason.WEAK_ACCURACY

  return (
    <section className="checkin-card" role="dialog" aria-label="到達確認">
      <p className="checkin-card-eyebrow">到達了？</p>
      <h3 className="checkin-card-name">{poi.name}</h3>

      <p className="checkin-card-meta">
        <span
          className="checkin-card-dot"
          style={{ background: categoryColor(poi.category) }}
          aria-hidden="true"
        />
        <span>{categoryLabel(poi.category)}</span>
        <span className="checkin-card-sep">·</span>
        <span>{Math.round(candidate.distanceM)} m</span>
      </p>

      {poi.description && <p className="checkin-card-desc">{poi.description}</p>}

      {isWeak && (
        <p className="checkin-card-warn" role="status">
          定位較弱，打卡將記為「手動」。
        </p>
      )}

      <div className="checkin-card-actions">
        <button
          type="button"
          className="checkin-btn checkin-btn-ghost"
          onClick={() => onDismiss(candidate)}
        >
          略過
        </button>
        <button
          type="button"
          className="checkin-btn checkin-btn-primary"
          onClick={() => onConfirm(candidate)}
          autoFocus
        >
          打卡
        </button>
      </div>
    </section>
  )
}
