/**
 * 抓取香港旅遊發展局（HKTB）的繁體中文景點清單。
 *
 * 輸出：agent-project/data/hktb-attractions.json
 *   { source, generatedAt, count, spots: [{ slug, name, region, regionName }] }
 *
 * ## 存取方式（實測）
 *
 * HKTB 有 Cloudflare + Queue-it 人流管制：
 * - node 的 fetch → 403（TLS 指紋 JA3 被判定為機器人）
 * - **curl 帶完整瀏覽器 header → 200**（TLS 指紋接近真實瀏覽器）
 *
 * 因此本腳本用 child_process 呼叫 curl，不用 fetch。
 *
 * ## 頁面結構（實測）
 *
 *   主清單頁  /tc/attractions.html?z=1&page=1
 *             → 內嵌 164 個 place-to-go 的 JSON
 *   地區頁    /tc/neighbourhoods/<region>.html
 *             → 內嵌該區景點的 JSON（含 title / pageUrl / addr / description）
 *   分類頁    /tc/attractions.html?categories=<編碼>&z=1&page=1
 *
 *   可用的地區頁（HKTB 自己的四區分類）：
 *     hong-kong-island  香港島
 *     kowloon           九龍
 *     new-territories   新界
 *     outlying-islands  離島
 *     kowloon-city      九龍城
 *
 * 執行：node agent-project/scripts/fetch-hktb-attractions.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = join(__dirname, '..', 'data', 'hktb-attractions.json')

const BASE = 'https://www.discoverhongkong.com'

/** 必須帶完整瀏覽器 header 才過得了 Cloudflare。 */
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

/** HKTB 的地區頁 → 中文名。 */
const REGIONS = [
  { slug: 'hong-kong-island', name: '香港島' },
  { slug: 'kowloon', name: '九龍' },
  { slug: 'new-territories', name: '新界' },
  { slug: 'outlying-islands', name: '離島' },
  { slug: 'kowloon-city', name: '九龍城' },
]

/** 用 curl 抓 HTML（Cloudflare 依 TLS 指紋判斷，curl 可過）。 */
function getHtml(url, tries = 3) {
  const args = ['-s', '-L', '--compressed']
  for (const [k, v] of Object.entries(HEADERS)) args.push('-H', `${k}: ${v}`)
  args.push(url)
  for (let i = 0; i < tries; i++) {
    try {
      const text = execFileSync('curl', args, {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      })
      if (text.includes('place-to-go/')) return text
      console.log(`  [${i + 1}] 內容不符，重試…`)
    } catch (e) {
      console.log(`  [${i + 1}] ${String(e.message).slice(0, 60)}，重試…`)
    }
  }
  return null
}

/** 從頁面內嵌的 JSON 抽出景點（slug → 中文名、地址、描述）。 */
function extractFromJson(html) {
  const spots = new Map()

  // 內嵌 JSON 的形如：
  //   "title":"太平山頂","pageUrl":"https://www.discoverhongkong.com/tc/place-to-go/travel.guide-the-peak.html"
  const re =
    /"title":"([^"]{2,60})"[\s\S]{0,3000}?"pageUrl":"https:\/\/www\.discoverhongkong\.com\/tc\/place-to-go\/([a-z0-9.-]+)\.html"/g
  let m
  while ((m = re.exec(html)) !== null) {
    const name = m[1].trim()
    const slug = m[2]
    if (!name || spots.has(slug)) continue
    spots.set(slug, { slug, name })
  }

  // 補抓：順序可能反轉（pageUrl 在 title 前）
  const re2 =
    /"pageUrl":"https:\/\/www\.discoverhongkong\.com\/tc\/place-to-go\/([a-z0-9.-]+)\.html"[\s\S]{0,3000}?"title":"([^"]{2,60})"/g
  while ((m = re2.exec(html)) !== null) {
    const slug = m[1]
    const name = m[2].trim()
    if (!name || spots.has(slug)) continue
    spots.set(slug, { slug, name })
  }

  // 從 HTML 錨點補抓（名稱在 span.font-general-btn 或 img alt）
  const anchorRe =
    /<a\b[^>]*href="[^"]*\/place-to-go\/([a-z0-9.-]+)\.html"[^>]*>([\s\S]{0,600}?)<\/a>/gi
  while ((m = anchorRe.exec(html)) !== null) {
    const slug = m[1]
    const inner = m[2] ?? ''
    if (spots.has(slug)) continue
    let name = ''
    const sm = inner.match(
      /<span[^>]*class="[^"]*font-general-btn[^"]*"[^>]*>([\s\S]{0,200}?)<\/span>/i,
    )
    if (sm) name = sm[1].replace(/<[^>]+>/g, '').trim()
    if (!name) {
      const am = inner.match(/alt="([^"]{2,80})"/)
      if (am) name = am[1].trim()
    }
    if (name) spots.set(slug, { slug, name })
  }

  return spots
}

function main() {
  console.log('抓取 HKTB 繁體中文景點清單（curl）…\n')

  const all = new Map()

  // 1) 地區頁 —— 每區的景點（同時取得 HKTB 的地區歸屬）
  for (const region of REGIONS) {
    const html = getHtml(`${BASE}/tc/neighbourhoods/${region.slug}.html`)
    if (!html) {
      console.log(`  ${region.name.padEnd(6)} — 抓取失敗`)
      continue
    }
    const spots = extractFromJson(html)
    for (const [slug, s] of spots) {
      all.set(slug, { ...s, region: region.slug, regionName: region.name })
    }
    console.log(`  ${region.name.padEnd(6)} ${String(spots.size).padStart(3)} 個`)
  }

  // 2) 主清單頁 —— 補上地區頁漏掉的
  const mainHtml = getHtml(`${BASE}/tc/attractions.html?z=1&page=1`)
  if (mainHtml) {
    const spots = extractFromJson(mainHtml)
    let added = 0
    for (const [slug, s] of spots) {
      if (all.has(slug)) continue
      all.set(slug, { ...s, region: null, regionName: null })
      added++
    }
    console.log(`\n主清單頁：${spots.size} 個（新增 ${added} 個，共 ${all.size}）`)
  } else {
    console.log('\n⚠ 主清單頁抓取失敗')
  }

  // 3) 依 HKTB 分類（各分類頁）
  const CATS = [
    ['主題樂園及娛樂', 'theme-parks-and-entertainment'],
    ['維港與天際線', 'harbour-and-skyline'],
    ['必訪地標', 'iconic-landmarks'],
    ['登山遠足', 'hikes-and-trails'],
    ['陽光海灘', 'beaches'],
    ['大自然及公園', 'nature-and-parks'],
    ['藝術場地與藝廊', 'art-venues-and-galleries'],
    ['街頭藝術', 'street-art'],
    ['歷史古蹟', 'historic-sites'],
    ['博物館', 'museums'],
    ['宗教場所', 'religious-places'],
    ['大型商場', 'malls-and-outlets'],
    ['主題街道', 'themed-streets'],
    ['特色購物', 'specialty-shops'],
  ]

  console.log('\n分類：')
  for (const [zh, slug] of CATS) {
    const html = getHtml(
      `${BASE}/tc/attractions.html?categories=dhkv2%3Acore-experience%2Fattractions%2F${slug}&z=1&page=1`,
      2,
    )
    if (!html) {
      console.log(`  ${zh.padEnd(12)} — 失敗`)
      continue
    }
    const spots = extractFromJson(html)
    let added = 0
    for (const [s, v] of spots) {
      const cur = all.get(s)
      if (cur) {
        if (!cur.category) cur.category = zh
      } else {
        all.set(s, { ...v, category: zh, region: null, regionName: null })
        added++
      }
    }
    console.log(`  ${zh.padEnd(12)} ${String(spots.size).padStart(3)} 個`)
  }

  // 輸出
  const list = [...all.values()].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'))
  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(
    OUT,
    JSON.stringify(
      {
        source: '香港旅遊發展局 Hong Kong Tourism Board',
        sourceUrl: `${BASE}/tc/attractions.html`,
        generatedAt: new Date().toISOString(),
        count: list.length,
        spots: list,
      },
      null,
      2,
    ),
    'utf8',
  )

  const byRegion = {}
  for (const s of list) {
    const k = s.regionName ?? '未分類'
    byRegion[k] = (byRegion[k] ?? 0) + 1
  }
  console.log(`\n已輸出 ${list.length} 個地點 → ${OUT}`)
  console.log('地區分佈：', JSON.stringify(byRegion, null, 0))
}

main()
