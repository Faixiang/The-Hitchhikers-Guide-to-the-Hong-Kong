# 中文名索引工具

S10「官方中文名索引」的產生工具。原始工作目錄 `P:\Tools\hk-names\` 已清理，
腳本保留於此以便日後擴充覆蓋率。

## 背景

香港的 OSM 資料有大量地點**只有英文名**（`name:en`），沒有中文名。
這使得繁體中文介面下，地圖上會出現大量英文標註。

## 已實測的結論（勿重蹈）

### 官方開放資料方案 —— 已否定

曾嘗試用以下官方開放資料補齊中文名：

| 資料源 | 結果 |
|---|---|
| 教育局學校名單 | 命名體系與 OSM 不一致，無法對應 |
| 運輸署巴士站 | 命名體系不一致；且香港無「巴士站」官方命名標準 |
| 康文署設施 | 覆蓋率極低 |

**結論**：三者的命名體系與 OSM 皆不一致，只能補約 **0.1%** 的缺口。
已改用 LLM 批次索引（見下方 `batch-*.json`）補足。

### 實際採用的方案

`web/public/data/official-name-index.json`（257 筆，13.4 KB，覆蓋率 91%）
由 `batch-*.json` 的翻譯結果產生，透過 `apply-translations.mjs` 寫入。

## 腳本用途

| 檔案 | 用途 |
|---|---|
| `fetch-tiles.cjs` | 下載 OpenFreeMap 的向量瓦片（用於分析缺失中文名的地點） |
| `calc-tile.cjs` / `hk80-calc.cjs` | 計算香港範圍所需的瓦片座標 |
| `coverage-probe.js` | 統計中文名覆蓋率 |
| `analyze.mjs` | 分析缺失中文名的地點分佈 |
| `translate.mjs` | 呼叫 LLM 批次翻譯 |
| `apply-translations.mjs` | 將翻譯結果寫入 `official-name-index.json` |
| `add-chinese-entries.cjs` | 新增中文名條目 |
| `batch-input.json` | 送譯的批次輸入 |
| `batch-1-translations.json` / `batch-2-translations.json` | 翻譯結果 |

## 執行順序（擴充覆蓋率時）

```bash
node fetch-tiles.cjs              # 下載瓦片
node calc-tile.cjs                # 計算瓦片座標
node coverage-probe.js            # 統計覆蓋率
node analyze.mjs > batch-input.json
node translate.mjs                # 呼叫 LLM 翻譯
node apply-translations.mjs       # 寫入索引
```

## 注意

- 瓦片檔（`t14-*.pbf`）、`bus-stops.xml`、`schools.csv`、`gazetteer.pdf` 等
  下載的原始資料**未保留**（共約 30 MB），需要時重新下載。
- 覆蓋率數字請以 `coverage-probe.js` 實測為準，不要引用本文的舊數字。
