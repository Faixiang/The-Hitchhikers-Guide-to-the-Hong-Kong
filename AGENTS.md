# 項目規則：香港萬遊指南（Beta）

> 本文件由 agent 維護，覆蓋本目錄範圍內的默認工作方式。全域規則見 `U:\AGENTS.md`（技術環境）與 `U:\AGENT_CONTRACT.md`（協作契約），衝突時以本文件為準。
> 機器級全域規則見 `~/.pi/agent/AGENTS.md`。

## 1. 這是什麼

`香港萬遊指南`（Beta）—— 以**香港城市地圖（2D+3D）**為核心的響應式網頁，疊加打卡與探索度系統。

主線是地圖本身：自由縮放瀏覽、3D 建築與地形、地點檢索、駕車/步行/公共交通路線規劃。
打卡是疊加在地圖上的收集層：到達打卡 → 探索度進度 → 點亮地圖。

> 形態已於 v0.2 從 Android App 轉為 Web。舊 Android 工程已歸檔進 git（`8c1f77b`），磁盤上已刪除。

## 2. 目錄職責

| 路徑 | 職責 | 是否可改 |
|---|---|---|
| `agent-project/` | **agent 自己的專案檔**：項目定義、狀態、腳本、日誌 | ✅ 只由 agent 維護 |
| `docs/` | 產品策劃書、參考拆解文檔 | ✅ |
| `web/` | **Web 工程源碼（唯一真源）** | ✅ |
| `decompiled/` | MG Aide 的 apktool 反編譯產物（參考資料） | ❌ 只讀 |
| `MG_Aide_8.6.001.apk` / `hNqaaElq_*.apk.1(1).1` | 參考 APK | ❌ 只讀，不得修改 |

## 3. 構建與驗證

```
cd U:\香港萬游指南-Beta\web
npm run verify     # typecheck + 單測 + build
npm run dev        # 本地開發
```

- Node `P:\Program Files\nodejs` · npm 走 `registry.npmmirror.com`
- 驅動命令前先設 PATH：`C:\Windows\system32;C:\Windows;P:\Program Files\nodejs;P:\npm-global`
- `node_modules` 與 `dist` 不入庫（`web/.gitignore`）

## 4. 硬性邊界

1. **不複製 MG Aide 的代碼、素材、POI 數據或私有接口**（`api-mgaide.mgtown.cn`、貓耳FM 相關域名一律不接）。
2. POI 與文案必須自建；座標必須實地核對，誤差 > 50m 不入庫。
3. 地圖底座固定 **MapLibre GL JS + 向量瓦片**；香港座標不做 GCJ-02 偏移。
4. 地圖數據只用**免費且可署名**來源：OSM/Protomaps（ODbL，須署名）、地政總署 CSDI 建築數據、運輸署 GTFS。**不接需要 API key 的商業地圖服務**。
5. 路線規劃用 **Valhalla WASM 在瀏覽器內計算**，不引入後端服務。
6. **不做公共交通路線規劃**（瀏覽器端 WASM SDK 不支援）；未來最多只做站點靜態標註。
7. **部署必須設定 COOP/COEP 標頭**（Valhalla 依賴 `SharedArrayBuffer`）；已實測確認不影響地圖。
8. 存儲保持**本地優先**（localStorage + JSON 導入導出），不做賬號體系與雲同步。
9. 探索度口徑（分母 = 本地清單中 `enabled = true` 的 POI）**不得改動**；改口徑需同步策劃書與單測。
10. 新增定位權限必須在頁面明示用途；不做持續後台定位。
11. 刪除文件走回收站；不動 `C:\Windows`、`C:\Program Files`、`C:\ProgramData`。
12. 裝包/下載一律落 P 盤；C 盤空間緊張，不得堆積緩存。

## 5. 回答與文案語言

**一律繁體中文。** 理由：產品面向香港（UI 文案、地名、POI 描述本就是繁體），且全域 `U:\AGENTS.md` §9.3 要求繁體。

- 技術標識符、路徑、命令保留原文（MapLibre、PMTiles、Valhalla、`npm run verify` 等）
- 介面文案、POI 名稱、策劃書正文一律繁體

## 6. 驗收標準

任何改動後必須：

1. `cd web; npm run verify` 通過（typecheck + 單測 + build），**退出碼 0**
2. **核心邏輯單測數不得低於 46**（Android 版基線，Web 版逐條等價移植）
3. 涉及探索度/打卡判定的改動，必須同時更新 `src/core/explore` 單測
4. 移動端與桌面端佈局均需實際驗證，不得只做「能編譯」
5. **每完成一個階段，必須補寫 `docs/項目匯報.md`**（用戶要求）

### 匯報維護規則

`docs/項目匯報.md` 是**滾動文件**，最新狀態恆為頂部：

- 每完成一個階段（S1/S2/…）即更新一次，不是每個 commit 都寫
- **所有數字必須實際執行命令核對**，禁止引用舊文檔或憑記憶
- 需更新：一句話結論、階段進度表、該階段實測成果、工程規模、驗證結果、下一步建議
- 外部變更（如 remote 連接、他人新增檔案）也要記錄，不可視而不見

## 7. 路線圖

分 6 個階段，詳見 `docs/產品策劃書.md` §6.0：

```
S1  地圖底座 + 3D 建築 + 地形          ✅ 完成
S2  POI 圖層 + 探索度面板              ✅ 完成
S3  檢索                                ✅ 完成
S3  駕車/步行/踏車路線                  ⬜ 待 routing tiles
S4  GPS 自動打卡
S5  桌面 PLANNED 通道 + 設置 + PWA
S6  響應式雙佈局
```

> 公共交通路線規劃已從路線圖移除（瀏覽器端 WASM 不支援）。

## 8. 與參考工程的關係

MG Aide 僅作**機制參考**。拆解結論見 `docs/MG-Aide-探索度機制拆解.md`，其中第 6 節列出 7 處刻意不照搬的設計。修改本工程時不要向它「對齊」。
