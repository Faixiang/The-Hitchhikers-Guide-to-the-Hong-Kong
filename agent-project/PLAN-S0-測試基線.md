# 實施計劃 · S0 測試基線修復

> 項目：香港萬遊指南（Web 版）
> 範圍：僅修復測試基線與構建鏈路，**不寫任何地圖功能**
> 前置：策劃書 v0.2 已發佈（`docs/產品策劃書.md`），Android 工程已歸檔
> 目標狀態：`npm run verify` 綠、退出碼正確、核心邏輯單測 ≥ 46 條

---

## 0. 背景與現狀

Web 工程腳手架由上一輪生成，**從未跑過一次 verify**。本計劃基於實測結果（非推算），實測於 2026-11-12。

### 0.1 實測缺陷清單

| # | 位置 | 缺陷 | 影響 | 嚴重度 |
|---|---|---|---|---|
| D1 | `package.json` scripts | `typecheck` / `build` **報錯但退出碼為 0** | CI 假綠，缺陷被靜默吞掉 | 🔴 最高 |
| D2 | `package.json` scripts | `typecheck` 用 `tsc -b --noEmit false --emitDeclarationOnly false`，與 `allowImportingTsExtensions` 衝突 → TS5096 | 類型檢查實際未執行 | 🔴 |
| D3 | `vite.config.ts` | `test` 字段不在 `UserConfigExport` 類型內 → TS2769 | build 直接失敗 | 🔴 |
| D4 | `src/core/poi/PoiDatasetParser.ts` | `Region` 導入未使用 → TS6133 | build 失敗 | 🟡 |
| D5 | `src/core/explore/Explore.test.ts:57,120` | 斷言 `toBeUndefined()`，實現返回 `null` | **2 條測試失敗**，語義與 Kotlin 版 `isNull()` 不符 | 🔴 |
| D6 | `index.html` | 引用 `/src/main.tsx`，該文件不存在 | **build 失敗**：Rollup 無法解析 import | 🔴 |
| D7 | `src/core/explore/Explore.ts` 末尾 | `export { makeExploreProgress }` 與頂部 `import` 衝突 | 潛在 TS 衝突（當前被 D1 掩蓋） | 🟡 |
| D8 | `src/core/poi/PoiDatasetParser.ts` | **無任何單測**（Android 版有 12 條） | 核心邏輯測試覆蓋缺口 | 🔴 |

### 0.2 當前實測數據

```
单测        35 条 → 2 失败 / 33 通过
            失败均为 D5（toBeUndefined vs null）
typecheck   TS5096 × 2（配置冲突，未真正检查）
build       失败（TS6133 + TS2769 + Rollup 找不到 main.tsx）
退出码      全部为 0 —— 假绿
```

### 0.3 Android 版基線對照（移植目標）

| 套件 | Android | Web 現狀 | 目標 |
|---|---|---|---|
| GeoMathTest | 8 | 9 | ≥ 8 ✅ 已超額 |
| PoiDatasetParserTest | 12 | **0** | **12（必須補）** |
| ExploreCalculatorTest | 11 | 11 | ≥ 11 ✅ |
| CheckInEngineTest | 11 | 9 | ≥ 11（補 2） |
| CheckInWriterTest | 4 | 4 | ≥ 4 ✅ |
| **合計** | **46** | **35（含 2 失敗）** | **≥ 46，0 失敗** |

---

## 1. 本次範圍

### 做

1. 修復構建鏈路（D1–D4、D6、D7），使 `npm run verify` 真正執行且正確返回退出碼
2. 修復測試斷言語義錯誤（D5）
3. 補齊 `PoiDatasetParser` 的 12 條等價單測（D8）
4. 補齊 `CheckInEngine` 缺的 2 條，使各套件不低於 Android 基線
5. 建立最小可運行的應用入口（`main.tsx` + 一個佔位 App），使 `vite build` 可產出
6. 更新 `agent-project/` 的驗證基線記錄

### 不做（明確排除）

- ❌ 任何地圖功能（MapLibre 初始化、瓦片、樣式、3D、地形）—— 屬 S1
- ❌ POI 數據抓取與擴充 —— 屬後續階段
- ❌ DTM 切片 —— 本次只寫方案（見 §6）
- ❌ UI 組件、狀態管理、路由 —— 屬 S2 及以後
- ❌ 引入 UI 組件庫、狀態管理庫等新依賴

---

## 2. 修復方案

### 2.1 D1 + D2 · 修正 npm scripts

**問題**：`tsc -b --noEmit false --emitDeclarationOnly false` 與 `allowImportingTsExtensions: true` 衝突（TS5096）；且 `tsc -b` 在出錯時未正確傳播退出碼。

**方案**：改用 `tsc -p tsconfig.app.json --noEmit`（單項目、不 build mode），並顯式開啓 `noUnusedLocals` 等嚴格項。`tsconfig.app.json` 已設 `noEmit: true`，與 `allowImportingTsExtensions` 兼容。

```json
"scripts": {
  "dev": "vite",
  "build": "npm run typecheck && vite build",
  "preview": "vite preview",
  "typecheck": "tsc -p tsconfig.app.json --noEmit",
  "test": "vitest run",
  "test:watch": "vitest",
  "verify": "npm run typecheck && npm run test && npm run build"
}
```

**注意**：`npm run build` 內嵌 typecheck 會重複執行一次（build 腳本里已含）。為避免兩次 typecheck，build 改為 `vite build`，由 verify 串聯；或保留 `build` 自含 typecheck 而 `verify` 只調 `build`。**採用後者**：

```json
"build": "tsc -p tsconfig.app.json --noEmit && vite build",
"verify": "npm run typecheck && npm run test && npm run build"
```

**退出碼保證**：`tsc` 出錯時退出碼為 2，`&&` 鏈會正確短路。若需更強保證，用 `tsc ... || exit 1`——但 `&&` 已足夠，因為 npm 會透傳子進程退出碼。

**附帶**：根 `tsconfig.json` 的 `references` 模式保留（供 IDE 用），但腳本不再用 `-b`。

### 2.2 D3 · 修正 vite.config.ts 的 test 配置

**問題**：`test` 字段不在 `defineConfig` 的 `UserConfigExport` 類型裏。Vitest 2 需要從 `vitest/config` 導入。

**方案**：

```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
```

`vitest/config` 的 `defineConfig` 同時接受 Vite 與 Vitest 配置，且帶 `test` 字段類型。保持其餘字段不變。

### 2.3 D4 · 移除未使用導入

`src/core/poi/PoiDatasetParser.ts` 第 8 行 `Region` 未使用 → 從 import 中移除。

### 2.4 D5 · 修正 null 語義斷言

**決策依據**：Kotlin 版 `ExploreProgress.ratio` 是 `Double?`，空時為 `null`；TS 版 `Model.ts` 已明確聲明 `ratio: number | null`。**實現是對的，測試寫錯了** → 改測試，不改實現。

```ts
expect(progress.ratio).toBeNull()        // 第 57 行
expect(outlyingProgress.ratio).toBeNull() // 第 120 行
```

### 2.5 D6 · 建立最小應用入口

新建 `src/main.tsx`：

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'

const container = document.getElementById('root')
if (!container) throw new Error('未找到 #root 容器')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

新建 `src/App.tsx`（**佔位實現，不含任何地圖邏輯**）：

```tsx
/**
 * 占位入口。S1 阶段将在此接入 MapLibre 地图底座。
 * 当前仅验证构建链路与 React 挂载可用。
 */
export function App() {
  return (
    <main style={{ padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <h1>香港萬遊指南</h1>
      <p>把香港變成一張可以一點點點亮的地圖。</p>
      <p style={{ opacity: 0.6 }}>S0 · 測試基線構建中</p>
    </main>
  )
}
```

**約束**：`App.tsx` 不引入 `maplibre-gl`。MapLibre 已在 `dependencies` 中但未被引用，Vite 不會打包未引用的模塊，`manualChunks` 中的 `maplibre` chunk 在 S1 前為空屬正常。

### 2.6 D7 · 移除重複導出

`src/core/explore/Explore.ts` 末尾的 `export { makeExploreProgress }` 與頂部 import 重複 → 刪除該行。`makeExploreProgress` 保持從 `../model/Model` 導入即可（它本就是 Model 的導出）。

---

## 3. 補齊測試（核心交付）

### 3.1 `src/core/poi/PoiDatasetParser.test.ts` —— 新建，12 條

嚴格對照 Android 版 `PoiDatasetParserTest.kt` 逐條移植，斷言文案與行為完全等價：

| # | 用例 | 斷言要點 |
|---|---|---|
| T1 | `valid dataset parses` | version=1、regions=2、points=1；`nameEn='Clock Tower'`；`category=LANDMARK`；`radiusM=100`（默認）；`enabled=true` |
| T2 | `unknown category is rejected with message` | 拋 `PoiDatasetError`；`issues[0]` 含 `category 非法` |
| T3 | `duplicate poi id is rejected` | `issues` 含 `POI id 重复` |
| T4 | `unknown region reference is rejected` | `issues` 含 `不存在的区域` |
| T5 | `latitude out of range is rejected` | `issues` 含 `lat 越界` |
| T6 | `zero radius is rejected` | `issues` 含 `radiusM 必须大于 0` |
| T7 | `oversized radius is rejected` | `issues` 含 `radiusM 过大`（>1000） |
| T8 | `blank name is rejected` | `issues` 含 `name 为空` |
| T9 | `zero version is rejected` | `issues` 含 `version` |
| T10 | `malformed json produces a single readable issue` | 拋 `PoiDatasetError`；`issues[0]` 含 `JSON 解析失败` |
| T11 | `empty points array is rejected` | `issues` 含 `points 不能为空` |
| T12 | `duplicate region id is rejected` | `issues` 含 `区域 id 重复` |

**實現要點**：
- 用 `expect(() => PoiDatasetParser.parse(x)).toThrow(PoiDatasetError)` 捕獲，再斷言 `issues` 內容
- 對 `issues` 的斷言用 `toContain`（子串匹配），與 Kotlin 版 `contains` 語義一致
- **額外補 2 條 Web 特有邊界**（不計入 12 條基線，作為增量）：
  - `unknown keys are ignored`（`ignoreUnknownKeys` 語義）
  - `null optional fields are accepted`

### 3.2 `src/core/explore/Explore.test.ts` —— 補 2 條

Android 版 `CheckInEngineTest` 有 11 條，Web 現有 9 條。補齊缺失的 2 條：

| # | 用例 | 説明 |
|---|---|---|
| T13 | `disabled poi is excluded from candidates` | 已存在，需確認覆蓋（Android 版對應 `disabled poi produces no candidate`）—— **若已存在則不重複添加，改為補充下一條** |
| T13' | `manual check in inside radius is allowed without force` | 已存在（`kind='allowed'`）——同上 |
| **T13** | `candidate distance reflects actual position` | 新增：斷言 `candidate.distanceM` 等於 Haversine 計算值（當前 9 條從未斷言 `distanceM` 數值） |
| **T14** | `candidates exclude pois outside radius but include boundary` | 新增：構造恰好在半徑邊界上的 POI，斷言被包含（驗證 ≤ 而非 <） |

**邊界算法**：以 POI 座標為圓心、向東偏移使距離恰為 `radiusM` 的經度增量 ≈ `radiusM / (111320 * cos(lat))`，用 `GeoMath.distanceMeters` 反算校驗，避免浮點邊界抖動；斷言用 `toBeLessThanOrEqual(radiusM)`。

### 3.3 測試規範

- 文件命名 `<Module>.test.ts`，與被測文件同目錄
- 使用 `describe` / `it`，**中文不強制**，但用例描述用英文以對齊 Android 版原句，便於逐條比對
- 斷言消息用中文，與被測模塊的錯誤文案一致（`category 非法`、`name 为空` 等）
- `vitest` 已配 `globals: true`，無需顯式 import `describe/it/expect`；但**顯式 import 更清晰**，採用顯式 import

---

## 4. 驗收標準

### 4.1 命令級

```powershell
cd U:\香港萬游指南-Beta\web
npm run verify
```

必須滿足：

| 檢查項 | 通過條件 |
|---|---|
| 退出碼 | **0** |
| typecheck | 無任何 TS 錯誤輸出 |
| 單測 | **全部通過，0 失敗** |
| 單測總數 | **≥ 46**（不含增量補測） |
| build | `vite build` 成功產出 `dist/` |
| dist 產物 | 含 `index.html` + JS bundle；**不含** maplibre chunk（S1 前無地圖代碼） |

### 4.2 失敗可感知（針對 D1）

必須驗證「失敗時退出碼非 0」，例如臨時引入一個類型錯誤後運行 `npm run typecheck`，確認 `$LASTEXITCODE` 非 0，然後撤銷。**這是本計劃最容易被忽略、但最重要的驗收項**——原缺陷正是「有錯卻返回 0」。

### 4.3 迴歸檢查

```
npm run test  → 46+ 条全绿
```

### 4.4 文檔同步

- `agent-project/STATUS.md` —— 更新驗證基線段，記錄實測數據（單測數、退出碼、build 結果）
- `agent-project/PROJECT.json` —— `verification` 段填入真實值：`lastRun`、`unitTests`、`unitTestFailures: 0`、`testSuites` 各套件計數
- `agent-project/toolchain.md` —— §6 驗收清單更新為 Web 版實際命令與預期輸出

---

## 5. 執行順序

```
1. 修 vite.config.ts（D3）—— 决定测试配置类型
2. 修 package.json scripts（D1/D2）—— 让 verify 真正生效
3. 修 PoiDatasetParser.ts 未用导入（D4）
4. 修 Explore.ts 重复导出（D7）
5. 修 Explore.test.ts 断言（D5）—— 2 处
6. 新建 main.tsx + App.tsx（D6）
7. 新建 PoiDatasetParser.test.ts，12+2 条（D8）
8. 补 Explore.test.ts 2 条
9. 跑 npm run verify，确认退出码 0、≥46 条全绿
10. 验证失败可感知（4.2）
11. 同步 STATUS.md / PROJECT.json / toolchain.md
12. git commit
```

**每步跑一次 `npm run test` 或 `npm run typecheck` 確認當前步無迴歸**（遵守項目規則「一次只改一個變量，改完立刻驗證」）。

---

## 6. 本次不實施但需記錄的方案

### 6.1 地政總署 DTM 地形（用户決策：本次只寫方案不構建）

**目標**：5 米網格 DTM（±5m 精度）轉 MapLibre terrain-DEM。

**方案**：
1. 從 `data.gov.hk` 下載 Digital Terrain Model (DTM)（`hk-landsd-openmap-5m-grid-dtm`）
2. GeoTIFF → 雲梯形等高線或直接轉 Mapbox Terrain-DEM 格式
3. 用 `tippecanoe` 切片為柵格瓦片（Terrarium 或 Mapbox DEM 編碼）
4. 產物託管為靜態文件，MapLibre 用 `raster-dem` source 加載

**工具鏈**：需 GDAL + `rio-tiler`/`gdal2xyz` + `tippecanoe`（P 盤安裝，見全局規則第 1 節）。

**為什麼本次不做**：需額外工具鏈與構建時間，且地形效果驗證需 S1 的地圖底座先跑通。

**替代**：S1 期間可臨時用 Mapterhorn Terrarium 瓦片（免 API key，30m）驗證地形代碼路徑，之後無縫換 DTM 產物。

### 6.2 POI 數據來源（用户決策：先只做地圖，中文描述從政府源補）

| 用途 | 來源 | 備註 |
|---|---|---|
| 底圖 POI 展示層 | Protomaps 底圖自帶 `pois` 圖層 | OSM 派生，ODbL；含 `landmark`/`viewpoint`/`park`/`temple` 等 kind；**僅用於地圖顯示** |
| 打卡/搜索清單 | 後續自建，有 `regionId`/`radiusM`/`description` | 探索度分母語義要求，必須可人工審核 |
| 中文名稱與描述 | 運輸署 Major attractions CSV（`hk-cstb_cstb_tc`）+ 地政總署 iGeoCom | 政府開放數據，含中英文名與經緯度 |

**約束**：探索度分母 = 本地清單中 `enabled=true` 的 POI，**口徑鎖定不變**。底圖 pois 層不參與探索度計算。

### 6.3 S1 地圖底座技術選型（已核實事實，供後續參考）

| 項 | 事實 |
|---|---|
| 渲染庫 | MapLibre GL JS 5（已裝） |
| 底圖 | Protomaps Basemap PMTiles，v4 圖層：`buildings`/`roads`/`places`/`pois`/`water`/`transit`/`landuse` |
| 3D 建築 | `hk-buildings.pmtiles`，**48.9 MB**，周更，CDN 預熱；字段 `height_m`/`BaseHeight`/`TopHeight`/`Storeys` |
| 建築拉伸 | MapLibre `fill-extrusion` + `fill-extrusion-height` 讀 `height_m` |
| PMTiles 讀法 | `npm i pmtiles` + `protocol = new pmtiles.Protocol(); maplibregl.addProtocol('pmtiles', protocol.tile)` |
| 地形 | Mapterhorn Terrarium（免 key，30m）或 §6.1 的 DTM（5m） |
| 已知坑 | `fill-extrusion-height` 的 zoom 插值僅在整數 zoom 間生效（maplibre#6630） |

---

## 7. 風險與對策

| 風險 | 對策 |
|---|---|
| 修復腳本後 typecheck 暴露更多隱藏錯誤 | 逐個修，每次只改一個變量；不靠放寬 `strict` 繞過 |
| `noUncheckedIndexedAccess: true` 導致數組索引報錯 | 用 `!` 非空斷言（測試中已如此）或改用 `.at()` / `find()` |
| 補測試時發現實現與 Kotlin 版語義不符 | **以 Kotlin 版為準**（它是已驗證基線），改 Web 實現而非遷就測試 |
| `vite.config.ts` 改用 `vitest/config` 後 Vite 行為變化 | `vitest/config` 是 Vite 配置的超集，不影響 build |
| 退出碼仍不傳播 | 4.2 專項驗收；若仍假綠，改用 `node --run` 或在 CI 層加 `set -e` 等價處理 |

---

## 8. 明確的默認假設

以下為本次未再詢問、按低風險默認執行的選擇：

1. **`ratio` 用 `null` 而非 `undefined`** —— 以 Kotlin 版 `Double?` 語義與既有 `Model.ts` 類型聲明為準，改測試。
2. **不引入任何新 npm 依賴** —— `pmtiles` 等 S1 依賴本次不加。
3. **`App.tsx` 為純佔位** —— 不含地圖、不含 UI 組件庫。
4. **測試用例描述用英文** —— 對齊 Android 版原句，便於逐條比對；斷言消息用中文。
5. **增量補測（T13/T14、2 條 parser 邊界）不計入 46 基線** —— 基線是移植等價性指標，增量屬額外收益。
6. **`web/public/poi/hk_v1.json`（28 個自建 POI）本次不動** —— 保留待 S2 使用。
7. **不修改 `docs/產品策劃書.md` 的探索度口徑** —— 口徑鎖定；本次僅修復實現與測試的一致性。

---

## 9. 交付物清單

| 類型 | 路徑 | 動作 |
|---|---|---|
| 改 | `web/package.json` | scripts 修正 |
| 改 | `web/vite.config.ts` | 改用 `vitest/config` |
| 改 | `web/src/core/poi/PoiDatasetParser.ts` | 移除未用導入 |
| 改 | `web/src/core/explore/Explore.ts` | 移除重複導出 |
| 改 | `web/src/core/explore/Explore.test.ts` | 修 2 處斷言 + 補 2 條 |
| 新 | `web/src/core/poi/PoiDatasetParser.test.ts` | 12 + 2 條 |
| 新 | `web/src/main.tsx` | 應用入口 |
| 新 | `web/src/App.tsx` | 佔位組件 |
| 改 | `agent-project/STATUS.md` | 更新基線 |
| 改 | `agent-project/PROJECT.json` | 填真實驗證數據 |
| 改 | `agent-project/toolchain.md` | 更新驗收清單 |

---

*本計劃基於 2026-11-12 實測結果編寫，非推算。執行前請先跑一次 `npm run verify` 確認缺陷仍復現（若已有人修復，對應條目可跳過）。*
