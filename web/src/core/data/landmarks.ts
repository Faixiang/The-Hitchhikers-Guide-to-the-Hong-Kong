import type { PoiCategory } from '../model/Model'
import type { DistrictCode, Landmark, LandscapeType } from '../model/District'

/**
 * 地標資料載入（v1.0）。
 *
 * 資料來源：public/data/landmarks.json
 * 由 agent-project/scripts/add-fq-landmarks.cjs 產出，
 * 所有座標皆經十八區邊界 point-in-polygon 驗證。
 */

/** 內建地標清單的路徑（相對於網站根）。 */
export const BUNDLED_LANDMARKS_URL = './data/landmarks.json'

/** 原始 JSON 形狀（只宣告用到的欄位）。 */
interface RawLandmark {
  id: string
  name: string
  name_en?: string | null
  nameEn?: string | null
  description?: string | null
  lat: number
  lng: number
  radius?: number
  grant?: number
  unlocks?: string[]
  district: string
  category: string
  landscape?: string
}

/** 合法分類集合。 */
const VALID_CATEGORIES = new Set<string>(['landmark', 'temple', 'market', 'food', 'view', 'trail'])

/** 合法景觀類型集合。 */
const VALID_LANDSCAPES = new Set<string>(['urban', 'nature'])

/** 合法區碼集合。 */
const VALID_CODES = new Set<string>([
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K',
  'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T',
])

/**
 * 解析地標清單。
 *
 * 逐筆過濾：形狀不符、分類非法、區碼非法的直接丟棄，
 * 不讓單筆損毀資料拖垮整份清單。
 */
export function parseLandmarks(raw: unknown): Landmark[] {
  if (typeof raw !== 'object' || raw === null) return []
  const obj = raw as { landmarks?: unknown }
  if (!Array.isArray(obj.landmarks)) return []

  const result: Landmark[] = []
  const seen = new Set<string>()

  for (const r of obj.landmarks) {
    if (typeof r !== 'object' || r === null) continue
    const lm = r as RawLandmark
    if (typeof lm.id !== 'string' || lm.id.length === 0) continue
    if (seen.has(lm.id)) continue
    if (typeof lm.name !== 'string' || lm.name.length === 0) continue
    if (typeof lm.lat !== 'number' || !Number.isFinite(lm.lat)) continue
    if (typeof lm.lng !== 'number' || !Number.isFinite(lm.lng)) continue
    if (typeof lm.district !== 'string' || !VALID_CODES.has(lm.district)) continue
    if (typeof lm.category !== 'string' || !VALID_CATEGORIES.has(lm.category)) continue

    const unlocks = Array.isArray(lm.unlocks)
      ? lm.unlocks.filter((u): u is DistrictCode => typeof u === 'string' && VALID_CODES.has(u))
      : []

    seen.add(lm.id)
    result.push({
      id: lm.id,
      name: lm.name,
      nameEn: typeof lm.nameEn === 'string' ? lm.nameEn : typeof lm.name_en === 'string' ? lm.name_en : null,
      description: typeof lm.description === 'string' ? lm.description : null,
      lat: lm.lat,
      lng: lm.lng,
      radius: typeof lm.radius === 'number' && lm.radius > 0 ? lm.radius : 100,
      grant: typeof lm.grant === 'number' && lm.grant > 0 ? Math.trunc(lm.grant) : 1,
      unlocks: unlocks.length > 0 ? unlocks : [lm.district as DistrictCode],
      district: lm.district as DistrictCode,
      category: lm.category as PoiCategory,
      // 景觀類型：缺失或非法時預設為市區景觀（較保守，不會把未知地標誤標為自然）
      landscape:
        typeof lm.landscape === 'string' && VALID_LANDSCAPES.has(lm.landscape)
          ? (lm.landscape as LandscapeType)
          : 'urban',
    })
  }

  return result
}

/**
 * 載入內建地標清單。
 *
 * 回傳空陣列表示載入失敗；呼叫端應據此降級（不顯示解鎖機制）。
 */
export async function loadBundledLandmarks(
  fetchImpl: typeof fetch = fetch,
): Promise<Landmark[]> {
  try {
    const res = await fetchImpl(BUNDLED_LANDMARKS_URL)
    if (!res.ok) return []
    return parseLandmarks(JSON.parse(await res.text()))
  } catch {
    return []
  }
}

/**
 * 建立 id → grant 的對照表（用於探索度重算）。
 */
export function grantMap(landmarks: readonly Landmark[]): Record<string, number> {
  const map: Record<string, number> = {}
  for (const lm of landmarks) map[lm.id] = lm.grant
  return map
}
