import {
  DEFAULT_RADIUS_M,
  categoryFromId,
  POI_CATEGORIES,
  type PoiCategory,
  type PoiDataset,
  type PoiPoint,
} from '../model/Model'

/** 數據集校驗失敗。issues 逐條列出問題，UI 直接展示給導入者。 */
export class PoiDatasetError extends Error {
  readonly issues: string[]

  constructor(issues: string[]) {
    super('POI 數據集校驗失敗：\n' + issues.join('\n'))
    this.name = 'PoiDatasetError'
    this.issues = issues
  }
}

interface DatasetDto {
  version?: number
  generatedAt?: string | null
  regions?: Array<{ id: string; name: string; order?: number }>
  points?: Array<{
    id: string
    name: string
    name_en?: string | null
    lat: number
    lng: number
    radius_m?: number | null
    region_id: string
    category: string
    description?: string | null
    address?: string | null
    enabled?: boolean
  }>
}

/** 半徑上限：超過 1km 的「打卡半徑」在市區會跨街區誤判。 */
export const MAX_RADIUS_M = 1000

export const PoiDatasetParser = {
  /**
   * 解析並校驗；任何問題都拋 [PoiDatasetError]，不返回半成品。
   */
  parse(raw: string): PoiDataset {
    let dto: DatasetDto
    try {
      const parsed: unknown = JSON.parse(raw)
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        throw new Error('根節點不是對象')
      }
      dto = parsed as DatasetDto
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      throw new PoiDatasetError([`JSON 解析失敗：${message}`])
    }

    const issues: string[] = []
    const points = dto.points ?? []
    for (const poi of points) {
      if (categoryFromId(poi.category) === null) {
        issues.push(
          `POI ${poi.id} 的 category 非法：${poi.category}（可選值：` +
            `${POI_CATEGORIES.join(', ')}）`,
        )
      }
    }
    if (issues.length > 0) throw new PoiDatasetError(issues)

    const dataset = toModel(dto)
    const modelIssues = PoiDatasetParser.validate(dataset)
    if (modelIssues.length > 0) throw new PoiDatasetError(modelIssues)
    return dataset
  },

  validate(dataset: PoiDataset): string[] {
    const issues: string[] = []

    if (dataset.version <= 0) {
      issues.push(`version 必須為正整數，當前為 ${dataset.version}`)
    }
    if (dataset.regions.length === 0) {
      issues.push('regions 不能為空')
    }
    if (dataset.points.length === 0) {
      issues.push('points 不能為空')
    }

    const duplicateRegions = countBy(dataset.regions.map((r) => r.id))
    for (const id of duplicateRegions) issues.push(`區域 id 重複：${id}`)

    const duplicatePoints = countBy(dataset.points.map((p) => p.id))
    for (const id of duplicatePoints) issues.push(`POI id 重複：${id}`)

    const regionIds = new Set(dataset.regions.map((r) => r.id))
    for (const poi of dataset.points) {
      if (poi.name.trim().length === 0) issues.push(`POI ${poi.id} 的 name 為空`)
      if (!regionIds.has(poi.regionId)) {
        issues.push(`POI ${poi.id} 引用了不存在的區域 ${poi.regionId}`)
      }
      if (poi.lat < -90 || poi.lat > 90) issues.push(`POI ${poi.id} 的 lat 越界：${poi.lat}`)
      if (poi.lng < -180 || poi.lng > 180) issues.push(`POI ${poi.id} 的 lng 越界：${poi.lng}`)
      if (poi.radiusM <= 0) issues.push(`POI ${poi.id} 的 radiusM 必須大於 0`)
      if (poi.radiusM > MAX_RADIUS_M) {
        issues.push(`POI ${poi.id} 的 radiusM 過大（>${MAX_RADIUS_M}m），會導致誤打卡`)
      }
    }
    return issues
  },
}

function toModel(dto: DatasetDto): PoiDataset {
  return {
    version: dto.version ?? 0,
    generatedAt: dto.generatedAt ?? null,
    regions: (dto.regions ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      order: r.order ?? 0,
    })),
    points: (dto.points ?? []).map((p) => {
      // parse() 已保證 category 合法，這裏取不到即為編程錯誤。
      const category = categoryFromId(p.category)
      if (category === null) {
        throw new Error(`unknown category ${p.category}`)
      }
      return {
        id: p.id,
        name: p.name,
        nameEn: p.name_en ?? null,
        lat: p.lat,
        lng: p.lng,
        radiusM: p.radius_m ?? DEFAULT_RADIUS_M,
        regionId: p.region_id,
        category: category as PoiCategory,
        description: p.description ?? null,
        address: p.address ?? null,
        enabled: p.enabled ?? true,
      } satisfies PoiPoint
    }),
  }
}

/** 返回出現次數 > 1 的 key，保持首次出現順序。 */
function countBy(values: readonly string[]): string[] {
  const counts = new Map<string, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts.entries()].filter(([, c]) => c > 1).map(([k]) => k)
}
