/**
 * 套用翻譯批次結果。
 *
 * 用法：node apply-translations.mjs <batch-result.json>
 *
 * 輸入格式：{ "英文名": "繁體中文名", ... } 或 [{en, zh}] 陣列
 * 輸出：合併進 translated.json，並分出低信心項目到 translated-review.json
 */
import fs from 'fs'

const OUT = 'P:/Tools/hk-names/translated.json'
const REVIEW = 'P:/Tools/hk-names/translated-review.json'
const SRC = 'P:/Tools/hk-names/to-translate-important.json'

const inputFile = process.argv[2]
if (!inputFile) {
  console.error('用法：node apply-translations.mjs <batch-result.json>')
  process.exit(1)
}

const raw = JSON.parse(fs.readFileSync(inputFile, 'utf8'))

/** 正規化為 { en: zh } 物件。 */
function normalize(data) {
  if (Array.isArray(data)) {
    const out = {}
    for (const item of data) {
      if (item && typeof item.en === 'string' && typeof item.zh === 'string') {
        out[item.en] = item.zh
      }
    }
    return out
  }
  if (data && typeof data === 'object') {
    // 支援 { en: zh } 或 { translations: { en: zh } }
    if (data.translations && typeof data.translations === 'object') {
      return data.translations
    }
    return data
  }
  return {}
}

const incoming = normalize(raw)

// 已翻譯結果
const done = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {}

// 檢查是否含中文（避免把英文當譯名寫入）
const hasCjk = (s) => /[\u4e00-\u9fff]/.test(s)

let added = 0
let skipped = 0
const problems = []

for (const [en, zh] of Object.entries(incoming)) {
  if (typeof zh !== 'string' || !zh.trim()) {
    skipped++
    continue
  }
  if (!hasCjk(zh)) {
    // 譯名沒有中文 —— 可能是純品牌名（如 DHL），列入人工確認而非直接拒收
    problems.push({ en, zh, reason: 'no-chinese' })
    skipped++
    continue
  }
  if (done[en]) {
    skipped++
    continue
  }
  done[en] = zh.trim()
  added++
}

fs.writeFileSync(OUT, JSON.stringify(done, null, 1))

// 待人工檢查
let review = fs.existsSync(REVIEW) ? JSON.parse(fs.readFileSync(REVIEW, 'utf8')) : []
for (const p of problems) review.push(p)
if (review.length) fs.writeFileSync(REVIEW, JSON.stringify(review, null, 1))

// 進度
const all = JSON.parse(fs.readFileSync(SRC, 'utf8'))
const remaining = all.filter((x) => !done[x.en])
console.log(`新增 ${added} 筆 | 跳過 ${skipped} 筆 | 待查 ${problems.length} 筆`)
console.log(`總進度: ${Object.keys(done).length} / ${all.length}（剩 ${remaining.length}）`)
if (problems.length) {
  console.log('\n待查項目（譯名無中文，需人工處理）:')
  problems.slice(0, 10).forEach((p) => console.log(`  ${p.en} → "${p.zh}"`))
}
