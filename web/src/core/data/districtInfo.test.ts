import { describe, expect, it } from 'vitest'
import {
  districtInfoMap,
  parseDistrictInfo,
} from './districtInfo'
import { DISTRICTS } from './districts'

const valid = {
  id: 'A',
  name: '中西區',
  nameEn: 'Central & Western',
  summary: '香港的門面。',
  tags: ['城市地標', '建築'],
}

describe('parseDistrictInfo', () => {
  it('解析合法資料', () => {
    const r = parseDistrictInfo({ districts: [valid] })
    expect(r).toHaveLength(1)
    expect(r[0]?.name).toBe('中西區')
    expect(r[0]?.tags).toEqual(['城市地標', '建築'])
  })

  it('非物件回傳空陣列', () => {
    expect(parseDistrictInfo(null)).toEqual([])
    expect(parseDistrictInfo('x')).toEqual([])
    expect(parseDistrictInfo({})).toEqual([])
  })

  it('丟棄形狀不符的項目', () => {
    const r = parseDistrictInfo({
      districts: [
        { ...valid, id: 'X' },
        { ...valid, id: 'B', name: '' },
        { ...valid, id: 'C', summary: '' },
      ],
    })
    expect(r).toHaveLength(0)
  })

  it('tags 過濾非字串與空字串', () => {
    const r = parseDistrictInfo({
      districts: [{ ...valid, tags: ['a', '', 123, null] }],
    })
    expect(r[0]?.tags).toEqual(['a'])
  })

  it('tags 缺失時為空陣列', () => {
    const { tags, ...rest } = valid
    const r = parseDistrictInfo({ districts: [rest] })
    expect(r[0]?.tags).toEqual([])
  })
})

describe('districtInfoMap', () => {
  it('建立 id → 資訊的對照表', () => {
    const m = districtInfoMap(parseDistrictInfo({ districts: [valid] }))
    expect(m.get('A')?.name).toBe('中西區')
  })
})

describe('十八區介紹完整性', () => {
  const infos = parseDistrictInfo({
    districts: DISTRICTS.map((d) => ({
      id: d.id,
      name: d.name,
      nameEn: d.nameEn,
      summary: '測試用介紹。',
      tags: ['測試'],
    })),
  })

  it('每個區都有介紹資料', () => {
    expect(infos).toHaveLength(18)
    for (const d of DISTRICTS) {
      expect(infos.some((i) => i.id === d.id)).toBe(true)
    }
  })

  it('介紹與區名一致', () => {
    const map = districtInfoMap(infos)
    for (const d of DISTRICTS) {
      expect(map.get(d.id)?.name).toBe(d.name)
    }
  })
})
