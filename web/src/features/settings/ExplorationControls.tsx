import { useState } from 'react'
import { DISTRICTS } from '../../core/data/districts'
import { islandPilot as pilot } from '../../core/data/islandPilot'
import type { GuideSettings } from '../../core/data/storage'
import type { Exploration } from '../../core/explore/Exploration'
import { batchTargets, type BatchKind, type Action } from '../../core/explore/ManualActions'
import type { Landmark } from '../../core/model/District'
import { t, type Lang } from '../../i18n'

interface Props {
  guide: Landmark[]
  landmarks: Landmark[]
  state: Exploration
  settings: GuideSettings
  change: (settings: GuideSettings) => void
  dispatch: (action: Action) => boolean
  lang: Lang
}

export function ExplorationControls({ guide, landmarks, state, settings, change, dispatch, lang }: Props) {
  const [district, setDistrict] = useState('C')
  const [area, setArea] = useState('')
  const scope = area || district
  const areas = pilot.areas.filter(a => a.district === district && a.kind === 'exploration')
  const active = (state.batches ?? []).filter(b => !b.revokedAt)
  const scopeName = (id: string) => {
    if (id === '*') return t('manage.all', lang)
    const selected = pilot.areas.find(a => a.id === id)
    if (selected) return t(selected.nameKey, lang)
    const d = DISTRICTS.find(x => x.id === id)
    return (lang === 'en' ? d?.nameEn : d?.name) ?? id
  }
  const button = (kind: BatchKind, region: string) => {
    const count = batchTargets(kind, region, pilot, guide).length
    const label = t(`manage.${kind}`, lang, { scope: scopeName(region) })
    return (
      <button type="button" className="settings-btn" disabled={!count}
        onClick={() => {
          if (window.confirm(t('manage.confirm', lang, { label, count }))) {
            const id = Array.from(crypto.getRandomValues(new Uint8Array(16)),
              byte => byte.toString(16).padStart(2, '0')).join('')
            dispatch({ type: 'batch', kind, scope: region, id })
          }
        }}>
        {label} · {count}
      </button>
    )
  }
  return (
    <section className="settings-section exploration-controls">
      <h3>{t('manage.title', lang)}</h3>
      <label className="settings-switch">
        {t('manage.show', lang)}
        <input type="checkbox" checked={settings.showLandmarks}
          onChange={e => change({ ...settings, showLandmarks: e.target.checked })} />
      </label>
      {settings.hiddenIds.map(id => {
        const lm = landmarks.find(l => l.id === id)
        return <button type="button" key={id} className="settings-btn"
          onClick={() => change({ ...settings, hiddenIds: settings.hiddenIds.filter(x => x !== id) })}>
          {t('manage.restore', lang)} · {lm?.name ?? id}
        </button>
      })}
      <p className="settings-hint">{t('manage.limit', lang)}</p>
      <div className="batch-actions">
        {button('map', '*')}
        {button('landmarks', '*')}
        {button('attractions', '*')}
        <label>{t('manage.region', lang)}
          <select value={district} onChange={e => { setDistrict(e.target.value); setArea('') }}>
            {DISTRICTS.map(d => <option key={d.id} value={d.id}>{scopeName(d.id)}</option>)}
          </select>
        </label>
        <label>{t('manage.area', lang)}
          <select value={area} disabled={!areas.length} onChange={e => setArea(e.target.value)}>
            <option value="">{t('manage.whole', lang)}</option>
            {areas.map(a => <option key={a.id} value={a.id}>{scopeName(a.id)}</option>)}
          </select>
        </label>
        {button('map', scope)}
        {button('landmarks', scope)}
      </div>
      <p className="settings-hint">{t('manage.empty', lang)}</p>
      <h3>{t('manage.history', lang)} · {active.length}</h3>
      {active.slice().reverse().map(b => (
        <div key={b.id} className="batch-row">
          <span>{t(`manage.${b.kind}`, lang, { scope: scopeName(b.scope) })} · {b.targets.length}
            <small>{b.imported && t('manage.import', lang) + ' · '}{new Date(b.createdAt).toLocaleString(lang)}</small>
          </span>
          <button type="button" className="settings-btn" onClick={() => dispatch({ type: 'undo', id: b.id })}>
            {t('manage.undo', lang)}
          </button>
        </div>
      ))}
    </section>
  )
}
