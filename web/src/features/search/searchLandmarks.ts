import { categoryLabel } from '../../core/model/Model'
import type { Landmark } from '../../core/model/District'
import { findDistrict } from '../../core/data/districts'

/**
 * 地標檢索（v1.0 §2.3）。
 *
 * 與 v0.2 的 `searchPois` 並存：
 * - `searchPois` 搜尋 POI 清單（28 個，全部是「可打卡的點」）
 * - `searchLandmarks` 搜尋地標（52 個，「地區的鑰匙」）
 *
 * v1.0 的主要檢索對象是**地標** —— 它們才有旅遊內容與解鎖價值。
 */

/** 單筆地標搜尋結果。 */
export interface LandmarkSearchResult {
  landmark: Landmark
  /** 相關度分數，越高越相關。 */
  score: number
  /** 與查詢中心的距離（米）；未提供中心時為 null。 */
  distanceM: number | null
  /** 是否已解鎖。 */
  unlocked: boolean
}

export interface LandmarkSearchOptions {
  /** 查詢字串。 */
  query: string
  /** 搜尋中心（通常為使用者位置）；用於距離排序。 */
  center?: { lat: number; lng: number } | null
  /** 已解鎖的地標 id 集合。 */
  unlockedIds?: ReadonlySet<string>
  /** 最多回傳幾筆。 */
  limit?: number
}

/** 預設回傳筆數上限。 */
export const DEFAULT_LANDMARK_SEARCH_LIMIT = 30

/**
 * 正規化查詢字串：轉小寫、去前後空白、壓縮內部空白。
 */
export function normalizeLandmarkQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * 計算單一地標與查詢字串的相關度。
 *
 * 分數階梯（越高越相關）：
 * - 200  名稱完全相同
 * - 150  名稱以查詢開頭
 * - 120  名稱包含查詢
 * - 100  英文名完全相同
 * -  80  英文名以查詢開頭
 * -  60  英文名包含查詢
 * -  50  分類中文名包含查詢（如搜「廟宇」）
 * -  40  描述包含查詢
 * -  30  地區名包含查詢（如搜「灣仔」）
 * -   0  不相關
 */
export function scoreLandmark(
  landmark: Landmark,
  query: string,
): number {
  const q = normalizeLandmarkQuery(query)
  if (q.length === 0) return 0

  const name = landmark.name.toLowerCase()
  const nameEn = (landmark.nameEn ?? '').toLowerCase()
  const category = categoryLabel(landmark.category).toLowerCase()
  const description = (landmark.description ?? '').toLowerCase()
  const district = (findDistrict(landmark.district)?.name ?? '').toLowerCase()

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
    else if (category.includes(term)) best = 50
    else if (description.includes(term)) best = 40
    else if (district.includes(term)) best = 30

    // 任一詞完全沒命中 → 該地標不算相關
    if (best === 0) return 0
    total += best
  }

  return total
}

/**
 * 在地標清單中搜尋。
 *
 * 回傳依相關度降序；相同時依距離升序、再依名稱。
 * 空查詢回傳全部（供清單瀏覽）。
 */
export function searchLandmarks(
  landmarks: readonly Landmark[],
  options: LandmarkSearchOptions,
): LandmarkSearchResult[] {
  const { query, center = null, unlockedIds = new Set(), limit = DEFAULT_LANDMARK_SEARCH_LIMIT } = options
  const q = normalizeLandmarkQuery(query)

  const results: LandmarkSearchResult[] = []

  for (const lm of landmarks) {
    const distanceM = center
      ? haversineMeters(center.lat, center.lng, lm.lat, lm.lng)
      : null
    const unlocked = unlockedIds.has(lm.id)

    if (q.length === 0) {
      results.push({ landmark: lm, score: 0, distanceM, unlocked })
      continue
    }

    const score = scoreLandmark(lm, q)
    if (score > 0) {
      results.push({ landmark: lm, score, distanceM, unlocked })
    }
  }

  results.sort((a, b) => {
    // 已解鎖的排在後面（讓玩家先看到還能解鎖的）
    if (a.unlocked !== b.unlocked) return a.unlocked ? 1 : -1
    if (b.score !== a.score) return b.score - a.score
    if (a.distanceM !== null && b.distanceM !== null) {
      if (a.distanceM !== b.distanceM) return a.distanceM - b.distanceM
    }
    return a.landmark.name.localeCompare(b.landmark.name, 'zh-Hant')
  })

  return results.slice(0, limit)
}

/** Haversine 距離（米）。 */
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

/** 依分區統計地標數（供搜尋面板的分區篩選）。 */
export function countByDistrict(
  results: readonly LandmarkSearchResult[],
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const r of results) {
    const code = r.landmark.district
    counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  return counts
}
