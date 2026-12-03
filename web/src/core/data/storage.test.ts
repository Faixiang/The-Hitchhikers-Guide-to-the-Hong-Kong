import { beforeEach, describe, expect, it } from 'vitest'
import {
  ACCURACY_MAX_M,
  ACCURACY_MIN_M,
  DEFAULT_SETTINGS,
  clearCheckIns,
  clearCustomDataset,
  exportCheckInsJson,
  loadCheckIns,
  loadCustomDataset,
  loadSettings,
  parseImportedCheckIns,
  removeCheckIn,
  saveCustomDataset,
  saveSettings,
  upsertCheckIn,
} from './storage'
import { CheckInMethod, type CheckIn } from '../model/Model'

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

const sample: CheckIn = {
  poiId: 'hki-peak',
  firstAt: 1_000_000,
  lastSeenAt: 1_000_000,
  lat: 22.2711,
  lng: 114.1502,
  accuracyM: 12,
  method: CheckInMethod.AUTO,
}

describe('storage / checkIns', () => {
  beforeEach(() => {
    installLocalStorage()
  })

  it('empty storage yields empty array', () => {
    expect(loadCheckIns()).toEqual([])
  })

  it('upsert stores a record and reloads it', () => {
    upsertCheckIn(sample)
    expect(loadCheckIns()).toHaveLength(1)
    expect(loadCheckIns()[0]!.poiId).toBe('hki-peak')
  })

  it('upsert on same poi replaces instead of appending', () => {
    upsertCheckIn(sample)
    upsertCheckIn({ ...sample, lastSeenAt: 2_000_000 })
    const all = loadCheckIns()
    expect(all).toHaveLength(1)
    expect(all[0]!.lastSeenAt).toBe(2_000_000)
    expect(all[0]!.firstAt).toBe(1_000_000)
  })

  it('upsert on different poi appends', () => {
    upsertCheckIn(sample)
    upsertCheckIn({ ...sample, poiId: 'kln-clock-tower' })
    expect(loadCheckIns()).toHaveLength(2)
  })

  it('remove deletes only the target poi', () => {
    upsertCheckIn(sample)
    upsertCheckIn({ ...sample, poiId: 'kln-clock-tower' })
    removeCheckIn('hki-peak')
    const all = loadCheckIns()
    expect(all).toHaveLength(1)
    expect(all[0]!.poiId).toBe('kln-clock-tower')
  })

  it('clear removes everything', () => {
    upsertCheckIn(sample)
    clearCheckIns()
    expect(loadCheckIns()).toEqual([])
  })

  it('corrupted storage yields empty array instead of throwing', () => {
    localStorage.setItem('wanyou.checkIns.v1', '{ not json')
    expect(loadCheckIns()).toEqual([])
  })

  it('records with wrong shape are filtered out', () => {
    localStorage.setItem(
      'wanyou.checkIns.v1',
      JSON.stringify([sample, { poiId: 'bad' }, 'garbage', null, 42]),
    )
    const all = loadCheckIns()
    expect(all).toHaveLength(1)
    expect(all[0]!.poiId).toBe('hki-peak')
  })

  it('non-array storage yields empty array', () => {
    localStorage.setItem('wanyou.checkIns.v1', JSON.stringify({ not: 'an array' }))
    expect(loadCheckIns()).toEqual([])
  })
})

describe('storage / settings', () => {
  beforeEach(() => {
    installLocalStorage()
  })

  it('defaults match the product spec', () => {
    const s = loadSettings()
    expect(s.accuracyThresholdM).toBe(150)
    expect(s.manualModeOnly).toBe(false)
    expect(DEFAULT_SETTINGS.accuracyThresholdM).toBe(150)
  })

  it('round trips saved settings', () => {
    saveSettings({ accuracyThresholdM: 80, manualModeOnly: true })
    const s = loadSettings()
    expect(s.accuracyThresholdM).toBe(80)
    expect(s.manualModeOnly).toBe(true)
  })

  it('clamps out of range accuracy', () => {
    saveSettings({ accuracyThresholdM: 9999, manualModeOnly: false })
    expect(loadSettings().accuracyThresholdM).toBe(ACCURACY_MAX_M)

    saveSettings({ accuracyThresholdM: 1, manualModeOnly: false })
    expect(loadSettings().accuracyThresholdM).toBe(ACCURACY_MIN_M)
  })

  it('ignores non numeric accuracy', () => {
    localStorage.setItem(
      'wanyou.settings.v1',
      JSON.stringify({ accuracyThresholdM: 'lots', manualModeOnly: 'yes' }),
    )
    const s = loadSettings()
    expect(s.accuracyThresholdM).toBe(150)
    expect(s.manualModeOnly).toBe(false)
  })
})

describe('storage / custom dataset', () => {
  beforeEach(() => {
    installLocalStorage()
  })

  it('valid custom dataset loads', () => {
    const raw = JSON.stringify({
      version: 1,
      regions: [{ id: 'a', name: 'A' }],
      points: [{ id: 'p', name: 'P', lat: 22.3, lng: 114.1, region_id: 'a', category: 'view' }],
    })
    saveCustomDataset(raw)
    const ds = loadCustomDataset()
    expect(ds).not.toBeNull()
    expect(ds!.points).toHaveLength(1)
  })

  it('invalid custom dataset yields null instead of throwing', () => {
    saveCustomDataset('{ broken')
    expect(loadCustomDataset()).toBeNull()
  })

  it('dataset failing validation yields null', () => {
    saveCustomDataset(JSON.stringify({ version: 0, regions: [], points: [] }))
    expect(loadCustomDataset()).toBeNull()
  })

  it('clear returns to bundled dataset', () => {
    saveCustomDataset(
      JSON.stringify({
        version: 1,
        regions: [{ id: 'a', name: 'A' }],
        points: [{ id: 'p', name: 'P', lat: 22.3, lng: 114.1, region_id: 'a', category: 'view' }],
      }),
    )
    clearCustomDataset()
    expect(loadCustomDataset()).toBeNull()
  })
})

describe('storage / import export', () => {
  beforeEach(() => {
    installLocalStorage()
  })

  it('export then import round trips', () => {
    const json = exportCheckInsJson([sample], 12345)
    const parsed = parseImportedCheckIns(json)
    expect(parsed).not.toBeNull()
    expect(parsed!).toHaveLength(1)
    expect(parsed![0]!.poiId).toBe('hki-peak')
    expect(parsed![0]!.method).toBe(CheckInMethod.AUTO)
  })

  it('export includes exportedAt', () => {
    const json = exportCheckInsJson([sample], 999)
    expect(JSON.parse(json).exportedAt).toBe(999)
  })

  it('malformed import yields null', () => {
    expect(parseImportedCheckIns('{ not json')).toBeNull()
    expect(parseImportedCheckIns('null')).toBeNull()
    expect(parseImportedCheckIns('{"checkIns":"nope"}')).toBeNull()
  })

  it('import skips rows with invalid method or missing fields', () => {
    const json = JSON.stringify({
      checkIns: [
        sample,
        { ...sample, poiId: 'bad-method', method: 'TELEPORT' },
        { poiId: 'incomplete' },
      ],
    })
    const parsed = parseImportedCheckIns(json)
    expect(parsed!).toHaveLength(1)
    expect(parsed![0]!.poiId).toBe('hki-peak')
  })
})
