# STATUS · 香港萬遊指南 (Beta)

最後更新：2026-11-12

## 當前狀態：`web-scaffold`

**方向已從 Android App 轉向響應式網頁**（詳見 `docs/產品策劃書.md` v0.2）。

| 里程碑 | 內容 | 狀態 |
|---|---|---|
| W0 | 方向重定 + 策劃書 v0.2 | ✅ 完成 |
| W1 | Web 工程骨架 + **測試基線修復** | ✅ `verify` 綠 |
| S1 | 地圖底座 + 3D 建築 + 地形 | ✅ **已在真實瀏覽器驗證**（截圖見 `logs/s1-*.png`） |
| S2 | POI 圖層 + 探索度面板 | ✅ **打卡閉環已驗證**（截圖見 `logs/s2-*.png`） |
| S3 | 檢索 + 駕車/步行路線 | ⬜ 未開始 |
| S4 | 公共交通路線 + 打卡系統 | ⬜ 未開始 |
| S5 | 桌面 PLANNED 通道 + 設置 + PWA | ⬜ 未開始 |

## 關鍵架構決策

| 項 | 值 | 理由 |
|---|---|---|
| 形態 | 響應式網頁（移動 + 桌面，均不閹割） | 用戶決策 |
| 核心 | **城市地圖（2D+3D）為主**，打卡系統疊加 | 用戶決策；與 v0.1 相反 |
| 3D 方案 | 建築拉伸（2.5D）+ 地形 + 俯仰視角 | 香港無城市級公開 3D 模型數據 |
| 建築數據 | `hk-buildings` PMTiles（34.2 萬棟含高度） | 地政總署 CSDI 數據，免費可署名 |
| 底圖 | OpenFreeMap `planet`（免 key、無限制、OSM/ODbL） | 实测可用；Protomaps daily build 為 130 GiB 且官方不建議熱鏈 |
| 地形 | Nextzen elevation-tiles（Terrarium，tileSize 256） | 实测覆盖到 z15；Mapterhorn 僅到 z12 |
| 路線規劃 | Valhalla WASM，瀏覽器內計算 | 支持公共交通 costing，無需後端 |
| 成本 | 純免費 | 用戶約束 |
| 部署 | 純靜態站點 | 用戶約束 |
| 存儲 | localStorage 本地優先 + JSON 導入導出 | 策劃書邊界：無賬號無後端 |
| 技術棧 | React 18 + Vite 5 + TypeScript 5.6 | 用戶決策 |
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
npm run verify           EXIT 0（typecheck + 單測 + build）
unit tests              105 / 0 failures
  GeoMathTest            9
  ExploreTest           29
  PoiDatasetParserTest  16
  mapStyleTest          17（S1）
  storageTest           21（S2）
  poiLayerTest          13（S2）
dist 產物                index.html 0.69 kB
                        react chunk 140.78 kB（gzip 45.24 kB）
                        maplibre chunk 1,054.95 kB（gzip 285.31 kB）
                        css 75.20 kB（gzip 11.41 kB）
```

### S1 實測驗證（非僅編譯）

以 Playwright + 真實瀏覽器驗證，截圖存 `logs/s1-*.png`：

| 項目 | 結果 |
|---|---|
| 3D 視角 | 中環／金鐘天際線按 CSDI 真實高度拉伸 ✅ |
| 2D 視角 | 旺角／太子路網清晰 ✅ |
| 地形 | 獅子山、飛鵝山起伏可見，隧道以虛線呈現 ✅ |
| 繁體地名 | 正常（京士柏、金鐘、灣仔、跑馬地）✅ |
| console 錯誤 | 0 ✅ |
| 資料源實際載入 | OpenFreeMap 瓦片 / hk-buildings PMTiles（206 Range）/ Nextzen 地形 / 字體 全 200 ✅ |

### S2 實測驗證

| 項目 | 結果 |
|---|---|
| POI 圖層 | 28 個地點全部顯示為空心灰點（未打卡）✅ |
| 探索度面板 | 0% / 0/28，四區域 0/10、0/7、0/6、0/5 ✅ |
| 點擊 POI | 卡片顯示名稱、英文名、描述 ✅ |
| 打卡 | 0% → 3%（1/28），港島 0% → 10%（1/10）✅ |
| POI 狀態切換 | 未打卡 → 已打卡，移入 lit source 並套用分類色 ✅ |
| 取消打卡 | 按鈕變為「取消打卡」✅ |
| 持久化 | 重載頁面後仍為 3%（localStorage）✅ |
| 行動端 390×844 | 無水平溢出，按鈕不遮擋署名欄 ✅ |
| console 錯誤 | 0 ✅ |

### 資料源選型記錄（實測踩坑）

| 資料 | 採用 | 棄用方案與原因 |
|---|---|---|
| 底圖 | OpenFreeMap `planet` | Protomaps daily build 為 130 GiB 全球檔，官方明言不建議熱鏈 |
| 3D 建築 | `hk-buildings` PMTiles（`/resolve/?download=true`） | `/buckets/` 路徑 302 後丟失 CORS 標頭，瀏覽器攔截 |
| 地形 | Nextzen elevation-tiles（tileSize 256） | Mapterhorn 僅覆蓋 z12，z13+ 全 404；tileSize 512 亦不相容 |

### 失敗可感知（重要）

已實測驗證，三條命令在出錯時均返回非 0 退出碼：

```
注入類型錯誤  → typecheck EXIT=2 · build EXIT=2 · verify EXIT=2
注入失敗測試  → test EXIT=1 · verify EXIT=1
```

> 修復前 `npm run typecheck` 與 `npm run build` **報錯但返回 0**，CI 會假綠。此項已修復並專項驗收。

## 待辦

### P0 · 下一步

1. **S3 檢索 + 駕車/步行路線** —— 搜地點、算路線（Valhalla WASM 接入 + 香港 routing tiles 構建）
2. **地政總署 DTM 切片方案** —— 見 `agent-project/PLAN-S0-測試基線.md` §6.1，本次只寫方案未構建
3. **POI 數據來源決策落地** —— 底圖 pois 層做顯示，自建清單做打卡/檢索，中文名從運輸署 CSV 補

### P1

4. 公共交通 GTFS 集成
5. 響應式雙佈局（S2 已做基本響應式，S6 做完整雙佈局）

### P2

8. POI 擴量（28 → 55）
9. PWA 離線緩存
10. 分享卡片

## 阻塞 / 風險

| 項 | 說明 |
|---|---|
| Valhalla + GTFS 構建鏈 | 香港 routing tiles 需離線構建，流程未驗證 |
| routing tiles 體積 | 首屏體積風險，需懶加載 |
| 建築拉伸性能 | 低端設備可能卡頓，需按 zoom/pitch 分級（S1 已實現分級切換） |
| 探索度口徑 | **鎖定**，任何改動須同步策劃書與單測 |
| DTM 未構建 | 地形方案已寫但未執行；S1 先用 Nextzen 30m 過渡 |

## 下次開工第一件事

```powershell
cd U:\香港萬游指南-Beta\web
npm run verify
```
