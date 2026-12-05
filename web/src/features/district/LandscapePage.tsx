import { useMemo } from 'react'
import { t, type Lang } from '../../i18n'
import { categoryLabel } from '../../core/model/Model'
import { landscapeLabel, type LandscapeType, type Landmark } from '../../core/model/District'
import { findDistrict } from '../../core/data/districts'

/**
 * 景觀分類頁（v1.0 旅遊化 §6.2）。
 *
 * 旅遊網站的標準結構之一：按類型瀏覽。
 * 本專案的類型是二元 —— **市區景觀 / 自然景觀**，
 * 回答使用者最直接的問題：「我想看哪一種香港？」
 *
 * 與地區頁的關係：
 * - 地區頁是橫向的（這個地方有什麼）
 * - 分類頁是縱向的（這一類的東西都在哪）
 *
 * 未解鎖的地標同樣隱藏名稱 —— 分類頁不解釋機制，只呈現內容。
 */

export interface LandscapePageProps {
  /** 地標清單。 */
  landmarks: readonly Landmark[]
  /** 已解鎖的地標 id 集合。 */
  unlockedIds: ReadonlySet<string>
  /** 目前選取的類型。 */
  selected: LandscapeType
  /** 切換類型。 */
  onSelectType: (type: LandscapeType) => void
  /** 點擊地標時回呼。 */
  onSelectLandmark: (landmark: Landmark) => void
  onClose?: () => void
  lang?: Lang
}

export function LandscapePage({
  landmarks,
  unlockedIds,
  selected,
  onSelectType,
  onSelectLandmark,
  onClose,
  lang = 'zh-Hant',
}: LandscapePageProps) {
  const grouped = useMemo(() => {
    const map: Record<LandscapeType, Landmark[]> = { urban: [], nature: [] }
    for (const lm of landmarks) map[lm.landscape].push(lm)
    // 各類內按名稱排序
    map.urban.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))
    map.nature.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))
    return map
  }, [landmarks])

  const list = grouped[selected]
  const unlockedCount = list.filter((l) => unlockedIds.has(l.id)).length

  return (
    <section className="landscape-page" aria-label={t('landscape.title', lang)}>
      <header className="progress-panel-head">
        <h2>{t('landscape.title', lang)}</h2>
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

      <div className="landscape-tabs" role="tablist" aria-label={t('landscape.title', lang)}>
        {(['urban', 'nature'] as const).map((type) => {
          const count = grouped[type].length
          const unlocked = grouped[type].filter((l) => unlockedIds.has(l.id)).length
          return (
            <button
              key={type}
              type="button"
              role="tab"
              aria-selected={selected === type}
              className={
                selected === type
                  ? `landscape-tab is-active landscape-tab-${type}`
                  : `landscape-tab landscape-tab-${type}`
              }
              onClick={() => onSelectType(type)}
            >
              <span className="landscape-tab-label">{landscapeLabel(type)}</span>
              <span className="landscape-tab-count">
                {unlocked}/{count}
              </span>
            </button>
          )
        })}
      </div>

      <p className="landscape-page-hint">{t(`landscape.${selected}`, lang)}</p>

      <ul className="district-landmark-list">
        {list.map((lm) => {
          const unlocked = unlockedIds.has(lm.id)
          const district = findDistrict(lm.district)
          return (
            <li key={lm.id}>
              <button
                type="button"
                className={unlocked ? 'district-landmark is-unlocked' : 'district-landmark'}
                onClick={() => onSelectLandmark(lm)}
              >
                <span className="district-landmark-body">
                  <span className="district-landmark-name">
                    {unlocked ? lm.name : t('district.hidden', lang)}
                  </span>
                  <span className="district-landmark-meta">
                    {categoryLabel(lm.category)}
                    {district && ` · ${district.name}`}
                    {unlocked && lm.description && (
                      <span className="district-landmark-desc">{lm.description}</span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
        {list.length === 0 && (
          <li className="district-landmark-empty">{t('district.empty', lang)}</li>
        )}
      </ul>

      <p className="landscape-page-footnote">
        {t('landscape.count', lang, {
          unlocked: String(unlockedCount),
          total: String(list.length),
        })}
      </p>
    </section>
  )
}
