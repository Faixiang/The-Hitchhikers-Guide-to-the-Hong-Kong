import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearUnlockedState,
  loadUnlockedState,
  normalizeUnlockedState,
  recomputeExplore,
  saveUnlockedState,
} from './unlockStorage'
import { grantMap, parseLandmarks } from './landmarks'
import { emptyUnlockedState } from '../model/District'

/** 測試用的 localStorage 替身（node 環境沒有 localStorage）。 */
function installLocalStorage(): void {
  const store = new Map<string, string>()
  const mock = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v)
    },
    removeItem: (k: string) => {
      store.delete(k)
    },
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size
    },
  }
  ;(globalThis as unknown as { localStorage: unknown }).localStorage = mock
}

describe('normalizeUnlockedState', () => {
  it('非物件回傳空狀態', () => {
    expect(normalizeUnlockedState(null)).toEqual(emptyUnlockedState())
    expect(normalizeUnlockedState('abc')).toEqual(emptyUnlockedState())
    expect(normalizeUnlockedState(42)).toEqual(emptyUnlockedState())
    expect(normalizeUnlockedState([])).toEqual(emptyUnlockedState())
  })

  it('保留合法欄位', () => {
    const s = normalizeUnlockedState({
      landmarks: ['a', 'b'],
      districts: ['A', 'T'],
      explore: 7,
    })
    expect(s.landmarks).toEqual(['a', 'b'])
    expect(s.districts).toEqual(['A', 'T'])
    expect(s.explore).toBe(7)
  })

  it('過濾非法區碼', () => {
    const s = normalizeUnlockedState({
      landmarks: [],
      districts: ['A', 'X', 'ZZ', 'B'],
      explore: 0,
    })
    expect(s.districts).toEqual(['A', 'B'])
  })

  it('去重地標與地區', () => {
    const s = normalizeUnlockedState({
      landmarks: ['a', 'a', 'b'],
      districts: ['A', 'A'],
      explore: 1,
    })
    expect(s.landmarks).toEqual(['a', 'b'])
    expect(s.districts).toEqual(['A'])
  })

  it('探索度負數歸零、非數字歸零', () => {
    expect(normalizeUnlockedState({ explore: -5 }).explore).toBe(0)
    expect(normalizeUnlockedState({ explore: 'x' }).explore).toBe(0)
    expect(normalizeUnlockedState({ explore: 3.7 }).explore).toBe(3)
  })

  it('缺欄位時補預設', () => {
    const s = normalizeUnlockedState({})
    expect(s.landmarks).toEqual([])
    expect(s.districts).toEqual([])
    expect(s.explore).toBe(0)
  })
})

describe('unlockStorage 讀寫', () => {
  beforeEach(() => {
    installLocalStorage()
  })

  it('空儲存時回傳空狀態', () => {
    expect(loadUnlockedState()).toEqual(emptyUnlockedState())
  })

  it('可寫入並讀回', () => {
    const state = { landmarks: ['a'], districts: ['A' as const], explore: 3, visitedDistricts: [] }
    expect(saveUnlockedState(state)).toBe(true)
    expect(loadUnlockedState()).toEqual(state)
  })

  it('損毀資料回傳空狀態而非拋錯', () => {
    localStorage.setItem('wanyou.unlocked.v1', '{invalid json')
    expect(loadUnlockedState()).toEqual(emptyUnlockedState())
  })

  it('可清除', () => {
    saveUnlockedState({ landmarks: ['a'], districts: [], explore: 1, visitedDistricts: [] })
    clearUnlockedState()
    expect(loadUnlockedState()).toEqual(emptyUnlockedState())
  })
})

describe('recomputeExplore', () => {
  it('依已解鎖地標的授予值重算', () => {
    const grants = { a: 3, b: 1, c: 5 }
    const s = { landmarks: ['a', 'b'], districts: [], explore: 999 }
    expect(recomputeExplore(s, grants).explore).toBe(4)
  })

  it('未知地標不計入', () => {
    const s = { landmarks: ['x'], districts: [], explore: 0 }
    expect(recomputeExplore(s, { a: 3 }).explore).toBe(0)
  })
})

describe('parseLandmarks', () => {
  const valid = {
    id: 'lm-1',
    name: '測試',
    name_en: 'Test',
    description: '描述',
    lat: 22.3,
    lng: 114.2,
    radius: 100,
    grant: 2,
    unlocks: ['A'],
    district: 'A',
    category: 'landmark',
  }

  it('解析合法資料', () => {
    const r = parseLandmarks({ landmarks: [valid] })
    expect(r).toHaveLength(1)
    expect(r[0]?.name).toBe('測試')
    expect(r[0]?.grant).toBe(2)
    expect(r[0]?.unlocks).toEqual(['A'])
  })

  it('非物件回傳空陣列', () => {
    expect(parseLandmarks(null)).toEqual([])
    expect(parseLandmarks('x')).toEqual([])
    expect(parseLandmarks({})).toEqual([])
  })

  it('丟棄形狀不符的項目', () => {
    const r = parseLandmarks({
      landmarks: [
        { ...valid, id: '' },
        { ...valid, id: 'x', lat: 'nope' },
        { ...valid, id: 'y', lng: undefined },
        { ...valid, id: 'z', name: '' },
      ],
    })
    expect(r).toHaveLength(0)
  })

  it('丟棄非法區碼與分類', () => {
    const r = parseLandmarks({
      landmarks: [
        { ...valid, id: 'a', district: 'X' },
        { ...valid, id: 'b', category: 'invalid' },
      ],
    })
    expect(r).toHaveLength(0)
  })

  it('去重相同 id', () => {
    const r = parseLandmarks({ landmarks: [valid, { ...valid }] })
    expect(r).toHaveLength(1)
  })

  it('缺少半徑與授予值時補預設', () => {
    const { radius, grant, ...rest } = valid
    const r = parseLandmarks({ landmarks: [rest] })
    expect(r[0]?.radius).toBe(100)
    expect(r[0]?.grant).toBe(1)
  })

  it('unlocks 為空時以自身區碼補上', () => {
    const r = parseLandmarks({ landmarks: [{ ...valid, unlocks: [] }] })
    expect(r[0]?.unlocks).toEqual(['A'])
  })

  it('landscape 缺失時預設為市區景觀', () => {
    const r = parseLandmarks({ landmarks: [{ ...valid, landscape: undefined }] })
    expect(r[0]?.landscape).toBe('urban')
  })

  it('landscape 非法時預設為市區景觀', () => {
    const r = parseLandmarks({ landmarks: [{ ...valid, landscape: 'invalid' }] })
    expect(r[0]?.landscape).toBe('urban')
  })

  it('landscape 合法時保留', () => {
    const r = parseLandmarks({ landmarks: [{ ...valid, landscape: 'nature' }] })
    expect(r[0]?.landscape).toBe('nature')
  })

  it('過濾 unlocks 中的非法區碼', () => {
    const r = parseLandmarks({ landmarks: [{ ...valid, unlocks: ['A', 'ZZ'] }] })
    expect(r[0]?.unlocks).toEqual(['A'])
  })
})

describe('grantMap', () => {
  it('建立 id → grant 對照表', () => {
    const m = grantMap([
      { id: 'a', grant: 3 } as never,
      { id: 'b', grant: 1 } as never,
    ])
    expect(m).toEqual({ a: 3, b: 1 })
  })
})
