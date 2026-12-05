const fs = require('fs')
const path = require('path')
const root = path.join(__dirname, '..', '..', 'web')
const districts = JSON.parse(fs.readFileSync(path.join(root, 'public/data/hk-districts.json'), 'utf8'))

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

/**
 * 候選地標：為 10 個空區各選 2–3 個代表性地標。
 * 座標為公開地理知識的近似值，需實地核對（誤差 > 50m 不入庫）。
 */
const candidates = [
  // G 九龍城區
  { id: 'klc-sung-wong-toi', name: '宋皇臺', nameEn: 'Sung Wong Toi', lat: 22.3043, lng: 114.1917, category: 'landmark', grant: 3, desc: '南宋皇城行宮的遺址公園' },
  { id: 'klc-lok-fang', name: '樂富辦事處', nameEn: null, lat: 22.3122, lng: 114.1817, category: 'landmark', grant: 1, desc: null },
  { id: 'klc-hoi-fun', name: '啟德河', nameEn: null, lat: 22.3125, lng: 114.1975, category: 'view', grant: 2, desc: null },

  // J 觀塘區
  { id: 'kt-mong-kok', name: '鯉魚門', nameEn: 'Lei Yue Mun', lat: 22.2933, lng: 114.2389, category: 'view', grant: 2, desc: '維港東面的海角與燈塔' },
  { id: 'kt-obs-depot', name: '舊觀塘碼頭', nameEn: null, lat: 22.3100, lng: 114.2280, category: 'landmark', grant: 1, desc: null },
  { id: 'kt-lam-tin', name: '藍田Square', nameEn: null, lat: 22.3100, lng: 114.2350, category: 'view', grant: 1, desc: null },

  // K 荃灣區
  { id: 'tw-tai-hai', name: '大帽山', nameEn: 'Tai Mo Shan', lat: 22.4094, lng: 114.1236, category: 'trail', grant: 3, desc: '香港最高峰，登上可望見全港' },
  { id: 'tw-sham-shui-po', name: '三棟屋', nameEn: 'Sam Tung Uk Museum', lat: 22.4461, lng: 114.1161, category: 'landmark', grant: 3, desc: '一千年歷史的圍村建築' },
  { id: 'tw-huashan', name: '華山', nameEn: null, lat: 22.3750, lng: 114.1950, category: 'trail', grant: 2, desc: null },

  // L 屯門區
  { id: 'tm-castle', name: '屯門城堡', nameEn: 'Tuen Mun Castle', lat: 22.3900, lng: 113.9730, category: 'landmark', grant: 3, desc: '明代海防要塞的遺址' },
  { id: 'tm-pu-wei-tou', name: '青山灣', nameEn: null, lat: 22.3860, lng: 113.9680, category: 'view', grant: 2, desc: null },
  { id: 'tm-lam-tei', name: '藍地', nameEn: null, lat: 22.4180, lng: 113.9680, category: 'trail', grant: 1, desc: null },

  // M 元朗區
  { id: 'yl-park', name: '元朗公園', nameEn: 'Yuen Long Park', lat: 22.4530, lng: 114.0230, category: 'trail', grant: 2, desc: '潭園與山巒相伴的城市公園' },
  { id: 'yl-king-george', name: '吉慶圍', nameEn: 'Kat Hing Wai', lat: 22.4450, lng: 114.0330, category: 'landmark', grant: 3, desc: '新界古老圍村' },
  { id: 'yl-tin-hau', name: '洪水橋天后宮', nameEn: null, lat: 22.4700, lng: 114.0300, category: 'temple', grant: 3, desc: null },

  // N 北區
  { id: 'nt-dau-ping', name: '大平山', nameEn: 'Tai Ping Shan', lat: 22.5560, lng: 114.1350, category: 'trail', grant: 2, desc: null },
  { id: 'nt-fung-tuen', name: '鳳園', nameEn: 'Fung Yuen', lat: 22.5030, lng: 114.1420, category: 'trail', grant: 2, desc: null },
  { id: 'nt-sha-kau', name: '沙頭角', nameEn: 'Sha Tau Kok', lat: 22.5480, lng: 114.2480, category: 'view', grant: 2, desc: '連接市區與東涌的門戶' },

  // S 葵青區
  { id: 'kt-tsing-yi', name: '青衣', nameEn: 'Tsing Yi', lat: 22.2830, lng: 114.1090, category: 'trail', grant: 2, desc: null },
  { id: 'kt-marina', name: '青衣碼頭', nameEn: null, lat: 22.2830, lng: 114.1300, category: 'view', grant: 1, desc: null },
  { id: 'kt-nam-cheong', name: '南昌邨', nameEn: null, lat: 22.2850, lng: 114.1150, category: 'landmark', grant: 1, desc: null },
]

console.log('=== 候選地標分區驗證 ===')
for (const c of candidates) {
  let hit = null
  for (const f of districts.features) {
    if (inPolygon(c.lng, c.lat, f.geometry)) { hit = f.properties; break }
  }
  const ok = hit ? 'OK' : '未命中'
  console.log(`  ${(c.id).padEnd(18)}${c.name.padEnd(12)}→ ${hit ? hit.DC_CODE + ' ' + hit.DC_CHIN : '❌ ' + ok}`)
}
