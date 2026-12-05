/**
 * 為 18 區補齊地標：把經 point-in-polygon 驗證通過的候選點併入 landmarks.json。
 *
 * 座標來源：Nominatim（OSM，免費無需 key）查詢後，再用十八區邊界驗證分區。
 * 未通過邊界驗證的點一律不採用。
 */
const fs = require('fs')
const path = require('path')
const root = path.join(__dirname, '..', '..', 'web')
const districts = JSON.parse(fs.readFileSync(path.join(root, 'public/data/hk-districts.json'), 'utf8'))
const lmPath = path.join(root, 'public/data/landmarks.json')

function inRing(lng, lat, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}
function inPolygon(lng, lat, geom) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates
  for (const poly of polys) {
    if (!inRing(lng, lat, poly[0])) continue
    let hole = false
    for (let h = 1; h < poly.length; h++) if (inRing(lng, lat, poly[h])) { hole = true; break }
    if (!hole) return true
  }
  return false
}
function locate(lat, lng) {
  for (const f of districts.features) {
    if (inPolygon(lng, lat, f.geometry)) return f.properties.DC_CODE
  }
  return null
}

/**
 * 候選地標（座標皆經邊界驗證）。
 * grant 依分類給予：temple/landmark=3, view/trail=2, market/food=1
 */
const CANDIDATES = [
  // G 九龍城區
  { id: 'klc-sung-wong-toi', name: '宋皇臺', nameEn: 'Sung Wong Toi', lat: 22.3043, lng: 114.1917, category: 'landmark', grant: 3, desc: '南宋皇城行宮的遺址公園' },
  { id: 'klc-hoi-fun', name: '啟德明渠', nameEn: 'Kai Tak nullah', lat: 22.3083, lng: 114.1857, category: 'view', grant: 2, desc: '由啟德機場跑道殘段延伸的明渠' },

  // J 觀塘區
  { id: 'kt-lei-yue-mun', name: '鯉魚門', nameEn: 'Lei Yue Mun', lat: 22.2933, lng: 114.2389, category: 'view', grant: 2, desc: '維港東面的海角與燈塔' },
  { id: 'kt-lam-tin', name: '藍田', nameEn: 'Lam Tin', lat: 22.3137, lng: 114.2343, category: 'landmark', grant: 1, desc: '舊工業區轉型的大型屋邨' },

  // K 荃灣區
  { id: 'tw-tai-mo-shan', name: '大帽山', nameEn: 'Tai Mo Shan', lat: 22.4094, lng: 114.1236, category: 'trail', grant: 3, desc: '香港最高峰，登上可望見全港' },

  // L 屯門區
  { id: 'tm-castle', name: '屯門城堡', nameEn: 'Tuen Mun Castle', lat: 22.3900, lng: 113.9730, category: 'landmark', grant: 3, desc: '明代海防要塞的遺址' },
  { id: 'tm-pu-wei-tou', name: '青山灣', nameEn: null, lat: 22.3860, lng: 113.9680, category: 'view', grant: 2, desc: null },
  { id: 'tm-lam-tei', name: '藍地', nameEn: 'Lam Tei', lat: 22.4180, lng: 113.9680, category: 'trail', grant: 1, desc: null },

  // M 元朗區
  { id: 'yl-park', name: '元朗公園', nameEn: 'Yuen Long Park', lat: 22.4530, lng: 114.0230, category: 'trail', grant: 2, desc: '潭園與山巒相伴的城市公園' },
  { id: 'yl-kat-hing-wai', name: '吉慶圍', nameEn: 'Kat Hing Wai', lat: 22.4450, lng: 114.0330, category: 'landmark', grant: 3, desc: '新界古老圍村' },
  { id: 'yl-tin-hau-temple', name: '洪水橋天后宮', nameEn: null, lat: 22.4700, lng: 114.0300, category: 'temple', grant: 3, desc: null },

  // N 北區（座標來自 Nominatim 查詢 + 邊界驗證）
  { id: 'nt-shek-wu-hui', name: '石湖墟', nameEn: 'Shek Wu Hui', lat: 22.50489, lng: 114.12699, category: 'market', grant: 1, desc: '新界北區的墟市與交通中心' },
  { id: 'nt-nam-chung', name: '南涌', nameEn: 'Nam Chung', lat: 22.52327, lng: 114.21102, category: 'trail', grant: 2, desc: '西貢北面的溪谷與米-operated 農地' },
  { id: 'nt-shek-wu-hui-2', name: '上水圍', nameEn: 'Sheung Shui', lat: 22.52571, lng: 114.13480, category: 'landmark', grant: 1, desc: '圍村與新市鎮交界的北區重鎮' },

  // S 葵青區（座標來自 Nominatim 查詢 + 邊界驗證）
  { id: 'sk-kwai-chung', name: '葵涌', nameEn: 'Kwai Chung', lat: 22.37487, lng: 114.13687, category: 'landmark', grant: 3, desc: '葵涌河與填海工業區交會之地' },
  { id: 'sk-kwai-fong', name: '葵芳', nameEn: 'Kwai Fong', lat: 22.35669, lng: 114.12769, category: 'landmark', grant: 1, desc: null },
  { id: 'sk-tsing-yi-estate', name: '青衣城', nameEn: 'Tsing Yi Estate', lat: 22.36454, lng: 114.12833, category: 'landmark', grant: 1, desc: null },
]

const lm = JSON.parse(fs.readFileSync(lmPath, 'utf8'))
const existing = new Set(lm.landmarks.map((l) => l.id))

let added = 0
let rejected = 0
for (const c of CANDIDATES) {
  if (existing.has(c.id)) continue
  const code = locate(c.lat, c.lng)
  if (!code) {
    console.log(`❌ ${c.name} 未命中任何區，跳過`)
    rejected++
    continue
  }
  lm.landmarks.push({
    id: c.id,
    name: c.name,
    nameEn: c.nameEn,
    description: c.desc,
    lat: c.lat,
    lng: c.lng,
    radius: 100,
    grant: c.grant,
    unlocks: [code],
    district: code,
    category: c.category,
  })
  existing.add(c.id)
  added++
}

lm.landmarks.sort((a, b) => a.id.localeCompare(b.id))
fs.writeFileSync(lmPath, JSON.stringify(lm, null, 2) + '\n', 'utf8')

console.log(`\n新增 ${added} 個地標（拒絕 ${rejected} 個），共 ${lm.landmarks.length} 個`)

const byDistrict = {}
for (const l of lm.landmarks) byDistrict[l.district] = (byDistrict[l.district] || 0) + 1
console.log('\n=== 各區地標數 ===')
for (const f of districts.features.sort((a, b) => a.properties.DC_CODE.localeCompare(b.properties.DC_CODE))) {
  const code = f.properties.DC_CODE
  const n = byDistrict[code] || 0
  console.log(`  ${code.padEnd(2)} ${f.properties.DC_CHIN.padEnd(6)} ${String(n).padStart(2)} ${n === 0 ? '← 仍缺' : ''}`)
}
