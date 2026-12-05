/**
 * 由 public/poi/hk_v1.json 生成 public/data/landmarks.json。
 *
 * 轉換規則：
 * - 每個 POI → 一個 Landmark（地標 = 地區的鑰匙）
 * - district：由 agent-project/scripts/assign-poi-districts.cjs 的 point-in-polygon 結果決定
 * - grant：依分類給予的探索度值（稀有度分級）
 * - unlocks：[所屬區]
 * - radius：預設 100m
 */
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..', '..', 'web')
const districtsPath = path.join(root, 'public/data/hk-districts.json')
const poiPath = path.join(root, 'public/poi/hk_v1.json')
const outPath = path.join(root, 'public/data/landmarks.json')

const districts = JSON.parse(fs.readFileSync(districtsPath, 'utf8'))
const poi = JSON.parse(fs.readFileSync(poiPath, 'utf8'))

function inRing(lng, lat, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1]
    const xj = ring[j][0], yj = ring[j][1]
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

/** 依分類給予探索度（稀有度分級）：稀有地標給得多。 */
const GRANT_BY_CATEGORY = {
  temple: 3,      // 寺廟：文化地標，較稀有
  landmark: 3,    // 歷史建築
  view: 2,        // 觀景
  trail: 2,       // 郊野
  market: 1,      // 市場
  food: 1,        // 食肆
}

const feats = districts.features
const landmarks = poi.points.map((p) => {
  let hit = null
  for (const f of feats) {
    if (inPolygon(p.lng, p.lat, f.geometry)) { hit = f; break }
  }
  if (!hit) throw new Error(`POI ${p.id} (${p.name}) 未命中任何區`)

  return {
    id: p.id,
    name: p.name,
    nameEn: p.name_en,
    description: p.description,
    lat: p.lat,
    lng: p.lng,
    radius: 100,
    grant: GRANT_BY_CATEGORY[p.category] ?? 1,
    unlocks: [hit.properties.DC_CODE],
    district: hit.properties.DC_CODE,
    category: p.category,
  }
})

const out = {
  version: 'v1.0',
  generatedAt: new Date().toISOString(),
  source: 'public/poi/hk_v1.json',
  landmarks,
}

fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n', 'utf8')

console.log(`已生成 ${landmarks.length} 個地標 → ${outPath}`)
const byDistrict = {}
for (const l of landmarks) byDistrict[l.district] = (byDistrict[l.district] || 0) + 1
console.log('各區地標數:', JSON.stringify(byDistrict))
console.log('grant 分級:', JSON.stringify(GRANT_BY_CATEGORY))
