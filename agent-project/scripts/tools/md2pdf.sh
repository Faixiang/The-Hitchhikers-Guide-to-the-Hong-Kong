#!/usr/bin/env bash
# 將 Markdown 計畫書轉為繁體中文友好的 PDF。
#
# 流程：pandoc → HTML（含列印樣式）→ Chrome headless → PDF
# 字型：Microsoft JhengHei（微軟正黑體，繁體中文標準）

set -euo pipefail

SRC="${1:?用法：md2pdf.sh <input.md> <output.pdf>}"
OUT="${2:?用法：md2pdf.sh <input.md> <output.pdf>}"

WORKDIR="$(mktemp -d)"
trap 'rm -rf "$WORKDIR"' EXIT

HTML="$WORKDIR/doc.html"

# --- 1. pandoc：Markdown → HTML ---
pandoc "$SRC" \
  -f gfm \
  -t html5 \
  --standalone \
  --metadata title="$(basename "$SRC" .md)" \
  --toc \
  --toc-depth=2 \
  -o "$HTML"

# --- 2. 注入列印樣式 ---
STYLE="$WORKDIR/style.css"
cat > "$STYLE" << 'CSS'
@page {
  size: A4;
  margin: 18mm 16mm 16mm 16mm;
}

html {
  font-family: "Microsoft JhengHei", "Noto Sans TC", "PingFang TC", sans-serif;
  font-size: 10.5pt;
  line-height: 1.75;
  color: #1a1a1a;
}

body {
  max-width: none;
  margin: 0;
  padding: 0;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

h1 {
  font-size: 20pt;
  font-weight: 700;
  color: #14161a;
  border-bottom: 2.5pt solid #e8a33d;
  padding-bottom: 6pt;
  margin: 0 0 14pt;
  page-break-after: avoid;
}

h2 {
  font-size: 14pt;
  font-weight: 700;
  color: #14161a;
  margin: 20pt 0 8pt;
  padding-left: 8pt;
  border-left: 4pt solid #e8a33d;
  page-break-after: avoid;
}

h3 {
  font-size: 11.5pt;
  font-weight: 700;
  color: #2f6f62;
  margin: 14pt 0 6pt;
  page-break-after: avoid;
}

h4 {
  font-size: 10.5pt;
  font-weight: 700;
  color: #444;
  margin: 10pt 0 4pt;
  page-break-after: avoid;
}

p {
  margin: 0 0 7pt;
  orphans: 3;
  widows: 3;
}

ul, ol {
  margin: 0 0 8pt;
  padding-left: 20pt;
}

li {
  margin-bottom: 3pt;
}

blockquote {
  margin: 8pt 0;
  padding: 6pt 12pt;
  border-left: 3pt solid #d8d2c4;
  background: #faf7f2;
  color: #444;
}

code {
  font-family: "Cascadia Mono", Consolas, "Courier New", monospace;
  font-size: 9pt;
  background: #f0ede4;
  padding: 1pt 4pt;
  border-radius: 3pt;
}

pre {
  font-family: "Cascadia Mono", Consolas, "Courier New", monospace;
  font-size: 8.5pt;
  line-height: 1.5;
  background: #f7f5ef;
  border: 0.5pt solid #e0dcd0;
  border-radius: 4pt;
  padding: 8pt 10pt;
  overflow-x: auto;
  page-break-inside: avoid;
}

pre code {
  background: none;
  padding: 0;
  font-size: inherit;
}

table {
  width: 100%;
  border-collapse: collapse;
  margin: 8pt 0 12pt;
  font-size: 9.5pt;
  page-break-inside: avoid;
}

th {
  background: #f2efe8;
  font-weight: 700;
  text-align: left;
  border: 0.5pt solid #d8d2c4;
  padding: 5pt 7pt;
  color: #14161a;
}

td {
  border: 0.5pt solid #d8d2c4;
  padding: 5pt 7pt;
  vertical-align: top;
}

tr:nth-child(even) td {
  background: #fbfaf7;
}

hr {
  border: none;
  border-top: 0.5pt solid #d8d2c4;
  margin: 14pt 0;
}

a {
  color: #2f6f62;
  text-decoration: none;
}

strong {
  color: #14161a;
  font-weight: 700;
}

/* 目錄 */
#TOC {
  background: #faf7f2;
  border: 0.5pt solid #e0dcd0;
  border-radius: 5pt;
  padding: 10pt 16pt;
  margin-bottom: 18pt;
  font-size: 10pt;
}

#TOC ul {
  padding-left: 16pt;
  margin: 2pt 0;
}

#TOC > ul {
  padding-left: 0;
}

#TOC a {
  color: #3a3a36;
}

/* 標題區 */
#title-block-header {
  margin-bottom: 16pt;
}

#title-block-header .title {
  font-size: 24pt;
  font-weight: 700;
  color: #14161a;
  border-bottom: 3pt solid #e8a33d;
  padding-bottom: 8pt;
  margin-bottom: 8pt;
}

#title-block-header .author,
#title-block-header .date {
  color: #6a6a64;
  font-size: 10pt;
  margin: 2pt 0;
}
CSS

# 將樣式嵌入 HTML
python -c "
import sys, io
html = io.open(r'$HTML', encoding='utf-8').read()
css = io.open(r'$STYLE', encoding='utf-8').read()
html = html.replace('</head>', '<style>\n' + css + '\n</style></head>')
io.open(r'$HTML', 'w', encoding='utf-8').write(html)
" 2>/dev/null || node -e "
const fs=require('fs');
let html=fs.readFileSync('$HTML','utf8');
const css=fs.readFileSync('$STYLE','utf8');
html=html.replace('</head>','<style>\n'+css+'\n</style></head>');
fs.writeFileSync('$HTML',html,'utf8');
"

# --- 3. Chrome headless → PDF ---
CHROME="C:/Program Files/Google/Chrome/Application/chrome.exe"
if [ ! -f "$CHROME" ]; then
  CHROME="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
fi

"$CHROME" \
  --headless \
  --disable-gpu \
  --no-sandbox \
  --no-pdf-header-footer \
  --print-to-pdf="$(cygpath -w "$OUT" 2>/dev/null || echo "$OUT")" \
  "file://$(cygpath -w "$HTML" 2>/dev/null || echo "$HTML")" 2>&1 | grep -iv "^\[" | head -5

echo "已輸出：$OUT"
ls -la "$OUT"
