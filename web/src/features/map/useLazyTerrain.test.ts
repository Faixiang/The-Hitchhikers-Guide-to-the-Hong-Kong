import { describe, expect, it } from 'vitest'
import type { Map as MapLibreMap } from 'maplibre-gl'
import { bindLazyTerrain, TERRAIN_PITCH_THRESHOLD } from './useLazyTerrain'

function fixture() {
  let pitch = 0
  let terrain: { source: string } | null = null
  const calls: (string | null)[] = []
  const listeners = new Map<string, () => void>()
  const map = {
    getPitch: () => pitch,
    getTerrain: () => terrain,
    getSource: (id: string) => id === 'terrain' ? {} : undefined,
    setTerrain: (value: typeof terrain) => {
      terrain = value
      calls.push(value?.source ?? null)
    },
    on: (name: string, fn: () => void) => listeners.set(name, fn),
    off: (name: string) => listeners.delete(name),
  } as unknown as MapLibreMap
  return { map, calls, listeners, tilt(value: number) { pitch = value; listeners.get('pitch')?.() } }
}

describe('延遲載入及設定切換', () => {
  it('首屏不載入，超過 1° 才載入一次，返回俯視不反覆重載', () => {
    const { map, calls, listeners, tilt } = fixture()
    const stop = bindLazyTerrain(map, true)
    expect(TERRAIN_PITCH_THRESHOLD).toBe(1)
    tilt(1)
    expect(calls).toEqual([])
    tilt(55)
    tilt(0)
    tilt(55)
    expect(calls).toEqual(['terrain'])
    stop()
    expect(map.getTerrain()).toBeNull()
    expect(listeners.size).toBe(0)
  })

  it('關閉進站，已傾斜時同頁開 → 關 → 開，不等下一次移動', () => {
    const { map, calls, tilt } = fixture()
    bindLazyTerrain(map, false)()
    tilt(55)
    const stop = bindLazyTerrain(map, true)
    expect(map.getTerrain()?.source).toBe('terrain')
    stop()
    bindLazyTerrain(map, false)()
    expect(map.getTerrain()).toBeNull()
    bindLazyTerrain(map, true)
    expect(calls).toEqual(['terrain', null, 'terrain'])
  })

  it('解除待命後再傾斜不會啟動，關閉亦能卸載既有地形', () => {
    const { map, calls, tilt } = fixture()
    bindLazyTerrain(map, true)()
    tilt(55)
    expect(calls).toEqual([])
    map.setTerrain({ source: 'terrain' })
    bindLazyTerrain(map, false)()
    bindLazyTerrain(map, false)()
    expect(calls).toEqual(['terrain', null])
  })

  it('已移除的地圖不再呼叫 setTerrain', () => {
    const { map, calls, listeners, tilt } = fixture()
    tilt(55)
    const stop = bindLazyTerrain(map, true)
    listeners.get('remove')?.()
    stop()
    expect(calls).toEqual(['terrain'])
  })
})
