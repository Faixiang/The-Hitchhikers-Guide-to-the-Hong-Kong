import { t, type Lang } from '../../i18n'
import type { ExplorationProgress, ExplorationRow } from '../../core/explore/Exploration'

const RING_SIZE = 180
const RING_STROKE_RATIO = 0.09

function UnlockRing({ progress, caption }: { progress: ExplorationProgress; caption: string }) {
  const ratio = progress.ratio
  const radius = RING_SIZE / 2
  const stroke = RING_SIZE * RING_STROKE_RATIO
  const r = radius - stroke / 2
  const circumference = 2 * Math.PI * r
  // 環從 12 點鐘方向順時針增長（rotate -90deg）
  const dashOffset = circumference * (1 - ratio)

  return (
    <div className="explore-ring" role="img" aria-label={`${caption} ${progress.percentLabel}`}>
      <svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
        <circle
          cx={radius}
          cy={radius}
          r={r}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={stroke}
        />
        {ratio > 0 && (
          <circle
            cx={radius}
            cy={radius}
            r={r}
            fill="none"
            /* 顏色由 CSS 變數控制（--accent-lit），跟隨主題 */
            stroke="var(--accent-lit)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${radius} ${radius})`}
            className="explore-ring-arc"
          />
        )}
      </svg>
      <div className="explore-ring-center">
        <span className="explore-ring-percent">{progress.percentLabel}</span>
        <span className="explore-ring-caption">{caption}</span>
        <span className="explore-ring-count">{progress.done} / {progress.total}</span>
      </div>
    </div>
  )
}

interface UnlockPanelProps {
  progress: ExplorationProgress
  districts: ExplorationRow[]
  /** 點擊地區列時回呼（進入地區頁）。 */
  onSelectDistrict?: (districtId: string) => void
  /** 點擊「十八區總覽」時回呼。 */
  onShowOverview?: () => void
  /** 點擊「景觀分類」時回呼。 */
  onShowLandscape?: () => void
  onClose?: () => void
  lang?: Lang
}

export function UnlockPanel({
  progress,
  districts,
  onSelectDistrict,
  onShowOverview,
  onShowLandscape,
  onClose,
  lang = 'zh-Hant',
}: UnlockPanelProps) {
  return (
    <section className="progress-panel" aria-label={t('progress.title', lang)}>
      <header className="progress-panel-head">
        <h2>{t('progress.title', lang)}</h2>
        {onClose && (
          <button
            type="button"
            className="panel-close"
            onClick={onClose}
            aria-label={t('common.close', lang)}
          >
            ✕
          </button>
        )}
      </header>

      <UnlockRing progress={progress} caption={t('np.pilot', lang)} />
      <p className="pilot-note">{t('np.rule', lang)}</p>
      <hr className="progress-divider" />
      <div className="region-list">
        {districts.map(({ district, percentLabel, ratio, total, done, stationPoints }) => (
          <button key={district.id} className="pilot-row" type="button" onClick={() => onSelectDistrict?.(district.id)}>
            <span className="region-row-head">
              <strong>{lang === 'en' ? district.nameEn : district.name}</strong>
              <span>{total ? `${done}/${total} · ${percentLabel}` : '—'}</span>
            </span>
            {total > 0 && <span className="region-bar">
              <span className="region-bar-fill" style={{ width: `${ratio * 100}%` }} />
            </span>}
            {stationPoints > 0 && <small>{t('np.points', lang, { count: stationPoints })}</small>}
          </button>
        ))}
      </div>
      <div className="progress-panel-links">
        {onShowLandscape && (
          <button
            type="button"
            className="progress-overview-link"
            onClick={onShowLandscape}
          >
            {t('landscape.title', lang)} →
          </button>
        )}
        {onShowOverview && (
          <button
            type="button"
            className="progress-overview-link"
            onClick={onShowOverview}
          >
            {t('district.overview', lang)} →
          </button>
        )}
      </div>

      <p className="progress-footnote">{t('np.test', lang)}</p>
    </section>
  )
}
