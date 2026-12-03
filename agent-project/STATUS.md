# STATUS · 香港萬遊指南 (Beta)

最后更新：2026-11-12

## 当前状态：`web-scaffold`

**方向已从 Android App 转向响应式网页**（详见 `docs/产品策划书.md` v0.2）。

| 里程碑 | 内容 | 状态 |
|---|---|---|
| W0 | 方向重定 + 策划书 v0.2 | ✅ 完成 |
| W1 | Web 工程骨架 + **测试基线修复** | ✅ `verify` 绿，54 单测 0 失败 |
| S1 | 地图底座 + 3D 建筑 + 地形 | ⬜ 未开始 |
| S2 | POI 图层 + 探索度面板 | ⬜ 未开始 |
| S3 | 检索 + 驾车/步行路线 | ⬜ 未开始 |
| S4 | 公共交通路线 + 打卡系统 | ⬜ 未开始 |
| S5 | 桌面 PLANNED 通道 + 设置 + PWA | ⬜ 未开始 |

## 关键架构决策

| 项 | 值 | 理由 |
|---|---|---|
| 形态 | 响应式网页（移动 + 桌面，均不阉割） | 用户决策 |
| 核心 | **城市地图（2D+3D）为主**，打卡系统叠加 | 用户决策；与 v0.1 相反 |
| 3D 方案 | 建筑拉伸（2.5D）+ 地形 + 俯仰视角 | 香港无城市级公开 3D 模型数据 |
| 建筑数据 | `hk-buildings` PMTiles（34.2 万栋含高度） | 地政总署 CSDI 数据，免费可署名 |
| 底图 | Protomaps Basemap PMTiles | 免费、无需 API key、单文件 |
| 路线规划 | Valhalla WASM，浏览器内计算 | 支持公共交通 costing，无需后端 |
| 成本 | 纯免费 | 用户约束 |
| 部署 | 纯静态站点 | 用户约束 |
| 存储 | localStorage 本地优先 + JSON 导入导出 | 策划书边界：无账号无后端 |
| 技术栈 | React 18 + Vite 5 + TypeScript 5.6 | 用户决策 |
| 探索度口径 | 全局 + 分区域，分母 = 本地 enabled POI | **锁定，跨版本不变** |

## 现有代码位置

```
web/                        Web 工程（唯一真源）
  src/core/                 纯逻辑，已从 Kotlin 移植
    model/ geo/ explore/ poi/
  src/features/             功能模块（待建）
  src/ui/                   主题与组件（待建）

decompiled/                 MG Aide 反编译产物（只读参考）
```

Android 工程已从磁盘删除（625.5 MB / 7588 文件，全部进回收站），
源码完整保留在 git `8c1f77b`，需要时可恢复：

```powershell
cd U:\香港萬游指南-Beta
git checkout 8c1f77b -- app-src/
```

## 验证基线

```
npm run verify           EXIT 0（typecheck + 单测 + build）
unit tests              54 / 0 failures
  GeoMathTest            9
  ExploreTest           29（ExploreCalculator 11 + CheckInEngine 13 + CheckInWriter 4 + 增量 1）
  PoiDatasetParserTest  16
dist 产物                index.html + react chunk 140.78 kB（gzip 45.24 kB）
                        maplibre chunk 47 B 空壳（S1 前无地图代码，符合预期）
```

### 失败可感知（重要）

已实测验证，三条命令在出错时均返回非 0 退出码：

```
注入类型错误  → typecheck EXIT=2 · build EXIT=2 · verify EXIT=2
注入失败测试  → test EXIT=1 · verify EXIT=1
```

> 修复前 `npm run typecheck` 与 `npm run build` **报错但返回 0**，CI 会假绿。此项已修复并专项验收。

## 待办

### P0 · 下一步

1. **S1 地图底座** —— MapLibre + Protomaps PMTiles + `hk-buildings` 拉伸 + 地形
2. **地政总署 DTM 切片方案** —— 见 `agent-project/PLAN-S0-测试基线.md` §6.1，本次只写方案未构建
3. **POI 数据来源决策落地** —— 底图 pois 层做显示，自建清单做打卡/搜索，中文名从运输署 CSV 补

### P1

4. 检索索引与交互
5. Valhalla WASM 路线规划接入 + 香港 routing tiles 构建
6. 公共交通 GTFS 集成
7. 响应式双布局

### P2

8. POI 扩量（28 → 55）
9. PWA 离线缓存
10. 分享卡片

## 阻塞 / 风险

| 项 | 说明 |
|---|---|
| Valhalla + GTFS 构建链 | 香港 routing tiles 需离线构建，流程未验证 |
| routing tiles 体积 | 首屏体积风险，需懒加载 |
| 建筑拉伸性能 | 低端设备可能卡顿，需按 zoom/pitch 分级 |
| 探索度口径 | **锁定**，任何改动须同步策划书与单测 |
| DTM 未构建 | 地形方案已写但未执行，S1 期间可先用 Mapterhorn 过渡 |

## 下次开工第一件事

```powershell
cd U:\香港萬游指南-Beta\web
npm run verify
```
