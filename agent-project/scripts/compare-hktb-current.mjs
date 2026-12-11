/**
 * 比對 HKTB 景點與本專案現有的 52 個地標。
 *
 * 輸出：
 *   agent-project/data/hktb-vs-current.md
 *
 * 分類：
 *   1. 完全匹配（名稱相同）—— 現有地標已被 HKTB 收錄
 *   2. 近似匹配（名稱部分相同）—— 可能是同一景點的不同寫法
 *   3. HKTB 有、現有沒有 —— 可補充的候選
 *   4. 現有有、HKTB 沒有 —— 現有的民間景點（HKTB 未收錄）
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const HKTB = join(__dirname, '..', 'data', 'hktb-district-index.json')
const CURRENT = join(__dirname, '..', '..', 'web', 'public', 'data', 'landmarks.json')
const OUT = join(__dirname, '..', 'data', 'hktb-vs-current.md')

const hktb = JSON.parse(readFileSync(HKTB, 'utf8'))
const current = JSON.parse(readFileSync(CURRENT, 'utf8'))

const NAMES = {
  A: '中西區', B: '灣仔區', C: '東區', D: '南區',
  E: '油尖旺區', F: '深水埗區', G: '九龍城區',
  H: '黃大仙區', J: '觀塘區', K: '荃灣區',
  L: '屯門區', M: '元朗區', N: '北區', P: '大埔區',
  R: '沙田區', Q: '西貢區', S: '葵青區', T: '離島區',
}

/** 正規化：去掉括號、空白、標點，統一繁簡。 */
function norm(s) {
  return s
    .replace(/[（(].*?[)）]/g, '')
    .replace(/[\s·・‧,，。.、:：;；!！?？'"'"「」『』\-—_/／]/g, '')
    .toLowerCase()
}

/** 兩名稱是否指向同一景點（一方包含另一方，且長度差在合理範圍）。 */
function sameSpot(a, b) {
  const na = norm(a)
  const nb = norm(b)
  if (!na || !nb) return false
  if (na === nb) return true
  const [short, long] = na.length <= nb.length ? [na, nb] : [nb, na]
  if (short.length < 2) return false
  if (!long.includes(short)) return false
  // 避免「香港公園」誤配「香港公園」以外的長名字
  return long.length - short.length <= 6
}

const hktbSpots = hktb.spots
const curSpots = current.landmarks

const matched = []
const hktbOnly = []
const usedCur = new Set()

for (const h of hktbSpots) {
  const hit = curSpots.find((c, i) => !usedCur.has(i) && sameSpot(h.name, c.name))
  if (hit) {
    usedCur.add(curSpots.indexOf(hit))
    matched.push({ hktb: h, current: hit })
  } else {
    hktbOnly.push(h)
  }
}

const curOnly = curSpots.filter((_, i) => !usedCur.has(i))

const lines = []
lines.push('# HKTB 景點 × 本專案地標 · 校對')
lines.push('')
lines.push(`> HKTB：${hktbSpots.length} 個（去重後） ｜ 本專案：${curSpots.length} 個`)
lines.push(`> 生成日期：${new Date().toISOString().slice(0, 10)}`)
lines.push('')

lines.push('## 一、摘要')
lines.push('')
lines.push('| 類別 | 數量 |')
lines.push('|---|---|')
lines.push(`| 完全匹配（HKTB 已收錄） | ${matched.length} |`)
lines.push(`| HKTB 有、現有沒有（可補） | ${hktbOnly.length} |`)
lines.push(`| 現有有、HKTB 沒有（民間景點） | ${curOnly.length} |`)
lines.push('')

lines.push('## 二、完全匹配（HKTB 已收錄的現有地標）')
lines.push('')
for (const m of matched.sort((a, b) => a.current.district.localeCompare(b.current.district))) {
  lines.push(`- **${m.current.name}**（${m.current.district} ${NAMES[m.current.district]}）→ HKTB：${m.hktb.name}`)
}
lines.push('')

lines.push('## 三、HKTB 有、現有沒有（可補充候選）')
lines.push('')
lines.push('> 這些是 HKTB 收錄但本專案尚未納入的景點，可作為擴充地標的來源。')
lines.push('')
const byDist = {}
for (const h of hktbOnly) {
  const d = h.district ?? '未分類'
  ;(byDist[d] = byDist[d] || []).push(h)
}
for (const d of Object.keys(byDist).sort()) {
  lines.push(`### ${d} ${NAMES[d] ?? ''}（${byDist[d].length} 個）`)
  lines.push('')
  for (const h of byDist[d].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))) {
    const tags = h.tags.filter((t) => /historic|culture|heritage|temple|market|village|trail|nature|beach|fort|palace|monument|museum/i.test(t))
    lines.push(`- **${h.name}**${tags.length ? ` \`${tags.join('` `')}\`` : ''}`)
    if (h.addr) lines.push(`  - ${h.addr}`)
  }
  lines.push('')
}

lines.push('## 四、現有有、HKTB 沒有（民間景點，HKTB 未收錄）')
lines.push('')
lines.push('> 這類是香港旅遊發展局未收錄的在地景點 —— 對「民間旅遊景點」定位反而是價值。')
lines.push('')
for (const c of curOnly.sort((a, b) => a.district.localeCompare(b.district))) {
  lines.push(`- **${c.name}**（${c.district} ${NAMES[c.district]}）`)
}
lines.push('')

writeFileSync(OUT, lines.join('\n'), 'utf8')

console.log(`匹配 ${matched.length} ｜ 可補 ${hktbOnly.length} ｜ 民間 ${curOnly.length}`)
console.log(`已輸出 → ${OUT}`)
