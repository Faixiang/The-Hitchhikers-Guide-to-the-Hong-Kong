/**
 * 建築可見性過濾（S8）。
 *
 * 需求：探索為主，個人村屋與民房不需要顯示。
 *
 * 判斷依據（實測 hk-buildings 屬性）：
 * - `BuildingNameTC` / `BuildingNameEN`：有名字 = 官方認可的建築物（landmark）
 * - `Storeys`：層數
 *
 * 規則：**無名 且 層數 ≤ 3** → 隱藏（典型村屋／民房）
 *
 * 實測數據（九龍中環一帶 3357 棟）：
 * | 分類 | 筆數 | 佔比 |
 * |---|---|---|
 * | 有名 / 9+ 層 | 868 | 26% |
 * | 無名 / 4-8 層 | 757 | 23% |
 * | 無名 / 9+ 層 | 125 | 4% |
 * | 有名 / 4-8 層 | 417 | 12% |
 * | 有名 / 1-3 層 | 212 | 6% |
 * | 無名 / 1-3 層 | 64 | **2%（主要被隱藏對象）** |
 * | 層數未知 | 914 | 27% |
 */
export const VILLAGE_MAX_STOREYS = 3

/**
 * 判斷某棟建築是否應隱藏（視為村屋／民房）。
 *
 * @param nameTC 建築中文名（空字串視為無名）
 * @param storeys 層數（null／undefined 視為未知）
 */
export function isVillageBuilding(
  nameTC: string | null | undefined,
  storeys: number | null | undefined,
): boolean {
  const named = typeof nameTC === 'string' && nameTC.trim().length > 0
  if (named) return false
  // 層數未知時無法判斷，保守保留
  if (typeof storeys !== 'number' || !Number.isFinite(storeys) || storeys <= 0) return false
  return storeys <= VILLAGE_MAX_STOREYS
}

/**
 * MapLibre filter 表達式：隱藏村屋。
 *
 * 顯示條件：有名字 OR 層數 > 3 OR 層數未知
 *
 * 對應：`['!', ['all', [<無名>, ['<=', ['get', 'Storeys'], 3]]]`
 *
 * **關鍵**：實測發現 5370 棟中有 4959 棟的 `BuildingNameTC` 屬性**根本不存在**
 * （undefined），而非空字串。MapLibre 的 `['==', ['get', 'X'], '']` 在屬性缺失時
 * **不匹配**，會讓整個 filter 失效。
 * 因此必須用 `coalesce` 把 undefined 與 null 都歸一為空字串。
 */
export function villageFilter(): unknown[] {
  return [
    '!',
    [
      'all',
      ['==', ['coalesce', ['get', 'BuildingNameTC'], ''], ''],
      ['>', ['coalesce', ['get', 'Storeys'], 0], 0],
      ['<=', ['coalesce', ['get', 'Storeys'], 0], VILLAGE_MAX_STOREYS],
    ],
  ]
}

/** 過濾模式。 */
export type BuildingFilterMode = 'all' | 'hide-village'

/** 過濾模式的預設值（隱藏村屋，因為這是探索型產品的預期）。 */
export const DEFAULT_BUILDING_FILTER: BuildingFilterMode = 'hide-village'

/** 取得指定模式的 filter（undefined = 不過濾）。 */
export function buildingFilter(mode: BuildingFilterMode): unknown[] | undefined {
  if (mode === 'hide-village') return villageFilter()
  return undefined
}
