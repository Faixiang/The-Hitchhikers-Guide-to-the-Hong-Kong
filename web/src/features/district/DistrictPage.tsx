import { t, type Lang } from '../../i18n'
import { categoryLabel } from '../../core/model/Model'
import { categoryColor } from '../map/poiLayer'
import type { ExplorationRow } from '../../core/explore/Exploration'
import type { Landmark } from '../../core/model/District'
import type { DistrictInfo } from '../../core/data/districtInfo'

/** 行政區匯總指定景點；旅遊清單仍可自由瀏覽，未納入試點的地標不計分。 */
export interface DistrictPageProps {
  info: DistrictInfo
  landmarks: readonly Landmark[]
  /** 已解鎖的地標 id 集合。 */
  unlockedIds: ReadonlySet<string>
  /** 探索度與到站分。 */
  row: ExplorationRow
  /** 點擊地標時回呼。 */
  onSelectLandmark: (landmark: Landmark) => void
  onClose?: () => void
  lang?: Lang
}

export function DistrictPage({
  info,
  landmarks,
  unlockedIds,
  row,
  onSelectLandmark,
  onClose,
  lang = 'zh-Hant',
}: DistrictPageProps) {
  const { ratio, done: earned, total: required } = row
  const pct = Math.round(ratio * 100)

  return (
    <section className="district-page" aria-label={info.name}>
      <header className="district-page-head">
        <div>
          <p className="district-page-code">{info.id}</p>
          <h2 className="district-page-name">{info.name}</h2>
          {lang !== 'en' && info.nameEn && (
            <p className="district-page-en">{info.nameEn}</p>
          )}
        </div>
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

      <p className="district-page-summary">{info.summary}</p>

      {info.tags.length > 0 && (
        <ul className="district-page-tags" aria-label={t('district.tags', lang)}>
          {info.tags.map((tag) => (
            <li key={tag} className="district-tag">
              {tag}
            </li>
          ))}
        </ul>
      )}

      <div className="district-page-progress">
        <div className="district-page-progress-head">
          <span>{t('progress.title', lang)}</span>
          <span>
            {required ? `${earned}/${required} · ${row.percentLabel}` : '—'}
          </span>
        </div>
        <div
          className="region-bar"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${info.name} ${earned}/${required}`}
        >
          <div className="region-bar-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {row.stationPoints > 0 && <p className="pilot-note">{t('np.points', lang, { count: row.stationPoints })}</p>}
      <h3 className="district-page-subhead">
        {t('district.landmarks', lang)}
        <span className="district-page-count">
          {landmarks.length}
        </span>
      </h3>

      <ul className="district-landmark-list">
        {landmarks.map((lm) => {
          const unlocked = unlockedIds.has(lm.id)
          return (
            <li key={lm.id}>
              <button
                type="button"
                className={unlocked ? 'district-landmark is-unlocked' : 'district-landmark'}
                onClick={() => onSelectLandmark(lm)}
              >
                <span
                  className="district-landmark-dot"
                  style={{ background: categoryColor(lm.category) }}
                  aria-hidden="true"
                />
                <span className="district-landmark-body">
                  <span className="district-landmark-name">
                    {unlocked && '✓ '}{lm.name}
                  </span>
                  <span className="district-landmark-meta">
                    {categoryLabel(lm.category)}
                    {lm.description && (
                      <span className="district-landmark-desc">{lm.description}</span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
        {landmarks.length === 0 && (
          <li className="district-landmark-empty">{t('district.empty', lang)}</li>
        )}
      </ul>
    </section>
  )
}
