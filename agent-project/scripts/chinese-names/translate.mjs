/**
 * POI 中文名翻譯工具。
 *
 * 用法：
 *   node translate.mjs              # 處理下一批（預設 200 筆）
 *   node translate.mjs --batch 3    # 處理第 3 批
 *   node translate.mjs --all       # 處理全部剩餘
 *   node translate.mjs --report    # 只看進度報告
 *
 * 設計原則：
 * 1. **分批** —— 每批 200 筆，避免一次送出過大。
 * 2. **可續跑** —— 進度寫入 translated.json，重跑不會重複翻譯。
 * 3. **可校對** —— 輸出含信心標記，低信心項目另存供人工檢查。
 */
import fs from 'fs'

const SRC = 'P:/Tools/hk-names/to-translate.json'
const OUT = 'P:/Tools/hk-names/translated.json'
const REVIEW = 'P:/Tools/hk-names/translated-review.json'

const BATCH_SIZE = 200

const args = process.argv.slice(2)
const batchIdx = args.includes('--batch') ? Number(args[args.indexOf('--batch') + 1]) : 0
const doAll = args.includes('--all')
const reportOnly = args.includes('--report')

/** 讀取已翻譯結果。 */
function loadDone() {
  if (!fs.existsSync(OUT)) return {}
  return JSON.parse(fs.readFileSync(OUT, 'utf8'))
}

/** 寫入已翻譯結果。 */
function saveDone(done) {
  fs.writeFileSync(OUT, JSON.stringify(done, null, 1))
}

/** 讀取待翻譯清單。 */
function loadTodo() {
  const all = JSON.parse(fs.readFileSync(SRC, 'utf8'))
  const done = loadDone()
  return all.filter((x) => !done[x.en])
}

/** 進度報告。 */
function report() {
  const all = JSON.parse(fs.readFileSync(SRC, 'utf8'))
  const done = loadDone()
  const remaining = all.filter((x) => !done[x.en])
  console.log(`總數: ${all.length} | 已翻譯: ${Object.keys(done).length} | 剩餘: ${remaining.length}`)
  const byClass = {}
  for (const x of remaining) byClass[x.class] = (byClass[x.class] || 0) + 1
  console.log('剩餘分類:', JSON.stringify(Object.entries(byClass).sort((a, b) => b[1] - a[1]).slice(0, 12)))
}

if (reportOnly) {
  report()
  process.exit(0)
}

const todo = loadTodo()
if (todo.length === 0) {
  console.log('全部完成。')
  report()
  process.exit(0)
}

const batch = doAll ? todo : todo.slice(batchIdx * BATCH_SIZE, (batchIdx + 1) * BATCH_SIZE)
console.log(`本批 ${batch.length} 筆（剩餘 ${todo.length}）`)
console.log('請將下列 JSON 交給模型翻譯，然後執行：')
console.log('  node apply-translations.mjs <translated-batch.json>')

fs.writeFileSync(
  'P:/Tools/hk-names/batch-input.json',
  JSON.stringify(batch.map((x) => ({ en: x.en, class: x.class })), null, 1),
)
console.log('已寫入 P:/Tools/hk-names/batch-input.json')
