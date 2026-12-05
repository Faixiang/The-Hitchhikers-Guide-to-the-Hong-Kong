import { categoryLabel } from '../../core/model/Model'
import type { UnlockCandidate } from '../../core/explore/UnlockEngine'
import { ManualUnlockReason } from '../../core/explore/UnlockEngine'
import { t, type Lang } from '../../i18n'
import { categoryColor } from '../map/poiLayer'
import { findDistrict } from '../../core/data/districts'

/**
 * 解鎖提示卡（v1.0）。
 *
 * 對應計畫書 v1.0 §2.3 的第一層解鎖：
 * 定位落入地標範圍 → 提示使用者「發現了新地標」→ 確認後解鎖。
 *
 * 與 v0.2 CheckInPromptCard 的差異：
 * - 對象是「地標」而非「POI」
 * - 顯示解鎖後會授予多少探索度、能解鎖哪個地區
 * - 確認後會連帶可能解鎖地區（由上層處理提示）
 */

export interface UnlockPromptCardProps {
  candidate: UnlockCandidate
  onConfirm: (candidate: UnlockCandidate) => void
  onDismiss: (candidate: UnlockCandidate) => void
  lang?: Lang
}

export function UnlockPromptCard({
  candidate,
  onConfirm,
  onDismiss,
  lang = 'zh-Hant',
}: UnlockPromptCardProps) {
  const lm = candidate.landmark
  const isWeak =
    candidate.kind === 'manual' && candidate.reason === ManualUnlockReason.WEAK_ACCURACY

  /** 可解鎖的地區名稱。 */
  const districtNames = lm.unlocks
    .map((code) => findDistrict(code)?.name)
    .filter((n): n is string => typeof n === 'string')

  return (
    <section className="checkin-card" role="dialog" aria-label={t('unlock.dialogLabel', lang)}>
      <p className="checkin-card-eyebrow">{t('unlock.discovered', lang)}</p>
      <h3 className="checkin-card-name">{lm.name}</h3>

      <p className="checkin-card-meta">
        <span
          className="checkin-card-dot"
          style={{ background: categoryColor(lm.category) }}
          aria-hidden="true"
        />
        <span>{categoryLabel(lm.category)}</span>
        <span className="checkin-card-sep">·</span>
        <span>{Math.round(candidate.distanceM)} m</span>
      </p>

      {lm.description && <p className="checkin-card-desc">{lm.description}</p>}

      <p className="checkin-card-grant">
        {t('unlock.grant', lang, { amount: lm.grant })}
        {districtNames.length > 0 && (
          <span className="checkin-card-sep">·</span>
        )}
        {districtNames.length > 0 && t('unlock.districts', lang, { names: districtNames.join('、') })}
      </p>

      {isWeak && (
        <p className="checkin-card-warn" role="status">
          {t('checkin.weakAccuracy', lang)}
        </p>
      )}

      <div className="checkin-card-actions">
        <button
          type="button"
          className="checkin-btn checkin-btn-ghost"
          onClick={() => onDismiss(candidate)}
        >
          {t('checkin.skip', lang)}
        </button>
        <button
          type="button"
          className="checkin-btn checkin-btn-primary"
          onClick={() => onConfirm(candidate)}
          autoFocus
        >
          {t('unlock.confirm', lang)}
        </button>
      </div>
    </section>
  )
}
