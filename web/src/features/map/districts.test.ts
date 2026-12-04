import { describe, expect, it } from 'vitest'
import {
  DEFAULT_BUILDING_FILTER,
  VILLAGE_MAX_STOREYS,
  buildingFilter,
  isVillageBuilding,
  villageFilter,
} from './buildingFilter'
import {
  DISTRICT_CODES,
  DISTRICT_NAMES,
  DISTRICT_NAMES_EN,
  allDistrictColors,
  districtColor,
  districtLineColor,
} from './districts'

describe('isVillageBuilding', () => {
  it('unnamed buildings of 3 storeys or fewer are villages', () => {
    expect(isVillageBuilding('', 1)).toBe(true)
    expect(isVillageBuilding('', 2)).toBe(true)
    expect(isVillageBuilding('', 3)).toBe(true)
    expect(isVillageBuilding(null, 1)).toBe(true)
  })

  it('unnamed buildings of 4+ storeys are kept', () => {
    expect(isVillageBuilding('', 4)).toBe(false)
    expect(isVillageBuilding('', 10)).toBe(false)
  })

  it('named buildings are always kept regardless of storeys', () => {
    expect(isVillageBuilding('太平山頂', 1)).toBe(false)
    expect(isVillageBuilding('港鐵中環站', 2)).toBe(false)
  })

  it('unknown storeys are kept (conservative)', () => {
    expect(isVillageBuilding('', null)).toBe(false)
    expect(isVillageBuilding('', undefined)).toBe(false)
    expect(isVillageBuilding('', 0)).toBe(false)
    expect(isVillageBuilding('', Number.NaN)).toBe(false)
  })

  it('whitespace-only name counts as unnamed', () => {
    expect(isVillageBuilding('   ', 1)).toBe(true)
  })

  it('threshold is 3 storeys', () => {
    expect(VILLAGE_MAX_STOREYS).toBe(3)
  })
})

describe('villageFilter', () => {
  it('is a negated all-of filter', () => {
    const f = villageFilter()
    expect(f[0]).toBe('!')
    expect((f[1] as unknown[])[0]).toBe('all')
  })

  it('compares BuildingNameTC to empty string', () => {
    const f = JSON.stringify(villageFilter())
    expect(f).toContain('BuildingNameTC')
    expect(f).toContain('Storeys')
  })
})

describe('buildingFilter', () => {
  it('hide-village returns the village filter', () => {
    expect(buildingFilter('hide-village')).toEqual(villageFilter())
  })

  it('all returns undefined (no filter)', () => {
    expect(buildingFilter('all')).toBeUndefined()
  })

  it('default is hide-village', () => {
    expect(DEFAULT_BUILDING_FILTER).toBe('hide-village')
  })
})

describe('districts', () => {
  it('has exactly 18 district codes', () => {
    expect(DISTRICT_CODES).toHaveLength(18)
    expect(new Set(DISTRICT_CODES).size).toBe(18)
  })

  it('every code has a chinese and english name', () => {
    for (const code of DISTRICT_CODES) {
      expect(DISTRICT_NAMES[code]).toBeTruthy()
      expect(DISTRICT_NAMES_EN[code]).toBeTruthy()
    }
  })

  it('covers the official 18 district names', () => {
    const names = DISTRICT_CODES.map((c) => DISTRICT_NAMES[c])
    expect(names).toContain('中西區')
    expect(names).toContain('觀塘區')
    expect(names).toContain('離島區')
    expect(names).toContain('油尖旺區')
    expect(names).toHaveLength(18)
  })

  it('light and dark themes give different colours', () => {
    for (const code of DISTRICT_CODES) {
      expect(districtColor(code, 'light')).not.toBe(districtColor(code, 'dark'))
    }
  })

  it('all 18 districts have distinct light colours', () => {
    const colors = DISTRICT_CODES.map((c) => districtColor(c, 'light'))
    expect(new Set(colors).size).toBe(18)
  })

  it('unknown code falls back to a neutral colour', () => {
    expect(districtColor('Z', 'light')).toBe('#C8C4BC')
  })

  it('line colours vary by district in light theme', () => {
    const lines = DISTRICT_CODES.map((c) => districtLineColor(c, 'light'))
    expect(new Set(lines).size).toBeGreaterThan(1)
  })

  it('allDistrictColors returns 18 entries with names', () => {
    const all = allDistrictColors('light')
    expect(all).toHaveLength(18)
    expect(all[0]).toHaveProperty('name')
    expect(all[0]).toHaveProperty('nameEn')
    expect(all[0]).toHaveProperty('color')
  })
})
