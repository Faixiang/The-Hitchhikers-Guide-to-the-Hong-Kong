import type { Map as MapLibreMap } from 'maplibre-gl'

type Offsets = Record<string, number>

/** 兩個 paint 值都是相對地面的端點；MapLibre 會另加同一份 DEM。 */
export function buildingHeightPaint(offsets: Offsets = {}) {
  const base = ['max', 0, ['number',
    ['get', ['to-string', ['get', 'BuildingCSUID']], ['literal', offsets]], 0]]
  // 原始 HKPD 標高只能相減。缺值不把海拔當樓高；最後才以每層 3m（至少一層）估算。
  const thickness = ['let',
    'measured', ['number', ['get', 'height_m'], 0],
    'difference', ['case', ['all',
      ['==', ['typeof', ['get', 'TopHeight']], 'number'],
      ['==', ['typeof', ['get', 'BaseHeight']], 'number']],
    ['-', ['get', 'TopHeight'], ['get', 'BaseHeight']], 0],
    'floors', ['number', ['get', 'Storeys'], 0],
    ['case',
      positive('measured'), ['var', 'measured'],
      positive('difference'), ['var', 'difference'],
      positive('floors'), ['*', ['var', 'floors'], 3], 3]]
  return {
    'fill-extrusion-base': base,
    'fill-extrusion-height': ['+', base, thickness],
  }
}

function positive(name: string) {
  return ['all', ['>', ['var', name], 0], ['<', ['var', name], Number.MAX_VALUE]]
}

// 同一塔樓所有 zoom / 切片共用地政總署裙樓基準；不阻塞 2D 首屏。
let pending: Promise<Offsets> | undefined
const applied = new WeakSet<MapLibreMap>()

export async function applyBuildingOffsets(map: MapLibreMap, disposed: () => boolean) {
  if (applied.has(map)) return
  pending ??= fetch('/data/building-offsets.json').then(async response => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.json() as Offsets
  })
  let offsets: Offsets
  try {
    offsets = await pending
  } catch (error) {
    pending = undefined
    console.warn('未能載入裙樓高度，暫以樓身高度顯示', error)
    return
  }
  if (disposed() || !map.getLayer('buildings-3d')) return
  const paint = buildingHeightPaint(offsets)
  for (const key of ['fill-extrusion-height', 'fill-extrusion-base'] as const) {
    map.setPaintProperty('buildings-3d', key, paint[key] as never)
  }
  applied.add(map)
}
