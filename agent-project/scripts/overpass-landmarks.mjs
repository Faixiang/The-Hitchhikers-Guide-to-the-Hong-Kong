/**
 * 用 Overpass API 查 OSM 中指定地標的實際座標。
 * 比 Nominatim 搜尋更準（查具體的 named place 節點）。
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

/** 依名稱在 OSM 查 node/way/relation。 */
async function overpass(name) {
  const q = `[out:json][timeout:25];
(
  node["name"="${name}"](22.15,113.82,22.58,114.45);
  way["name"="${name}"](22.15,113.82,22.58,114.45);
  relation["name"="${name}"](22.15,113.82,22.58,114.45);
);
out center 3;`
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: 'data=' + encodeURIComponent(q),
    headers: { 'User-Agent': 'HongKongWanyouGuide/1.0' },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const j = await res.json()
  const out = []
  for (const e of j.elements || []) {
    const lat = e.lat ?? e.center?.lat
    const lng = e.lon ?? e.center?.lon
    if (lat == null || lng == null) continue
    out.push({ lat, lng, type: e.type, name: e.tags?.name, nameEn: e.tags?.['name:en'] })
  }
  return out
}

const targets = [
  { id: 'tw-huashan', name: '華山', want: 'K' },
  { id: 'nt-dau-ping', name: '大平山', want: 'N' },
  { id: 'nt-sha-kau', name: '沙頭角', want: 'N' },
  { id: 'kt-tsing-yi', name: '青衣', want: 'S' },
  { id: 'kt-marina', name: '青衣碼頭', want: 'S' },
  { id: 'kt-nam-cheong', name: '南昌邨', want: 'S' },
  { id: 'tw-sham-shui-po', name: '三棟屋', want: 'K' },
]

;(async () => {
  const results = []
  for (const t of targets) {
    try {
      const hits = await overpass(t.name)
      if (!hits.length) { console.log(`❌ ${t.name} → Overpass 無結果`); continue }
      const shown = hits.slice(0, 4).map((h) => {
        const loc = locate(h.lat, h.lng)
        const mark = loc.slice(0, 1) === t.want ? '✅' : '  '
        return `${mark}${loc} (${h.lat.toFixed(5)},${h.lng.toFixed(5)})`
      })
      console.log(`${t.name} [期望 ${t.want}]:`)
      shown.forEach((s) => console.log('   ' + s))
      const good = hits.find((h) => locate(h.lat, h.lng).slice(0, 1) === t.want)
      if (good) results.push({ ...t, lat: good.lat, lng: good.lng })
    } catch (e) {
      console.log(`⚠️  ${t.name} → ${e.message}`)
    }
    await new Promise((s) => setTimeout(s, 1500))
  }
  fs.writeFileSync(path.join(import.meta.dirname, 'overpass-landmarks.json'), JSON.stringify(results, null, 2), 'utf8')
  console.log(`\n=== 符合預期區的 ${results.length} 筆 ===`)
  results.forEach((r) => console.log(`  ${r.id.padEnd(18)}${r.lat.toFixed(5)}, ${r.lng.toFixed(5)}`))
})()
