import type { DistrictCode } from '../model/District'

/**
 * 地區旅遊資訊（v1.0 旅遊化 §2）。
 *
 * 資料來源：public/data/district-info.json
 * 每區一句話介紹 + 特色標籤，用於地區頁。
 */

/** 一個地區的旅遊資訊。 */
export interface DistrictInfo {
  id: DistrictCode
  name: string
  nameEn: string
  /** 一句話介紹 —— 說出這區的特色，不寫導遊手冊。 */
  summary: string
  /** 特色標籤。 */
  tags: string[]
}

/** 內建地區資訊的路徑（相對於網站根）。 */
export const BUNDLED_DISTRICT_INFO_URL = './data/district-info.json'

/** 合法區碼集合。 */
const VALID_CODES = new Set<string>([
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K',
  'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T',
])

/**
 * 解析地區資訊。
 *
 * 逐筆過濾形狀不符的項目，不讓單筆損毀資料拖垮整份。
 */
export function parseDistrictInfo(raw: unknown): DistrictInfo[] {
  if (typeof raw !== 'object' || raw === null) return []
  const obj = raw as { districts?: unknown }
  if (!Array.isArray(obj.districts)) return []

  const result: DistrictInfo[] = []
  for (const r of obj.districts) {
    if (typeof r !== 'object' || r === null) continue
    const d = r as Record<string, unknown>
    if (typeof d.id !== 'string' || !VALID_CODES.has(d.id)) continue
    if (typeof d.name !== 'string' || d.name.length === 0) continue
    if (typeof d.summary !== 'string' || d.summary.length === 0) continue

    const tags = Array.isArray(d.tags)
      ? d.tags.filter((t): t is string => typeof t === 'string' && t.length > 0)
      : []

    result.push({
      id: d.id as DistrictCode,
      name: d.name,
      nameEn: typeof d.nameEn === 'string' ? d.nameEn : '',
      summary: d.summary,
      tags,
    })
  }

  return result
}

/**
 * 載入內建地區資訊。
 *
 * 回傳空陣列表示載入失敗；呼叫端應據此降級（地區頁仍可顯示地標，只是沒有介紹）。
 */
export async function loadBundledDistrictInfo(
  fetchImpl: typeof fetch = fetch,
): Promise<DistrictInfo[]> {
  try {
    const res = await fetchImpl(BUNDLED_DISTRICT_INFO_URL)
    if (!res.ok) return []
    return parseDistrictInfo(JSON.parse(await res.text()))
  } catch {
    return []
  }
}

/**
 * 建立 id → 地區資訊 的對照表。
 */
export function districtInfoMap(
  infos: readonly DistrictInfo[],
): Map<DistrictCode, DistrictInfo> {
  const map = new Map<DistrictCode, DistrictInfo>()
  for (const i of infos) map.set(i.id, i)
  return map
}
