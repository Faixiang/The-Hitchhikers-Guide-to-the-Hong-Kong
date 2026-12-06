/**
 * 由 OSM relation 913110（Hong Kong, admin_level=3）產生香港**陸地**界線。
 *
 * ## 為何不用既有的 hk-jurisdiction.json
 *
 * 該檔來自 Geofabrik 的 `hong-kong.poly`，是**含海域**的管轄範圍
 * （lat 22.13–22.57、lng 113.81–114.51 的一整塊）。
 * 使用者反饋「海面不用劃入，黑色區域太突入了」——
 * 因此需要只含陸地的界線。
 *
 * ## 資料來源
 *
 * OSM 官方 API：https://api.openstreetmap.org/api/0.6/relation/913110/full.json
 * （ODbL，須署名 —— 已在本檔 meta 中標明）
 *
 * ## 組裝方式
 *
 * relation 的 106 條 outer ways 需按端點連成閉合的環：
 * 1. way 帶 `nodes`（node id 陣列），node 帶 lat/lon → 轉成座標序列
 * 2. 以「兩端點」索引所有 way
 * 3. 從任一 way 開始串鏈，每次找能接上的下一段
 *    （**方向可能相反** —— 正向與反向都要試）
 * 4. 首尾相接即為閉合環
 */
const fs = require('fs')
const path = require('path')

const OUT_PATH = path.join(__dirname, '..', '..', 'web', 'public', 'data', 'hk-land.json')
const SRC_URL = 'https://api.openstreetmap.org/api/0.6/relation/913110/full.json'
const CACHE_PATH = path.join(__dirname, 'hk-osm-full.json')

/** 座標有效位數（小數點後 5 位 ≈ 1 公尺）。 */
const PRECISION = 5

function key(lng, lat) {
  return lng.toFixed(PRECISION) + ',' + lat.toFixed(PRECISION)
}

/**
 * 把 relation 的 outer ways 串成閉合的環。
 */
function assembleRings(ways) {
  const segments = new Map()
  for (const w of ways) {
    if (!w.geometry || w.geometry.length < 2) continue
    segments.set(w.id, w.geometry)
  }

  // 以「兩端 key」索引 → 可從任意一端接續
  const byEnd = new Map()
  const addIndex = (k, entry) => {
    if (!byEnd.has(k)) byEnd.set(k, [])
    byEnd.get(k).push(entry)
  }
  for (const [id, pts] of segments) {
    const entry = { id, pts }
    addIndex(key(pts[0][0], pts[0][1]), entry)
    const last = pts[pts.length - 1]
    addIndex(key(last[0], last[1]), entry)
  }

  const rings = []
  const used = new Set()

  for (const [, firstSegs] of byEnd) {
    for (const seg of firstSegs) {
      if (used.has(seg.id)) continue

      let chain = seg.pts.slice()
      used.add(seg.id)
      let guard = 0

      while (guard++ < 2000) {
        const end = chain[chain.length - 1]
        const endKey = key(end[0], end[1])
        const candidates = (byEnd.get(endKey) || []).filter((c) => !used.has(c.id))
        if (candidates.length === 0) break

        const next = candidates[0]
        used.add(next.id)

        const first = next.pts[0]
        const last = next.pts[next.pts.length - 1]
        const nextStart = key(first[0], first[1])
        const nextEnd = key(last[0], last[1])

        if (nextStart === endKey) {
          chain = chain.concat(next.pts.slice(1))
        } else if (nextEnd === endKey) {
          chain = chain.concat(next.pts.slice().reverse().slice(1))
        } else {
          break
        }
      }

      const startKey = key(chain[0][0], chain[0][1])
      const endKey = key(chain[chain.length - 1][0], chain[chain.length - 1][1])
      if (startKey === endKey && chain.length > 3) {
        rings.push(chain)
      }
    }
  }

  return rings
}

async function main() {
  let raw
  if (fs.existsSync(CACHE_PATH)) {
    raw = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'))
    console.log('使用本地快取的 OSM 資料')
  } else {
    const res = await fetch(SRC_URL, { headers: { 'User-Agent': 'HongKongWanyouGuide/1.0' } })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    raw = await res.json()
    fs.writeFileSync(CACHE_PATH, JSON.stringify(raw), 'utf8')
  }

  const relation = (raw.elements || []).find(
    (e) => e.type === 'relation' && e.id === 913110,
  )
  if (!relation) throw new Error('找不到 relation 913110')

  const outer = (relation.members || []).filter((m) => m.role === 'outer')
  console.log('outer members: ' + outer.length)

  const nodeCoords = new Map()
  for (const e of raw.elements || []) {
    if (e.type === 'node') nodeCoords.set(e.id, [e.lon, e.lat])
  }
  console.log('有座標的 node: ' + nodeCoords.size)

  const ways = outer
    .map((m) => {
      const way = (raw.elements || []).find((e) => e.type === 'way' && e.id === m.ref)
      if (!way || !way.nodes) return null
      const pts = []
      for (const nid of way.nodes) {
        const c = nodeCoords.get(nid)
        if (c) pts.push(c)
      }
      return pts.length > 1 ? { id: m.ref, geometry: pts } : null
    })
    .filter((w) => w !== null)
  console.log('可用的 way: ' + ways.length)

  const rings = assembleRings(ways)
  console.log('組出 ' + rings.length + ' 個閉合環')

  // 依面積排序，最大的為香港陸地主體
  const area = (ring) => {
    let a = 0
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1])
    }
    return Math.abs(a / 2)
  }
  rings.sort((a, b) => area(b) - area(a))

  // 保留面積大於香港陸地 1% 的環（主體 + 主要島嶼）
  const largest = area(rings[0] || [])
  const main = rings.filter((r) => area(r) > largest * 0.005)
  console.log('保留 ' + main.length + ' 個主要環（最大面積 ' + largest.toFixed(5) + '）')

  const features = main.map((ring) => ({
    type: 'Feature',
    properties: { name: 'Hong Kong', name_zh: '香港' },
    geometry: {
      type: 'Polygon',
      coordinates: [ring],
    },
  }))

  const out = {
    type: 'FeatureCollection',
    meta: {
      source: 'OSM relation 913110 (Hong Kong, admin_level=3)',
      sourceUrl: SRC_URL,
      license: 'ODbL',
      note: '陸地界線，不含海域',
      generatedAt: new Date().toISOString(),
    },
    features,
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(out), 'utf8')
  const kb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1)

  const all = main.flat()
  const lngs = all.map((p) => p[0])
  const lats = all.map((p) => p[1])
  console.log(
    '陸地範圍 lng[' + Math.min(...lngs).toFixed(3) + ',' + Math.max(...lngs).toFixed(3) +
      '] lat[' + Math.min(...lats).toFixed(3) + ',' + Math.max(...lats).toFixed(3) + ']',
  )
  console.log('已輸出 hk-land.json（' + kb + ' KB）')
}

main().catch((e) => {
  console.error('失敗：', e.message)
  process.exit(1)
})
