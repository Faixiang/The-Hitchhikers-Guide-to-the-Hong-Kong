import { afterEach, describe, expect, it, vi } from 'vitest'
import { DISTRICTS } from '../data/districts'
import { islandPilot as pilot, explorationAreas } from '../data/islandPilot'
import { northPointPilot } from '../data/northPointPilot'
import { loadPilot, mergePilot, NORTH_POINT_KEY, parsePilot, PILOT_KEY, savePilot } from '../data/explorationStorage'
import { DEFAULT_SETTINGS, exportBackup, parseBackup } from '../data/storage'
import { emptyUnlockedState } from '../model/District'
import { emptyExploration, explorationProgress, recordFix, type Exploration } from './Exploration'
import { applyAction, batchTargets } from './ManualActions'
import { explorationFeatures } from '../../features/map/useLandmarkLayer'
import { pointInRing } from '../geo/pointInRing'
import { t, LANGS } from '../../i18n'
import type { LatLng } from '../geo/Geo'

const now = 1750000000000
const go = (p: LatLng, state = emptyExploration()) => recordFix(state, pilot,
  { lat: p.lat, lng: p.lng, accuracyM: 6, timestampMs: now }, now, true)
const progress = (state: Exploration) => explorationProgress(state, pilot, DISTRICTS)

describe('港島測試目錄', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('港島四區按各自指定景點匯總，不把 116 個一般地標當作分母', () => {
    const summary = progress(emptyExploration())
    expect(summary.rows.filter(r => r.total).map(r => [r.district.id, r.total])).toEqual([
      ['A', 12], ['B', 8], ['C', 10], ['D', 8],
    ])
    expect(summary.total).toBe(38)
    expect(explorationAreas).toHaveLength(18)
    expect(pilot.stations).toHaveLength(12)
    expect(pilot.stations.flatMap(station => station.exits)).toHaveLength(95)
    const ids = [...pilot.areas, ...pilot.attractions, ...pilot.stations].map(a => a.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const a of pilot.attractions) {
      for (const lang of LANGS) {
        expect(t(a.nameKey, lang).trim()).not.toBe('')
        expect(t(a.clueKey, lang).trim()).not.toBe('')
      }
    }
  })

  it.each(explorationAreas)('$id：片內路過不給分，直達景點不補車站或鄰片', area => {
    expect(area.ring.at(-1)).toEqual(area.ring[0])
    const targets = pilot.attractions.filter(a => a.areaId === area.id)
    expect(targets.length).toBeGreaterThan(0)
    for (const spot of targets) {
      expect(spot.district).toBe(area.district)
      expect(pointInRing(spot.lng, spot.lat, area.ring)).toBe(true)
      const state = go(spot)
      expect(state.arrivals.map(a => a.targetId)).toEqual([spot.id])
      expect(progress(state).areas).toEqual(new Set([area.id]))
      expect(progress(state).stations.size).toBe(0)
      expect(progress(state).rows.filter(r => r.done).map(r => r.district.id)).toEqual([area.district])
    }

    // 合成片內樣本，不以景點或車站命中冒充路過。
    const centre = targets[0]!
    const candidates = area.ring.map(([lng, lat]) => ({
      lat: lat * 0.7 + centre.lat * 0.3, lng: lng * 0.7 + centre.lng * 0.3,
    }))
    const pass = candidates.map(p => go(p)).find(s => !s.arrivals.length && s.enteredAreas?.includes(area.id))
    expect(pass).toBeDefined()
    const summary = progress(pass!)
    expect(summary.done).toBe(0)
    expect(summary.areas).toEqual(new Set([area.id]))
    const features = explorationFeatures(pilot, summary)
    expect(features.filter(f => f.properties?.symbol === '!')).toHaveLength(targets.length)
  })

  it.each(pilot.stations)('$id：地面出口共用一次站分，不會打開別站線索', station => {
    let state = emptyExploration()
    for (const exit of station.exits) {
      state = go(exit, state)
      expect(state.arrivals.map(a => a.targetId)).toEqual([station.id])
      expect(progress(state).areas).toEqual(new Set(station.reveals))
      expect(progress(state).rows.find(r => r.district.id === station.district)?.stationPoints).toBe(1)
      expect(progress(state).done).toBe(0)
    }
  })

  it('東區整選、北角單選及住宅片互不混淆', () => {
    expect(batchTargets('map', 'np', pilot, [])).toEqual(['np'])
    expect(new Set(batchTargets('map', 'C', pilot, []))).toEqual(new Set(['np','np-home','tk','skw','cw']))
    expect(batchTargets('map', 'E', pilot, [])).toEqual([])
    expect(batchTargets('map', 'st', pilot, [])).toEqual(['st'])
  })

  it('沿用北角歷史，舊批次目標不擴張；撤回後重整與重新匯入舊備份仍保留定位', () => {
    const original = go(northPointPilot.attractions[0]!)
    const old = {
      scope: 'north-point-test' as const, legacyUnlocked: emptyUnlockedState(),
      exploration: applyAction(original, { id: 'old', type: 'batch', kind: 'attractions', scope: '*' },
        northPointPilot, [], now),
    }
    const raw = JSON.stringify(old)
    const db = new Map([[NORTH_POINT_KEY, raw]])
    vi.stubGlobal('localStorage', { getItem: (k: string) => db.get(k) ?? null,
      setItem: (k: string, value: string) => db.set(k, value) })
    const local = loadPilot()
    expect(local.scope).toBe('hk-island-test')
    expect(progress(local.exploration).done).toBe(4)
    expect(progress(local.exploration).rows.find(r => r.district.id === 'C')?.percentLabel).toBe('40%')
    expect(savePilot({ ...local, exploration: applyAction(local.exploration,
      { type: 'undo', id: 'old' }, pilot, [], now) })).toBe(true)
    expect(db.get(NORTH_POINT_KEY)).toBe(raw)
    expect(db.has(PILOT_KEY)).toBe(true)
    const merged = mergePilot(loadPilot(), parsePilot(old, true)!)
    expect(progress(merged.exploration).done).toBe(1)
    expect(merged.exploration.arrivals).toEqual(original.arrivals)
  })

  it('港島備份還原所有到訪；北角舊格式拒絕新區 ID', () => {
    let state = emptyExploration()
    for (const p of pilot.attractions) state = go(p, state)
    expect(progress(state).percentLabel).toBe('100%')
    const data = { exploration: state, scope: 'hk-island-test' as const, legacyUnlocked: emptyUnlockedState() }
    const parsed = parseBackup(exportBackup([], DEFAULT_SETTINGS, null, now, data))
    if (!parsed.ok || !parsed.backup.pilot) throw new Error('backup')
    expect(progress(parsed.backup.pilot.exploration).done).toBe(38)
    expect(parsed.backup.pilot.exploration.arrivals.every(a => a.imported)).toBe(true)
    expect(parsePilot({ ...data, scope: 'north-point-test' }, true)).toBeNull()
  })
})
