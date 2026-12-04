import { t, type Lang } from '../../i18n'
import type { ExploreProgress } from '../../core/model/Model'

/**
 * 探索度面板（S2）。
 *
 * 視覺與 Android 版 core/ui/Components.kt 對齊：
 * - ExploreRing：圓環 + 百分比 + 「你的香港」+ visited/total
 * - RegionProgressRow：區域名 + 進度條 + 百分比 + 計數
 *
 * ratio 為 null（該範圍無 POI）時顯示「—」並畫空環，不顯示 0%。
 */

const RING_SIZE = 180
const RING_STROKE_RATIO = 0.09

export interface ExploreRingProps {
  progress: ExploreProgress
  /** 圓環下方的說明文字。 */
  caption?: string
}

/** 全局探索度圓環。 */
export function ExploreRing({ progress, caption = '你的香港' }: ExploreRingProps) {  const ratio = progress.ratio ?? 0
  const radius = RING_SIZE / 2
  const stroke = RING_SIZE * RING_STROKE_RATIO
  const r = radius - stroke / 2
  const circumference = 2 * Math.PI * r
  // 環從 12 點鐘方向順時針增長（rotate -90deg）
  const dashOffset = circumference * (1 - ratio)

  return (
    <div className="explore-ring" role="img" aria-label={`探索度 ${progress.percentLabel}`}>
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
        {progress.total > 0 && (
          <span className="explore-ring-count">
            {progress.visited} / {progress.total}
          </span>
        )}
      </div>
    </div>
  )
}

export interface RegionProgressRowProps {
  regionName: string
  progress: ExploreProgress
}

/** 單個區域的進度列。 */
export function RegionProgressRow({ regionName, progress }: RegionProgressRowProps) {
  const pct = progress.ratio === null ? 0 : progress.ratio * 100
  return (
    <div className="region-row">
      <div className="region-row-head">
        <span className="region-row-name">{regionName}</span>
        <span className="region-row-value">
          {progress.ratio === null
            ? '—'
            : `${progress.percentLabel}  ${progress.visited}/${progress.total}`}
        </span>
      </div>
      <div className="region-bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={`${regionName} ${progress.percentLabel}`}>
        <div className="region-bar-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export interface ProgressPanelProps {
  global: ExploreProgress
  /** (區域名, 進度) 清單，順序由呼叫端依 region.order 排好。 */
  regions: Array<{ name: string; progress: ExploreProgress }>
  onClose?: () => void
  lang?: Lang
}

/** 探索度面板：圓環 + 區域列表 + 口徑說明。 */
export function ProgressPanel({ global, regions, onClose, lang = 'zh-Hant' }: ProgressPanelProps) {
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

      <ExploreRing progress={global} caption={t('progress.caption', lang)} />

      <hr className="progress-divider" />

      <div className="region-list">
        {regions.map(({ name, progress }) => (
          <RegionProgressRow key={name} regionName={name} progress={progress} />
        ))}
        {regions.length === 0 && (
          <p className="progress-empty">{t('progress.empty', lang)}</p>
        )}
      </div>

      <p className="progress-footnote">{t('progress.footnote', lang)}</p>
    </section>
  )
}
