import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_UNLOCK_CONFIG,
  ManualUnlockReason,
  ManualUnlockRejection,
  UnlockEngine,
  applyUnlock,
} from './UnlockEngine'
import {
  districtRows,
  emptyUnlockProgress,
  unlockProgress,
  unlockedDistricts,
  unlockedLandmarks,
} from './UnlockProgress'
import {
  emptyUnlockedState,
  type District,
  type Landmark,
  type UnlockedState,
} from '../model/District'

import { GeoMath } from '../geo/Geo'
import { northPointPilot as pilot } from '../data/northPointPilot'
import { DISTRICTS } from '../data/districts'
import { emptyExploration, explorationProgress, recordFix, type Exploration } from './Exploration'
import { explorationFeatures } from '../../features/map/useLandmarkLayer'
import { exportBackup, parseBackup, DEFAULT_SETTINGS } from '../data/storage'
import { loadPilot, mergePilot, savePilot, PILOT_KEY } from '../data/explorationStorage'

describe('北角試點：片區揭示、到訪及區內百分比獨立', () => {
  const now = 1730000000000
  const first = pilot.attractions[0]!
  const exit = pilot.stations[0]!.exits[0]!
  const fix = (point: {lat: number; lng: number}) => ({
    lat: point.lat, lng: point.lng, timestampMs: now, accuracyM: 8,
  })
  const go = (point: typeof exit, s = emptyExploration()) => recordFix(s, pilot, fix(point), now, true)
  const summary = (s: Exploration) => explorationProgress(s, pilot, DISTRICTS)
  const east = (s: Exploration) => summary(s).rows.find(r => r.district.id === 'C')!

  it('步行進北角，仍在所有站口及景點半徑外即見四個提示，進度仍為零', () => {
    // 測試點，不是實際站點或景點。先檢查樣本，避免拿直達景點代替進片區。
    const point = { lat: 22.2915, lng: 114.1986 }
    for (const s of pilot.stations) {
      for (const p of s.exits) expect(GeoMath.distanceMeters(point, p)).toBeGreaterThan(s.radiusM)
    }
    for (const a of pilot.attractions) {
      expect(GeoMath.distanceMeters(point, a)).toBeGreaterThan(a.hintRadiusM)
    }
    const state = go(point)
    expect(state.arrivals).toEqual([])
    expect(summary(state).areas).toEqual(new Set(['np']))
    expect(explorationFeatures(pilot, summary(state)).filter(f => f.properties?.symbol === '!')).toHaveLength(4)
    expect(east(state)).toMatchObject({ stationPoints: 0, done: 0, percentLabel: '0%' })
    expect(go(point, state)).toBe(state)
    expect(east(go(exit, state))).toMatchObject({ stationPoints: 1, percentLabel: '0%' })
    expect(summary(go(exit, state)).areas).toEqual(new Set(['np', 'np-home']))
    expect(summary(recordFix(emptyExploration(), pilot, fix(point), now, false)).areas.size).toBe(0)
    expect(summary(recordFix(emptyExploration(), pilot, { ...fix(point), accuracyM: 50 }, now, true)).areas.size).toBe(0)
  })

  it('到站僅揭示綁定的探索片及住宅片；同站不同出口只算一次', () => {
    const state = go(exit)
    expect(summary(state).areas).toEqual(new Set(['np', 'np-home']))
    expect(east(state)).toMatchObject({ stationPoints: 1, done: 0, total: 4, percentLabel: '0%' })
    expect(go(pilot.stations[0]!.exits[1]!, state)).toBe(state)
    const features = explorationFeatures(pilot, summary(state))
    expect(features.filter(f => f.properties?.symbol === '!')).toHaveLength(4)
    expect(features.filter(f => f.properties?.symbol === '✓')).toHaveLength(0)
    expect(features.filter(f => f.properties?.kind === 'hint')).toHaveLength(4)
    expect(features.some(f => f.properties?.id === 'C')).toBe(false)
  })

  it('不經車站直達景點：只揭示對應探索片，不補站分或住宅片', () => {
    const state = go(first)
    expect(summary(state).areas).toEqual(new Set(['np']))
    expect(east(state)).toMatchObject({ done: 1, total: 4, percentLabel: '25%', stationPoints: 0 })
    expect(state.arrivals).toEqual([{ kind: 'attraction', targetId: first.id, district: 'C',
      visitedAt: now, method: 'foreground-geolocation' }])
    expect(summary(state).rows.find(r => r.district.id === 'A')?.percentLabel).toBe('—')
    expect(explorationFeatures(pilot, summary(state)).find(f => f.properties?.id === first.id)?.properties?.symbol).toBe('✓')
    expect(go(first, state)).toBe(state)
    expect(east(go(exit, state)).percentLabel).toBe('25%')
  })

  it('分母含未揭示景點，4 次不同到訪才是 100%，重訪不改首次時間', () => {
    let state = go(exit)
    for (const [i, spot] of pilot.attractions.entries()) {
      state = go(spot, state)
      expect(east(state).percentLabel).toBe((i + 1) * 25 + '%')
      expect(recordFix(state, pilot, { ...fix(spot), timestampMs: now+90000 }, now+90000, true)).toBe(state)
    }
    expect(summary(state).done).toBe(4)
    expect(state.arrivals).toHaveLength(5)
  })

  it('進入提示圈但在驗證半徑外不授分，沒有定位或前景也不授分', () => {
    const s = go(exit)
    const between = (first.radiusM + first.hintRadiusM) / 2
    expect(go({ ...first, lat: first.lat + between / 111320 }, s)).toBe(s)
    expect(recordFix(s, pilot, null, now, true)).toBe(s)
    expect(recordFix(s, pilot, fix(first), now, false)).toBe(s)
    for (const bad of [{ accuracyM: 80 }, { accuracyM: NaN }, { accuracyM: 0 }, { timestampMs: now - 16000 },
      { timestampMs: now + 1 }, { lat: NaN }, { lat: first.lat + 35 / 111320 }]) {
      expect(recordFix(s, pilot, { ...fix(first), ...bad }, now, true)).toBe(s)
    }
  })

  afterEach(() => vi.unstubAllGlobals())

  it('重整及 v2 備份還原後仍去重，舊解鎖不冒充到訪，v1 不補造紀錄', () => {
    const old = JSON.stringify({ landmarks: [first.id], districts: ['C'], visitedDistricts: ['C'], explore: 55 })
    const db = new Map([['wanyou.unlocked.v1', old]])
    vi.stubGlobal('localStorage', { getItem: (k: string) => db.get(k) ?? null,
      setItem: (k: string, value: string) => db.set(k, value) })
    const before = loadPilot()
    expect(before.exploration.arrivals).toEqual([])
    expect(savePilot({ ...before, exploration: go(first, go(exit)) })).toBe(true)
    expect(east(loadPilot().exploration).percentLabel).toBe('25%')
    expect(db.get('wanyou.unlocked.v1')).toBe(old)
    const backup = exportBackup([], DEFAULT_SETTINGS, null)
    db.delete(PILOT_KEY)
    const result = parseBackup(backup)
    if (!result.ok || !result.backup.pilot) throw Error('missing pilot')
    const incoming = result.backup.pilot
    const restored = mergePilot(mergePilot(loadPilot(), incoming), incoming)
    expect(restored.legacyUnlocked.explore).toBe(55)
    expect(restored.exploration.arrivals).toHaveLength(2)
    expect(restored.exploration.arrivals.every(a => a.imported)).toBe(true)
    const local = go(first, restored.exploration)
    expect(local.arrivals.filter(a => !a.imported)).toHaveLength(1)
    expect(east(local).percentLabel).toBe('25%')
    expect(go(first, local)).toBe(local)
    expect(parseBackup(backup.replace('foreground-geolocation', 'manual')).ok).toBe(false)
    expect(parseBackup(backup.replace('np-tram', 'unknown')).ok).toBe(false)
    const v1 = parseBackup(JSON.stringify({ formatVersion: 1, checkIns: [], pilot: incoming }))
    expect(v1.ok && v1.backup.pilot).toBeUndefined()
  })
})

// 以下保留舊版規則測試，以便讀取歷史資料，不參與新版驗證。
function makeLandmark(over: Partial<Landmark> = {}): Landmark {
  return {
    id: 'lm-1',
    name: '測試地標',
    nameEn: null,
    description: null,
    lat: 22.3,
    lng: 114.2,
    radius: 100,
    grant: 2,
    unlocks: ['A'],
    district: 'A',
    category: 'landmark' as Landmark['category'],
    landscape: 'urban' as Landmark['landscape'],
    ...over,
  }
}

function makeDistrict(over: Partial<District> = {}): District {
  return {
    id: 'A',
    name: '中西區',
    nameEn: 'Central & Western',
    requiredExplore: 2,
    landmarks: ['lm-1'],
    ...over,
  }
}

const FIX = { lat: 22.3, lng: 114.2, accuracyM: 30, timestampMs: 1_000_000 }
const POOR_FIX = { lat: 22.3, lng: 114.2, accuracyM: 500, timestampMs: 1_000_000 }

describe('UnlockEngine.candidates', () => {
  it('範圍內且精度良好 → auto 候選', () => {
    const e = new UnlockEngine()
    const c = e.candidates(FIX, [makeLandmark()], emptyUnlockedState())
    expect(c).toHaveLength(1)
    expect(c[0]?.kind).toBe('auto')
  })

  it('精度不足 → manual 候選', () => {
    const e = new UnlockEngine()
    const c = e.candidates(POOR_FIX, [makeLandmark()], emptyUnlockedState())
    expect(c).toHaveLength(1)
    expect(c[0]?.kind).toBe('manual')
    expect((c[0] as { reason: ManualUnlockReason }).reason).toBe(ManualUnlockReason.WEAK_ACCURACY)
  })

  it('範圍外 → 無候選', () => {
    const e = new UnlockEngine()
    const far = { ...FIX, lat: 22.5 }
    expect(e.candidates(far, [makeLandmark()], emptyUnlockedState())).toHaveLength(0)
  })

  it('已解鎖的地標不再出現', () => {
    const e = new UnlockEngine()
    const state: UnlockedState = { landmarks: ['lm-1'], districts: [], explore: 2 }
    expect(e.candidates(FIX, [makeLandmark()], state)).toHaveLength(0)
  })

  it('冷卻期內不重複提議', () => {
    const e = new UnlockEngine()
    const last = { 'lm-1': FIX.timestampMs - 60_000 }
    expect(e.candidates(FIX, [makeLandmark()], emptyUnlockedState(), last)).toHaveLength(0)
  })

  it('冷卻期過後恢復提議', () => {
    const e = new UnlockEngine()
    const last = { 'lm-1': FIX.timestampMs - 11 * 60_000 }
    expect(e.candidates(FIX, [makeLandmark()], emptyUnlockedState(), last)).toHaveLength(1)
  })

  it('候選依距離排序', () => {
    const e = new UnlockEngine()
    const near = makeLandmark({ id: 'b', lat: 22.3005 })
    const far = makeLandmark({ id: 'a', lat: 22.302 })
    const c = e.candidates(FIX, [far, near], emptyUnlockedState())
    expect(c[0]?.landmark.id).toBe('b')
  })

  it('同一地標不會重複出現', () => {
    const e = new UnlockEngine()
    const lm = makeLandmark()
    const c = e.candidates(FIX, [lm, { ...lm }], emptyUnlockedState())
    expect(c).toHaveLength(1)
  })
})

describe('UnlockEngine.manualUnlockAllowed', () => {
  const e = new UnlockEngine()

  it('範圍內直接允許', () => {
    const d = e.manualUnlockAllowed(makeLandmark(), emptyUnlockedState(), FIX, false)
    expect(d.kind).toBe('allowed')
  })

  it('範圍外需長按', () => {
    const far = { ...FIX, lat: 22.5 }
    const d2 = e.manualUnlockAllowed(makeLandmark(), emptyUnlockedState(), far, false)
    expect(d2.kind).toBe('rejected')
    expect((d2 as { rejection: ManualUnlockRejection }).rejection).toBe(
      ManualUnlockRejection.NEEDS_LONG_PRESS,
    )
  })

  it('範圍外長按成功', () => {
    const far = { ...FIX, lat: 22.5 }
    const d = e.manualUnlockAllowed(makeLandmark(), emptyUnlockedState(), far, true)
    expect(d.kind).toBe('allowed')
    expect((d as { reason: ManualUnlockReason }).reason).toBe(ManualUnlockReason.OUT_OF_RADIUS)
  })

  it('已解鎖者拒絕', () => {
    const state: UnlockedState = { landmarks: ['lm-1'], districts: [], explore: 2 }
    const d = e.manualUnlockAllowed(makeLandmark(), state, FIX, false)
    expect(d.kind).toBe('rejected')
    expect((d as { rejection: ManualUnlockRejection }).rejection).toBe(
      ManualUnlockRejection.ALREADY_UNLOCKED,
    )
  })
})

describe('applyUnlock', () => {
  it('解鎖地標授予探索度', () => {
    const lm = makeLandmark({ grant: 3 })
    const r = applyUnlock(emptyUnlockedState(), lm, [makeDistrict()], [lm])
    expect(r.isNew).toBe(true)
    expect(r.state.explore).toBe(3)
    expect(r.state.landmarks).toEqual(['lm-1'])
  })

  it('探索度達門檻時連帶解鎖地區', () => {
    const lm = makeLandmark({ grant: 2 })
    const r = applyUnlock(emptyUnlockedState(), lm, [makeDistrict({ requiredExplore: 2 })], [lm])
    expect(r.newlyUnlockedDistricts).toEqual(['A'])
    expect(r.state.districts).toEqual(['A'])
  })

  it('探索度未達門檻不解鎖地區', () => {
    const lm = makeLandmark({ grant: 1 })
    const r = applyUnlock(emptyUnlockedState(), lm, [makeDistrict({ requiredExplore: 3 })], [lm])
    expect(r.newlyUnlockedDistricts).toEqual([])
    expect(r.state.districts).toEqual([])
  })

  it('重複解鎖不重複授予', () => {
    const lm = makeLandmark({ grant: 3 })
    const first = applyUnlock(emptyUnlockedState(), lm, [makeDistrict()], [lm])
    const second = applyUnlock(first.state, lm, [makeDistrict()], [lm])
    expect(second.isNew).toBe(false)
    expect(second.state.explore).toBe(3)
  })
})

describe('unlockProgress', () => {
  it('空狀態時比例為 null', () => {
    const p = unlockProgress(emptyUnlockedState(), [makeDistrict()], [makeLandmark()])
    expect(p.districtRatio).toBe(0)
    expect(p.landmarkRatio).toBe(0)
    expect(p.unlockedDistricts).toBe(0)
    expect(p.totalDistricts).toBe(1)
    expect(p.explore).toBe(0)
  })

  it('無地區時地區比例為 null', () => {
    const p = unlockProgress(emptyUnlockedState(), [], [])
    expect(p.districtRatio).toBeNull()
    expect(p.landmarkRatio).toBeNull()
    expect(p.percentLabel).toBe('—')
  })

  it('計算已解鎖地區與地標數', () => {
    const lm = makeLandmark({ grant: 2 })
    const state: UnlockedState = { landmarks: ['lm-1'], districts: ['A'], explore: 2 }
    const p = unlockProgress(state, [makeDistrict()], [lm])
    expect(p.unlockedDistricts).toBe(1)
    expect(p.unlockedLandmarks).toBe(1)
    expect(p.totalLandmarks).toBe(1)
    expect(p.districtRatio).toBe(1)
    expect(p.percentLabel).toBe('100%')
  })

  it('百分比向下取整', () => {
    const ds = [makeDistrict({ id: 'A' }), makeDistrict({ id: 'B' })]
    const state: UnlockedState = { landmarks: [], districts: ['A'], explore: 0 }
    const p = unlockProgress(state, ds, [])
    expect(p.districtRatio).toBe(0.5)
    expect(p.percentLabel).toBe('50%')
  })

  it('探索度總額等於已解鎖地標授予值之和', () => {
    const lm1 = makeLandmark({ id: 'a', grant: 3 })
    const lm2 = makeLandmark({ id: 'b', grant: 1 })
    const state: UnlockedState = { landmarks: ['a', 'b'], districts: [], explore: 4 }
    const p = unlockProgress(state, [makeDistrict()], [lm1, lm2])
    expect(p.explore).toBe(4)
  })
})

describe('districtRows', () => {
  it('依區碼排序', () => {
    const ds = [
      makeDistrict({ id: 'T' }),
      makeDistrict({ id: 'A' }),
      makeDistrict({ id: 'N' }),
    ]
    const rows = districtRows(emptyUnlockedState(), ds, [])
    expect(rows.map((r) => r.district.id)).toEqual(['A', 'N', 'T'])
  })

  it('計算各區探索度與地標數', () => {
    const lm1 = makeLandmark({ id: 'a', grant: 2, district: 'A' })
    const lm2 = makeLandmark({ id: 'b', grant: 1, district: 'B' })
    const state: UnlockedState = { landmarks: ['a'], districts: [], explore: 2 }
    const rows = districtRows(state, [makeDistrict({ id: 'A' }), makeDistrict({ id: 'B' })], [lm1, lm2])
    const a = rows[0]!
    const b = rows[1]!
    expect(a.earned).toBe(2)
    expect(a.landmarkCount).toBe(1)
    expect(a.unlockedLandmarkCount).toBe(1)
    expect(a.unlocked).toBe(true)
    expect(b.earned).toBe(0)
    expect(b.unlocked).toBe(false)
  })

  it('比例不超過 1', () => {
    const lm = makeLandmark({ grant: 99 })
    const state: UnlockedState = { landmarks: ['lm-1'], districts: [], explore: 99 }
    const rows = districtRows(state, [makeDistrict({ requiredExplore: 2 })], [lm])
    expect(rows[0]!.ratio).toBe(1)
  })
})

describe('unlockedDistricts / unlockedLandmarks', () => {
  it('回傳解鎖清單的副本', () => {
    const state: UnlockedState = { landmarks: ['a'], districts: ['A'], explore: 1 }
    const ds = unlockedDistricts(state)
    const ls = unlockedLandmarks(state)
    expect(ds).toEqual(['A'])
    expect(ls).toEqual(['a'])
    ds.push('B')
    expect(state.districts).toEqual(['A'])
  })
})

describe('emptyUnlockProgress', () => {
  it('比例為 null、標籤為 —', () => {
    const p = emptyUnlockProgress()
    expect(p.districtRatio).toBeNull()
    expect(p.percentLabel).toBe('—')
    expect(p.landmarkPercentLabel).toBe('—')
  })
})

describe('DEFAULT_UNLOCK_CONFIG', () => {
  it('精度門限 150m、冷卻 10 分鐘', () => {
    expect(DEFAULT_UNLOCK_CONFIG.accuracyThresholdM).toBe(150)
    expect(DEFAULT_UNLOCK_CONFIG.cooldownMs).toBe(10 * 60 * 1000)
  })
})
