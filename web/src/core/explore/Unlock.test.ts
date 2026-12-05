import { describe, expect, it } from 'vitest'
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
