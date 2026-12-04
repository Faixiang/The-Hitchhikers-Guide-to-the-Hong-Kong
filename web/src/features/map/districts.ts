import type { ThemeName } from '../../design/tokens'

/**
 * 香港十八區上色（S8）。
 *
 * 每區一個專屬顏色，取自香港地圖的慣例色系（低飽和 pastel，
 * 在米白與深色底上都清晰可辨且不打擾 3D 建築）。
 *
 * 顏色來源：HSL 環形分佈 + 每區固定亮度偏移，避免相鄰區撞色。
 * 深色主題使用同一組色相但提高飽度與亮度（深底需更亮才看得見）。
 */

/** 十八區的區碼（民政事務局 DC_CODE A–R）。 */
export const DISTRICT_CODES = [
  'A', // 中西區
  'C', // 東區
  'D', // 南區
  'F', // 深水埗區
  'G', // 九龍城區
  'H', // 黃大仙區
  'J', // 觀塘區
  'E', // 油尖旺區
  'S', // 葵青區
  'K', // 荃灣區
  'L', // 屯門區
  'M', // 元朗區
  'N', // 北區
  'P', // 大埔區
  'R', // 沙田區
  'Q', // 西貢區
  'T', // 離島區
  'B', // 灣仔區
] as const

export type DistrictCode = (typeof DISTRICT_CODES)[number]

/** 區碼 → 中文名（對應 hk-districts.json 的 DC_CHIN）。 */
export const DISTRICT_NAMES: Record<DistrictCode, string> = {
  A: '中西區',
  C: '東區',
  D: '南區',
  F: '深水埗區',
  G: '九龍城區',
  H: '黃大仙區',
  J: '觀塘區',
  E: '油尖旺區',
  S: '葵青區',
  K: '荃灣區',
  L: '屯門區',
  M: '元朗區',
  N: '北區',
  P: '大埔區',
  R: '沙田區',
  Q: '西貢區',
  T: '離島區',
  B: '灣仔區',
}

/** 區碼 → 英文名（對應 hk-districts.json 的 DC_ENG）。 */
export const DISTRICT_NAMES_EN: Record<DistrictCode, string> = {
  A: 'Central & Western',
  C: 'Eastern',
  D: 'Southern',
  F: 'Sham Shui Po',
  G: 'Kowloon City',
  H: 'Wong Tai Sin',
  J: 'Kwun Tong',
  E: 'Yau Tsim Mong',
  S: 'Kwai Tsing',
  K: 'Tsuen Wan',
  L: 'Tuen Mun',
  M: 'Yuen Long',
  N: 'North',
  P: 'Tai Po',
  R: 'Sha Tin',
  Q: 'Sai Kung',
  T: 'Islands',
  B: 'Wan Chai',
}

/**
 * 十八區填色（明亮主題）。
 *
 * 以 golden-ratio 環形分佈色相，並依區域位置微調明度，
 * 使相鄰區在視覺上可區分（港島/九龍/新界/離島各自成組）。
 */
const LIGHT_DISTRICT_COLORS: Record<DistrictCode, string> = {
  A: '#E8C4A0', // 中西區 — 暖砂
  C: '#D9B8C4', // 東區 — 淡粉
  D: '#E8D0A8', // 南區 — 米金
  B: '#D4A8C0', // 灣仔 — 紫粉
  E: '#C89AB8', // 油尖旺 — 紫
  F: '#C4B8E0', // 深水埗 — 淡紫
  G: '#A8BCE0', // 九龍城 — 藍紫
  H: '#A8C8E0', // 黃大仙 — 淡藍
  J: '#9CC8C0', // 觀塘 — 青綠
  S: '#A8D4A8', // 葵青 — 淺綠
  K: '#C4D4A0', // 荃灣 — 橄欖
  L: '#D8D4A0', // 屯門 — 卡其
  M: '#E0C8A0', // 元朗 — 淺褐
  N: '#D4B8A8', // 北區 — 灰褐
  P: '#C0D8C0', // 大埔 — 灰綠
  R: '#B0D0D8', // 沙田 — 灰青
  Q: '#A8C8C8', // 西貢 — 淡青
  T: '#C0C0D8', // 離島 — 灰藍
}

/**
 * 深色主題的十八區填色。
 *
 * 深底需要更亮更飽和才看得見邊界，因此提高明度並略增飽和。
 */
const DARK_DISTRICT_COLORS: Record<DistrictCode, string> = {
  A: '#8A6A4A',
  C: '#8A5A6A',
  D: '#8A7A4A',
  B: '#7A4A70',
  E: '#7A4A80',
  F: '#6A5A8A',
  G: '#4A5A8A',
  H: '#4A6A8A',
  J: '#3A7A6A',
  S: '#4A7A4A',
  K: '#6A7A4A',
  L: '#7A764A',
  M: '#806A4A',
  N: '#7A5A4A',
  P: '#5A7A5A',
  R: '#4A707A',
  Q: '#4A7070',
  T: '#5A5A7A',
}

/** 取得某區在指定主題下的填色。 */
export function districtColor(code: string, theme: ThemeName = 'light'): string {
  const table = theme === 'dark' ? DARK_DISTRICT_COLORS : LIGHT_DISTRICT_COLORS
  return table[code as DistrictCode] ?? '#C8C4BC'
}

/**
 * 取得某區在指定主題下的邊界線色。
 *
 * 深色主題：统一半透明白線。
 * 明亮主題：依填色深淺調變 alpha，讓相鄰區的邊界在視覺上可區分。
 */
export function districtLineColor(code: string, theme: ThemeName = 'light'): string {
  if (theme === 'dark') return 'rgba(240, 238, 233, 0.55)'
  // 以區碼產生穩定的 alpha 變化（0.35–0.6），避免所有邊界線一模一樣
  const idx = DISTRICT_CODES.indexOf(code as DistrictCode)
  const alpha = idx < 0 ? 0.45 : 0.35 + (idx % 4) * 0.08
  return `rgba(20, 22, 26, ${alpha.toFixed(2)})`
}

/** 取得全部十八區的配色表（供圖例使用）。 */
export function allDistrictColors(theme: ThemeName = 'light'): Array<{
  code: string
  name: string
  nameEn: string
  color: string
}> {
  const table = theme === 'dark' ? DARK_DISTRICT_COLORS : LIGHT_DISTRICT_COLORS
  return DISTRICT_CODES.map((code) => ({
    code,
    name: DISTRICT_NAMES[code],
    nameEn: DISTRICT_NAMES_EN[code],
    color: table[code],
  }))
}
/** 區域邊界 GeoJSON 的路徑（相對於網站根）。 */
export const DISTRICTS_URL = './data/hk-districts.json'
