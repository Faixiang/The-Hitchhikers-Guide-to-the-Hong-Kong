import { describe, expect, it } from 'vitest'
import { PoiCategory } from '../model/Model'
import { PoiDatasetError, PoiDatasetParser } from './PoiDatasetParser'

describe('PoiDatasetParser', () => {
  /** 基準數據集。用對象構造變體，避免依賴 JSON 字符串的空格格式。 */
  function baseDataset() {
    return {
      version: 1,
      generatedAt: '2026-01-01',
      regions: [
        { id: 'hk-island', name: '港島', order: 1 },
        { id: 'kowloon', name: '九龍', order: 2 },
      ],
      points: [
        {
          id: 'hk-clock-tower',
          name: '尖沙咀鐘樓',
          name_en: 'Clock Tower',
          lat: 22.2952,
          lng: 114.1694,
          region_id: 'kowloon',
          category: 'landmark',
          description: '九廣鐵路僅存的記憶',
        },
      ],
    }
  }

  type Dataset = ReturnType<typeof baseDataset>

  /** 深拷貝並施加變更，再序列化為 JSON 字符串。 */
  function withChange(mutate: (d: Dataset) => void): string {
    const draft = baseDataset()
    mutate(draft)
    return JSON.stringify(draft)
  }

  const validJson = JSON.stringify(baseDataset())

  /** 捕獲解析拋出的 PoiDatasetError；未拋出則測試失敗。 */
  function expectParseError(raw: string): PoiDatasetError {
    let caught: unknown
    try {
      PoiDatasetParser.parse(raw)
    } catch (e) {
      caught = e
    }
    expect(caught).toBeInstanceOf(PoiDatasetError)
    return caught as PoiDatasetError
  }

  it('valid dataset parses', () => {
    const dataset = PoiDatasetParser.parse(validJson)
    expect(dataset.version).toBe(1)
    expect(dataset.regions).toHaveLength(2)
    expect(dataset.points).toHaveLength(1)

    const poi = dataset.points[0]!
    expect(poi.id).toBe('hk-clock-tower')
    expect(poi.nameEn).toBe('Clock Tower')
    expect(poi.category).toBe(PoiCategory.LANDMARK)
    expect(poi.radiusM).toBe(100)
    expect(poi.enabled).toBe(true)
  })

  it('unknown category is rejected with message', () => {
    const bad = withChange((d) => {
      d.points[0]!.category = 'castle'
    })
    const error = expectParseError(bad)
    expect(error.issues[0]).toContain('category 非法')
  })

  it('duplicate poi id is rejected', () => {
    const bad = JSON.stringify({
      version: 1,
      regions: [{ id: 'a', name: 'A' }],
      points: [
        { id: 'p', name: 'P1', lat: 22.3, lng: 114.1, region_id: 'a', category: 'view' },
        { id: 'p', name: 'P2', lat: 22.31, lng: 114.11, region_id: 'a', category: 'view' },
      ],
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('POI id 重複'))).toBe(true)
  })

  it('unknown region reference is rejected', () => {
    const bad = withChange((d) => {
      d.points[0]!.region_id = 'mars'
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('不存在的區域'))).toBe(true)
  })

  it('latitude out of range is rejected', () => {
    const bad = withChange((d) => {
      d.points[0]!.lat = 95.0
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('lat 越界'))).toBe(true)
  })

  it('longitude out of range is rejected', () => {
    const bad = withChange((d) => {
      d.points[0]!.lng = 195.0
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('lng 越界'))).toBe(true)
  })

  it('zero radius is rejected', () => {
    const bad = withChange((d) => {
      Object.assign(d.points[0]!, { radius_m: 0 })
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('radiusM 必須大於 0'))).toBe(true)
  })

  it('oversized radius is rejected', () => {
    const bad = withChange((d) => {
      Object.assign(d.points[0]!, { radius_m: 5000 })
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('radiusM 過大'))).toBe(true)
  })

  it('blank name is rejected', () => {
    const bad = withChange((d) => {
      d.points[0]!.name = '  '
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('name 為空'))).toBe(true)
  })

  it('zero version is rejected', () => {
    const bad = withChange((d) => {
      d.version = 0
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('version'))).toBe(true)
  })

  it('malformed json produces a single readable issue', () => {
    const error = expectParseError('{ not json')
    expect(error.issues[0]).toContain('JSON 解析失敗')
  })

  it('empty points array is rejected', () => {
    const bad = JSON.stringify({
      version: 1,
      regions: [{ id: 'a', name: 'A' }],
      points: [],
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('points 不能為空'))).toBe(true)
  })

  it('empty regions array is rejected', () => {
    const bad = JSON.stringify({
      version: 1,
      regions: [],
      points: [
        { id: 'p', name: 'P', lat: 22.3, lng: 114.1, region_id: 'a', category: 'view' },
      ],
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('regions 不能為空'))).toBe(true)
  })

  it('duplicate region id is rejected', () => {
    const bad = JSON.stringify({
      version: 1,
      regions: [
        { id: 'a', name: 'A' },
        { id: 'a', name: 'A2' },
      ],
      points: [
        { id: 'p', name: 'P', lat: 22.3, lng: 114.1, region_id: 'a', category: 'view' },
      ],
    })
    const error = expectParseError(bad)
    expect(error.issues.some((i) => i.includes('區域 id 重複'))).toBe(true)
  })

  // --- 以下為 Web 版增量用例，不計入 Android 版 12 條基線 ---

  it('unknown keys are ignored', () => {
    const raw = JSON.stringify({
      version: 1,
      regions: [{ id: 'a', name: 'A' }],
      points: [
        {
          id: 'p',
          name: 'P',
          lat: 22.3,
          lng: 114.1,
          region_id: 'a',
          category: 'view',
          unknown_field: 'should be ignored',
        },
      ],
      another_unknown: 123,
    })
    const dataset = PoiDatasetParser.parse(raw)
    expect(dataset.points).toHaveLength(1)
    expect(dataset.points[0]!.id).toBe('p')
  })

  it('null optional fields are accepted', () => {
    const raw = JSON.stringify({
      version: 1,
      generatedAt: null,
      regions: [{ id: 'a', name: 'A' }],
      points: [
        {
          id: 'p',
          name: 'P',
          name_en: null,
          lat: 22.3,
          lng: 114.1,
          radius_m: null,
          region_id: 'a',
          category: 'view',
          description: null,
          address: null,
          enabled: null,
        },
      ],
    })
    const dataset = PoiDatasetParser.parse(raw)
    const poi = dataset.points[0]!
    expect(poi.nameEn).toBeNull()
    expect(poi.radiusM).toBe(100)
    expect(poi.description).toBeNull()
    expect(poi.address).toBeNull()
    expect(poi.enabled).toBe(true)
  })
})
