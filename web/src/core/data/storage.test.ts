import { beforeEach, describe, expect, it } from 'vitest'
import {
  ACCURACY_MAX_M,
  ACCURACY_MIN_M,
  BACKUP_FORMAT_VERSION,
  DEFAULT_SETTINGS,
  SETTINGS_VERSION,
  clearCheckIns,
  clearCustomDataset,
  exportBackup,
  exportCheckInsJson,
  loadCheckIns,
  loadCustomDataset,
  loadCustomDatasetRaw,
  loadSettings,
  mergeCheckIns,
  parseBackup,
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

  it('new display fields default correctly', () => {
    const s = loadSettings()
    expect(s.themeMode).toBe('auto')
    expect(s.dayStartHour).toBe(6)
    expect(s.nightStartHour).toBe(18)
    expect(s.show3dBuildings).toBe(true)
    expect(s.showDiningLabels).toBe(false)
    expect(s.showShoppingLabels).toBe(false)
    expect(s.lang).toBeNull()
  })

  it('round trips saved settings', () => {
    saveSettings({ ...DEFAULT_SETTINGS, accuracyThresholdM: 80, manualModeOnly: true })
    const s = loadSettings()
    expect(s.accuracyThresholdM).toBe(80)
    expect(s.manualModeOnly).toBe(true)
  })

  it('境外淡化預設關閉（v2）', () => {
    // 使用者 2026-12-12 要求「境外陸地恢復正常」
    expect(DEFAULT_SETTINGS.dimOutside).toBe(false)
    expect(loadSettings().dimOutside).toBe(false)
  })

  it('v1 → v2 遷移：舊設置的 dimOutside 一律降為 false', () => {
    // 模擬舊用戶的 localStorage（沒有 settingsVersion，且 dimOutside=true）
    const legacy = { ...DEFAULT_SETTINGS, dimOutside: true }
    delete (legacy as Partial<typeof legacy>).settingsVersion
    localStorage.setItem('wanyou.settings.v1', JSON.stringify(legacy))
    const s = loadSettings()
    expect(s.dimOutside).toBe(false)
    expect(s.settingsVersion).toBe(SETTINGS_VERSION)
  })

  it('遷移後寫回版本號，不重複降級', () => {
    const legacy = { ...DEFAULT_SETTINGS, dimOutside: true }
    delete (legacy as Partial<typeof legacy>).settingsVersion
    localStorage.setItem('wanyou.settings.v1', JSON.stringify(legacy))
    loadSettings()
    // 寫回後應帶版本號
    const raw = JSON.parse(localStorage.getItem('wanyou.settings.v1')!)
    expect(raw.settingsVersion).toBe(SETTINGS_VERSION)
    expect(raw.dimOutside).toBe(false)

    // 使用者自己開啟後，不應被再次降級
    saveSettings({ ...DEFAULT_SETTINGS, dimOutside: true, settingsVersion: SETTINGS_VERSION })
    expect(loadSettings().dimOutside).toBe(true)
  })

  it('round trips new display fields', () => {
    saveSettings({
      ...DEFAULT_SETTINGS,
      themeMode: 'dark',
      dayStartHour: 7,
      nightStartHour: 19,
      show3dBuildings: false,
      showDiningLabels: true,
      showShoppingLabels: true,
      lang: 'ja',
    })
    const s = loadSettings()
    expect(s.themeMode).toBe('dark')
    expect(s.dayStartHour).toBe(7)
    expect(s.nightStartHour).toBe(19)
    expect(s.show3dBuildings).toBe(false)
    expect(s.showDiningLabels).toBe(true)
    expect(s.showShoppingLabels).toBe(true)
    expect(s.lang).toBe('ja')
  })

  it('clamps out of range accuracy', () => {
    saveSettings({ ...DEFAULT_SETTINGS, accuracyThresholdM: 9999 })
    expect(loadSettings().accuracyThresholdM).toBe(ACCURACY_MAX_M)

    saveSettings({ ...DEFAULT_SETTINGS, accuracyThresholdM: 1 })
    expect(loadSettings().accuracyThresholdM).toBe(ACCURACY_MIN_M)
  })

  it('clamps out of range hours', () => {
    saveSettings({ ...DEFAULT_SETTINGS, dayStartHour: -5, nightStartHour: 99 })
    const s = loadSettings()
    expect(s.dayStartHour).toBe(0)
    expect(s.nightStartHour).toBe(23)
  })

  it('falls back for invalid theme mode and language', () => {
    localStorage.setItem(
      'wanyou.settings.v1',
      JSON.stringify({ themeMode: 'sepia', lang: 'ko' }),
    )
    const s = loadSettings()
    expect(s.themeMode).toBe('auto')
    expect(s.lang).toBeNull()
  })

  it('legacy settings without new fields upgrade seamlessly', () => {
    // 舊用戶的設定只有兩個欄位
    localStorage.setItem(
      'wanyou.settings.v1',
      JSON.stringify({ accuracyThresholdM: 100, manualModeOnly: true }),
    )
    const s = loadSettings()
    expect(s.accuracyThresholdM).toBe(100)
    expect(s.manualModeOnly).toBe(true)
    // 新欄位全部拿到預設值
    expect(s.themeMode).toBe('auto')
    expect(s.dayStartHour).toBe(6)
    expect(s.show3dBuildings).toBe(true)
    expect(s.lang).toBeNull()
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

const customDatasetRaw = JSON.stringify({
  version: 1,
  regions: [{ id: 'a', name: 'A' }],
  points: [{ id: 'p', name: 'P', lat: 22.3, lng: 114.1, region_id: 'a', category: 'view' }],
})

describe('storage / full backup', () => {
  beforeEach(() => {
    installLocalStorage()
  })

  it('export includes all three data kinds', () => {
    const json = exportBackup(
      [sample],
      { ...DEFAULT_SETTINGS, accuracyThresholdM: 80, manualModeOnly: true },
      customDatasetRaw,
      555,
    )
    const parsed = parseBackup(json)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.backup.formatVersion).toBe(BACKUP_FORMAT_VERSION)
    expect(parsed.backup.exportedAt).toBe(555)
    expect(parsed.backup.checkIns).toHaveLength(1)
    expect(parsed.backup.settings.accuracyThresholdM).toBe(80)
    expect(parsed.backup.settings.manualModeOnly).toBe(true)
    expect(parsed.backup.customDataset).toBe(customDatasetRaw)
  })

  it('round trip preserves data', () => {
    const original: CheckIn[] = [
      sample,
      { ...sample, poiId: 'kln-clock-tower', method: CheckInMethod.MANUAL },
    ]
    const json = exportBackup(original, DEFAULT_SETTINGS, null)
    const parsed = parseBackup(json)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.backup.checkIns).toHaveLength(2)
    expect(parsed.backup.customDataset).toBeNull()
  })

  it('malformed json is rejected with message', () => {
    const r = parseBackup('{ not json')
    expect(r.ok).toBe(false)
    expect(r.ok === false && r.error).toContain('JSON')
  })

  it('array root is rejected', () => {
    expect(parseBackup('[1,2,3]').ok).toBe(false)
  })

  it('missing formatVersion is rejected', () => {
    const r = parseBackup(JSON.stringify({ checkIns: [] }))
    expect(r.ok).toBe(false)
    expect(r.ok === false && r.error).toContain('formatVersion')
  })

  it('newer format version is rejected with clear message', () => {
    const r = parseBackup(JSON.stringify({ formatVersion: 99, checkIns: [] }))
    expect(r.ok).toBe(false)
    expect(r.ok === false && r.error).toContain('v99')
  })

  it('missing checkIns is rejected', () => {
    const r = parseBackup(JSON.stringify({ formatVersion: 1 }))
    expect(r.ok).toBe(false)
    expect(r.ok === false && r.error).toContain('checkIns')
  })

  it('missing settings falls back to defaults', () => {
    const r = parseBackup(JSON.stringify({ formatVersion: 1, checkIns: [] }))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.backup.settings).toEqual(DEFAULT_SETTINGS)
  })

  it('out of range settings are clamped', () => {
    const r = parseBackup(
      JSON.stringify({ formatVersion: 1, checkIns: [], settings: { accuracyThresholdM: 99999 } }),
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.backup.settings.accuracyThresholdM).toBe(ACCURACY_MAX_M)
  })

  it('invalid custom dataset is dropped but checkins survive', () => {
    const r = parseBackup(
      JSON.stringify({ formatVersion: 1, checkIns: [sample], customDataset: '{ broken' }),
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.backup.checkIns).toHaveLength(1)
    expect(r.backup.customDataset).toBeNull()
  })

  it('loadCustomDatasetRaw returns null when absent', () => {
    expect(loadCustomDatasetRaw()).toBeNull()
  })

  it('loadCustomDatasetRaw returns stored raw string', () => {
    saveCustomDataset(customDatasetRaw)
    expect(loadCustomDatasetRaw()).toBe(customDatasetRaw)
  })
})

describe('storage / mergeCheckIns', () => {
  const base: CheckIn = {
    poiId: 'p1',
    firstAt: 1000,
    lastSeenAt: 1000,
    lat: 22.3,
    lng: 114.17,
    accuracyM: 10,
    method: CheckInMethod.MANUAL,
  }

  it('new poi is added', () => {
    const merged = mergeCheckIns([], [base])
    expect(merged).toHaveLength(1)
    expect(merged[0]!.poiId).toBe('p1')
  })

  it('keeps earliest firstAt', () => {
    const merged = mergeCheckIns([base], [{ ...base, firstAt: 500, lastSeenAt: 2000 }])
    expect(merged[0]!.firstAt).toBe(500)
  })

  it('keeps latest lastSeenAt', () => {
    const merged = mergeCheckIns([base], [{ ...base, firstAt: 2000, lastSeenAt: 3000 }])
    expect(merged[0]!.lastSeenAt).toBe(3000)
  })

  it('upgrades manual to auto', () => {
    const merged = mergeCheckIns([base], [{ ...base, method: CheckInMethod.AUTO, lastSeenAt: 2000 }])
    expect(merged[0]!.method).toBe(CheckInMethod.AUTO)
  })

  it('never downgrades auto to manual', () => {
    const existing = { ...base, method: CheckInMethod.AUTO }
    const merged = mergeCheckIns([existing], [{ ...base, method: CheckInMethod.MANUAL, lastSeenAt: 2000 }])
    expect(merged[0]!.method).toBe(CheckInMethod.AUTO)
  })

  it('takes coordinates from the later record', () => {
    const merged = mergeCheckIns([base], [{ ...base, lat: 22.4, lng: 114.2, lastSeenAt: 5000 }])
    expect(merged[0]!.lat).toBe(22.4)
    expect(merged[0]!.lng).toBe(114.2)
  })

  it('keeps existing coordinates when existing is later', () => {
    const merged = mergeCheckIns([base], [{ ...base, lat: 22.4, lng: 114.2, lastSeenAt: 500 }])
    expect(merged[0]!.lat).toBe(22.3)
  })

  it('merges multiple pois without duplication', () => {
    const merged = mergeCheckIns([base], [
      { ...base, poiId: 'p1', lastSeenAt: 2000 },
      { ...base, poiId: 'p2' },
    ])
    expect(merged).toHaveLength(2)
    expect(merged.map((c) => c.poiId).sort()).toEqual(['p1', 'p2'])
  })

  it('empty inputs yield empty result', () => {
    expect(mergeCheckIns([], [])).toEqual([])
  })

  it('does not mutate inputs', () => {
    const existing = [base]
    const incoming = [{ ...base, lastSeenAt: 9999 }]
    mergeCheckIns(existing, incoming)
    expect(existing[0]!.lastSeenAt).toBe(1000)
    expect(incoming[0]!.lastSeenAt).toBe(9999)
  })
})
