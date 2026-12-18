import type { Catalog, Exploration } from './Exploration'
import type { Landmark } from '../model/District'
import { pointInRing } from '../geo/pointInRing'

export type BatchKind = 'map' | 'landmarks' | 'attractions'
export interface Batch {
  id: string
  kind: BatchKind
  scope: string // *、行政區碼、探索片 ID
  targets: string[] // 執行當刻的明確清單，不隨日後擴充而解鎖新項目
  createdAt: number
  revokedAt?: number
  imported?: true
}

export interface ManualVisit {
  targetId: string
  visitedAt: number
  imported?: true
}

export function batchTargets(kind: BatchKind, scope: string, catalog: Catalog,
  guide: readonly Pick<Landmark, 'id' | 'district' | 'lat' | 'lng'>[]) {
  const all = scope === '*'
  const area = catalog.areas.find(a => a.id === scope && a.kind === 'exploration')
  if (kind === 'attractions') return all ? catalog.attractions.map(a => a.id) : []
  if (kind === 'map') return catalog.areas
    .filter(a => all || (area ? a.id === area.id : a.district === scope)).map(a => a.id)
  return guide.filter(l => all || (area
    ? l.district === area.district && pointInRing(l.lng, l.lat, area.ring)
    : l.district === scope)).map(l => l.id)
}

export type Action =
  | { type: 'mark'; id: string }
  | { type: 'batch'; kind: BatchKind; scope: string; id: string }
  | { type: 'undo'; id: string }

export function applyAction(state: Exploration, action: Action, catalog: Catalog,
  guide: readonly Landmark[], now: number): Exploration {
  const batches = state.batches ?? []
  const manual = state.manual ?? []
  switch (action.type) {
    case 'mark':
      if (!catalog.attractions.some(a => a.id === action.id) ||
          manual.some(m => m.targetId === action.id && !m.imported)) return state
      return { ...state, manual: [...manual, { targetId: action.id, visitedAt: now }] }
    case 'batch': {
      const targets = batchTargets(action.kind, action.scope, catalog, guide)
      if (!targets.length || batches.some(b => b.id === action.id)) return state
      const batch: Batch = { kind: action.kind, scope: action.scope, id: action.id, targets, createdAt: now }
      return { ...state, batches: [...batches, batch] }
    }
    case 'undo':
      if (!batches.some(b => b.id === action.id && !b.revokedAt)) return state
      // 留下撤回標記，舊備份再次匯入時不可復活該筆操作。
      return { ...state, batches: batches.map(b => b.id === action.id ? { ...b, revokedAt: now } : b) }
  }
}

export function activeTargets(state: Exploration, kind: BatchKind) {
  return new Set((state.batches ?? []).filter(b => b.kind === kind && !b.revokedAt).flatMap(b => b.targets))
}
