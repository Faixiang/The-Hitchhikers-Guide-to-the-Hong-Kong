const fs = require('fs')

/**
 * 為已含中文的項目建立索引條目。
 *
 * 底圖的 `name` 欄位在有中文時可能是「中文 英文」或純中文。
 * 這些項目不需要翻譯，但為了讓 match 表達式統一處理，
 * 仍建立「英文名 → 中文名」的對照（中文取原文的中文部分）。
 */
const todo = JSON.parse(fs.readFileSync('P:/Tools/hk-names/to-translate-important.json', 'utf8'))
const outPath = 'P:/Tools/hk-names/translated.json'
const done = JSON.parse(fs.readFileSync(outPath, 'utf8'))

const hasCjk = (s) => /[\u4e00-\u9fff]/.test(s)

let added = 0
for (const x of todo) {
  if (done[x.en]) continue
  const name = x.en
  if (!hasCjk(name)) continue

  // 「中文 英文」→ 取中文部分；純中文 → 原樣
  const zhPart = name.split(/\s{1,2}(?=[A-Za-z])/)[0].trim()
  const zh = hasCjk(zhPart) ? zhPart : name

  // 移除括號內的英文補充（保留括號內容若含中文）
  done[x.en] = zh
  added++
}

fs.writeFileSync(outPath, JSON.stringify(done, null, 1))
console.log(`新增 ${added} 筆（已含中文者）`)
console.log(`索引總數: ${Object.keys(done).length}`)

// 檢查
const remaining = todo.filter((x) => !done[x.en])
console.log(`尚未處理: ${remaining.length}`)
if (remaining.length) {
  console.log('未處理清單:')
  remaining.forEach((x) => console.log('  [' + x.class + '] ' + x.en))
}
