/**
 * 從 HKTB 的 999 個地點中挑選值得納入本專案的候選。
 *
 * 輸出：agent-project/data/hktb-candidates.md
 *
 * ## 挑選原則
 *
 * 1. **優先歷史古蹟 / 文化 / 民間類**（tags 含 historic、culture、heritage、
 *    architecture、traditional、local、temple、fort、monument、village）
 *    —— 這符合「歷史建築與民間旅遊景點」的定位
 * 2. **排除純商業**（malls-and-outlets、shopping、restaurants、bars）
 * 3. 排除已在現有 52 個地標中的
 * 4. 排除地標名含「餐廳 / 咖啡 / 酒吧 / 商場 / 中心」等純店舖者
 *
 * 執行：node agent-project/scripts/select-hktb-candidates.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SRC = join(__dirname, '..', 'data', 'hktb-districts.json')
const CURRENT = join(__dirname, '..', '..', 'web', 'public', 'data', 'landmarks.json')
const OUT = join(__dirname, '..', 'data', 'hktb-candidates.md')

const NAMES = {
  A: '中西區', B: '灣仔區', C: '東區', D: '南區',
  E: '油尖旺區', F: '深水埗區', G: '九龍城區',
  H: '黃大仙區', J: '觀塘區', K: '荃灣區',
  L: '屯門區', M: '元朗區', N: '北區', P: '大埔區',
  Q: '西貢區', R: '沙田區', S: '葵青區', T: '離島區',
}

/** 值得優先的標籤（歷史、文化、民間）。 */
const PRIORITY_TAGS = [
  'historic-sites', 'culture', 'cultural-explorer', 'cultural-exploration',
  'heritage', 'local-heritage-gems', 'architectural-gems', 'architecture',
  'traditional', 'local-flavours', 'temple', 'religious-places',
  'nature-and-parks', 'outdoors', 'hikes-and-trails', 'beaches',
  'iconic-landmarks', 'attractions', 'photogenic', 'family-friendly',
]

/** 排除的標籤（純商業）。 */
const EXCLUDE_TAGS = [
  'malls-and-outlets', 'shopping', 'awarded-restaurants', 'top-bars',
  'global-delicacies', 'eat-and-drink', 'cafe', 'cafes', 'foodie',
  'specialty-shops', 'trend-seeker', 'theme-parks-and-entertainment',
]

/** 名稱含這些字 → 純店舖，排除。 */
const EXCLUDE_NAME = /餐廳|咖啡|酒吧|茶餐廳|酒家|烘焙|麵包|酒窖|商場|百貨|中心廣場|電器|書店|書店|超市|便利店|藥房|診所|醫院|牙科|美容|按摩|拳館|桌球| Bowling|網球|高爾夫|滑雪|溜冰|桌遊|Spa/i

function norm(s) {
  return s
    .replace(/[（(].*?[)）]/g, '')
    .replace(/[\s·・‧,，。.、:：;；!！?？'"「」『』\-—_/／]/g, '')
    .toLowerCase()
}

function sameSpot(a, b) {
  const na = norm(a)
  const nb = norm(b)
  if (!na || !nb) return false
  if (na === nb) return true
  const [short, long] = na.length <= nb.length ? [na, nb] : [nb, na]
  if (short.length < 2) return false
  if (!long.includes(short)) return false
  return long.length - short.length <= 6
}

const hktb = JSON.parse(readFileSync(SRC, 'utf8'))
const current = JSON.parse(readFileSync(CURRENT, 'utf8'))

const curNames = current.landmarks.map((l) => l.name)
const already = new Set()

// 現有地標（保留作為對照）
const lines = []
lines.push('# HKTB 景點 · 納入候選')
lines.push('')
lines.push(`> 來源：香港旅遊發展局（${hktb.sourceUrl}）`)
lines.push(`> 抓取日期：${new Date().toISOString().slice(0, 10)}`)
lines.push(`> 原始 ${hktb.totalUnique} 個地點，經篩選（排除純商業、排除與現有重複）後的候選`)
lines.push('')

// 逐區挑選
const picked = {}
for (const [code, d] of Object.entries(hktb.districts)) {
  const byName = new Map()
  for (const s of d.spots) {
    const key = norm(s.name)
    if (!key) continue
    if (!byName.has(key)) byName.set(key, s)
  }

  const candidates = []
  for (const s of byName.values()) {
    // 已在現有地標中 → 跳過
    if (curNames.some((n) => sameSpot(s.name, n))) continue
    // 名稱像店舖 → 跳過
    if (EXCLUDE_NAME.test(s.name)) continue
    // 純商業標籤 → 跳過
    const tags = s.tags ?? []
    if (tags.length > 0 && tags.every((t) => EXCLUDE_TAGS.includes(t))) continue
    // 優先標籤計分
    const score = tags.filter((t) => PRIORITY_TAGS.includes(t)).length
    candidates.push({ ...s, score })
  }

  candidates.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'zh-Hant'))
  picked[code] = candidates
}

let total = 0
for (const [code, list] of Object.entries(picked)) {
  total += list.length
  const name = NAMES[code]
  lines.push(`## ${code} ${name}（${list.length} 個候選）`)
  lines.push('')
  if (list.length === 0) {
    lines.push('_（無）_')
    lines.push('')
    continue
  }
  for (const s of list) {
    const tags = (s.tags ?? []).filter((t) => PRIORITY_TAGS.includes(t))
    lines.push(`- **${s.name}**${tags.length ? ` \`${tags.join('` `')}\`` : ''}`)
    if (s.addr) lines.push(`  - ${s.addr}`)
  }
  lines.push('')
}

lines.push('## 統計')
lines.push('')
lines.push('| 區 | 候選數 |')
lines.push('|---|---|')
for (const [code, list] of Object.entries(picked)) {
  lines.push(`| ${code} ${NAMES[code]} | ${list.length} |`)
}
lines.push(`| **合計** | **${total}** |`)
lines.push('')

writeFileSync(OUT, lines.join('\n'), 'utf8')

console.log(`候選 ${total} 個`)
for (const [code, list] of Object.entries(picked)) {
  console.log(`  ${code} ${NAMES[code].padEnd(6)} ${String(list.length).padStart(3)}`)
}
console.log(`\n已輸出 → ${OUT}`)
