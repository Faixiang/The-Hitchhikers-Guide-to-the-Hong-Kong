/**
 * 由 HKTB 的 tags 判定十八區。
 *
 * ## 為何用 tags 而非地址
 *
 * HKTB 的地點頁 `<meta class="swiftype" name="tags" content="...">` 提供
 * 結構化的英文標籤，其中**直接包含十八區的代碼**：
 *
 *   central-and-western-district  → A 中西區
 *   wan-chai                     → B 灣仔區
 *   eastern-district             → C 東區
 *   southern-district             → D 南區
 *   yau-tsim-mong                → E 油尖旺區
 *   sham-shui-po                 → F 深水埗區
 *   kowloon-city                 → G 九龍城區
 *   ...
 *
 * 實測 190 個去重後的地點中，tags 涵蓋率遠高於地址字串比對。
 *
 * 優先序：tags（精確）→ 地址關鍵字（部分）→ HKTB 四大區（粗略）。
 */

/** tags → 十八區代碼。 */
export const TAG_TO_DISTRICT = {
  // 香港島
  'central-and-western-district': 'A',
  'wan-chai': 'B',
  'eastern-district': 'C',
  'southern-district': 'D',
  // 九龍
  'yau-tsim-mong': 'E',
  'sham-shui-po': 'F',
  'kowloon-city': 'G',
  'wong-tai-sin': 'H',
  'kwun-tong': 'J',
  // 新界
  'tsuen-wan': 'K',
  'tuen-mun': 'L',
  'yuen-long': 'M',
  'north-district': 'N',
  'tai-po': 'P',
  'sha-tin': 'R',
  'sai-kung': 'Q',
  'kwai-tsing': 'S',
  // 離島
  'islands-district': 'T',
}

/** 十四區的英文名 → 區碼（tags 沒有 -district 後綴時用）。 */
export const NAME_TO_DISTRICT = {
  'central-and-western': 'A',
  'wan-chai': 'B',
  'eastern': 'C',
  'southern': 'D',
  'yau-tsim-mong': 'E',
  'sham-shui-po': 'F',
  'kowloon-city': 'G',
  'wong-tai-sin': 'H',
  'kwun-tong': 'J',
  'tsuen-wan': 'K',
  'tuen-mun': 'L',
  'yuen-long': 'M',
  'north': 'N',
  'tai-po': 'P',
  'sha-tin': 'R',
  'sai-kung': 'Q',
  'kwai-tsing': 'S',
  'islands': 'T',
}

/**
 * 依 tags 判定十八區。
 *
 * @param tags 地點頁的 tags
 * @returns 區碼；無法判定則為 null
 */
export function districtFromTags(tags) {
  // 先找明確的 -district 標籤
  for (const t of tags) {
    const direct = TAG_TO_DISTRICT[t]
    if (direct) return direct
  }
  // 再找名稱型
  for (const t of tags) {
    const named = NAME_TO_DISTRICT[t]
    if (named) return named
  }
  // 部分名稱型（如 western-kowloon → 深水埗區）另表
  for (const t of tags) {
    const partial = PARTIAL_TAG_TO_DISTRICT[t]
    if (partial) return partial
  }
  return null
}

/** 部分對應（較弱的線索）。 */
export const PARTIAL_TAG_TO_DISTRICT = {
  'west-kowloon': 'F',
  'west-kowloon-cultural-district': 'F',
  'central': 'A',
  'tsim-sha-tsui': 'E',
  'old-town-central': 'A',
  'kai-tak': 'G',
  'north-point': 'C',
  'lantau-island': 'T',
  'lamma-island': 'T',
  'sheung-wan': 'A',
  'the-peak': 'A',
}
