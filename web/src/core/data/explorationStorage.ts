import { emptyExploration, type Exploration, type Arrival } from '../explore/Exploration'
import { batchTargets, type ManualVisit, type Batch } from '../explore/ManualActions'
import { DISTRICTS } from './districts'
import type { Landmark, UnlockedState } from '../model/District'
import { loadUnlockedState, normalizeUnlockedState } from './unlockStorage'
import { northPointPilot } from './northPointPilot'

// 未實地核實的測試進度有專屬命名空間，不能升格為正式紀錄。
export const PILOT_KEY = 'wanyou.exploration.v2.test.north-point'

export interface PilotData {
  scope: 'north-point-test'
  exploration: Exploration
  legacyUnlocked: UnlockedState
}

function mergeLegacy(local: UnlockedState, other: UnlockedState): UnlockedState {
  return {
    landmarks: [...new Set([...local.landmarks, ...other.landmarks])],
    districts: [...new Set([...local.districts, ...other.districts])],
    visitedDistricts: [...new Set([...(local.visitedDistricts ?? []), ...(other.visitedDistricts ?? [])])],
    explore: Math.max(local.explore, other.explore),
  }
}

export function parsePilot(raw: unknown, imported: boolean, guide?: readonly Landmark[]): PilotData | null {
  if (!raw || typeof raw !== 'object') return null
  const data = raw as Partial<PilotData>
  const state = data.exploration
  if (data.scope !== 'north-point-test' || state?.schemaVersion !== 2 ||
      !Array.isArray(state.arrivals) || !data.legacyUnlocked) return null
  const catalog = [...northPointPilot.stations, ...northPointPilot.attractions]
  const arrivals: Arrival[] = []
  for (const a of state.arrivals) {
    if (!a || a.method !== 'foreground-geolocation' || !Number.isSafeInteger(a.visitedAt) ||
        a.visitedAt <= 0 || a.visitedAt > Date.now()) return null
    const target = catalog.find(t => t.kind === a.kind && t.id === a.targetId)
    if (!target || target.district !== a.district) return null
    arrivals.push({
      kind: target.kind, targetId: target.id, district: target.district,
      method: a.method, visitedAt: a.visitedAt, ...((imported || a.imported) ? { imported: true } : {}),
    })
  }
  const areas = state.enteredAreas ?? []
  if (!Array.isArray(areas) || areas.some(id => !northPointPilot.areas.some(
    a => a.kind === 'exploration' && a.id === id))) return null
  const manual: ManualVisit[] = []
  if (!Array.isArray(state.manual ?? []) || !Array.isArray(state.batches ?? [])) return null
  for (const entry of state.manual ?? []) {
    if (!entry || !validTime(entry.visitedAt) ||
        !northPointPilot.attractions.some(a => a.id === entry.targetId)) return null
    manual.push({ targetId: entry.targetId, visitedAt: entry.visitedAt,
      ...((imported || entry.imported) ? { imported: true } : {}) })
  }
  const batches: Batch[] = []
  const batchIds = new Set<string>()
  for (const b of state.batches ?? []) {
    if (!b || typeof b.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(b.id) || batchIds.has(b.id) ||
        !validTime(b.createdAt) || (b.revokedAt !== undefined && !validTime(b.revokedAt)) ||
        !Array.isArray(b.targets) || !b.targets.length || !validTargets(b, guide)) return null
    batchIds.add(b.id)
    batches.push({ id: b.id, kind: b.kind, scope: b.scope, createdAt: b.createdAt,
      targets: [...new Set(b.targets)], ...(b.revokedAt ? { revokedAt: b.revokedAt } : {}),
      ...((imported || b.imported) ? { imported: true } : {}) })
  }
  return { scope: data.scope, exploration: { schemaVersion: 2, arrivals: unique(arrivals),
      enteredAreas: [...new Set(areas)], manual: unique(manual), batches },
    legacyUnlocked: normalizeUnlockedState(data.legacyUnlocked) }
}

function validTime(value: number) {
  return Number.isSafeInteger(value) && value > 0 && value <= Date.now()
}

function validTargets(batch: Batch, guide?: readonly Landmark[]) {
  const all = batch.scope === '*'
  const area = northPointPilot.areas.find(a => a.id === batch.scope && a.kind === 'exploration')
  if (batch.kind === 'attractions') return all &&
    batch.targets.every(id => northPointPilot.attractions.some(a => a.id === id))
  if (batch.kind === 'map') return batch.targets.every(id => northPointPilot.areas.some(a =>
    a.id === id && (all || (area ? area.id === id : batch.scope === a.district))))
  if (batch.kind !== 'landmarks') return false
  // 匯入片區批次時按實際地標座標重驗；不能僅因同區就接受片區外的 ID。
  if (area && guide) {
    const allowed = new Set(batchTargets('landmarks', area.id, northPointPilot, guide))
    return batch.targets.every(id => allowed.has(id))
  }
  return batch.targets.every(id => DISTRICTS.some(d =>
    (all || (area?.district ?? batch.scope) === d.id) && d.landmarks.includes(id)))
}

// 本機及匯入各保留首次紀錄；同目標的完成度另以 Set 去重。
function unique<T extends ManualVisit | Arrival>(entries: T[]): T[] {
  const result = new Map<string, T>()
  for (const a of entries) {
    const key = ('kind' in a ? a.kind : 'manual') + ':' + a.targetId + ':' + !!a.imported
    const prior = result.get(key)
    if (!prior || a.visitedAt < prior.visitedAt) result.set(key, a)
  }
  // 匯回自己的同一份備份時，不多出一條時間與來源均相同的複本。
  return [...result.values()].filter(entry => {
    if (!entry.imported) return true
    const localKey = ('kind' in entry ? entry.kind : 'manual') + ':' + entry.targetId + ':false'
    return result.get(localKey)?.visitedAt !== entry.visitedAt
  }).sort((a, b) => Number(!!a.imported) - Number(!!b.imported))
}

function mergeBatches(local: Batch[] = [], incoming: Batch[] = []) {
  const result = new Map(local.map(b => [b.id, b]))
  for (const b of incoming) {
    const old = result.get(b.id)
    if (!old) result.set(b.id, b)
    else if (!old.revokedAt && b.revokedAt && old.kind === b.kind && old.scope === b.scope &&
        old.createdAt === b.createdAt) result.set(b.id, { ...old, revokedAt: b.revokedAt })
  }
  return [...result.values()]
}

export function mergePilot(local: PilotData, incoming: PilotData): PilotData {
  return {
    scope: local.scope,
    exploration: {
      schemaVersion: 2,
      manual: unique([...(local.exploration.manual ?? []), ...(incoming.exploration.manual ?? [])]),
      batches: mergeBatches(local.exploration.batches, incoming.exploration.batches),
      enteredAreas: [...new Set([
        ...(local.exploration.enteredAreas ?? []), ...(incoming.exploration.enteredAreas ?? []),
      ])],
      arrivals: unique([...local.exploration.arrivals, ...incoming.exploration.arrivals]),
    },
    legacyUnlocked: mergeLegacy(local.legacyUnlocked, incoming.legacyUnlocked),
  }
}

export function loadPilot(): PilotData {
  const original: PilotData = {
    scope: 'north-point-test', exploration: emptyExploration(), legacyUnlocked: loadUnlockedState(),
  }
  const raw = localStorage.getItem(PILOT_KEY)
  if (raw === null) return original
  const saved = parsePilot(JSON.parse(raw), false)
  if (!saved) throw new Error('Invalid pilot data')
  return mergePilot(original, saved)
}

export function savePilot(data: PilotData): boolean {
  try {
    localStorage.setItem(PILOT_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
