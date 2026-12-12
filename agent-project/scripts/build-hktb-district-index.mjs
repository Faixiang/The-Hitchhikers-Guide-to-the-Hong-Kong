/**
 * 整合 HKTB 景點資料到十八區。
 *
 * 輸入：agent-project/data/hktb-attractions.json（fetch-hktb-attractions.mjs 產生）
 * 輸出：agent-project/data/hktb-by-district.md（人可讀的分類清單）
 *       agent-project/data/hktb-district-index.json（機器可讀）
 *
 * ## 分區依據
 *
 * HKTB 只有「香港島 / 九龍 / 新界 / 離島」四區，沒有十八區。
 * 因此用**地點頁的中文地址**（`addr`）做判定 —— 地址開頭就是區名：
 *
 *   "香港島山頂甘道27號"        → 香港島 → 需再細分十八區
 *   "九龍九龍城東正道…"          → 九龍
 *   "新界大埔林村…"             → 新界
 *   "離島大嶼山…"               → 離島
 *
 * 十八區的細分靠**區名關鍵字比對**（如「灣仔」「中西區」「深水埗」⋯）。
 * 港島/九龍/新界的區名在地址中不一定出現，這時回退到
 * `web/public/data/hk-districts.json` 的座標判定（若地標有座標）。
 *
 * 執行：node agent-project/scripts/build-hktb-district-index.mjs
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { districtFromTags } from './hktb-district-tags.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SRC = join(__dirname, '..', 'data', 'hktb-attractions.json')
const OUT_JSON = join(__dirname, '..', 'data', 'hktb-district-index.json')
const OUT_MD = join(__dirname, '..', 'data', 'hktb-by-district.md')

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

/**
 * 十八區的地址關鍵字。
 *
 * 依「地址開頭最常見的地名」排列，先長後短，避免「灣仔」誤配「灣仔區」以外的字。
 */
const DISTRICT_KEYWORDS = {
  // 香港島
  中西區: ['中西區', '中環', '上環', '下環', '堅尼地城', '西營盤', '半山', '山頂', '天星碼頭', '上環蘇杭街'],
  灣仔區: ['灣仔', '銅鑼灣', '跑馬地', '渣甸山', '司徒拔道', '利東街', '活虎門', '太古'],
  東區: ['柴灣', '筲箕灣', '西灣河', '太古筲箕灣', '鰂魚涌', '北角', '鰂魚涌', '歌賦街'],
  南區: ['赤柱', '淺水灣', '石澳', '淺水灣', '薄扶林', '大潭', '淺水灣道', '淺水灣道'],
  // 九龍
  油尖旺區: ['油尖旺', '尖沙咀', '油麻地', '旺角', '佐敦', '紅磡', '尖東', '廟街', '彌敦道', '天星碼頭'],
  深水埗區: ['深水埗', '石硤尾', '長沙灣', '青山道', '鴨寮街', '福榮街', '元州街', '荔枝角', '南昌街'],
  九龍城區: ['九龍城', '紅磡', '九龍寨城', '宋皇臺', '黃大仙', '竹園', '啟德', '土瓜灣', '馬頭角', '樂富'],
  黃大仙區: ['黃大仙', '鑽石山', '慈雲山', '牛頭角', '竹園', '樂富', '新蒲崗', '景林', '黃大仙上', '黃大仙下'],
  觀塘區: ['觀塘', '藍田', '鯉魚門', '牛頭角', '秀茂坪', '康樂園', '興華', '翠屏', '順利'],
  // 新界
  荃灣區: ['荃灣', '葵涌', '葵芳', '青衣', '石籬', '三棟屋', '大帽山', '川龍', '城門谷'],
  屯門區: ['屯門', '青山灣', '藍地', '三聖', '蝴蝶', '兆禧', '虎地', '良田'],
  元朗區: ['元朗', '洪水橋', '天水圍', '吉慶圍', '錦田', '八鄉', '元崗', '厦村', '新田'],
  北區: ['北區', '上水', '石湖墟', '沙頭角', '打鼓嶺', '蓮麻坑', '坪輋', '東涌'],
  大埔區: ['大埔', '林村', '塔門', '沙田', '粉嶺', '裁定', '龍尾'],
  沙田區: ['沙田', '馬鞍山', '曾大屋', '西林', '禾輋', '瀝源', '博康', '石門', '萬佛寺', '積存里'],
  西貢區: ['西貢', '將軍澳', '調景嶺', '鹽田梓', '大茅洲', '清水灣', '西貢市中心'],
  葵青區: ['葵涌', '葵芳', '青衣', '石籬', '三棟屋', '和宜合道'],
  // 離島
  離島區: ['離島', '大嶼山', '長洲', '坪洲', '南丫島', '索罟灣', '梅窩', '昂坪', '天壇大佛', '東涌', '寶蓮', '愉景', '大澳', '沙頭角', '坪洲', '貝沙灣', '梅窩碼頭'],
}

/**
 * 依地址推斷十八區。
 *
 * @param addr 中文地址（可能為 null）
 * @param regionName HKTB 的四區（作後備）
 * @returns 區碼；無法判定則為 null
 */
export function guessDistrict(addr, regionName) {
  if (addr) {
    // 先比對較長的關鍵字（避免「灣仔」誤配）
    const entries = Object.entries(DISTRICT_KEYWORDS).flatMap(([code, keys]) =>
      keys.map((k) => [code, k]),
    )
    entries.sort((a, b) => b[1].length - a[1].length)
    for (const [code, keyword] of entries) {
      if (addr.includes(keyword)) return code
    }
  }
  // 四大區只能判到粗粒度，無法細分十八區
  return null
}

/** 用 curl 抓地點頁。 */
function getHtml(url, tries = 2) {
  const args = ['-s', '-L', '--compressed']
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

/** 從地點頁抽出 addr 與 tags。 */
function extractDetail(html) {
  const addrMatch = html.match(/"addr":"([^"]{2,120})"/)
  // 座標：<meta class="swiftype" name="location" content="lat,lng">
  const locMatch = html.match(
    /name="location"[^>]*content="(-?[0-9.]+),(-?[0-9.]+)"/,
  )
  const lat = locMatch ? Number(locMatch[1]) : null
  const lng = locMatch ? Number(locMatch[2]) : null
  const tags = [
    ...new Set(
      [...html.matchAll(/class="swiftype" name="tags"[^>]*content="([^"]+)"/g)].map(
        (m) => m[1],
      ),
    ),
  ]
  const typeMatch = html.match(/"type":"([^"]{2,60})"/)
  return {
    addr: addrMatch ? addrMatch[1] : null,
    lat,
    lng,
    tags,
    type: typeMatch ? typeMatch[1] : null,
  }
}

function main() {
  const src = JSON.parse(readFileSync(SRC, 'utf8'))
  const spots = src.spots
  console.log(`處理 ${spots.length} 個地點（抓各頁的地址與標籤）…\n`)

  const detailed = []
  let i = 0
  for (const s of spots) {
    i++
    const html = getHtml(`${BASE}/tc/place-to-go/${s.slug}.html`)
    if (!html) {
      detailed.push({
        ...s,
        addr: null,
        lat: null,
        lng: null,
        tags: [],
        type: null,
        district: null,
        districtSource: null,
      })
    } else {
      const d = extractDetail(html)
      // 優先用 tags（精確的十八區代碼），再退回地址比對
      const byTags = districtFromTags(d.tags)
      detailed.push({
        ...s,
        ...d,
        district: byTags ?? guessDistrict(d.addr, s.regionName),
        districtSource: byTags ? 'tags' : (guessDistrict(d.addr, s.regionName) ? 'address' : null),
      })
    }
    if (i % 20 === 0) console.log(`  ${i}/${spots.length}`)
  }

  // 去重（同名的多個 slug 合併）
  const byName = new Map()
  for (const s of detailed) {
    const key = s.name
    if (!byName.has(key)) byName.set(key, { ...s, slugs: [s.slug] })
    else {
      const cur = byName.get(key)
      cur.slugs.push(s.slug)
      if (!cur.addr && s.addr) cur.addr = s.addr
      if (!cur.district && s.district) {
        cur.district = s.district
        cur.districtSource = s.districtSource
      }
      if (!cur.regionName && s.regionName) cur.regionName = s.regionName
      for (const t of s.tags) if (!cur.tags.includes(t)) cur.tags.push(t)
    }
  }

  const list = [...byName.values()].sort((a, b) =>
    a.name.localeCompare(b.name, 'zh-Hant'),
  )

  // 輸出 JSON
  mkdirSync(dirname(OUT_JSON), { recursive: true })
  writeFileSync(
    OUT_JSON,
    JSON.stringify(
      {
        source: '香港旅遊發展局 Hong Kong Tourism Board',
        generatedAt: new Date().toISOString(),
        count: list.length,
        spots: list,
      },
      null,
      2,
    ),
    'utf8',
  )

  // 輸出 Markdown
  const names = {
    A: '中西區', B: '灣仔區', C: '東區', D: '南區',
    E: '油尖旺區', F: '深水埗區', G: '九龍城區',
    H: '黃大仙區', J: '觀塘區', K: '荃灣區',
    L: '屯門區', M: '元朗區', N: '北區', P: '大埔區',
    R: '沙田區', Q: '西貢區', S: '葵青區', T: '離島區',
  }

  const lines = []
  lines.push('# HKTB 景點 · 按十八區分類')
  lines.push('')
  lines.push(`> 資料來源：香港旅遊發展局（${BASE}/tc/attractions.html）`)
  lines.push(`> 抓取日期：${new Date().toISOString().slice(0, 10)}`)
  lines.push(`> 去重後共 ${list.length} 個地點`)
  lines.push('')

  let classified = 0
  for (const [code, name] of Object.entries(names)) {
    const inDistrict = list.filter((s) => s.district === code)
    classified += inDistrict.length
    const regionNames = [
      ...new Set(list.filter((s) => s.regionName).map((s) => s.regionName)),
    ]
    lines.push(`## ${code} ${name}（${inDistrict.length} 個）`)
    lines.push('')
    if (inDistrict.length === 0) {
      lines.push('_（地址中未出現可判定的區名，需以座標細分）_')
      lines.push('')
      continue
    }
    for (const s of inDistrict.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))) {
      const tags = s.tags.length ? ` \`${s.tags.join('` `')}\`` : ''
      lines.push(`- **${s.name}**${tags}`)
      if (s.addr) lines.push(`  - ${s.addr}`)
    }
    lines.push('')
  }

  const unclassified = list.filter((s) => !s.district)
  lines.push(`## 未能判定區域（${unclassified.length} 個）`)
  lines.push('')
  lines.push('_這些地點的地址中沒有可辨識的十八區區名，需以座標細分。_')
  lines.push('')
  for (const s of unclassified.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))) {
    const tags = s.tags.length ? ` \`${s.tags.join('` `')}\`` : ''
    lines.push(`- **${s.name}**${tags}`)
    if (s.addr) lines.push(`  - ${s.addr}`)
  }
  lines.push('')

  writeFileSync(OUT_MD, lines.join('\n'), 'utf8')

  const bySource = {}
  for (const s of list) { const k = s.districtSource ?? 'none'; bySource[k] = (bySource[k] ?? 0) + 1 }
  console.log(`\n已分類 ${classified} 個，未能判定 ${unclassified.length} 個`)
  console.log('分類依據：', JSON.stringify(bySource))
  console.log(`已輸出：\n  ${OUT_JSON}\n  ${OUT_MD}`)
}

main()
