import { t, type Lang } from '../../i18n'
import { findDistrict } from '../../core/data/districts'
import type { DistrictInfo } from '../../core/data/districtInfo'
import type { ExplorationRow } from '../../core/explore/Exploration'

/**
 * 十八區總覽（v1.0 旅遊化 §2）。
 *
 * 旅遊網站的標準入口：列出十八區，各自的介紹與解鎖進度。
 * 點擊某區 → 進入該區的地區頁。
 */

export interface DistrictOverviewProps {
  /** 行政區及指定景點到訪比例。 */
  rows: readonly ExplorationRow[]
  /** 地區旅遊資訊（id → 資訊）。 */
  infos: Map<string, DistrictInfo>
  /** 點擊某區時回呼。 */
  onSelectDistrict: (districtId: string) => void
  onClose?: () => void
  lang?: Lang
}

export function DistrictOverview({
  rows,
  infos,
  onSelectDistrict,
  onClose,
  lang = 'zh-Hant',
}: DistrictOverviewProps) {
  const unlockedCount = rows.filter(r => r.done > 0).length

  return (
    <section className="district-overview" aria-label={t('district.overview', lang)}>
      <header className="progress-panel-head">
        <h2>{t('district.overview', lang)}</h2>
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

      <p className="district-overview-summary">
        {t('np.summary', lang, {
          unlocked: String(unlockedCount),
          total: String(rows.length),
        })}
      </p>

      <ul className="district-grid">
        {rows.map((row) => {
          const info = infos.get(row.district.id)
          const unlocked = row.total > 0 && row.done === row.total
          const pct = Math.round(row.ratio * 100)
          return (
            <li key={row.district.id}>
              <button
                type="button"
                className={unlocked ? 'district-card is-unlocked' : 'district-card'}
                onClick={() => onSelectDistrict(row.district.id)}
              >
                <span className="district-card-head">
                  <span className="district-card-code">{row.district.id}</span>
                  <span className="district-card-name">{row.district.name}</span>
                  {unlocked && (
                    <span className="district-card-check" aria-label={row.percentLabel}>
                      ✓
                    </span>
                  )}
                </span>

                {info && <span className="district-card-summary">{info.summary}</span>}

                <span className="district-card-progress">
                  <span className="region-bar">
                    <span
                      className="region-bar-fill"
                      style={{ width: `${pct}%` }}
                    />
                  </span>
                  <span className="district-card-value">
                    {row.percentLabel}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * 取得某區的名稱（優先用旅遊資訊，其次用定義表）。
 */
export function districtName(id: string, infos: Map<string, DistrictInfo>): string {
  return infos.get(id)?.name ?? findDistrict(id)?.name ?? '—'
}
