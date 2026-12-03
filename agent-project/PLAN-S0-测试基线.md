# 实施计划 · S0 测试基线修复

> 项目：香港萬遊指南（Web 版）
> 范围：仅修复测试基线与构建链路，**不写任何地图功能**
> 前置：策划书 v0.2 已发布（`docs/产品策划书.md`），Android 工程已归档
> 目标状态：`npm run verify` 绿、退出码正确、核心逻辑单测 ≥ 46 条

---

## 0. 背景与现状

Web 工程脚手架由上一轮生成，**从未跑过一次 verify**。本计划基于实测结果（非推算），实测于 2026-11-12。

### 0.1 实测缺陷清单

| # | 位置 | 缺陷 | 影响 | 严重度 |
|---|---|---|---|---|
| D1 | `package.json` scripts | `typecheck` / `build` **报错但退出码为 0** | CI 假绿，缺陷被静默吞掉 | 🔴 最高 |
| D2 | `package.json` scripts | `typecheck` 用 `tsc -b --noEmit false --emitDeclarationOnly false`，与 `allowImportingTsExtensions` 冲突 → TS5096 | 类型检查实际未执行 | 🔴 |
| D3 | `vite.config.ts` | `test` 字段不在 `UserConfigExport` 类型内 → TS2769 | build 直接失败 | 🔴 |
| D4 | `src/core/poi/PoiDatasetParser.ts` | `Region` 导入未使用 → TS6133 | build 失败 | 🟡 |
| D5 | `src/core/explore/Explore.test.ts:57,120` | 断言 `toBeUndefined()`，实现返回 `null` | **2 条测试失败**，语义与 Kotlin 版 `isNull()` 不符 | 🔴 |
| D6 | `index.html` | 引用 `/src/main.tsx`，该文件不存在 | **build 失败**：Rollup 无法解析 import | 🔴 |
| D7 | `src/core/explore/Explore.ts` 末尾 | `export { makeExploreProgress }` 与顶部 `import` 冲突 | 潜在 TS 冲突（当前被 D1 掩盖） | 🟡 |
| D8 | `src/core/poi/PoiDatasetParser.ts` | **无任何单测**（Android 版有 12 条） | 核心逻辑测试覆盖缺口 | 🔴 |

### 0.2 当前实测数据

```
单测        35 条 → 2 失败 / 33 通过
            失败均为 D5（toBeUndefined vs null）
typecheck   TS5096 × 2（配置冲突，未真正检查）
build       失败（TS6133 + TS2769 + Rollup 找不到 main.tsx）
退出码      全部为 0 —— 假绿
```

### 0.3 Android 版基线对照（移植目标）

| 套件 | Android | Web 现状 | 目标 |
|---|---|---|---|
| GeoMathTest | 8 | 9 | ≥ 8 ✅ 已超额 |
| PoiDatasetParserTest | 12 | **0** | **12（必须补）** |
| ExploreCalculatorTest | 11 | 11 | ≥ 11 ✅ |
| CheckInEngineTest | 11 | 9 | ≥ 11（补 2） |
| CheckInWriterTest | 4 | 4 | ≥ 4 ✅ |
| **合计** | **46** | **35（含 2 失败）** | **≥ 46，0 失败** |

---

## 1. 本次范围

### 做

1. 修复构建链路（D1–D4、D6、D7），使 `npm run verify` 真正执行且正确返回退出码
2. 修复测试断言语义错误（D5）
3. 补齐 `PoiDatasetParser` 的 12 条等价单测（D8）
4. 补齐 `CheckInEngine` 缺的 2 条，使各套件不低于 Android 基线
5. 建立最小可运行的应用入口（`main.tsx` + 一个占位 App），使 `vite build` 可产出
6. 更新 `agent-project/` 的验证基线记录

### 不做（明确排除）

- ❌ 任何地图功能（MapLibre 初始化、瓦片、样式、3D、地形）—— 属 S1
- ❌ POI 数据抓取与扩充 —— 属后续阶段
- ❌ DTM 切片 —— 本次只写方案（见 §6）
- ❌ UI 组件、状态管理、路由 —— 属 S2 及以后
- ❌ 引入 UI 组件库、状态管理库等新依赖

---

## 2. 修复方案

### 2.1 D1 + D2 · 修正 npm scripts

**问题**：`tsc -b --noEmit false --emitDeclarationOnly false` 与 `allowImportingTsExtensions: true` 冲突（TS5096）；且 `tsc -b` 在出错时未正确传播退出码。

**方案**：改用 `tsc -p tsconfig.app.json --noEmit`（单项目、不 build mode），并显式开启 `noUnusedLocals` 等严格项。`tsconfig.app.json` 已设 `noEmit: true`，与 `allowImportingTsExtensions` 兼容。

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

**注意**：`npm run build` 内嵌 typecheck 会重复执行一次（build 脚本里已含）。为避免两次 typecheck，build 改为 `vite build`，由 verify 串联；或保留 `build` 自含 typecheck 而 `verify` 只调 `build`。**采用后者**：

```json
"build": "tsc -p tsconfig.app.json --noEmit && vite build",
"verify": "npm run typecheck && npm run test && npm run build"
```

**退出码保证**：`tsc` 出错时退出码为 2，`&&` 链会正确短路。若需更强保证，用 `tsc ... || exit 1`——但 `&&` 已足够，因为 npm 会透传子进程退出码。

**附带**：根 `tsconfig.json` 的 `references` 模式保留（供 IDE 用），但脚本不再用 `-b`。

### 2.2 D3 · 修正 vite.config.ts 的 test 配置

**问题**：`test` 字段不在 `defineConfig` 的 `UserConfigExport` 类型里。Vitest 2 需要从 `vitest/config` 导入。

**方案**：

```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
```

`vitest/config` 的 `defineConfig` 同时接受 Vite 与 Vitest 配置，且带 `test` 字段类型。保持其余字段不变。

### 2.3 D4 · 移除未使用导入

`src/core/poi/PoiDatasetParser.ts` 第 8 行 `Region` 未使用 → 从 import 中移除。

### 2.4 D5 · 修正 null 语义断言

**决策依据**：Kotlin 版 `ExploreProgress.ratio` 是 `Double?`，空时为 `null`；TS 版 `Model.ts` 已明确声明 `ratio: number | null`。**实现是对的，测试写错了** → 改测试，不改实现。

```ts
expect(progress.ratio).toBeNull()        // 第 57 行
expect(outlyingProgress.ratio).toBeNull() // 第 120 行
```

### 2.5 D6 · 建立最小应用入口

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

新建 `src/App.tsx`（**占位实现，不含任何地图逻辑**）：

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

**约束**：`App.tsx` 不引入 `maplibre-gl`。MapLibre 已在 `dependencies` 中但未被引用，Vite 不会打包未引用的模块，`manualChunks` 中的 `maplibre` chunk 在 S1 前为空属正常。

### 2.6 D7 · 移除重复导出

`src/core/explore/Explore.ts` 末尾的 `export { makeExploreProgress }` 与顶部 import 重复 → 删除该行。`makeExploreProgress` 保持从 `../model/Model` 导入即可（它本就是 Model 的导出）。

---

## 3. 补齐测试（核心交付）

### 3.1 `src/core/poi/PoiDatasetParser.test.ts` —— 新建，12 条

严格对照 Android 版 `PoiDatasetParserTest.kt` 逐条移植，断言文案与行为完全等价：

| # | 用例 | 断言要点 |
|---|---|---|
| T1 | `valid dataset parses` | version=1、regions=2、points=1；`nameEn='Clock Tower'`；`category=LANDMARK`；`radiusM=100`（默认）；`enabled=true` |
| T2 | `unknown category is rejected with message` | 抛 `PoiDatasetError`；`issues[0]` 含 `category 非法` |
| T3 | `duplicate poi id is rejected` | `issues` 含 `POI id 重复` |
| T4 | `unknown region reference is rejected` | `issues` 含 `不存在的区域` |
| T5 | `latitude out of range is rejected` | `issues` 含 `lat 越界` |
| T6 | `zero radius is rejected` | `issues` 含 `radiusM 必须大于 0` |
| T7 | `oversized radius is rejected` | `issues` 含 `radiusM 过大`（>1000） |
| T8 | `blank name is rejected` | `issues` 含 `name 为空` |
| T9 | `zero version is rejected` | `issues` 含 `version` |
| T10 | `malformed json produces a single readable issue` | 抛 `PoiDatasetError`；`issues[0]` 含 `JSON 解析失败` |
| T11 | `empty points array is rejected` | `issues` 含 `points 不能为空` |
| T12 | `duplicate region id is rejected` | `issues` 含 `区域 id 重复` |

**实现要点**：
- 用 `expect(() => PoiDatasetParser.parse(x)).toThrow(PoiDatasetError)` 捕获，再断言 `issues` 内容
- 对 `issues` 的断言用 `toContain`（子串匹配），与 Kotlin 版 `contains` 语义一致
- **额外补 2 条 Web 特有边界**（不计入 12 条基线，作为增量）：
  - `unknown keys are ignored`（`ignoreUnknownKeys` 语义）
  - `null optional fields are accepted`

### 3.2 `src/core/explore/Explore.test.ts` —— 补 2 条

Android 版 `CheckInEngineTest` 有 11 条，Web 现有 9 条。补齐缺失的 2 条：

| # | 用例 | 说明 |
|---|---|---|
| T13 | `disabled poi is excluded from candidates` | 已存在，需确认覆盖（Android 版对应 `disabled poi produces no candidate`）—— **若已存在则不重复添加，改为补充下一条** |
| T13' | `manual check in inside radius is allowed without force` | 已存在（`kind='allowed'`）——同上 |
| **T13** | `candidate distance reflects actual position` | 新增：断言 `candidate.distanceM` 等于 Haversine 计算值（当前 9 条从未断言 `distanceM` 数值） |
| **T14** | `candidates exclude pois outside radius but include boundary` | 新增：构造恰好在半径边界上的 POI，断言被包含（验证 ≤ 而非 <） |

**边界算法**：以 POI 坐标为圆心、向东偏移使距离恰为 `radiusM` 的经度增量 ≈ `radiusM / (111320 * cos(lat))`，用 `GeoMath.distanceMeters` 反算校验，避免浮点边界抖动；断言用 `toBeLessThanOrEqual(radiusM)`。

### 3.3 测试规范

- 文件命名 `<Module>.test.ts`，与被测文件同目录
- 使用 `describe` / `it`，**中文不强制**，但用例描述用英文以对齐 Android 版原句，便于逐条比对
- 断言消息用中文，与被测模块的错误文案一致（`category 非法`、`name 为空` 等）
- `vitest` 已配 `globals: true`，无需显式 import `describe/it/expect`；但**显式 import 更清晰**，采用显式 import

---

## 4. 验收标准

### 4.1 命令级

```powershell
cd U:\香港萬游指南-Beta\web
npm run verify
```

必须满足：

| 检查项 | 通过条件 |
|---|---|
| 退出码 | **0** |
| typecheck | 无任何 TS 错误输出 |
| 单测 | **全部通过，0 失败** |
| 单测总数 | **≥ 46**（不含增量补测） |
| build | `vite build` 成功产出 `dist/` |
| dist 产物 | 含 `index.html` + JS bundle；**不含** maplibre chunk（S1 前无地图代码） |

### 4.2 失败可感知（针对 D1）

必须验证「失败时退出码非 0」，例如临时引入一个类型错误后运行 `npm run typecheck`，确认 `$LASTEXITCODE` 非 0，然后撤销。**这是本计划最容易被忽略、但最重要的验收项**——原缺陷正是「有错却返回 0」。

### 4.3 回归检查

```
npm run test  → 46+ 条全绿
```

### 4.4 文档同步

- `agent-project/STATUS.md` —— 更新验证基线段，记录实测数据（单测数、退出码、build 结果）
- `agent-project/PROJECT.json` —— `verification` 段填入真实值：`lastRun`、`unitTests`、`unitTestFailures: 0`、`testSuites` 各套件计数
- `agent-project/toolchain.md` —— §6 验收清单更新为 Web 版实际命令与预期输出

---

## 5. 执行顺序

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

**每步跑一次 `npm run test` 或 `npm run typecheck` 确认当前步无回归**（遵守项目规则「一次只改一个变量，改完立刻验证」）。

---

## 6. 本次不实施但需记录的方案

### 6.1 地政总署 DTM 地形（用户决策：本次只写方案不构建）

**目标**：5 米网格 DTM（±5m 精度）转 MapLibre terrain-DEM。

**方案**：
1. 从 `data.gov.hk` 下载 Digital Terrain Model (DTM)（`hk-landsd-openmap-5m-grid-dtm`）
2. GeoTIFF → 云梯形等高线或直接转 Mapbox Terrain-DEM 格式
3. 用 `tippecanoe` 切片为栅格瓦片（Terrarium 或 Mapbox DEM 编码）
4. 产物托管为静态文件，MapLibre 用 `raster-dem` source 加载

**工具链**：需 GDAL + `rio-tiler`/`gdal2xyz` + `tippecanoe`（P 盘安装，见全局规则第 1 节）。

**为什么本次不做**：需额外工具链与构建时间，且地形效果验证需 S1 的地图底座先跑通。

**替代**：S1 期间可临时用 Mapterhorn Terrarium 瓦片（免 API key，30m）验证地形代码路径，之后无缝换 DTM 产物。

### 6.2 POI 数据来源（用户决策：先只做地图，中文描述从政府源补）

| 用途 | 来源 | 备注 |
|---|---|---|
| 底图 POI 展示层 | Protomaps 底图自带 `pois` 图层 | OSM 派生，ODbL；含 `landmark`/`viewpoint`/`park`/`temple` 等 kind；**仅用于地图显示** |
| 打卡/搜索清单 | 后续自建，有 `regionId`/`radiusM`/`description` | 探索度分母语义要求，必须可人工审核 |
| 中文名称与描述 | 运输署 Major attractions CSV（`hk-cstb_cstb_tc`）+ 地政总署 iGeoCom | 政府开放数据，含中英文名与经纬度 |

**约束**：探索度分母 = 本地清单中 `enabled=true` 的 POI，**口径锁定不变**。底图 pois 层不参与探索度计算。

### 6.3 S1 地图底座技术选型（已核实事实，供后续参考）

| 项 | 事实 |
|---|---|
| 渲染库 | MapLibre GL JS 5（已装） |
| 底图 | Protomaps Basemap PMTiles，v4 图层：`buildings`/`roads`/`places`/`pois`/`water`/`transit`/`landuse` |
| 3D 建筑 | `hk-buildings.pmtiles`，**48.9 MB**，周更，CDN 预热；字段 `height_m`/`BaseHeight`/`TopHeight`/`Storeys` |
| 建筑拉伸 | MapLibre `fill-extrusion` + `fill-extrusion-height` 读 `height_m` |
| PMTiles 读法 | `npm i pmtiles` + `protocol = new pmtiles.Protocol(); maplibregl.addProtocol('pmtiles', protocol.tile)` |
| 地形 | Mapterhorn Terrarium（免 key，30m）或 §6.1 的 DTM（5m） |
| 已知坑 | `fill-extrusion-height` 的 zoom 插值仅在整数 zoom 间生效（maplibre#6630） |

---

## 7. 风险与对策

| 风险 | 对策 |
|---|---|
| 修复脚本后 typecheck 暴露更多隐藏错误 | 逐个修，每次只改一个变量；不靠放宽 `strict` 绕过 |
| `noUncheckedIndexedAccess: true` 导致数组索引报错 | 用 `!` 非空断言（测试中已如此）或改用 `.at()` / `find()` |
| 补测试时发现实现与 Kotlin 版语义不符 | **以 Kotlin 版为准**（它是已验证基线），改 Web 实现而非迁就测试 |
| `vite.config.ts` 改用 `vitest/config` 后 Vite 行为变化 | `vitest/config` 是 Vite 配置的超集，不影响 build |
| 退出码仍不传播 | 4.2 专项验收；若仍假绿，改用 `node --run` 或在 CI 层加 `set -e` 等价处理 |

---

## 8. 明确的默认假设

以下为本次未再询问、按低风险默认执行的选择：

1. **`ratio` 用 `null` 而非 `undefined`** —— 以 Kotlin 版 `Double?` 语义与既有 `Model.ts` 类型声明为准，改测试。
2. **不引入任何新 npm 依赖** —— `pmtiles` 等 S1 依赖本次不加。
3. **`App.tsx` 为纯占位** —— 不含地图、不含 UI 组件库。
4. **测试用例描述用英文** —— 对齐 Android 版原句，便于逐条比对；断言消息用中文。
5. **增量补测（T13/T14、2 条 parser 边界）不计入 46 基线** —— 基线是移植等价性指标，增量属额外收益。
6. **`web/public/poi/hk_v1.json`（28 个自建 POI）本次不动** —— 保留待 S2 使用。
7. **不修改 `docs/产品策划书.md` 的探索度口径** —— 口径锁定；本次仅修复实现与测试的一致性。

---

## 9. 交付物清单

| 类型 | 路径 | 动作 |
|---|---|---|
| 改 | `web/package.json` | scripts 修正 |
| 改 | `web/vite.config.ts` | 改用 `vitest/config` |
| 改 | `web/src/core/poi/PoiDatasetParser.ts` | 移除未用导入 |
| 改 | `web/src/core/explore/Explore.ts` | 移除重复导出 |
| 改 | `web/src/core/explore/Explore.test.ts` | 修 2 处断言 + 补 2 条 |
| 新 | `web/src/core/poi/PoiDatasetParser.test.ts` | 12 + 2 条 |
| 新 | `web/src/main.tsx` | 应用入口 |
| 新 | `web/src/App.tsx` | 占位组件 |
| 改 | `agent-project/STATUS.md` | 更新基线 |
| 改 | `agent-project/PROJECT.json` | 填真实验证数据 |
| 改 | `agent-project/toolchain.md` | 更新验收清单 |

---

*本计划基于 2026-11-12 实测结果编写，非推算。执行前请先跑一次 `npm run verify` 确认缺陷仍复现（若已有人修复，对应条目可跳过）。*
