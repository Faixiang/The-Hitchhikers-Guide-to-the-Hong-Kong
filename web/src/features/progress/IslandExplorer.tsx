import { communityBuildings } from '../../core/data/communityBuildings'
import { explorationAreas, islandPilot } from '../../core/data/islandPilot'
import type { Exploration, ExplorationProgress, Area } from '../../core/explore/Exploration'
import { t, type Lang } from '../../i18n'

interface Props {
  lang: Lang
  areaId: string | null
  progress: ExplorationProgress
  state?: Exploration
  onClose: () => void
  onSelect: (area: Area | null) => void
  onMap: (area: Area) => void
  onSpot: (id: string) => void
}

const districts = ['A', 'B', 'C', 'D'] as const

/** 片區預覽不寫入揭示或到訪紀錄。沒有綁定車站的片區同樣可探索。 */
export function IslandExplorer({ lang, areaId, progress, state, onClose, onSelect, onMap, onSpot }: Props) {
  const area = explorationAreas.find(a => a.id === areaId)
  const station = area && islandPilot.stations.find(s => s.reveals.includes(area.id))
  const visit = station && state?.arrivals.find(a => a.kind === 'station' && a.targetId === station.id)
  const spots = islandPilot.attractions.filter(a => a.areaId === areaId)
  const count = (id: string) => {
    const list = islandPilot.attractions.filter(a => a.areaId === id)
    return `${list.filter(a => progress.visited.has(a.id)).length}/${list.length}`
  }
  const northPointHistory = islandPilot.attractions.some(a =>
    a.areaId === 'np' && progress.visited.has(a.id))

  return (
    <div className="map-overlay poi-card-wrap landmark-card-wrap">
      <article key={areaId} className="poi-card landmark-card station-card island-explorer">
        <header className="poi-card-head">
          <h3 className="poi-card-name">
            {area ? t(area.nameKey, lang) + ' · ' + count(area.id) : t('np.pilot', lang)}
          </h3>
          <button type="button" className="panel-close" onClick={onClose}
            aria-label={t('common.close', lang)}>✕</button>
        </header>
        <p className="pilot-note">{t('np.test', lang)}</p>
        {!area ? (
          <>
            <p>{t('island.intro', lang)}</p>
            <details className="community-collection">
              <summary>{t('local.title', lang)} · {communityBuildings.length}</summary>
              <p className="pilot-note">{t('local.test', lang)}</p>
              {districts.map(code => (
                <section key={code} className="island-district">
                  <h4>{t(`island.district.${code}`, lang)}</h4>
                  {communityBuildings.filter(b => b.district === code).map(b => (
                    <button type="button" className="pilot-hint" key={b.id} onClick={() => onSpot(b.id)}>
                      <strong>{t(b.nameKey, lang)}</strong>
                      <span>{t(b.clueKey, lang)}</span>
                    </button>
                  ))}
                </section>
              ))}
            </details>
            {northPointHistory && <p className="pilot-note">{t('island.old', lang, {
              count: progress.rows.find(r => r.district.id === 'C')?.total ?? 0,
            })}</p>}
            {districts.map(code => (
              <section key={code} className="island-district">
                <h4>{t(`island.district.${code}`, lang)} · {progress.rows.find(r => r.district.id === code)?.percentLabel}</h4>
                <div className="island-areas">
                  {explorationAreas.filter(item => item.district === code).map(item => (
                    <button type="button" key={item.id} onClick={() => onSelect(item)}>
                      {t(item.nameKey, lang)} <small>{count(item.id)}</small>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </>
        ) : (
          <>
            {station ? (
              <p role="status">{visit ? t('island.arrived', lang, { station: t(station.nameKey, lang) })
                : t(station.nameKey, lang) + ' · ' + t('island.foot', lang)}</p>
            ) : <p>{t('island.foot', lang)}</p>}
            {visit && <small>{t(visit.imported ? 'np.imported' : 'np.verified', lang)}
              {' · '}{new Date(visit.visitedAt).toLocaleString(lang)}</small>}
            {!progress.areas.has(area.id) && <p className="pilot-note">{t('island.browse', lang)}</p>}
            {spots.map(a => (
              <button type="button" key={a.id} className="pilot-hint" onClick={() => onSpot(a.id)}>
                <strong>{progress.visited.has(a.id) ? '✓ ' : ''}{t(a.nameKey, lang)}</strong>
                <span>{t(a.clueKey, lang)}</span>
              </button>
            ))}
            <div className="visit-actions">
              <button type="button" onClick={() => onSelect(null)}>{t('island.back', lang)}</button>
              <button type="button" onClick={() => onMap(area)}>{t('island.map', lang)}</button>
            </div>
          </>
        )}
      </article>
    </div>
  )
}
