import { describe, expect, it } from 'vitest'
import { createExpression } from '@maplibre/maplibre-gl-style-spec'
import { buildingHeightPaint } from './buildingHeight'
import { villageFilter } from './buildingFilter'
import offsets from '../../../public/data/building-offsets.json'

function compile(expression: unknown) {
  const result = createExpression(expression)
  if (result.result === 'error') throw new Error(JSON.stringify(result.value))
  return (properties: Record<string, unknown>) =>
    result.value.evaluate({ zoom: 16 }, { type: 'Polygon', properties })
}

const paint = buildingHeightPaint(offsets)
const base = compile(paint['fill-extrusion-base'])
const roof = compile(paint['fill-extrusion-height'])

describe('按實際 MapLibre 表達式驗證相對地面端點', () => {
  it.each([
    { BaseHeight: 445.3, TopHeight: 448.6, height_m: 3.3, BuildingCSUID: '3381414310T20050430' },
    { BaseHeight: 405.7, TopHeight: 413.3, height_m: 7.6, BuildingCSUID: '3402913939T20050430' },
    { BaseHeight: 100, TopHeight: 120, height_m: 20, BuildingCSUID: 'slope' },
  ])('坡地不能把 $BaseHeight 米海拔再加一次', p => {
    expect(base(p)).toBe(0)
    expect(roof(p)).toBeCloseTo(p.height_m)
  })

  it('IFC 二期塔樓和裙樓共用 5.8m 基準，不削平塔底或限制高樓', () => {
    const tower = { BuildingCSUID: '3445416270T20050430', BaseHeight: 29.7, TopHeight: 408.2, height_m: 378.5 }
    const podium = { BuildingCSUID: '3428516348P20050905', BaseHeight: 5.8, TopHeight: 46.4, height_m: 40.6 }
    expect(base(podium)).toBe(0)
    expect(roof(podium)).toBeCloseTo(40.6)
    expect(base(tower)).toBeCloseTo(23.9)
    expect(roof(tower)).toBeCloseTo(402.4)
    expect(roof(tower) - base(tower)).toBeCloseTo(378.5)
    expect(roof({ height_m: 500 })).toBe(500)
  })

  it.each([
    [{ BaseHeight: -5, TopHeight: 2 }, 7],
    [{ height_m: -5, BaseHeight: 455, TopHeight: 462 }, 7],
    [{ height_m: Infinity, Storeys: 4 }, 12],
    [{ height_m: NaN, TopHeight: 450 }, 3],
    [{ height_m: 'bad', BaseHeight: 450, TopHeight: 430 }, 3],
    [{ height_m: 0, Storeys: -1 }, 3],
    [{ BuildingCSUID: '3382314313T20080225' }, 3],
  ] as const)('缺值或無效值時不倒置：%j', (p, expected) => {
    expect(roof(p) - base(p)).toBeCloseTo(expected)
  })

  it('只過濾確知低層的無名建築，缺層數不等於零層', () => {
    const show = compile(villageFilter())
    expect(show({})).toBe(true)
    expect(show({ Storeys: 2 })).toBe(false)
    expect(show({ Storeys: 2, BuildingNameTC: '山頂小學' })).toBe(true)
  })
})
