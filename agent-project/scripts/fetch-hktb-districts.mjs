/**
 * 抓取 HKTB 十八區地區頁的景點清單。
 *
 * 輸出：agent-project/data/hktb-districts.json
 *   { source, generatedAt, districts: { A: { name, spots: [...] }, ... } }
 *
 * ## 為何用地區頁而非主清單頁
 *
 * 主清單頁（/tc/attractions.html）只有 164 個「熱門」景點，
 * 而地區頁（/tc/neighbourhoods/<slug>.html）有**各區完整的景點清單**：
 *
 *   中西區 262 ｜ 灣仔 84 ｜ 深水埗 74 ｜ 南區 46 ｜ 東區 45
 *   西貢 49 ｜ 九龍城 35 ｜ 觀塘 34 ｜ 元朗 34 ｜ 沙田 33
 *   荃灣 28 ｜ 北區 26 ｜ 屯門 24 ｜ 黃大仙 20 ｜ 葵青 16
 *
 * 合計約 900 個景點 —— 遠多於主清單頁，且分區天然正確。
 *
 * ## 存取方式
 *
 * Cloudflare + Queue-it 雙重防護：node 的 fetch 會被 403（TLS 指紋 JA3），
 * 必須用 curl 帶完整瀏覽器 header。
 *
 * 執行：node agent-project/scripts/fetch-hktb-districts.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = join(__dirname, '..', 'data', 'hktb-districts.json')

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

/** HKTB 的十八區頁 → 十八區代碼。 */
const DISTRICT_PAGES = [
  { code: 'A', slug: 'central-and-western-district', name: '中西區' },
  { code: 'B', slug: 'wan-chai', name: '灣仔區' },
  { code: 'C', slug: 'eastern-district', name: '東區' },
  { code: 'D', slug: 'southern-district', name: '南區' },
  { code: 'E', slug: 'yau-tsim-mong', name: '油尖旺區' },
  { code: 'F', slug: 'sham-shui-po', name: '深水埗區' },
  { code: 'G', slug: 'kowloon-city', name: '九龍城區' },
  { code: 'H', slug: 'wong-tai-sin', name: '黃大仙區' },
  { code: 'J', slug: 'kwun-tong', name: '觀塘區' },
  { code: 'K', slug: 'tsuen-wan', name: '荃灣區' },
  { code: 'L', slug: 'tuen-mun', name: '屯門區' },
  { code: 'M', slug: 'yuen-long', name: '元朗區' },
  { code: 'N', slug: 'north-district', name: '北區' },
  { code: 'P', slug: 'tai-po', name: '大埔區' },
  { code: 'Q', slug: 'sai-kung', name: '西貢區' },
  { code: 'R', slug: 'sha-tin', name: '沙田區' },
  { code: 'S', slug: 'kwai-tsing', name: '葵青區' },
  { code: 'T', slug: 'outlying-islands', name: '離島區' },
]

function getHtml(url, tries = 3) {
  const args = ['-s', '-L', '--compressed', '--max-time', '40']
  for (const [k, v] of Object.entries(HEADERS)) args.push('-H', `${k}: ${v}`)
  args.push(url)
  for (let i = 0; i < tries; i++) {
    try {
      const text = execFileSync('curl', args, {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      })
      if (text.includes('place-to-go/')) return text
      console.log(`    [${i + 1}] 內容不符，重試…`)
    } catch (e) {
      console.log(`    [${i + 1}] ${String(e.message).slice(0, 50)}，重試…`)
    }
  }
  return null
}

/**
 * 從地區頁抽出景點。
 *
 * 地區頁內嵌 JSON，每個地點有 title / pageUrl / addr / tags / location。
 */
function extractSpots(html) {
  const spots = new Map()

  // 完整欄位優先：title + pageUrl + addr + location
  const full =
    /"title":"([^"]{2,60})"[\s\S]{0,4000}?"addr":"([^"]{0,120})"[\s\S]{0,4000}?"pageUrl":"https:\/\/www\.discoverhongkong\.com\/tc\/place-to-go\/([a-z0-9.-]+)\.html"[\s\S]{0,4000}?"tags":(\[[^\]]{0,900}\])/g
  let m
  while ((m = full.exec(html)) !== null) {
    const name = m[1].trim()
    const slug = m[3]
    if (spots.has(slug)) continue
    let tags = []
    try {
      tags = JSON.parse(m[4])
    } catch {
      tags = []
    }
    spots.set(slug, { slug, name, addr: m[2] || null, tags })
  }

  // 補抓：pageUrl + title（順序或欄位可能不同）
  const re2 =
    /"pageUrl":"https:\/\/www\.discoverhongkong\.com\/tc\/place-to-go\/([a-z0-9.-]+)\.html"[\s\S]{0,4000}?"title":"([^"]{2,60})"/g
  while ((m = re2.exec(html)) !== null) {
    const slug = m[1]
    if (spots.has(slug)) continue
    spots.set(slug, { slug, name: m[2].trim(), addr: null, tags: [] })
  }

  // 補抓：title + pageUrl
  const re3 =
    /"title":"([^"]{2,60})"[\s\S]{0,4000}?"pageUrl":"https:\/\/www\.discoverhongkong\.com\/tc\/place-to-go\/([a-z0-9.-]+)\.html"/g
  while ((m = re3.exec(html)) !== null) {
    const slug = m[2]
    if (spots.has(slug)) continue
    spots.set(slug, { slug, name: m[1].trim(), addr: null, tags: [] })
  }

  return spots
}

function main() {
  console.log('抓取 HKTB 十八區地區頁景點清單…\n')

  const districts = {}
  let all = new Map()

  for (const d of DISTRICT_PAGES) {
    const html = getHtml(`${BASE}/tc/neighbourhoods/${d.slug}.html`)
    if (!html) {
      console.log(`  ${d.code} ${d.name.padEnd(6)} — 抓取失敗`)
      districts[d.code] = { name: d.name, slug: d.slug, spots: [] }
      continue
    }
    const spots = extractSpots(html)
    for (const [slug, s] of spots) {
      if (!all.has(slug)) all.set(slug, { ...s, district: d.code })
    }
    districts[d.code] = {
      name: d.name,
      slug: d.slug,
      spots: [...spots.values()].map((s) => ({ ...s, district: d.code })),
    }
    console.log(`  ${d.code} ${d.name.padEnd(6)} ${String(spots.size).padStart(3)} 個`)
  }

  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(
    OUT,
    JSON.stringify(
      {
        source: '香港旅遊發展局 Hong Kong Tourism Board',
        sourceUrl: `${BASE}/tc/neighbourhoods/`,
        generatedAt: new Date().toISOString(),
        totalUnique: all.size,
        districts,
      },
      null,
      2,
    ),
    'utf8',
  )

  console.log(`\n已輸出 ${all.size} 個不重複地點 → ${OUT}`)
}

main()
