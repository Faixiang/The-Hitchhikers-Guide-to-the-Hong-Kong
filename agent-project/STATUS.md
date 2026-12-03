# STATUS · 香港萬遊指南 (Beta)

最後更新：2026-11-12

## 當前狀態：`web-scaffold`

**方向已從 Android App 轉向響應式網頁**（詳見 `docs/產品策劃書.md` v0.2）。

| 里程碑 | 內容 | 狀態 |
|---|---|---|
| W0 | 方向重定 + 策劃書 v0.2 | ✅ 完成 |
| W1 | Web 工程骨架 + **測試基線修復** | ✅ `verify` 綠，54 單測 0 失敗 |
| S1 | 地圖底座 + 3D 建築 + 地形 | ⬜ 未開始 |
| S2 | POI 圖層 + 探索度面板 | ⬜ 未開始 |
| S3 | 檢索 + 駕車/步行路線 | ⬜ 未開始 |
| S4 | 公共交通路線 + 打卡系統 | ⬜ 未開始 |
| S5 | 桌面 PLANNED 通道 + 設置 + PWA | ⬜ 未開始 |

## 關鍵架構決策

| 項 | 值 | 理由 |
|---|---|---|
| 形態 | 響應式網頁（移動 + 桌面，均不閹割） | 用户決策 |
| 核心 | **城市地圖（2D+3D）為主**，打卡系統疊加 | 用户決策；與 v0.1 相反 |
| 3D 方案 | 建築拉伸（2.5D）+ 地形 + 俯仰視角 | 香港無城市級公開 3D 模型數據 |
| 建築數據 | `hk-buildings` PMTiles（34.2 萬棟含高度） | 地政總署 CSDI 數據，免費可署名 |
| 底圖 | Protomaps Basemap PMTiles | 免費、無需 API key、單文件 |
| 路線規劃 | Valhalla WASM，瀏覽器內計算 | 支持公共交通 costing，無需後端 |
| 成本 | 純免費 | 用户約束 |
| 部署 | 純靜態站點 | 用户約束 |
| 存儲 | localStorage 本地優先 + JSON 導入導出 | 策劃書邊界：無賬號無後端 |
| 技術棧 | React 18 + Vite 5 + TypeScript 5.6 | 用户決策 |
| 探索度口徑 | 全局 + 分區域，分母 = 本地 enabled POI | **鎖定，跨版本不變** |

## 現有代碼位置

```
web/                        Web 工程（唯一真源）
  src/core/                 纯逻辑，已从 Kotlin 移植
    model/ geo/ explore/ poi/
  src/features/             功能模块（待建）
  src/ui/                   主题与组件（待建）

decompiled/                 MG Aide 反编译产物（只读参考）
```

Android 工程已從磁盤刪除（625.5 MB / 7588 文件，全部進回收站），
源碼完整保留在 git `8c1f77b`，需要時可恢復：

```powershell
cd U:\香港萬游指南-Beta
git checkout 8c1f77b -- app-src/
```

## 驗證基線

```
npm run verify           EXIT 0（typecheck + 单测 + build）
unit tests              54 / 0 failures
  GeoMathTest            9
  ExploreTest           29（ExploreCalculator 11 + CheckInEngine 13 + CheckInWriter 4 + 增量 1）
  PoiDatasetParserTest  16
dist 产物                index.html + react chunk 140.78 kB（gzip 45.24 kB）
                        maplibre chunk 47 B 空壳（S1 前无地图代码，符合预期）
```

### 失敗可感知（重要）

已實測驗證，三條命令在出錯時均返回非 0 退出碼：

```
注入类型错误  → typecheck EXIT=2 · build EXIT=2 · verify EXIT=2
注入失败测试  → test EXIT=1 · verify EXIT=1
```

> 修復前 `npm run typecheck` 與 `npm run build` **報錯但返回 0**，CI 會假綠。此項已修復並專項驗收。

## 待辦

### P0 · 下一步

1. **S1 地圖底座** —— MapLibre + Protomaps PMTiles + `hk-buildings` 拉伸 + 地形
2. **地政總署 DTM 切片方案** —— 見 `agent-project/PLAN-S0-測試基線.md` §6.1，本次只寫方案未構建
3. **POI 數據來源決策落地** —— 底圖 pois 層做顯示，自建清單做打卡/搜索，中文名從運輸署 CSV 補

### P1

4. 檢索索引與交互
5. Valhalla WASM 路線規劃接入 + 香港 routing tiles 構建
6. 公共交通 GTFS 集成
7. 響應式雙佈局

### P2

8. POI 擴量（28 → 55）
9. PWA 離線緩存
10. 分享卡片

## 阻塞 / 風險

| 項 | 説明 |
|---|---|
| Valhalla + GTFS 構建鏈 | 香港 routing tiles 需離線構建，流程未驗證 |
| routing tiles 體積 | 首屏體積風險，需懶加載 |
| 建築拉伸性能 | 低端設備可能卡頓，需按 zoom/pitch 分級 |
| 探索度口徑 | **鎖定**，任何改動須同步策劃書與單測 |
| DTM 未構建 | 地形方案已寫但未執行，S1 期間可先用 Mapterhorn 過渡 |

## 下次開工第一件事

```powershell
cd U:\香港萬游指南-Beta\web
npm run verify
```
