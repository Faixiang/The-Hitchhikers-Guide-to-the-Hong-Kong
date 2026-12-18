import { activeTargets, type Batch, type ManualVisit } from './ManualActions'
import { pointInRing } from '../geo/pointInRing'
import { GeoMath, type GeoFix, type LatLng } from '../geo/Geo'
import type { District, DistrictCode, Landmark } from '../model/District'
import type { MessageKey } from '../../i18n/zh-Hant'

export interface Area {
  id: string
  nameKey: MessageKey
  district: DistrictCode
  kind: 'exploration' | 'residential'
  ring: [number, number][]
}

interface Target extends LatLng {
  id: string
  district: DistrictCode
  radiusM: number
}

export interface Station extends Target {
  kind: 'station'
  exits: LatLng[]
  reveals: string[]
  nameKey: MessageKey
}

export interface Attraction extends Target {
  kind: 'attraction'
  areaId: string
  hintRadiusM: number
  clueKey: MessageKey
  nameKey: MessageKey
  category: Landmark['category']
}

export interface Catalog {
  areas: Area[]
  stations: Station[]
  attractions: Attraction[]
}

export interface Arrival {
  kind: 'station' | 'attraction'
  targetId: string
  district: DistrictCode
  visitedAt: number
  method: 'foreground-geolocation'
  imported?: true
}

export interface Exploration {
  schemaVersion: 2
  arrivals: Arrival[]
  /** 只存首次進入的探索片區，不保存位置或行走軌跡。 */
  enteredAreas?: string[]
  manual?: ManualVisit[]
  batches?: Batch[]
}

export function emptyExploration(): Exploration {
  return { schemaVersion: 2, arrivals: [] }
}

export const MAX_ACCURACY_M = 25
export const MAX_AGE_MS = 15000

export function usableFix(fix: GeoFix | null, now: number): fix is GeoFix {
  return !!fix && Math.abs(fix.lat) <= 90 && Math.abs(fix.lng) <= 180 &&
    Number.isFinite(fix.lat) && Number.isFinite(fix.lng) &&
    Number.isFinite(fix.accuracyM) && fix.accuracyM > 0 && fix.accuracyM <= MAX_ACCURACY_M &&
    Number.isFinite(fix.timestampMs) && fix.timestampMs > 0 &&
    fix.timestampMs <= now && now - fix.timestampMs <= MAX_AGE_MS
}

/** 重訪只結束提示，不新增定位紀錄；與首次到訪共用相同的判定條件。 */
export function confirmedTarget(catalog: Catalog, fix: GeoFix, now: number, foreground: boolean) {
  if (!foreground || !usableFix(fix, now)) return
  const matches = [...catalog.attractions, ...catalog.stations].filter(target => {
    const points = target.kind === 'station' ? target.exits : [target]
    return points.some(p => GeoMath.distanceMeters(fix, p) + fix.accuracyM <= target.radiusM)
  })
  // 重疊或不確定時不猜，也不能因其中一個已到訪而「順便」授予另一個。
  return matches.length === 1 ? matches[0] : undefined
}

/** 只接收本次前景定位；精度圓須完全落在判定範圍內，提示半徑不參與。 */
export function recordFix(state: Exploration, catalog: Catalog, fix: GeoFix | null,
  now: number, foreground: boolean): Exploration {
  if (!foreground || !usableFix(fix, now)) return state
  const entered = new Set(state.enteredAreas)
  for (const area of catalog.areas) {
    if (area.kind === 'exploration' && pointInRing(fix.lng, fix.lat, area.ring)) entered.add(area.id)
  }
  const next = entered.size === (state.enteredAreas?.length ?? 0)
    ? state : { ...state, enteredAreas: [...entered] }
  const hit = confirmedTarget(catalog, fix, now, foreground)
  if (!hit ||
      state.arrivals.some(a => !a.imported && a.kind === hit.kind && a.targetId === hit.id)) return next
  return { ...next, arrivals: [...state.arrivals, {
    kind: hit.kind, targetId: hit.id, district: hit.district,
    visitedAt: Math.trunc(fix.timestampMs), method: 'foreground-geolocation',
  }] }
}

/** 進區、到站、景點定位與有效地圖批次取聯集；住宅片不由路過自動揭示。 */
export function revealedAreas(state: Exploration, catalog: Catalog): Set<string> {
  const ids = new Set(catalog.areas.filter(a => a.kind === 'exploration' &&
    state.enteredAreas?.includes(a.id)).map(a => a.id))
  const revealed = activeTargets(state, 'map')
  for (const area of catalog.areas) if (revealed.has(area.id)) ids.add(area.id)
  for (const a of state.arrivals) {
    if (a.kind === 'station') {
      const station = catalog.stations.find(s => s.id === a.targetId)
      station?.reveals.forEach(id => ids.add(id))
    } else {
      const spot = catalog.attractions.find(s => s.id === a.targetId)
      if (spot && catalog.areas.some(area => area.id === spot.areaId && area.kind === 'exploration')) {
        ids.add(spot.areaId)
      }
    }
  }
  return ids
}

export function percentage(visited: number, total: number): string {
  if (!total) return '—'
  return visited >= total ? '100%' : Math.min(99, Math.round(visited * 100 / total)) + '%'
}

/** 完整指定名單作分母，不限於已揭示景點；站分、舊點數及住宅片不影響百分比。 */
export function explorationProgress(state: Exploration, catalog: Catalog, districts: readonly District[]) {
  const visits = new Set([
    ...state.arrivals.filter(a => a.kind === 'attraction').map(a => a.targetId),
    ...(state.manual ?? []).map(m => m.targetId),
    ...activeTargets(state, 'attractions'),
  ])
  const visited = new Set(catalog.attractions.filter(t => visits.has(t.id)).map(t => t.id))
  const unlockedLandmarks = activeTargets(state, 'landmarks')
  const stations = new Set(state.arrivals.filter(a => a.kind === 'station').map(a => a.targetId))
  function count(spots: Attraction[]) {
    const ids = new Set(spots.map(s => s.id))
    const total = ids.size
    const done = [...ids].filter(id => visited.has(id)).length
    return { done, total, ratio: total ? done / total : 0, percentLabel: percentage(done, total) }
  }
  const rows = districts.map(district => ({
    district, ...count(catalog.attractions.filter(a => a.district === district.id)),
    stationPoints: catalog.stations.filter(s => s.district === district.id && stations.has(s.id)).length,
  }))
  return { ...count(catalog.attractions), rows, visited, stations, unlockedLandmarks, areas: revealedAreas(state, catalog) }
}

export type ExplorationProgress = ReturnType<typeof explorationProgress>
export type ExplorationRow = ExplorationProgress['rows'][number]
