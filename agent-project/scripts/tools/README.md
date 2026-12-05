# 一次性工具腳本

本目錄保留的是**已驗證可用**的一次性工具，供日後重複使用或參考。

| 檔案 | 用途 | 依賴 |
|---|---|---|
| `s2t-convert.cjs` | 簡體 → 繁體中文轉換（用於早期程式碼與文案） | 見檔內說明 |
| `md2pdf.sh` | Markdown → PDF（pandoc → HTML → Chrome headless） | pandoc + Google Chrome |
| `md2pdf-style.css` | 上者的列印樣式（繁體中文排版、design token 配色） | — |

## md2pdf.sh 用法

```bash
bash agent-project/scripts/tools/md2pdf.sh docs/專案計畫書-v1.0.md docs/專案計畫書-v1.0.pdf
```

前置條件：
- `pandoc` 在 PATH
- Google Chrome 或 Edge（腳本會自動尋找）
- Windows 上需 `cygpath`（Git Bash 內建）

## 已知限制

- `s2t-convert.cjs` 是**早期一次性**用的轉換腳本，
  當時的繁簡轉換有部分人工修正，**不可作為翻譯工具的可靠依據**。
  新增文案請直接以繁體中文撰寫。
