/**
 * 用 Nominatim（OpenStreetMap，免費無需 key）查詢地標真實座標，
 * 再用十八區邊界驗證分區。
 */
import fs from 'node:fs'
import path from 'node:path'
const root = path.join(import.meta.dirname, '..', '..', 'web')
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
  return '未命中'
}

const targets = [
  { id: 'tw-huashan', q: '華山(青山公路), 香港' },
  { id: 'nt-dau-ping', q: '大平山, 北區, 香港' },
  { id: 'nt-sha-kau', q: '沙頭角, 香港' },
  { id: 'kt-tsing-yi', q: '青衣, 葵青區, 香港' },
  { id: 'kt-marina', q: '青衣碼頭, 香港' },
  { id: 'kt-nam-cheong', q: '南昌邨, 香港' },
]

const UA = 'HongKongWanyouGuide/1.0 (local dev)'

async function geocode(q) {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1&countrycodes=hk`
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'zh-HK,zh,en' } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const j = await res.json()
  return j[0] ? { lat: parseFloat(j[0].lat), lng: parseFloat(j[0].lon), display: j[0].display_name } : null
}

;(async () => {
  const out = []
  for (const t of targets) {
    try {
      const r = await geocode(t.q)
      if (!r) { console.log(`❌ ${t.id.padEnd(18)}${t.q} → 無結果`); continue }
      const loc = locate(r.lat, r.lng)
      console.log(`✅ ${t.id.padEnd(18)}${loc.padEnd(14)}${r.lat.toFixed(5)}, ${r.lng.toFixed(5)}  ${r.display.slice(0, 60)}`)
      out.push({ ...t, lat: r.lat, lng: r.lng, loc })
      await new Promise((res) => setTimeout(res, 1200)) // Nominatim 使用條款：≤1 req/s
    } catch (e) {
      console.log(`⚠️  ${t.id.padEnd(18)}${t.q} → ${e.message}`)
      await new Promise((res) => setTimeout(res, 1200))
    }
  }
  fs.writeFileSync(path.join(import.meta.dirname, 'geocoded.json'), JSON.stringify(out, null, 2), 'utf8')
  console.log(`\n已存 ${out.length} 筆 → agent-project/scripts/geocoded.json`)
})()
