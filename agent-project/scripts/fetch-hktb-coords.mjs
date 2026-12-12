/**
 * 為選定的 HKTB 地標抓取座標與地址。
 *
 * 輸入：agent-project/data/hktb-selected.json
 * 輸出：agent-project/data/hktb-selected.json（更新，加上 lat/lng/addr）
 *       agent-project/data/hktb-extra-landmarks.json（可直接併入專案的格式）
 *
 * ## 為何要抓座標
 *
 * 本專案的地標需要精確座標（AGENTS.md 要求誤差 ≤ 50m），
 * 用於：
 * - 定位判定（解鎖半徑內）
 * - 十八區歸屬（point-in-polygon）
 * - 地圖圖層與搜尋
 *
 * HKTB 地點頁的座標來源：
 *   <meta class="swiftype" name="location" content="lat,lng">
 *
 * ## 名稱比對
 *
 * 優先完全相等；次之「一方包含另一方且長度差 ≤ 3」。
 * 避免模糊匹配造成錯配（實測：聖約翰座堂 曾錯配到 jamia-mosque）。
 *
 * 執行：node agent-project/scripts/fetch-hktb-coords.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SRC = join(__dirname, '..', 'data', 'hktb-selected.json')
const HK_DISTRICTS = join(__dirname, '..', '..', 'web', 'public', 'data', 'hk-districts.json')
const LIST = join(__dirname, '..', 'data', 'hktb-districts.json')
const OUT = join(__dirname, '..', 'data', 'hktb-selected.json')
const OUT_EXTRA = join(__dirname, '..', 'data', 'hktb-extra-landmarks.json')

const BASE = 'https://www.discoverhongkong.com'

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept:
    'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
  'Sec-Ch-Ua': '"Chromium";v="131", "Not_A Brand";v="24"',
  'Sec-Ch-Ua-Mobile': '?0',
  'Sec-Ch-Ua-Platform': '"Windows"',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Upgrade-Insecure-Requests': '1',
}

function norm(s) {
  return s
    .replace(/[（(].*?[)）]/g, '')
    .replace(/[\s·・‧,，。.、:：;；!！?？'"「」『』\-—_/／]/g, '')
    .toLowerCase()
}

function getHtml(url, tries = 2) {
  const args = ['-s', '-L', '--compressed', '--max-time', '35']
  for (const [k, v] of Object.entries(HEADERS)) args.push('-H', `${k}: ${v}`)
  args.push(url)
  for (let i = 0; i < tries; i++) {
    try {
      const text = execFileSync('curl', args, {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      })
      if (text.includes('"addr"')) return text
    } catch {
      // 重試
    }
  }
  return null
}

/** 從地點頁抽出 addr / location / tags。 */
function extractDetail(html) {
  const addr = html.match(/"addr":"([^"]{2,120})"/)
  const loc = html.match(/name="location"[^>]*content="(-?[0-9.]+),(-?[0-9.]+)"/)
  const tags = [
    ...new Set(
      [...html.matchAll(/class="swiftype" name="tags"[^>]*content="([^"]+)"/g)].map(
        (m) => m[1],
      ),
    ),
  ]
  return {
    addr: addr ? addr[1] : null,
    lat: loc ? Number(loc[1]) : null,
    lng: loc ? Number(loc[2]) : null,
    tags,
  }
}

function main() {
  const data = JSON.parse(readFileSync(SRC, 'utf8'))
  const districts = JSON.parse(readFileSync(HK_DISTRICTS, 'utf8'))

  // 建立「區碼 → 名稱 → 地點」索引（來自 HKTB 地區頁清單）
  const list = JSON.parse(readFileSync(LIST, 'utf8'))
  const index = new Map()
  for (const [code, d] of Object.entries(list.districts)) {
    const m = new Map()
    for (const s of d.spots) {
      const k = norm(s.name)
      if (!m.has(k)) m.set(k, s)
    }
    index.set(code, m)
  }

  const selected = data.selected
  let i = 0
  let matched = 0

  for (const s of selected) {
    i++
    const m = index.get(s.district)

    // 1) 完全相等
    let spot = m.get(norm(s.name))
    // 2) 一方包含另一方且長度差 ≤ 3
    if (!spot) {
      const target = norm(s.name)
      for (const [k, v] of m) {
        if (!k || !target) continue
        if (target.includes(k) && target.length - k.length <= 3) {
          spot = v
          break
        }
        if (k.includes(target) && k.length - target.length <= 3) {
          spot = v
          break
        }
      }
    }

    if (!spot) {
      console.log(`  ⚠ ${s.district} ${s.name} —— 清單中找不到對應`)
      continue
    }
    matched++
    s.slug = spot.slug
    s.addr = spot.addr ?? s.addr
    s.tags = spot.tags ?? s.tags

    // 抓地點頁取得座標
    const html = getHtml(`${BASE}/tc/place-to-go/${spot.slug}.html`)
    if (html) {
      const d = extractDetail(html)
      s.lat = d.lat
      s.lng = d.lng
      s.addr = d.addr ?? s.addr
      if (d.tags.length > 0) s.tags = d.tags
    }
    if (i % 20 === 0) console.log(`  ${i}/${selected.length}`)
  }

  writeFileSync(OUT, JSON.stringify(data, null, 2), 'utf8')

  // 以座標覆蓋區碼（HKTB 的區名有時不精確 —— 實測：侯王廟在黃大仙區、
  // 前北九龍裁判法院在紅磡屬油尖旺區）
  const geo = JSON.parse(readFileSync(HK_DISTRICTS, 'utf8'))
  const byCode = new Map()
  for (const f of geo.features) byCode.set(f.properties.DC_CODE, f.geometry)

  const pointInRing = (lng, lat, ring) => {
    let inside = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0]
      const yi = ring[i][1]
      const xj = ring[j][0]
      const yj = ring[j][1]
      if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
    }
    return inside
  }
  const pointInPolygon = (lng, lat, g) => {
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
    for (const p of polys) {
      if (!pointInRing(lng, lat, p[0] ?? [])) continue
      let hole = false
      for (let h = 1; h < p.length; h++) {
        if (pointInRing(lng, lat, p[h] ?? [])) { hole = true; break }
      }
      if (!hole) return true
    }
    return false
  }

  let reclassified = 0
  for (const s of selected) {
    if (typeof s.lat !== 'number') continue
    for (const [code, geom] of byCode) {
      if (!pointInPolygon(s.lng, s.lat, geom)) continue
      if (s.district !== code) {
        s.claimedDistrict = s.district
        s.district = code
        reclassified++
      }
      break
    }
  }
  console.log(`座標覆蓋區碼：${reclassified} 個`)

  // 輸出可直接併入專案的格式
  const extra = selected
    .filter((s) => s.isNew && typeof s.lat === 'number')
    .map((s) => ({
      id: `hktb-${s.slug.replace(/^travel\.guide-/, '')}`,
      name: s.name,
      nameEn: null,
      description: s.note,
      lat: s.lat,
      lng: s.lng,
      radius: 100,
      grant: 2,
      unlocks: [s.district],
      district: s.district,
      landscape: null,
      category: null,
      source: 'HKTB',
      sourceUrl: `${BASE}/tc/place-to-go/${s.slug}.html`,
    }))

  writeFileSync(
    OUT_EXTRA,
    JSON.stringify(
      {
        source: '香港旅遊發展局 Hong Kong Tourism Board',
        generatedAt: new Date().toISOString(),
        count: extra.length,
        landmarks: extra,
      },
      null,
      2,
    ),
    'utf8',
  )

  console.log(`\n匹配 ${matched}/${selected.length}`)
  console.log(`新增且有座標：${extra.length} 個 → ${OUT_EXTRA}`)
}

main()
