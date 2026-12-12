/**
 * 把 HKTB 來的新增地標併入專案的正式地標資料。
 *
 * 輸入：agent-project/data/hktb-extra-landmarks.json
 * 輸出：web/public/data/landmarks.json（更新）
 *
 * ## 合併規則
 *
 * 1. 以 id 去重（既有地標優先 —— 它們有完整的 description 與 category）
 * 2. 新增地標的分類依 HKTB 的 tags 推斷（沿用專案的六分類）
 * 3. 景觀分類（市區/自然）依區域與 tags 推斷
 * 4. grant 值依分類稀有度（temple/landmark=3、view/trail=2、market/food=1）
 * 5. 每區的門檻需重算（grant 總和 × 0.6，最低 2）
 *
 * 執行：node agent-project/scripts/merge-hktb-landmarks.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const EXTRA = join(__dirname, '..', 'data', 'hktb-extra-landmarks.json')
const LANDMARKS = join(__dirname, '..', '..', 'web', 'public', 'data', 'landmarks.json')
const DISTRICTS_TS = join(
  __dirname,
  '..',
  '..',
  'web',
  'src',
  'core',
  'data',
  'districts.ts',
)

/** HKTB tags → 專案的六分類。 */
function categoryFromTags(tags) {
  const t = tags.join(' ')
  if (/historic-sites|architectural-gems|heritage|local-heritage|fortress|castle/.test(t)) return 'landmark'
  if (/religious-places|temple/.test(t)) return 'temple'
  if (/market/.test(t)) return 'market'
  if (/beaches/.test(t)) return 'view'
  if (/hikes-and-trails|nature-and-parks|outdoors/.test(t)) return 'trail'
  if (/eat-and-drink/.test(t)) return 'food'
  return 'landmark'
}

/** grant 值依分類。 */
function grantFor(category) {
  if (category === 'temple' || category === 'landmark') return 3
  if (category === 'view' || category === 'trail') return 2
  return 1
}

/**
 * 景觀分類：市區 or 自然。
 *
 * 判斷依據 —— 區域（離島區/北區/西貢區多為自然）與 tags。
 */
function landscapeFor(district, tags) {
  const t = tags.join(' ')
  if (/hikes-and-trails|nature-and-parks|beaches|outdoors|geopark|mangrove/.test(t)) return 'nature'
  if (/historic|heritage|culture|architecture|temple|market|urban|city|fort/.test(t)) return 'urban'
  // 郊區的區（離島、北區、西貢、葵青、沙田）預設自然
  if (['T', 'N', 'Q', 'S', 'R', 'P', 'L', 'K'].includes(district)) return 'nature'
  return 'urban'
}

const extra = JSON.parse(readFileSync(EXTRA, 'utf8'))
const data = JSON.parse(readFileSync(LANDMARKS, 'utf8'))

const existing = new Set(data.landmarks.map((l) => l.id))
let added = 0
let skipped = 0

for (const e of extra.landmarks) {
  if (existing.has(e.id)) {
    skipped++
    continue
  }
  const category = categoryFromTags(e.tags ?? [])
  data.landmarks.push({
    id: e.id,
    name: e.name,
    nameEn: null,
    description: e.description ?? null,
    lat: e.lat,
    lng: e.lng,
    radius: 100,
    grant: grantFor(category),
    unlocks: [e.district],
    district: e.district,
    landscape: landscapeFor(e.district, e.tags ?? []),
    category,
    source: 'HKTB',
    sourceUrl: e.sourceUrl ?? null,
  })
  existing.add(e.id)
  added++
}

data.landmarks.sort((a, b) => a.id.localeCompare(b.id))

writeFileSync(LANDMARKS, JSON.stringify(data, null, 2) + '\n', 'utf8')

// 重算各區門檻
const byDist = {}
for (const l of data.landmarks) {
  byDist[l.district] = byDist[l.district] || { n: 0, sum: 0, ids: [] }
  byDist[l.district].n++
  byDist[l.district].sum += l.grant
  byDist[l.district].ids.push(l.id)
}

const thresholds = {}
for (const [code, d] of Object.entries(byDist)) {
  // 門檻 = 走訪該區約一半地標所對應的探索度
  //
  // 探索度是累積的 grant 值（每個地標 1–3），不是計數器。
  // 因此門檻用 grant 單位算：把該區地標依 grant 由小到大排序，
  // 取最便宜的一半的總和 —— 走訪這些地標即可解鎖該區。
  //
  // 例：Q 西貢 10 個地標（grant 1/2/3 混雜，總和 24）
  //     最便宜的 5 個合計約 11 → 走訪 5 個即可解鎖。
  const sorted = data.landmarks
    .filter((l) => l.district === code)
    .map((l) => l.grant)
    .sort((a, b) => a - b)
  const take = Math.max(1, Math.ceil(sorted.length * 0.5))
  const sum = sorted.slice(0, take).reduce((a, b) => a + b, 0)
  thresholds[code] = Math.max(2, Math.min(d.sum, sum))
}

// 更新 districts.ts
let ts = readFileSync(DISTRICTS_TS, 'utf8')
for (const [code, d] of Object.entries(byDist)) {
  ts = ts.replace(
    new RegExp(`(id: '${code}',[\\s\\S]*?requiredExplore: )\\d+`),
    `$1${thresholds[code]}`,
  )
  ts = ts.replace(
    new RegExp(`(id: '${code}',[\\s\\S]*?landmarks: )\\[[^\\]]*\\]`),
    `$1[${d.ids.map((i) => `'${i}'`).join(', ')}]`,
  )
}
writeFileSync(DISTRICTS_TS, ts, 'utf8')

console.log(`新增 ${added} 個（跳過 ${skipped} 個重複）→ 總計 ${data.landmarks.length} 個`)
console.log()
console.log('=== 各區地標數與門檻 ===')
for (const [code, d] of Object.entries(byDist)) {
  console.log(
    `  ${code}  ${String(d.n).padStart(2)} 個  grant總和 ${String(d.sum).padStart(3)}  門檻 ${thresholds[code]}`,
  )
}
