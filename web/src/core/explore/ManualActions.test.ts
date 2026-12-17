import { describe, expect, it } from 'vitest'
import { explorationFeatures } from '../../features/map/useLandmarkLayer'
import { applyAction, batchTargets, type Action } from './ManualActions'
import { emptyExploration, explorationProgress, recordFix, type Exploration } from './Exploration'
import { northPointPilot as pilot } from '../data/northPointPilot'
import { mergePilot, parsePilot, type PilotData } from '../data/explorationStorage'
import { DEFAULT_SETTINGS, exportBackup, parseBackup } from '../data/storage'
import { emptyUnlockedState, type Landmark } from '../model/District'
import { DISTRICTS } from '../data/districts'

const time = 1750000000000
const spot = pilot.attractions[0]!
const mark: Action = { type: 'mark', id: spot.id }
const all: Action = { type: 'batch', id: 'one', scope: '*', kind: 'attractions' }
const undo: Action = { type: 'undo', id: 'one' }
const initial = emptyExploration()
const act = (s: Exploration, a: Action) => applyAction(s, a, pilot, [], time)
const progress = (s: Exploration) => explorationProgress(s, pilot, DISTRICTS)
const arrive = (s: Exploration, ts = time) => recordFix(s, pilot, {
  lat: spot.lat, lng: spot.lng, accuracyM: 6, timestampMs: ts,
}, ts, true)
const data = (exploration: Exploration): PilotData => ({
  scope: 'north-point-test', legacyUnlocked: emptyUnlockedState(), exploration,
})

describe('手動、批量及前景定位來源', () => {
  it('全景點 → 定位一處 → 撤回只剩該處的首次定位及 25%', () => {
    const bulk = act(initial, all)
    expect(progress(bulk).percentLabel).toBe('100%')
    expect(bulk.arrivals).toHaveLength(0)
    const gps = arrive(bulk)
    const after = act(gps, undo)
    expect(progress(after).percentLabel).toBe('25%')
    expect(after.arrivals).toBe(gps.arrivals)
    expect(after.arrivals[0]).toMatchObject({ targetId: spot.id, visitedAt: time, method: 'foreground-geolocation' })
    expect(arrive(after, time + 9000)).toBe(after)
    expect(act(after, undo)).toBe(after)
  })

  it('單點手動及兩筆重疊批次、前景定位均可共存，不重複計數', () => {
    const marked = act(initial, mark)
    expect(act(marked, mark)).toBe(marked)
    const s = arrive(act(act(marked, all), { ...all, id: 'two' }))
    expect(s.manual).toHaveLength(1)
    expect(s.arrivals).toHaveLength(1)
    const once = act(s, undo)
    expect(progress(once).done).toBe(4)
    const twice = act(once, { ...undo, id: 'two' })
    expect(progress(twice).done).toBe(1)
    expect(twice.manual).toEqual(marked.manual)
    expect(twice.arrivals).toEqual(s.arrivals)
  })

  it('全港地圖與北角重疊，撤回後住宅片及同區另一片不被北角解鎖', () => {
    const catalog = { ...pilot, areas: [...pilot.areas, { ...pilot.areas[0]!, id: 'test-other', ring: [] }] }
    const run = (s: Exploration, a: Action) => applyAction(s, a, catalog, [], time)
    const both = run(run(initial, { ...all, kind: 'map' }), { ...all, id: 'two', kind: 'map', scope: 'np' })
    expect(explorationProgress(both, catalog, DISTRICTS).areas.size).toBe(3)
    const after = run(both, undo)
    expect(explorationProgress(after, catalog, DISTRICTS).areas).toEqual(new Set(['np']))
    expect(progress(after).done).toBe(0)
    expect(progress(after).stations.size).toBe(0)
    expect(batchTargets('map', 'C', catalog, [])).toHaveLength(3)
  })

  it('地標按區或片區精確篩選，從不寫入景點名單', () => {
    // 合成測試資料：同區片外與另一區，不是正式地標。
    const guide = [{ ...spot, id: 'in' }, { ...spot, id: 'outside', lat: spot.lat + 1 },
      { ...spot, id: 'another', district: 'A' }] as unknown as Landmark[]
    const run = (s: Exploration, a: Action) => applyAction(s, a, pilot, guide, time)
    expect(batchTargets('landmarks', 'np', pilot, guide)).toEqual(['in'])
    const both = run(run(initial, { ...all, kind: 'landmarks' }), { ...all, id: 'two', kind: 'landmarks', scope: 'C' })
    expect(progress(both).unlockedLandmarks.size).toBe(3)
    const left = progress(run(both, undo))
    expect(left.unlockedLandmarks).toEqual(new Set(['in','outside']))
    expect(left.done).toBe(0)
    expect(left.areas.size).toBe(0)
  })

  it('手動到訪、再去一次、定位、隱藏及恢復，不改定位與完成比例', () => {
    const marked = act(initial, mark)
    const again = { hiddenIds: [], revisitIds: [spot.id] }
    const features = explorationFeatures(pilot, progress(marked), again)
    expect(features.some(f => f.properties?.kind === 'hint')).toBe(true)
    expect(marked.arrivals).toEqual([])
    const gps = arrive(marked)
    const hidden = explorationFeatures(pilot, progress(gps), { hiddenIds: [spot.id], revisitIds: [] })
    expect(hidden.some(f => f.properties?.id === spot.id)).toBe(false)
    const visible = explorationFeatures(pilot, progress(gps))
    expect(visible.some(f => f.properties?.id === spot.id && f.properties.symbol === '✓')).toBe(true)
    expect(gps.arrivals[0]?.visitedAt).toBe(time)
    expect(progress(gps).percentLabel).toBe('25%')
  })

  it('批量揭示期間親身進區，撤回仍保留自然揭示，不加站分', () => {
    const state = act(initial, { ...all, kind: 'map' })
    const entered = recordFix(state, pilot, {
      lat: 22.2915, lng: 114.1986, accuracyM: 8, timestampMs: time,
    }, time, true)
    const remaining = progress(act(entered, undo))
    expect(remaining.areas).toEqual(new Set(['np']))
    expect(remaining.done).toBe(0)
    expect(remaining.stations.size).toBe(0)
  })

  it('匯入時拒絕把同區片外地標當成北角的目標', () => {
    const outside = { ...spot, id: 'hki-yick-cheong', lat: spot.lat + 1 } as unknown as Landmark
    const forged = data({ ...initial, batches: [{
      kind: 'landmarks', id: 'outside', scope: 'np', targets: [outside.id], createdAt: time,
    }] })
    const json = exportBackup([], DEFAULT_SETTINGS, null, time, forged)
    expect(parseBackup(json, [outside]).ok).toBe(false)
  })

  it('舊版僅有 arrivals 的北角備份不補造手動紀錄或住宅片', () => {
    const legacy = data({ schemaVersion: 2, arrivals: arrive(initial).arrivals })
    const parsed = parsePilot(legacy, true)!
    expect(parsed.exploration.manual).toEqual([])
    expect(parsed.exploration.batches).toEqual([])
    expect(progress(parsed.exploration).areas).toEqual(new Set(['np']))
    expect(progress(parsed.exploration).done).toBe(1)
  })

  it('本機讀回、備份、重複匯入與撤回不混淆來源，撤回後匯入舊檔不復活', () => {
    const original = data(arrive(act(act(initial, mark), all)))
    const settings = { ...DEFAULT_SETTINGS, hiddenIds: [spot.id], showInformation: false }
    const local = parsePilot(JSON.parse(JSON.stringify(original)), false)!
    expect(local.exploration.arrivals).toEqual(original.exploration.arrivals)
    const parsed = parseBackup(exportBackup([], settings, null, time, local))
    if (!parsed.ok || !parsed.backup.pilot) throw Error('missing backup')
    expect(parsed.backup.settings.hiddenIds).toEqual([spot.id])
    expect(parsed.backup.settings.showInformation).toBe(false)
    const incoming = parsed.backup.pilot
    expect(mergePilot(local, incoming).exploration.arrivals).toEqual(local.exploration.arrivals)
    expect(mergePilot(local, incoming).exploration.manual).toEqual(local.exploration.manual)
    const restored = mergePilot(mergePilot(data(initial), incoming), incoming)
    expect(restored.exploration.manual).toEqual([{targetId:spot.id,visitedAt:time,imported:true}])
    expect(restored.exploration.batches).toHaveLength(1)
    expect(restored.exploration.batches?.[0]?.imported).toBe(true)
    expect(restored.exploration.arrivals[0]?.imported).toBe(true)
    const revoked = data(act(restored.exploration, undo))
    expect(progress(mergePilot(revoked, incoming).exploration).done).toBe(1)
  })
})
