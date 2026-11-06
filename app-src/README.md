# 香港萬游指南 · app-src

Android MVP：POI 清單 → MapLibre 地圖 → GPS 自動打卡（手動兜底）→ 全局 + 分區域探索度。

- 包名：`hk.wanyou.guide`
- minSdk 26 / compileSdk 35 / targetSdk 35
- Kotlin 2.1.0 · Compose · Hilt · Room · MapLibre 11.5.2

## 建置

專案自帶 Gradle Wrapper，不需要預先安裝 Gradle：

```powershell
$env:ANDROID_HOME = "P:\Android\Sdk"
$env:GRADLE_USER_HOME = "P:\gradle-home"
cd P:\wanyou-guide      # ASCII 路徑聯結 → U:\香港萬游指南-Beta\app-src
.\gradlew.bat assembleDebug
```

> 注意：AGP 拒絕非 ASCII 專案路徑，所以必須從 `P:\wanyou-guide` 這個聯結建置，不能直接 `cd` 到中文路徑。

APK 產出：`app\build\outputs\apk\debug\app-debug.apk`

## 單元測試

```powershell
.\gradlew.bat :core:geo:test :core:explore:test :core:poi:test
```

覆蓋：探索度邊界（空區域 / 100% / 部分 / 停用 / 重複）、打卡狀態機（半徑 / 精度 / 冷卻 / 手動補登）、POI JSON 校驗、香港座標不做 GCJ-02 變換。

## 模組

| 模組 | 職責 |
|---|---|
| `core:model` | 純資料契約（PoiPoint / CheckIn / ExploreProgress） |
| `core:geo` | Haversine 距離、半徑判定、geo: URI |
| `core:explore` | 打卡判定引擎 + 探索度計算（純邏輯） |
| `core:poi` | 資料集 JSON 解析與校驗 |
| `core:data` | Room（打卡）+ DataStore（設定）+ Repository |
| `core:ui` | 主題、探索度圓環、區域進度列 |
| `feature:map` | MapLibre 地圖 + POI 圖層 |
| `feature:checkin` | 到達確認卡、附近地點列 |
| `feature:progress` | 探索度頁 |
| `feature:settings` | 設定頁 |
| `app` | Hilt 裝配、定位、導航、ViewModel |

## 已知風險

**OSM 公共瓦片（`tile.openstreetmap.org`）不允許生產級用量。** 上線前必須換成自託管或 Protomaps PMTiles。瓦片位址可在設定頁修改。

## 資料

`app/src/main/assets/poi/hk_v1.json` — 28 個種子 POI（港島 10 / 九龍 7 / 新界 6 / 離島 5）。
格式見 `docs/產品策劃書.md` 5.2；匯入時會逐條校驗並列出問題。

## 授權與邊界

地圖資料 © OpenStreetMap 貢獻者（ODbL）。本專案與 MG Aide 無任何關聯，未使用其程式碼、素材、POI 資料或私有介面。
