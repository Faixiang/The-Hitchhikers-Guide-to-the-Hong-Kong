/**
 * 以座標把 HKTB 地點精確歸入十八區。
 *
 * 輸入：agent-project/data/hktb-district-index.json（含 lat/lng）
 * 輸出：agent-project/data/hktb-by-district.md（更新版）
 *       agent-project/data/hktb-district-index.json（更新版，含精確區碼）
 *
 * ## 為何需要
 *
 * HKTB 的 tags 只能給到粗略的區別（例：西貢、將軍澳、調景嶺都歸在
 * outlying-islands），導致 Q 西貢區只有 1 個地點。
 *
 * 而 HKTB 地點頁有座標：
 *   <meta class=\"swiftype\" name=\"location\" content=\"22.2758843599,114.1455325823\">
 *
 * 用十八區邊界（web/public/data/hk-districts.json）做 point-in-polygon，
 * 即可精確判定每個地點屬於哪一區 —— 與既有地標分區用同一套方法，可比對。
 *
 * 執行：node agent-project/scripts/refine-hktb-districts.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SRC = join(__dirname, '..', 'data', 'hktb-district-index.json')
const DISTRICTS = join(__dirname, '..', '..', 'web', 'public', 'data', 'hk-districts.json')
const OUT_JSON = join(__dirname, '..', 'data', 'hktb-district-index.json')
const OUT_MD = join(__dirname, '..', 'data', 'hktb-by-district.md')

/** 十八區代碼 → 中文名。 */
const NAMES = {
  A: '中西區', B: '灣仔區', C: '東區', D: '南區',
  E: '油尖旺區', F: '深水埗區', G: '九龍城區',
  H: '黃大仙區', J: '觀塘區', K: '荃灣區',
  L: '屯門區', M: '元朗區', N: '北區', P: '大埔區',
  R: '沙田區', Q: '西貢區', S: '葵青區', T: '離島區',
}

/** 座標有效位數（小數點後 5 位 ≈ 1 公尺）。 */
const PRECISION = 5

function key(lng, lat) {
  return lng.toFixed(PRECISION) + ',' + lat.toFixed(PRECISION)
}

/** 射線法：點是否在環內。 */
function pointInRing(lng, lat, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside
    }
  }
  return inside
}

/** 點是否在多邊形（含洞）內。 */
function pointInPolygon(lng, lat, geometry) {
  const polys =
    geometry.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry.coordinates
  for (const poly of polys) {
    if (!pointInRing(lng, lat, poly[0] ?? [])) continue
    let inHole = false
    for (let h = 1; h < poly.length; h++) {
      if (pointInRing(lng, lat, poly[h] ?? [])) {
        inHole = true
        break
      }
    }
    if (!inHole) return true
  }
  return false
}

function main() {
  const data = JSON.parse(readFileSync(SRC, 'utf8'))
  const districts = JSON.parse(readFileSync(DISTRICTS, 'utf8'))

  // 建立「區碼 → 幾何」對照
  const byCode = new Map()
  for (const f of districts.features) {
    const code = f.properties.DC_CODE
    if (typeof code === 'string') byCode.set(code, f.geometry)
  }
  console.log(`十八區邊界：${byCode.size} 區`)

  // 逐個地標做座標判定
  let refined = 0
  let noCoord = 0
  let conflict = 0

  for (const s of data.spots) {
    const lat = s.lat
    const lng = s.lng
    if (typeof lat !== 'number' || typeof lng !== 'number') {
      noCoord++
      continue
    }
    // 座標判定命中的所有區（邊界可能重疊）
    const hits = []
    for (const [code, geom] of byCode) {
      if (pointInPolygon(lng, lat, geom)) hits.push(code)
    }
    if (hits.length === 0) {
      // 座標落在十八區外（可能是離島的小島或資料錯誤）→ 保留 tags 判定
      continue
    }

    let hit = hits[0]
    // 座標與 tags 衝突時，以「tags 判定的那個區是否也包含此座標」為準。
    // HKTB 的部分座標是錯的（實測：中國銀行大廈、戲曲中心指向大嶼山），
    // 而部分 tags 也不準（幻彩詠香江在灣仔卻標 yau-tsim-mong）。
    // 因此衝突時看 tags 的區是否也命中 —— 若命中則用 tags，否則用座標。
    if (s.district && s.district !== hit) {
      conflict++
      if (hits.includes(s.district)) {
        hit = s.district
      }
    }

    if (s.district !== hit) {
      s.tagDistrict = s.district
      s.district = hit
      s.districtSource = 'coordinate'
      refined++
    } else {
      s.districtSource = s.districtSource ?? 'tags'
    }
  }

  console.log(
    `座標判定：修正 ${refined} 個 ｜ 與 tags 衝突 ${conflict} 個（已用交叉驗證裁決）｜ 無座標 ${noCoord} 個`,
  )

  // 依十八區輸出
  const list = [...data.spots].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))

  const lines = []
  lines.push('# HKTB 景點 · 按十八區分類')
  lines.push('')
  lines.push('> 資料來源：香港旅遊發展局（https://www.discoverhongkong.com/tc/attractions.html）')
  lines.push(`> 抓取日期：${new Date().toISOString().slice(0, 10)}`)
  lines.push(`> 去重後共 ${list.length} 個地點；區碼以地點座標對十八區邊界做 point-in-polygon 判定`)
  lines.push('')

  let classified = 0
  for (const [code, name] of Object.entries(NAMES)) {
    const inDistrict = list.filter((s) => s.district === code)
    classified += inDistrict.length
    lines.push(`## ${code} ${name}（${inDistrict.length} 個）`)
    lines.push('')
    if (inDistrict.length === 0) {
      lines.push('_（無）_')
      lines.push('')
      continue
    }
    for (const s of inDistrict) {
      const tags = s.tags.filter((t) =>
        /historic|culture|heritage|temple|market|village|trail|nature|beach|fort|palace|monument|museum|architecture|traditional|local/i.test(
          t,
        ),
      )
      lines.push(`- **${s.name}**${tags.length ? ` \`${tags.join('` `')}\`` : ''}`)
      if (s.addr) lines.push(`  - ${s.addr}`)
    }
    lines.push('')
  }

  const unclassified = list.filter((s) => !s.district)
  lines.push(`## 未能判定區域（${unclassified.length} 個）`)
  lines.push('')
  for (const s of unclassified) {
    lines.push(`- **${s.name}**`)
    if (s.addr) lines.push(`  - ${s.addr}`)
  }
  lines.push('')

  writeFileSync(OUT_MD, lines.join('\n'), 'utf8')
  writeFileSync(
    OUT_JSON,
    JSON.stringify({ ...data, refinedAt: new Date().toISOString(), spots: list }, null, 2),
    'utf8',
  )

  const byRegion = {}
  for (const s of list) {
    const k = s.district ?? '未分類'
    byRegion[k] = (byRegion[k] ?? 0) + 1
  }
  console.log(`\n已分類 ${classified} 個，未判定 ${unclassified.length} 個`)
  console.log('各區：', Object.entries(byRegion).map(([k, v]) => `${k}=${v}`).join(' '))
  console.log(`已輸出 → ${OUT_MD}`)
}

main()
