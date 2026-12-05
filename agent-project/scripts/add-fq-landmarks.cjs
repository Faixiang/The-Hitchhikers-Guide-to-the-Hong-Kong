/**
 * 補上 F（深水埗）與 Q（西貢）的地標 —— 這兩區原本 grant 總和低於門檻，
 * 導致永遠無法解鎖。
 *
 * 座標來源：Nominatim 查詢後經十八區邊界驗證（agent-project/scripts/nominatim-fq*.json）。
 */
const fs = require('fs')
const path = require('path')
const root = path.join(__dirname, '..', '..', 'web')
const lmPath = path.join(root, 'public/data/landmarks.json')

/** 經邊界驗證通過的地標。 */
const ADDITIONS = [
  // F 深水埗區
  { id: 'ssp-fu-wing-street', name: '福榮街', nameEn: 'Fu Wing Street', lat: 22.32933, lng: 114.16632, category: 'market', grant: 1, desc: '深水埗的百年墟市街道' },
  { id: 'ssp-nam-cheong-street', name: '南昌街', nameEn: 'Nam Cheong Street', lat: 22.34135, lng: 114.16334, category: 'market', grant: 1, desc: null },
  { id: 'ssp-lai-chi-kok-park', name: '荔枝角公園', nameEn: 'Lai Chi Kok Park', lat: 22.33633, lng: 114.13644, category: 'trail', grant: 2, desc: null },
  { id: 'ssp-shek-kip-mei', name: '石硤尾', nameEn: 'Shek Kip Mei', lat: 22.33296, lng: 114.16538, category: 'landmark', grant: 3, desc: '石硤尾木樓群與邨落地的社區地標' },

  // Q 西貢區
  { id: 'sk-sai-kung-town', name: '西貢市中心', nameEn: 'Sai Kung Town Centre', lat: 22.38222, lng: 114.27381, category: 'market', grant: 1, desc: '海鮮與士多聚集的小鎮中心' },
  { id: 'sk-yim-tin-tsai', name: '鹽田梓', nameEn: 'Yim Tin Tsai', lat: 22.36811, lng: 114.30570, category: 'trail', grant: 2, desc: '西貢半島的村落與沙灘' },
  { id: 'sk-tai-mong-tsai', name: '大茅洲', nameEn: 'Tai Mong Tsai', lat: 22.39385, lng: 114.30069, category: 'view', grant: 2, desc: '西貢東面的小島與海灣' },
]

const lm = JSON.parse(fs.readFileSync(lmPath, 'utf8'))
const existing = new Set(lm.landmarks.map((l) => l.id))

for (const a of ADDITIONS) {
  if (existing.has(a.id)) continue
  lm.landmarks.push({
    id: a.id,
    name: a.name,
    nameEn: a.nameEn,
    description: a.desc,
    lat: a.lat,
    lng: a.lng,
    radius: 100,
    grant: a.grant,
    unlocks: [a.id.startsWith('ssp-') ? 'F' : 'Q'],
    district: a.id.startsWith('ssp-') ? 'F' : 'Q',
    category: a.category,
  })
}

lm.landmarks.sort((a, b) => a.id.localeCompare(b.id))
fs.writeFileSync(lmPath, JSON.stringify(lm, null, 2) + '\n', 'utf8')

// 重算各區門檻：grant 總和的 60%，最低 2，且不超過總和
const byDistrict = {}
for (const l of lm.landmarks) {
  byDistrict[l.district] = byDistrict[l.district] || { n: 0, sum: 0, ids: [] }
  byDistrict[l.district].n++
  byDistrict[l.district].sum += l.grant
  byDistrict[l.district].ids.push(l.id)
}

const thresholds = {}
for (const code of Object.keys(byDistrict)) {
  const d = byDistrict[code]
  thresholds[code] = Math.min(d.sum, Math.max(2, Math.ceil(d.sum * 0.6)))
}

console.log('=== 各區地標與門檻（門檻 = grant總和 × 0.6，最低 2）===')
for (const code of Object.keys(byDistrict).sort()) {
  const d = byDistrict[code]
  const thr = thresholds[code]
  const reach = thr <= d.sum ? '✅ 可解鎖' : '❌ 永遠鎖住'
  console.log(`  ${code}  地標${String(d.n).padStart(2)}  grant總和${String(d.sum).padStart(3)}  門檻${String(thr).padStart(2)}  ${reach}`)
}

// 輸出 districts.ts 的門檻與地標清單
const dtsPath = path.join(root, 'src/core/data/districts.ts')
let dts = fs.readFileSync(dtsPath, 'utf8')
const names = JSON.parse(fs.readFileSync(path.join(root, 'public/data/hk-districts.json'), 'utf8'))
  .features.map((f) => ({ code: f.properties.DC_CODE, name: f.properties.DC_CHIN, nameEn: f.properties.DC_ENG }))

for (const n of names) {
  const d = byDistrict[n.code]
  const thr = thresholds[n.code] ?? 2
  const list = d ? d.ids : []
  // 替換 requiredExplore
  dts = dts.replace(
    new RegExp(`(id: '${n.code}',[\\s\\S]*?requiredExplore: )\\d+`),
    `$1${thr}`,
  )
  // 替換 landmarks 清單
  dts = dts.replace(
    new RegExp(`(id: '${n.code}',[\\s\\S]*?landmarks: )\\[[^\\]]*\\]`),
    `$1[${list.map((i) => `'${i}'`).join(', ')}]`,
  )
}
fs.writeFileSync(dtsPath, dts, 'utf8')
console.log('\n已更新 src/core/data/districts.ts 的門檻與地標清單')
