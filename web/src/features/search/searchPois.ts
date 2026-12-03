import { categoryLabel, type PoiCategory, type PoiDataset, type PoiPoint } from '../../core/model/Model'

/**
 * 地點檢索（S3）。
 *
 * 設計原則：
 * 1. 純函數、無 DOM 依賴 → 可直接單元測試。
 * 2. 資料源為自建 POI 清單（28 個）；日後可擴充為底圖地名索引。
 * 3. 支援繁體中文、英文、分類名、區域名多維比對。
 * 4. 排序採「相關度優先，其次距離」，空查詢回傳全部（供清單瀏覽）。
 */

/** 單筆搜尋結果。 */
export interface SearchResult {
  poi: PoiPoint
  /** 相關度分數，越高越相關。 */
  score: number
  /** 與查詢中心的距離（米）；未提供中心時為 null。 */
  distanceM: number | null
}

export interface SearchOptions {
  /** 查詢字串。 */
  query: string
  /** 搜尋中心（通常為使用者位置）；用於距離排序。 */
  center?: { lat: number; lng: number } | null
  /** 最多回傳幾筆。 */
  limit?: number
}

/** 預設回傳筆數上限。 */
export const DEFAULT_SEARCH_LIMIT = 20

/**
 * 正規化查詢字串：轉小寫、去前後空白、壓縮內部空白。
 *
 * 英文大小寫不敏感；中文不受影響。
 */
export function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * 計算單一 POI 與查詢字串的相關度。
 *
 * 分數階梯（越高越相關）：
 * - 200  名稱完全相同
 * - 150  名稱以查詢開頭
 * - 120  名稱包含查詢
 * - 100  英文名完全相同
 * -  80  英文名以查詢開頭
 * -  60  英文名包含查詢
 * -  40  分類中文名包含查詢（如搜「廟宇」）
 * -  30  描述包含查詢
 * -  20  區域名包含查詢（如搜「九龍」）
 * -   0  不相關
 *
 * 多詞查詢（「尖沙咀 鐘樓」）取各詞分數之和，鼓勵全部命中。
 */
export function scorePoi(
  poi: PoiPoint,
  query: string,
  regionName: string,
): number {
  const q = normalizeQuery(query)
  if (q.length === 0) return 0

  const name = poi.name.toLowerCase()
  const nameEn = (poi.nameEn ?? '').toLowerCase()
  const category = categoryLabel(poi.category).toLowerCase()
  const description = (poi.description ?? '').toLowerCase()
  const region = regionName.toLowerCase()

  const terms = q.split(' ').filter((t) => t.length > 0)
  let total = 0

  for (const term of terms) {
    let best = 0
    if (name === term) best = 200
    else if (name.startsWith(term)) best = 150
    else if (name.includes(term)) best = 120
    else if (nameEn.length > 0 && nameEn === term) best = 100
    else if (nameEn.length > 0 && nameEn.startsWith(term)) best = 80
    else if (nameEn.length > 0 && nameEn.includes(term)) best = 60
    else if (category.includes(term)) best = 40
    else if (description.includes(term)) best = 30
    else if (region.includes(term)) best = 20

    // 任一詞完全沒命中 → 該 POI 不算相關（避免「尖沙咀 廟街」只命中一半）
    if (best === 0) return 0
    total += best
  }

  return total
}

/**
 * 在資料集中搜尋 POI。
 *
 * 回傳依相關度降序排列；相關度相同時依距離升序。
 * 空查詢回傳全部（依距離或名稱排序），供清單瀏覽使用。
 */
export function searchPois(
  dataset: PoiDataset | null,
  options: SearchOptions,
): SearchResult[] {
  const { query, center = null, limit = DEFAULT_SEARCH_LIMIT } = options

  if (!dataset) return []

  const regionNameById = new Map(dataset.regions.map((r) => [r.id, r.name]))
  const q = normalizeQuery(query)

  const results: SearchResult[] = []

  for (const poi of dataset.points) {
    if (!poi.enabled) continue

    const distanceM = center
      ? haversineMeters(center.lat, center.lng, poi.lat, poi.lng)
      : null

    if (q.length === 0) {
      // 空查詢：全部列出，給清單瀏覽用
      results.push({ poi, score: 0, distanceM })
      continue
    }

    const score = scorePoi(poi, q, regionNameById.get(poi.regionId) ?? '')
    if (score > 0) {
      results.push({ poi, score, distanceM })
    }
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    // 同分時：有距離者依距離升序；無距離者依名稱
    if (a.distanceM !== null && b.distanceM !== null) {
      if (a.distanceM !== b.distanceM) return a.distanceM - b.distanceM
    }
    return a.poi.name.localeCompare(b.poi.name, 'zh-Hant')
  })

  return results.slice(0, limit)
}

/** Haversine 距離（米）。與 core/geo 的實作等價，此處獨立以避免跨層依賴。 */
function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371008.8
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** 供輸入框使用的自動完成建議（取前 N 筆名稱）。 */
export function suggestPois(
  dataset: PoiDataset | null,
  query: string,
  limit = 6,
): SearchResult[] {
  return searchPois(dataset, { query, limit })
}

/** 判斷查詢是否有結果（供空狀態顯示用）。 */
export function hasResults(results: readonly SearchResult[]): boolean {
  return results.length > 0
}

/** 分類的中文名稱（供結果標籤顯示）。 */
export function categoryText(category: PoiCategory): string {
  return categoryLabel(category)
}
