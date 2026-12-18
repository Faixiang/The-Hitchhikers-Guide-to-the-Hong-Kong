import { t, type Lang } from '../../i18n'
import { communityBuildings } from '../../core/data/communityBuildings'
import { findDistrict } from '../../core/data/districts'
import type { Landmark } from '../../core/model/District'
import type { Exploration } from '../../core/explore/Exploration'
import { LandmarkImageView } from './LandmarkImageView'

interface LandmarkCardProps {
  landmark: Landmark
  eligible: boolean
  state?: Exploration
  hidden: boolean
  onHide: () => void
  onMark: () => void
  onRevisit: () => void
  percent?: string
  distanceM: number | null
  tracking: boolean
  weak: boolean
  onClose: () => void
  lang: Lang
}

/** 手動標記、批次與前景定位各列來源，只有定位可產生驗證紀錄。 */
export function LandmarkCard({ landmark, eligible, state, hidden, onHide, onMark, onRevisit,
  percent, distanceM, tracking, weak, onClose, lang }: LandmarkCardProps) {
  const district = findDistrict(landmark.district)
  const building = communityBuildings.find(b => b.id === landmark.id)
  const visits = state?.arrivals.filter(a => a.kind === 'attraction' && a.targetId === landmark.id) ?? []
  const manual = state?.manual?.filter(m => m.targetId === landmark.id) ?? []
  const batches = state?.batches?.filter(b => !b.revokedAt && b.kind === (eligible ? 'attractions' : 'landmarks')
    && b.targets.includes(landmark.id)) ?? []
  const visited = eligible && !!(visits.length || manual.length || batches.length)
  return (
    <article className="poi-card landmark-card">
      <header className="poi-card-head">
        <div>
          <h3 className="poi-card-name">{landmark.name}</h3>
          <p className="poi-card-meta">
            {lang === 'en' ? district?.nameEn : district?.name} · {t(`category.${landmark.category}`, lang)}
            {distanceM !== null && !weak && ` · ${Math.round(distanceM)} m`}
          </p>
        </div>
        <button type="button" className="panel-close" onClick={onClose}
          aria-label={t('common.close', lang)}>✕</button>
      </header>
      <LandmarkImageView landmarkId={landmark.id} name={landmark.name} lang={lang} />
      {landmark.description && <p className="poi-card-desc">{landmark.description}</p>}
      {building && (
        <>
          <p className="pilot-note">{t('local.test', lang)}</p>
          <div className="building-links">
            <a href={building.source} target="_blank" rel="noopener noreferrer">{t('local.source', lang)} ↗</a>
            <a href={`https://www.youtube.com/watch?v=${building.videoId}`} target="_blank" rel="noopener noreferrer">
              {t('local.video', lang)} ↗
            </a>
          </div>
        </>
      )}
      {visited ? (
        <p className="landmark-card-state" role="status">
          ✓ {t('np.visited', lang, { name: landmark.name })}
          <br />{lang === 'en' ? district?.nameEn : district?.name} · {percent}
          {visits.map(v => <span className="visit-source" key={String(v.imported)}>
            {t(v.imported ? 'np.imported' : 'np.verified', lang)} · {new Date(v.visitedAt).toLocaleString(lang)}
          </span>)}
          {manual.map(m => <span className="visit-source" key={String(m.imported)}>
            {m.imported && t('manage.import', lang) + ' · '}{t('manage.manual', lang)} · {new Date(m.visitedAt).toLocaleString(lang)}
          </span>)}
        </p>
      ) : (
        <p className="landmark-card-state">{t(!eligible ? 'np.guide' : weak ? 'np.weak'
          : tracking ? 'np.notYet' : 'np.browse', lang)}</p>
      )}
      {batches.length > 0 && <p className="pilot-note">
        {batches.some(b => b.imported) && t('manage.import', lang) + ' · '}
        {t('manage.batch', lang)} · {batches.length}
      </p>}
      <div className="visit-actions">
        <button type="button" onClick={onHide}>{t(hidden ? 'manage.restore' : 'manage.hide', lang)}</button>
        {eligible && !manual.some(m => !m.imported) && !visits.some(v => !v.imported) &&
          <button type="button" onClick={onMark}>{t('manage.mark', lang)}</button>}
        {visited && <button type="button" onClick={onRevisit}>{t('manage.again', lang)}</button>}
      </div>
      {eligible && <p className="pilot-note">{t('np.test', lang)}</p>}
    </article>
  )
}
