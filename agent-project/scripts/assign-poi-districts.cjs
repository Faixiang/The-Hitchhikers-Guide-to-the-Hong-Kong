/**
 * 用十八區邊界 GeoJSON 對 POI 做 point-in-polygon，得出每個 POI 所屬的區。
 * 這是建立 District/Landmark 資料的依據（不靠人工猜）。
 */
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..', '..', 'web')
const districts = JSON.parse(fs.readFileSync(path.join(root, 'public/data/hk-districts.json'), 'utf8'))
const poi = JSON.parse(fs.readFileSync(path.join(root, 'public/poi/hk_v1.json'), 'utf8'))

/** 射線法：點是否在多邊形內。 */
function inRing(lng, lat, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1]
    const xj = ring[j][0], yj = ring[j][1]
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function inPolygon(lng, lat, geom) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates
  for (const poly of polys) {
    if (!inRing(lng, lat, poly[0])) continue
    let inHole = false
    for (let h = 1; h < poly.length; h++) {
      if (inRing(lng, lat, poly[h])) { inHole = true; break }
    }
    if (!inHole) return true
  }
  return false
}

const feats = districts.features.map((f) => ({
  code: f.properties.DC_CODE,
  name: f.properties.DC_CHIN,
  nameEn: f.properties.DC_ENG,
  geom: f.geometry,
}))

const byCode = new Map(feats.map((f) => [f.code, f]))

const rows = []
for (const p of poi.points) {
  let hit = null
  for (const f of feats) {
    if (inPolygon(p.lng, p.lat, f.geom)) { hit = f; break }
  }
  rows.push({ id: p.id, name: p.name, code: hit ? hit.code : '?', district: hit ? hit.name : '未命中' })
}

console.log('=== POI → 十八區 ===')
for (const r of rows) console.log(`  ${r.code.padEnd(2)} ${r.district.padEnd(6)} ${r.name.padEnd(10)} ${r.id}`)

console.log('\n=== 各區 POI 數 ===')
const counts = {}
for (const r of rows) counts[r.code] = (counts[r.code] || 0) + 1
for (const f of feats.sort((a, b) => a.code.localeCompare(b.code))) {
  const n = counts[f.code] || 0
  console.log(`  ${f.code.padEnd(2)} ${f.name.padEnd(6)} ${String(n).padStart(2)} ${n === 0 ? '← 缺' : ''}`)
}
console.log('\n未命中任何區的 POI:', rows.filter((r) => r.code === '?').map((r) => r.name).join(', ') || '無')
