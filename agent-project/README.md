# agent-project · 我的專案檔

這是本工作空間裏**屬於 agent 自己的部分**：項目定義、工具鏈契約、狀態、日誌。
`docs/` 和 `web/` 是交付物，這裏是我維護它們的方式。

## 文件

| 文件 | 作用 |
|---|---|
| `PROJECT.json` | 機器可讀的工程定義：模塊表、工具鏈路徑、鎖定決策、驗證基線、已知風險 |
| `toolchain.md` | **Web 開發套件的需求契約** —— 換機器或懷疑環境被動過時照這份對齊 |
| `STATUS.md` | 當前進度、待辦、阻塞項 |
| `logs/` | 每次驗證的落盤記錄。**截圖（`*.png`）只存本地工作區，不進 git**（44 張約 24 MB）；日誌（`*.log`）與樣本（`*.json`）進 git |

## 三條常用命令

```powershell
# 1. 类型检查
cd U:\香港萬游指南-Beta\web; npm run typecheck

# 2. 单元测试
cd U:\香港萬游指南-Beta\web; npm run test

# 3. 完整验证（typecheck + 单测 + build）
cd U:\香港萬游指南-Beta\web; npm run verify
```

## 不變的約定

1. **源碼真源在 `web/`。** 純靜態站點，無後端，無構建路徑繞行（Vite 不像 AGP 那樣拒絕非 ASCII 路徑）。
2. **核心邏輯在 `src/core/`，無 DOM 依賴**，可直接用 Vitest 跑等價單測。基線 46 條（源自 Android 版）。
3. **地圖數據只用免費可署名源**：OSM/Protomaps（ODbL）、地政總署 CSDI（建築高度）、運輸署 GTFS（公共交通）。署名不可隱藏。
4. **路線規劃在瀏覽器內用 Valhalla WASM 完成**，不引入後端服務。
5. **探索度口徑鎖定**：分母 = 本地清單中 `enabled = true` 的 POI。改口徑需同步 `docs/產品策劃書.md` 與 `src/core/explore` 單測。

## 歷史

Android App 版已於 v0.2 轉向 Web 版：

- 源碼完整保留在 git `8c1f77b`（57 個文件），磁盤已刪除，可隨時恢復：
  ```powershell
  cd U:\香港萬游指南-Beta
  git checkout 8c1f77b -- app-src/
  ```
- 該版基線：46 單測 / 0 失敗，`assembleDebug` 通過，APK 59.31 MB
- 其 `toolchain.md`（Android SDK / Gradle / 目錄聯結契約）已被本文檔取代
