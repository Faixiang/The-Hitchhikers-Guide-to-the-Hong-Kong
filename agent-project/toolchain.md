# Web 開發套件 · 需求契約

> Web 版的工具鏈契約。Android 時代的套件契約已隨工程刪除（git `8c1f77b` 可回溯）。

## 1. 已驗證可用的當前佈局

| 組件 | 路徑 / 版本 | 狀態 |
|---|---|---|
| Node | `P:\Program Files\nodejs` · v24.18.0 | ✅ |
| npm | 11.16.0（走 `registry.npmmirror.com`） | ✅ |
| pnpm | 12.15.0 | ✅ 可用 |
| Git | 2.56.1（`P:\Program Files\Git\cmd`） | ✅ 不在默認 PATH，需顯式加 |
| 構建工具 | Vite 5.4.21 | ✅ 已裝於 `web/node_modules` |
| 測試 | Vitest 2.x | ✅ |
| 地圖庫 | MapLibre GL JS 5 | ✅ 已裝 |
| esbuild 原生二進制 | `node_modules/@esbuild/win32-x64` | ✅ 已驗證可用 |

## 2. 驅動命令前必須設 PATH

```bash
export PATH="C:\Windows\system32;C:\Windows;P:\Program Files\nodejs;P:\npm-global:$PATH"
```

否則會話內 `node` 可能來自別處注入的版本。

## 3. 常用命令

```powershell
cd U:\香港萬游指南-Beta\web

npm run dev        # 本地开发服务器
npm run typecheck  # 类型检查
npm run test       # 单元测试
npm run build      # 生产构建
npm run verify     # typecheck + test + build（改动后必跑）
```

## 4. 版本約束

| 組件 | 版本 | 原因 |
|---|---|---|
| Node | **24.x** | Vite 5 與 Vitest 2 均已驗證 |
| TypeScript | **5.6.x** | `tsconfig` 已按 5.6 寫死 strict 選項 |
| React | **18.3.x** | 不升 19，避免破壞類型與生態兼容 |
| Vite | **5.4.x** | 已驗證 esbuild 0.21.5 二進制可用 |

## 5. 地圖數據資產（全部免費，可署名）

| 資產 | 來源 | 託管 |
|---|---|---|
| 矢量底圖 | Protomaps Basemap PMTiles（OSM / ODbL） | 待定（HF / GitHub Releases / CF Pages） |
| 3D 建築 | `hk-buildings` PMTiles（地政總署 CSDI，34.2 萬棟含高度） | Hugging Face Bucket |
| 公共交通 | 運輸署 GTFS（雙週更新）+ MTR 實時 API | 待下載 |
| 路線引擎 | Valhalla WASM | npm（`valhalla-wasm` / `routewasm`） |

**routing tiles 需離線構建**（Geofabrik 香港 OSM extract + 運輸署 GTFS → `valhalla_build_tiles`），不在運行時生成。

## 6. 驗收清單

- [ ] `npm run verify` 全綠，**退出碼 0**
  - typecheck 無任何 TS 錯誤輸出
  - 單測全部通過，**總數 ≥ 46**（當前 54）
  - `vite build` 成功產出 `dist/`
- [ ] **失敗可感知**：注入類型錯誤後 `npm run typecheck` 退出碼非 0；
      注入失敗測試後 `npm run test` 退出碼非 0
  > 修復前 typecheck/build 報錯但返回 0，CI 會假綠。改 npm scripts 時務必迴歸此項。
- [ ] 核心邏輯單測數 **≥ 46**（Android 版基線，逐條等價移植）
- [ ] 移動端與桌面端佈局均已實際驗證
- [ ] OSM / 地政總署 / 運輸署署名在關於頁與設置頁可見

任何一項不通過，先看 `git status` 與最近一次 `npm run verify` 輸出再改。
