import type { ThemeName } from '../../design/tokens'

/**
 * 3D 建築分層配色（v1.2）。
 *
 * ## 為什麼要分層
 *
 * 原本所有建築同一個顏色（`building3d`），在 3D 俯視下是一整片同色，
 * 看不出樓宇的層次 —— 塔樓、裙樓、臨時建築混在一起。
 *
 * ## 分層依據（實測 hk-buildings 屬性）
 *
 * PMTiles 的建築有 `BuildingBlockType` 欄位，實測分佈（中環 20,971 棟）：
 *
 * | 類型 | 數量 | 視覺意義 |
 * |---|---|---|
 * | `Tower` | 17,264 | 主要塔樓（城市的骨架） |
 * | `Podium` | 2,880 | 裙樓／商場（低矮、橫向） |
 * | `Open-sided Structure` | 681 | 開放式結構（連廊、平台） |
 * | `Temporary Structure` | 146 | 臨時建築（工地、棚屋） |
 *
 * 依此分層，讓天際線有層次、工地一眼可辨。
 *
 * ## 為什麼不能「按地區」改色
 *
 * 建築資料是 CSDI 的樓宇點位，**沒有行政區欄位**。
 * 而 MapLibre 的 `within` 過濾只支援 GeoJSON source，
 * 對 PMTiles 這種矢量瓦片無效 —— 因此 client 端無法逐棟判斷所屬區域。
 * （要做到需重新產生帶區域屬性的 PMTiles，成本與維護負擔不划算。）
 */

/** 建築類型 → 配色鍵。 */
export type BuildingTint = 'tower' | 'podium' | 'open' | 'temporary' | 'default'

/** 各類型的配色（明亮主題）。 */
const LIGHT_TINTS: Record<BuildingTint, string> = {
  // 塔樓：明顯最深，撐起天際線
  tower: '#C4BBA6',
  // 裙樓：淺一階，與塔樓拉開層次
  podium: '#E4DFD4',
  // 開放式結構：帶冷色
  open: '#D2D8D6',
  // 臨時建築：暖橙（工地警示感），數量少不干擾
  temporary: '#D9873A',
  default: '#DCD6C8',
}

/** 各類型的配色（深色主題）。 */
const DARK_TINTS: Record<BuildingTint, string> = {
  tower: '#39424E',
  podium: '#1E2229',
  open: '#2B333B',
  temporary: '#B87A32',
  default: '#262B33',
}

/**
 * 取得某類型的配色。
 */
export function buildingTint(
  type: BuildingTint,
  theme: ThemeName = 'light',
): string {
  const table = theme === 'dark' ? DARK_TINTS : LIGHT_TINTS
  return table[type]
}

/**
 * 依 `BuildingBlockType` 建立 MapLibre 的 `match` 表達式。
 *
 * 用 `coalesce` 處理屬性缺失 —— MapLibre 的
 * `['==', ['get', 'X'], '']` 在屬性不存在時不匹配，會讓整個 filter 失效
 * （與 buildingFilter.ts 記錄的同一個坑）。
 *
 * @param theme 主題
 */
export function buildingColorExpression(theme: ThemeName = 'light'): unknown[] {
  const cases: unknown[] = ['match', ['get', 'BuildingBlockType']]
  const pairs: Array<[string, BuildingTint]> = [
    ['Tower', 'tower'],
    ['Podium', 'podium'],
    ['Open-sided Structure', 'open'],
    ['Temporary Structure', 'temporary'],
  ]
  for (const [type, tint] of pairs) {
    cases.push(type, buildingTint(tint, theme))
  }
  // 預設（未知類型或屬性缺失）
  cases.push(buildingTint('default', theme))
  return cases
}

/**
 * 依建築高度產生明度漸層的表達式。
 *
 * 用途：天際線的層次感 —— 矮樓淺、高樓深。
 *
 * 與 `buildingColorExpression` 併用時，MapLibre 會以最後一個表達式為準，
 * 因此這是**替代方案**而非疊加。
 */
export function buildingHeightExpression(
  theme: ThemeName = 'light',
): unknown[] {
  const base = theme === 'dark' ? '#262B33' : '#DCD6C8'
  const high = theme === 'dark' ? '#39424E' : '#C4BCA8'
  return [
    'interpolate',
    ['linear'],
    ['coalesce', ['get', 'height_m'], 0],
    0,
    base,
    100,
    base,
    250,
    high,
  ]
}
