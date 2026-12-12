# STATUS · 香港萬遊指南 (Beta)

最後更新：2026-12-06

## 當前狀態：`v1.0-unlock-mechanism`

**兩次方向重定已完成**：

1. **v0.2**（2026-11）：從 Android App 轉向響應式網頁
2. **v1.0**（2026-12）：從「打卡探索度清單」轉向「**地圖解鎖遊戲化**」+「**旅遊性質網頁**」

計畫書：`docs/專案計畫書-v1.0.md`（v1.0 方向）· `docs/產品策劃書.md`（技術規格，§3.2 已改為 earn 模型）

## 里程碑

| 階段 | 內容 | 狀態 |
|---|---|---|
| W0 / W1 | 方向重定 + Web 工程骨架 + 測試基線修復 | ✅ |
| S1 | 地圖底座 + 3D 建築 + 地形 | ✅ 真實瀏覽器已驗證 |
| S2 | POI 圖層 + 探索度面板 + 打卡閉環 | ✅ 互動已驗證 |
| S3 | 檢索 | ✅ 鍵盤與飛行定位已驗證 |
| S4 | GPS 自動打卡（AUTO 通道） | ✅ 模擬定位已驗證 |
| S5 | 設定 + 資料管理 | ✅ 匯出匯入已驗證 |
| S6 | 響應式雙佈局 | ✅ 六種視窗零重疊 |
| S7 | 設計系統 + 多語言 | ✅ 雙主題 + 四語言已驗證 |
| S8 | 十八區上色 + 村屋過濾 | ✅ 村屋過濾 5370→411 棟 |
| S9 | 境外淡化 + 負擔優化 | ✅ 首屏 400 KB → 91 KB（境外淡化已於 v1.3 移除） |
| S10 | 官方中文名索引 | ✅ 覆蓋率 91% |
| **V1.0-1** | 資料模型 District/Landmark/UnlockedState + 52 地標 | ✅ |
| **V1.0-2** | 探索度改 earn 模型 + 解鎖引擎 + 地區進度面板 | ✅ |
| **V1.0-3** | 視覺「未解鎖隱藏」+ 地區填色 | ✅ |
| **V1.0-4** | 地標入口：卡片 + 搜尋 + 圖層 | ✅ |
| **T1** | 旅遊化：地區頁 + 十八區總覽 + 內容補齊 | ✅ |
| **T2** | 景觀分類：市區景觀 / 自然景觀 | ✅ |
| **P1** | 網頁優化：地形延後載入 + DNS 預解析 + 3D 標註分級 | ✅ |

**18 / 18 里程碑完成。35 次提交已全部推送 GitHub。**

## v1.0 核心機制

```
定位落入地標判定範圍（不要求位移累積）
   ↓
解鎖地標 → 授予探索度（earn，只累積不扣除）
   ↓
該區探索度 ≥ 門檻 → 解鎖該區（十八區填色 + 內容浮現）
```

**地標是鑰匙，地區是鎖。**

### 視覺規則

| 元素 | 未解鎖 | 已解鎖 |
|---|---|---|
| 底圖 POI 標註 | 隱藏 | 隱藏（由策展地標取代） |
| 應用 POI | 隱藏 | 顯示 |
| 3D 建築 | 保留 | 保留 |
| 地區填色 | 透明 | 專屬色 |
| 十八區輪廓 | 常駐 | 常駐 |
| 底圖 POI 標註（3D 視角） | 隱藏 | 隱藏 |
| 地名層級（3D 視角） | 粗層級 | 粗層級 |

> **技術決策**：放棄遮罩法。MapLibre 的 `within` 只支援 GeoJSON source，
> 無法對矢量瓦片（底圖 POI、3D 建築）做空間過濾；且遮罩會蓋黑底圖道路。
> 改為資料層判定 + 地區填色。

## 關鍵架構決策

| 項 | 值 | 理由 |
|---|---|---|
| 形態 | 響應式網頁（移動 + 桌面，均不閹割） | 用戶決策 |
| **核心機制** | **地圖解鎖遊戲化**（v1.0 變更） | 用戶決策 |
| **產品性質** | **旅遊性質網頁**（v1.0 變更） | 用戶決策 |
| 3D 方案 | 建築拉伸（2.5D）+ 地形 + 俯仰視角 | 香港無城市級公開 3D 模型數據 |
| 建築數據 | `hk-buildings` PMTiles（34.2 萬棟含高度，48.9 MB） | 地政總署 CSDI，免費可署名 |
| 底圖 | OpenFreeMap `planet`（免 key、OSM/ODbL） | 實測可用 |
| 地形 | Nextzen elevation-tiles（Terrarium，tileSize 256） | 實測覆蓋到 z15 |
| 地區邊界 | 地政總署十八區 GeoJSON（168 KB，含 DC_CODE） | 已用於 point-in-polygon 分區 |
| 地標資料 | 52 個，18 區全覆盖，座標全部經邊界驗證 | 自建策展 |
| 路線規劃 | **不做** | 需 Docker+WSL2，且與定位不符 |
| 成本 | 純免費 | 用戶約束 |
| 部署 | 純靜態站點（Vercel） | 用戶約束 |
| 存儲 | localStorage 本地優先 + JSON 導入導出 | 無賬號無後端 |
| 技術棧 | React 18 + Vite 5 + TypeScript 5.6 | 用戶決策 |
| **探索度口徑** | **地區探索度 = 該區已解鎖地標授予值 ÷ 門檻**（v1.0 改） | 用戶決策；已同步策劃書與單測 |

## 現有代碼位置

```
web/                        Web 工程（唯一真源）
  src/core/
    model/    Model.ts · District.ts（v1.0 新）
    data/     storage.ts · unlockStorage.ts（v1.0 新）· landmarks.ts（v1.0 新）· districts.ts（v1.0 新）
    explore/  Explore.ts（舊）· UnlockEngine.ts（v1.0 新）· UnlockProgress.ts（v1.0 新）
    geo/ poi/
  src/features/
    map/      mapStyle.ts · poiLayer.ts · usePoiLayer.ts · useUnlockVisibility.ts（v1.0 新）
              useUnlockedDistrictFill.ts（v1.0 新）· useLandmarkLayer.ts（v1.0 新）
    progress/ UnlockPanel.tsx（v1.0 新）· LandmarkCard.tsx（v1.0 新）
    search/   LandmarkSearchPanel.tsx（v1.0 新）· searchLandmarks.ts（v1.0 新）
    checkin/  useAutoUnlock.ts（v1.0 新）· UnlockPromptCard.tsx（v1.0 新）
    location/ settings/
  src/state/  useAppState.ts
  src/design/ tokens.ts · mapPaint.ts
  src/i18n/   zh-Hant.ts · zh-Hans.ts · en.ts · ja.ts（129 鍵，四語言一致）

agent-project/
  計畫書修訂-需求蒐集.md    需求蒐集原文（§1 地圖解鎖 · §2 旅遊化 · §1h 十八區地標）
  scripts/                  地標產生工具（已驗證可重跑）
    chinese-names/          S10 中文名索引工具 + README
    tools/                  md2pdf.sh · s2t-convert.cjs
  logs/                     實測截圖（只存本地工作區，不進 git；日誌與樣本進 git）

docs/
  專案計畫書-v1.0.md        v1.0 方向計畫書
  產品策劃書.md              技術規格（§3.2 已改為 earn 模型）
  設計規格.md · 規格-帳號與雲端同步.md · MG-Aide-探索度機制拆解.md
  項目匯報.md                滾動匯報（最新在頂部）

decompiled/                 MG Aide 反編譯產物（只讀參考）
```

## 驗證基線（2026-12-05 實測）

```
npm run verify           EXIT 0（typecheck + 單測 + build）
unit tests              401 / 0 failures（22 個測試檔）
  District.test.ts       21   ← v1.0
  Unlock.test.ts         27   ← v1.0
  unlockStorage.test.ts  24   ← v1.0
  unlockVisibility.test  11   ← v1.0
  useUnlockedDistrictFill 11   ← v1.0
  searchLandmarks.test   19   ← v1.0
  districtInfo.test.ts    8   ← 旅遊化
  useLazyTerrain.test.ts  2   ← 效能
  （其餘為 S1–S10 既有）
源碼                    13,766 行 / 80 個 .ts,.tsx
git 提交                 35 次

dist 產物                index.html 1.38 kB（gzip 1.02）
                        app chunk 130.27 kB（gzip 43.31）
                        react chunk 141.01 kB（gzip 45.33）
                        maplibre chunk 1,055.19 kB（gzip 285.46）
                        css 93.26 kB（gzip 14.32）

首屏效能（vite preview 實測）
  FCP                   553ms → 196ms（↓65%）
  請求數                 32 → 15（↓53%）
  地形請求（2D）         17 → 0（延後到 3D 視角才載入）
```

### v1.0 實測驗證（Playwright 真實瀏覽器）

| 項目 | 結果 |
|---|---|
| 未解鎖狀態 | 底圖 POI 隱藏、十八區輪廓可見、0/18 ✅ |
| 已解鎖 3 區 | 16% 圓環、專屬填色、進度列達標 ✅ |
| 放大後 | 已解鎖區內策展地標正確浮現 ✅ |
| 地標搜尋 | 輸入「太平」→ 篩出「✓ 太平山頂 · 觀景 · 中西區」✅ |
| 地標卡片 | 名稱/分類/描述/距離/授予值/可解鎖地區 ✅ |
| console 錯誤 | 0 ✅ |

**實測抓到的 3 個 bug**：MapLibre `case` 運算式至少需 3 個參數；遮罩啟用條件誤判；
`circle-allow-overlap` 非合法屬性。

### 資料源選型記錄（實測踩坑）

| 資料 | 採用 | 棄用方案與原因 |
|---|---|---|
| 底圖 | OpenFreeMap `planet` | Protomaps daily build 為 130 GiB 全球檔，官方明言不建議熱鏈 |
| 3D 建築 | `hk-buildings` PMTiles | `/buckets/` 路徑 302 後丟失 CORS 標頭 |
| 地形 | Nextzen elevation-tiles | Mapterhorn 僅覆蓋 z12，z13+ 全 404 |
| 中文名 | LLM 批次索引（257 筆） | **官方開放資料已否定**：教育局／運輸署／康文署的命名體系與 OSM 不一致，只能補約 0.1% |

### 失敗可感知（重要）

已實測驗證，三條命令在出錯時均返回非 0 退出碼：

```
注入類型錯誤  → typecheck EXIT=2 · build EXIT=2 · verify EXIT=2
注入失敗測試  → test EXIT=1 · verify EXIT=1
```

## 待辦

### P0 · 下一步

1. **旅遊內容的圖片來源** —— §5-11，主要瓶頸（免費可署名來源有限；使用者自傳需後端）
2. **部署到 Vercel** —— vercel.json 已就緒；注意需先加 .vercelignore
3. **分享卡片** —— 行程卡、地標卡（用戶已確認後續做）

### 已完成（v1.0 旅遊化）
- 地區頁 + 十八區總覽 + 景觀分類頁
- 52 個地標全部有描述、十八區全部有介紹
- POI 隱藏 vs 旅遊瀏覽的調和：未解鎖顯「未探索」，已解鎖顯完整內容

### P1

6. 徽章系統
7. 地政總署 DTM 地形（5m，取代 Nextzen 30m）
8. POI 擴量（52 → 更多）
9. PWA 離線緩存
10. 街道名廣東話譯名

## 阻塞 / 風險

| 項 | 說明 |
|---|---|
| 旅遊內容的圖片來源 | 未定。免費可署名的來源有限；使用者自傳需後端（與純遊客模式衝突） |
| 探索度口徑 | **v1.0 已改**為 earn 模型，四處已同步；後續再改須同步策劃書與單測 |
| 底圖 POI 隱藏 | 矢量瓦片無法空間過濾，目前整組隱藏，改由策展地標取代 |
| 建築拉伸性能 | 低端設備可能卡頓，按 zoom/pitch 分級切換已實現 |
| DTM 未構建 | 地形方案已寫但未執行；目前用 Nextzen 30m |

## 下次開工第一件事

```powershell
cd U:\香港萬游指南-Beta\web
npm run verify
```

> 另：`P:\Tools\hk-names\` 已於 2026-12-05 清理（30.3 MB，移至回收站）。
> 腳本已備份進 `agent-project/scripts/chinese-names/`。
