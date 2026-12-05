import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LANDMARK_GRANT,
  DEFAULT_LANDMARK_RADIUS_M,
  districtExplore,
  districtProgress,
  emptyUnlockedState,
  findLandmarksAt,
  isDistrictUnlocked,
  isLandmarkUnlocked,
  unlockLandmark,
  type District,
  type Landmark,
  type UnlockedState,
} from './District'
import { DISTRICTS } from '../data/districts'

/** 測試用地理距離（平面近似，測試座標相距不遠，夠用）。 */
function flatDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const latM = (lat1 - lat2) * 111_320
  const lngM = (lng1 - lng2) * 111_320 * Math.cos((lat1 * Math.PI) / 180)
  return Math.hypot(latM, lngM)
}

function makeLandmark(over: Partial<Landmark> = {}): Landmark {
  return {
    id: 'lm-1',
    name: '測試地標',
    nameEn: null,
    description: null,
    lat: 22.3,
    lng: 114.2,
    radius: DEFAULT_LANDMARK_RADIUS_M,
    grant: DEFAULT_LANDMARK_GRANT,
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

describe('emptyUnlockedState', () => {
  it('初始為空', () => {
    const s = emptyUnlockedState()
    expect(s.landmarks).toEqual([])
    expect(s.districts).toEqual([])
    expect(s.explore).toBe(0)
  })
})

describe('isLandmarkUnlocked / isDistrictUnlocked', () => {
  it('依集合判定', () => {
    const s: UnlockedState = { landmarks: ['lm-1'], districts: ['A'], explore: 1 }
    expect(isLandmarkUnlocked(s, 'lm-1')).toBe(true)
    expect(isLandmarkUnlocked(s, 'lm-2')).toBe(false)
    expect(isDistrictUnlocked(s, 'A')).toBe(true)
    expect(isDistrictUnlocked(s, 'B')).toBe(false)
  })
})

describe('unlockLandmark', () => {
  const districts = [makeDistrict()]

  it('新解鎖會授予探索度並記入地標', () => {
    const lm = makeLandmark({ grant: 3 })
    const r = unlockLandmark(emptyUnlockedState(), lm, districts, [lm])
    expect(r.isNew).toBe(true)
    expect(r.state.landmarks).toEqual(['lm-1'])
    expect(r.state.explore).toBe(3)
  })

  it('重複解鎖不重複授予', () => {
    const lm = makeLandmark({ grant: 3 })
    const first = unlockLandmark(emptyUnlockedState(), lm, districts, [lm])
    const second = unlockLandmark(first.state, lm, districts, [lm])
    expect(second.isNew).toBe(false)
    expect(second.state.explore).toBe(3)
    expect(second.state.landmarks).toHaveLength(1)
  })

  it('探索度未達門檻時不解鎖地區', () => {
    const lm = makeLandmark({ grant: 1 })
    const r = unlockLandmark(emptyUnlockedState(), lm, districts, [lm])
    expect(r.state.districts).toEqual([])
    expect(r.newlyUnlockedDistricts).toEqual([])
  })

  it('探索度達門檻時解鎖地區', () => {
    const lm = makeLandmark({ grant: 2 })
    const r = unlockLandmark(emptyUnlockedState(), lm, districts, [lm])
    expect(r.state.districts).toEqual(['A'])
    expect(r.newlyUnlockedDistricts).toEqual(['A'])
  })

  it('解鎖地區時不扣除探索度（資源只累積）', () => {
    const lm = makeLandmark({ grant: 5 })
    const r = unlockLandmark(emptyUnlockedState(), lm, districts, [lm])
    expect(r.state.explore).toBe(5)
    expect(r.state.districts).toEqual(['A'])
  })

  it('一個地標可解鎖多個地區，各自獨立判定', () => {
    const lm = makeLandmark({ grant: 2, unlocks: ['A', 'B'] })
    const ds = [
      makeDistrict({ id: 'A', requiredExplore: 2 }),
      makeDistrict({ id: 'B', requiredExplore: 5 }),
    ]
    const r = unlockLandmark(emptyUnlockedState(), lm, ds, [lm])
    expect(r.newlyUnlockedDistricts).toEqual(['A'])
    expect(r.state.districts).toEqual(['A'])
  })

  it('不會重複解鎖已解鎖的地區', () => {
    const lm = makeLandmark({ grant: 2 })
    const first = unlockLandmark(emptyUnlockedState(), lm, districts, [lm])
    const second = unlockLandmark(first.state, makeLandmark({ id: 'lm-2', grant: 2 }), districts, [
      lm,
      makeLandmark({ id: 'lm-2', grant: 2 }),
    ])
    expect(second.state.districts).toEqual(['A'])
    expect(second.newlyUnlockedDistricts).toEqual([])
  })
})

describe('districtExplore', () => {
  it('只計算指定地區所屬地標授予的探索度', () => {
    const lmA = makeLandmark({ id: 'a', grant: 3, unlocks: ['A'] })
    const lmB = makeLandmark({ id: 'b', grant: 5, unlocks: ['B'] })
    const state: UnlockedState = { landmarks: ['a', 'b'], districts: [], explore: 8 }
    expect(districtExplore(state, [lmA, lmB], 'A')).toBe(3)
    expect(districtExplore(state, [lmA, lmB], 'B')).toBe(5)
  })

  it('未解鎖任何地標時為 0', () => {
    expect(districtExplore(emptyUnlockedState(), [], 'A')).toBe(0)
  })
})

describe('districtProgress', () => {
  it('計算每區進度與解鎖狀態', () => {
    const lm = makeLandmark({ grant: 1 })
    const ds = [makeDistrict({ requiredExplore: 4 })]
    const state: UnlockedState = { landmarks: ['lm-1'], districts: [], explore: 1 }
    const p = districtProgress(state, ds, [lm])[0]!
    expect(p.earned).toBe(1)
    expect(p.required).toBe(4)
    expect(p.unlocked).toBe(false)
    expect(p.ratio).toBeCloseTo(0.25)
  })

  it('門檻為 0 時視為已解鎖且比例為 1', () => {
    const p = districtProgress(emptyUnlockedState(), [makeDistrict({ requiredExplore: 0 })], [])[0]!
    expect(p.unlocked).toBe(true)
    expect(p.ratio).toBe(1)
  })

  it('比例不超過 1', () => {
    const lm = makeLandmark({ grant: 99 })
    const p = districtProgress(
      { landmarks: ['lm-1'], districts: ['A'], explore: 99 },
      [makeDistrict({ requiredExplore: 2 })],
      [lm],
    )[0]!
    expect(p.ratio).toBe(1)
  })
})

describe('findLandmarksAt', () => {
  const lm = makeLandmark({ lat: 22.3, lng: 114.2, radius: 100 })

  it('位於範圍內則命中', () => {
    const hits = findLandmarksAt(22.3, 114.2, [lm], flatDistance)
    expect(hits).toHaveLength(1)
  })

  it('超出範圍則不命中', () => {
    const hits = findLandmarksAt(22.5, 114.5, [lm], flatDistance)
    expect(hits).toHaveLength(0)
  })

  it('多個地標可同時命中', () => {
    const lm2 = makeLandmark({ id: 'lm-2', lat: 22.3, lng: 114.2 })
    const hits = findLandmarksAt(22.3, 114.2, [lm, lm2], flatDistance)
    expect(hits).toHaveLength(2)
  })
})

describe('DISTRICTS 資料完整性', () => {
  it('有 18 個區', () => {
    expect(DISTRICTS).toHaveLength(18)
  })

  it('區碼不重複', () => {
    const ids = DISTRICTS.map((d) => d.id)
    expect(new Set(ids).size).toBe(18)
  })

  it('每區都有名稱與門檻', () => {
    for (const d of DISTRICTS) {
      expect(d.name.length).toBeGreaterThan(0)
      expect(d.nameEn.length).toBeGreaterThan(0)
      expect(d.requiredExplore).toBeGreaterThan(0)
    }
  })

  it('地標清單中的 id 不重複', () => {
    const all = DISTRICTS.flatMap((d) => d.landmarks)
    expect(new Set(all).size).toBe(all.length)
  })
})
