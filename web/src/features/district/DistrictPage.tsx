import { t, type Lang } from '../../i18n'
import { categoryLabel } from '../../core/model/Model'
import { categoryColor } from '../map/poiLayer'
import type { Landmark } from '../../core/model/District'
import type { DistrictInfo } from '../../core/data/districtInfo'

/**
 * 地區頁（v1.0 旅遊化 §2）。
 *
 * 旅遊網站的標準結構：每個地區一頁，說明這區是什麼、
 * 列出這區的地標、顯示解鎖進度。
 *
 * 設計原則：
 * - 地區介紹常駐（讓人先了解地方，再看解鎖狀態）
 * - 未解鎖區的地標仍列出，但**名稱隱藏**（只顯示「未探索」與分類）——
 *   這是「解鎖」與「瀏覽」的調和方式：看得到有東西，但要看內容得先解鎖
 * - 已解鎖地區才顯示填色與進度條
 */

export interface DistrictPageProps {
  info: DistrictInfo
  landmarks: readonly Landmark[]
  /** 已解鎖的地標 id 集合。 */
  unlockedIds: ReadonlySet<string>
  /** 該區的探索度與門檻。 */
  earned: number
  required: number
  /** 該區是否已解鎖。 */
  districtUnlocked: boolean
  /** 點擊地標時回呼。 */
  onSelectLandmark: (landmark: Landmark) => void
  onClose?: () => void
  lang?: Lang
}

export function DistrictPage({
  info,
  landmarks,
  unlockedIds,
  earned,
  required,
  districtUnlocked,
  onSelectLandmark,
  onClose,
  lang = 'zh-Hant',
}: DistrictPageProps) {
  const ratio = required > 0 ? Math.min(1, earned / required) : 1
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
          <span>{t('district.progress', lang)}</span>
          <span className={districtUnlocked ? 'is-unlocked' : ''}>
            {districtUnlocked ? `✓ ${t('district.unlocked', lang)}` : `${earned}/${required}`}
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

      <h3 className="district-page-subhead">
        {t('district.landmarks', lang)}
        <span className="district-page-count">
          {landmarks.filter((l) => unlockedIds.has(l.id)).length}/{landmarks.length}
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
                aria-disabled={!unlocked}
              >
                <span
                  className="district-landmark-dot"
                  style={{ background: categoryColor(lm.category) }}
                  aria-hidden="true"
                />
                <span className="district-landmark-body">
                  <span className="district-landmark-name">
                    {unlocked ? lm.name : t('district.hidden', lang)}
                  </span>
                  <span className="district-landmark-meta">
                    {categoryLabel(lm.category)}
                    {unlocked && lm.description && (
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
