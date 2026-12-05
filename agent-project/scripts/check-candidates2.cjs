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
function locate(lat, lng) {
  for (const f of districts.features) {
    if (inPolygon(lng, lat, f.geometry)) return f.properties.DC_CODE + ' ' + f.properties.DC_CHIN
  }
  return '❌ 未命中'
}

// 修正後的座標（依公開地理知識的更精確值）
const fixed = [
  { id: 'klc-sung-wong-toi', name: '宋皇臺', lat: 22.3043, lng: 114.1917, want: 'G' },
  { id: 'klc-hoi-fun', name: '啟德河（啟德明渠）', lat: 22.3083, lng: 114.1857, want: 'G' },
  { id: 'kt-mong-kok', name: '鯉魚門', lat: 22.2933, lng: 114.2389, want: 'J' },
  { id: 'kt-obs-depot', name: '舊觀塘碼頭', lat: 22.3100, lng: 114.2280, want: 'J' },
  { id: 'kt-lam-tin', name: '藍田', lat: 22.3137, lng: 114.2343, want: 'J' },
  { id: 'tw-tai-hai', name: '大帽山', lat: 22.4094, lng: 114.1236, want: 'K' },
  { id: 'tw-huashan', name: '華山', lat: 22.3750, lng: 114.1950, want: 'K' },
  { id: 'tm-castle', name: '屯門城堡', lat: 22.3900, lng: 113.9730, want: 'L' },
  { id: 'tm-pu-wei-tou', name: '青山灣', lat: 22.3860, lng: 113.9680, want: 'L' },
  { id: 'tm-lam-tei', name: '藍地', lat: 22.4180, lng: 113.9680, want: 'L' },
  { id: 'yl-park', name: '元朗公園', lat: 22.4530, lng: 114.0230, want: 'M' },
  { id: 'yl-king-george', name: '吉慶圍', lat: 22.4450, lng: 114.0330, want: 'M' },
  { id: 'yl-tin-hau', name: '洪水橋天后宮', lat: 22.4700, lng: 114.0300, want: 'M' },
  { id: 'nt-dau-ping', name: '大平山', lat: 22.5560, lng: 114.1350, want: 'N' },
  { id: 'nt-fung-tuen', name: '鳳園', lat: 22.5030, lng: 114.1420, want: 'N' },
  { id: 'nt-sha-kau', name: '沙頭角', lat: 22.5480, lng: 114.2480, want: 'N' },
  { id: 'kt-tsing-yi', name: '青衣', lat: 22.2830, lng: 114.1090, want: 'S' },
  { id: 'kt-marina', name: '青衣碼頭', lat: 22.2830, lng: 114.1300, want: 'S' },
  { id: 'kt-nam-cheong', name: '南昌邨', lat: 22.2850, lng: 114.1150, want: 'S' },
]

console.log('=== 修正後座標分區驗證 ===')
let ok = 0
for (const c of fixed) {
  const loc = locate(c.lat, c.lng)
  const got = loc.slice(0, 1)
  const pass = got === c.want
  if (pass) ok++
  console.log(`  ${pass ? '✅' : '❌'} ${c.id.padEnd(20)}${c.name.padEnd(16)}→ ${loc}（期望 ${c.want}）`)
}
console.log(`\n通過 ${ok}/${fixed.length}`)
