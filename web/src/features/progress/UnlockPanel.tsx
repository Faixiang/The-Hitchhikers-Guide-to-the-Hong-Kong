import { t, type Lang } from '../../i18n'
import type { UnlockProgress } from '../../core/explore/UnlockProgress'
import type { DistrictRow } from '../../core/explore/UnlockProgress'

/**
 * 解鎖進度面板（v1.0）。
 *
 * v0.2 是「探索度圓環 + 四個大區進度列」；
 * v1.0 改為「地區解鎖圓環 + 十八區進度列」：
 * - 圓環顯示**已解鎖地區數**（不再是已打卡 POI 比例）
 * - 圓環內顯示探索度點數
 * - 每列顯示：區名、已授予探索度 / 門檻、地標收集數、進度條
 * - 已解鎖的地區以高亮標示
 */

const RING_SIZE = 180
const RING_STROKE_RATIO = 0.09

export interface UnlockRingProps {
  progress: UnlockProgress
  /** 圓環下方的說明文字。 */
  caption?: string
}

/** 地區解鎖圓環。 */
export function UnlockRing({ progress, caption = '你的香港' }: UnlockRingProps) {
  const ratio = progress.districtRatio ?? 0
  const radius = RING_SIZE / 2
  const stroke = RING_SIZE * RING_STROKE_RATIO
  const r = radius - stroke / 2
  const circumference = 2 * Math.PI * r
  // 環從 12 點鐘方向順時針增長（rotate -90deg）
  const dashOffset = circumference * (1 - ratio)

  return (
    <div className="explore-ring" role="img" aria-label={`解鎖進度 ${progress.percentLabel}`}>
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
        {progress.totalDistricts > 0 && (
          <span className="explore-ring-count">
            {progress.unlockedDistricts} / {progress.totalDistricts}
          </span>
        )}
      </div>
    </div>
  )
}

export interface DistrictRowProps {
  row: DistrictRow
  /** 點擊時回呼（供進入地區頁）。 */
  onSelect?: (districtId: string) => void
}

/** 單一地區的進度列。 */
export function DistrictRowView({ row, onSelect }: DistrictRowProps) {
  const pct = row.ratio * 100
  const { district, earned, required, unlocked, landmarkCount, unlockedLandmarkCount } = row
  return (
    <div className={`region-row${unlocked ? ' region-row-unlocked' : ''}`}>
      <div className="region-row-head">
        <span className="region-row-name">{district.name}</span>
        <span className="region-row-value">
          {unlocked ? '✓ ' : ''}
          {earned}/{required}
        </span>
      </div>
      <div
        className="region-bar"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${district.name} ${earned}/${required}`}
      >
        <div className="region-bar-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="region-row-meta">
        {unlockedLandmarkCount}/{landmarkCount}
      </div>
      {onSelect && (
        <button
          type="button"
          className="region-row-link"
          onClick={() => onSelect(district.id)}
        >
          {district.name}
        </button>
      )}
    </div>
  )
}

export interface UnlockPanelProps {
  progress: UnlockProgress
  /** 十八區進度列，依區碼排序。 */
  districts: DistrictRow[]
  /** 點擊地區列時回呼（進入地區頁）。 */
  onSelectDistrict?: (districtId: string) => void
  /** 點擊「十八區總覽」時回呼。 */
  onShowOverview?: () => void
  /** 點擊「景觀分類」時回呼。 */
  onShowLandscape?: () => void
  onClose?: () => void
  lang?: Lang
}

/** 解鎖進度面板：圓環 + 十八區列表 + 口徑說明。 */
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

      <UnlockRing progress={progress} caption={t('progress.caption', lang)} />

      <div className="unlock-summary">
        <span>
          {t('progress.landmarks', lang)}：{progress.unlockedLandmarks}/{progress.totalLandmarks}
        </span>
        <span>
          {t('progress.explore', lang)}：{progress.explore}
        </span>
      </div>

      <hr className="progress-divider" />

      <div className="region-list">
        {districts.map((row) => (
          <DistrictRowView
            key={row.district.id}
            row={row}
            onSelect={onSelectDistrict}
          />
        ))}
        {districts.length === 0 && (
          <p className="progress-empty">{t('progress.empty', lang)}</p>
        )}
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

      <p className="progress-footnote">{t('progress.footnote', lang)}</p>
    </section>
  )
}
