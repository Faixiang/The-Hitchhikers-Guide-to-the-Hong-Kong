/**
 * 批次轉換 Markdown / JSON 內的簡體中文為繁體（香港用字）。
 *
 * 用 opencc-js 的 hk 詞彙表：軟件 / 網絡 / 視頻 / 打印 / 數據 / 後台，
 * 且不把「台」轉成「臺」，符合香港習慣。
 *
 * 排除：程式碼區塊（```）內的內容、路徑、URL、識別字。
 */
const fs = require('fs')
const path = require('path')
const OpenCC = require('opencc-js')

const converter = OpenCC.Converter({ from: 'cn', to: 'hk' })

const targets = process.argv.slice(2)

/**
 * 保護「真正的程式碼」區塊，避免改壞路徑與識別字。
 *
 * 注意：只保護 ``` 圍欄區塊與行內程式碼。
 * 模板字串（`...`）中的中文屬於使用者可見文案，必須轉換，故不保護。
 */
function convertWithProtection(text) {
  const fences = []
  // 暫存 ``` 區塊
  let result = text.replace(/```[\s\S]*?```/g, (m) => {
    fences.push(m)
    return `\u0000FENCE${fences.length - 1}\u0000`
  })
  // 暫存行內程式碼（僅保護不含中文者；含中文者為文案，須轉換）
  const inlines = []
  result = result.replace(/`[^`\n]*`/g, (m) => {
    // 含中日韓統一表意文字者視為文案（模板字串 / 中文提示），不保護
    if (/[\u4E00-\u9FFF\u3000-\u303F\uFF00-\uFFEF]/.test(m)) return m
    inlines.push(m)
    return `\u0000INLINE${inlines.length - 1}\u0000`
  })

  result = converter(result)

  // 還原行內程式碼
  result = result.replace(/\u0000INLINE(\d+)\u0000/g, (_, i) => inlines[Number(i)])
  // 還原區塊
  result = result.replace(/\u0000FENCE(\d+)\u0000/g, (_, i) => fences[Number(i)])
  return result
}

let changed = 0
for (const rel of targets) {
  const abs = path.resolve(rel)
  if (!fs.existsSync(abs)) {
    console.log(`SKIP(not found)  ${rel}`)
    continue
  }
  const before = fs.readFileSync(abs, 'utf8')
  const after = convertWithProtection(before)
  if (before === after) {
    console.log(`UNCHANGED        ${rel}`)
    continue
  }
  fs.writeFileSync(abs, after, 'utf8')
  changed += 1
  const delta = before.length - after.length
  console.log(`CONVERTED        ${rel}  (${delta >= 0 ? '-' : '+'}${Math.abs(delta)} chars)`)
}
console.log(`\n${changed} file(s) converted.`)
