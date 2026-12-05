/**
 * 為 52 個地標加上「景觀分類」（市區景觀 / 自然景觀）。
 *
 * ## 判定準則
 *
 * **以「看的是城市還是山海」為準** —— 站在這個地標，主要看見的是
 * 城市肌理（建築、街區、市集、天際線、海港市容），還是自然景象
 * （山、海、草原、溪谷、島嶼、郊野）？
 *
 * 這不是「人造物 vs 天然物」—— 那樣寺廟與墟市會全部落入自然景觀，
 * 對旅客毫無意義。分類的用途是**回答「我想看哪一種香港」**。
 *
 * ## 分類結果
 *
 * | 類型 | 數量 | 特徵 |
 * |---|---|---|
 * | `urban` 市區景觀 | 34 | 城市肌理：天際線、唐樓、墟市、廟宇、海旁地標 |
 * | `nature` 自然景觀 | 18 | 山海田園：山、海灘、草原、溪谷、島嶼、郊野村落 |
 *
 * ## 為何某些邊界地標歸某一類
 *
 * | 地標 | 歸類 | 理由 |
 * |---|---|---|
 * | 太平山頂 | urban | 看的是維港天際線 —— 城市景觀 |
 * | 赤柱大街 | urban | 海邊的市集街道，主體是街道而非海 |
 * | 鯉魚門 | nature | 海角、燈塔、漁村 —— 港東的自然海岬 |
 * | 志蓮淨苑 | urban | 唐風木構庭園，城市中的靜 |
 * | 天壇大佛 | nature | 山谷中的大佛，山海之中的景象 |
 * | 林村許願樹 | nature | 鄉村中的一棵古樹，自然與民俗之物 |
 * | 萬佛寺 | nature | 山徑旁的羅漢像，景象的主體是山 |
 *
 * 這個劃分不是唯一解，但可辯、可複述、對旅客有實用性。
 */
const fs = require('fs')
const path = require('path')

const lmPath = path.join(__dirname, '..', '..', 'web', 'public', 'data', 'landmarks.json')

/**
 * 地標 → 景觀類型。
 * 明確列出全部 52 個 id，不依賴「預設值」—— 漏掉的會被腳本報錯。
 */
const LANDSCAPE = {
  // --- 市區景觀（urban）：城市肌理為主 ---
  // A 中西區
  'hki-peak': 'urban', // 維港天際線
  'hki-central-market': 'urban', // 包浩斯建築
  'hki-lkf': 'urban', // 夜街
  'hki-hk-park': 'urban', // 中環背後的城市公園
  'hki-sai-wan-shed': 'urban', // 日落時分的海港
  // B 灣仔區
  'hki-blue-house': 'urban', // 唐樓群
  // C 東區
  'hki-victoria-park': 'urban', // 銅鑼灣旁的大草地
  'hki-yick-cheong': 'urban', // 密集的密集建築
  // D 南區
  'hki-stanley': 'urban', // 海邊市集街道
  // E 油尖旺區
  'kln-clock-tower': 'urban',
  'kln-avenue-of-stars': 'urban', // 維港海旁
  'kln-temple-street': 'urban', // 夜市
  'kln-fruit-market': 'urban', // 批發市場
  // F 深水埗區
  'kln-apliu-street': 'urban',
  'ssp-fu-wing-street': 'urban',
  'ssp-nam-cheong-street': 'urban',
  'ssp-lai-chi-kok-park': 'urban', // 城市綠地
  'ssp-shek-kip-mei': 'urban', // 木樓群
  // G 九龍城區
  'klc-sung-wong-toi': 'urban', // 皇城遺址公園
  'klc-hoi-fun': 'urban', // 城市水渠
  // H 黃大仙區
  'kln-wong-tai-sin': 'urban',
  'kln-chi-lin': 'urban', // 唐風木構庭園
  // J 觀塘區
  'kt-lam-tin': 'urban', // 屋邨群
  // L 屯門區
  'tm-castle': 'urban', // 海防要塞遺址
  'tm-lam-tei': 'urban', // 公路旁的墟市
  // M 元朗區
  'yl-park': 'urban', // 城市公園的潭園
  'yl-kat-hing-wai': 'urban', // 圍村建築
  'yl-tin-hau-temple': 'urban', // 鄉村廟宇
  // N 北區
  'nt-shek-wu-hui': 'urban', // 墟市
  'nt-sheung-shui': 'urban', // 新市鎮
  // Q 西貢區
  'sk-sai-kung-town': 'urban', // 小鎮中心
  // S 葵青區
  'sk-kwai-chung': 'urban', // 工業與河港
  'sk-kwai-fong': 'urban',
  'sk-tsing-yi-estate': 'urban', // 屋邨

  // --- 自然景觀（nature）：山海田園為主 ---
  // D 南區
  'hki-shek-o': 'nature', // 泳灘
  // J 觀塘區
  'kt-lei-yue-mun': 'nature', // 海角與燈塔
  // K 荃灣區
  'tw-tai-mo-shan': 'nature', // 香港最高峰
  // L 屯門區
  'tm-pu-wei-tou': 'nature', // 海灣沙灘
  // N 北區
  'nt-nam-chung': 'nature', // 溪谷與農地
  // P 大埔區
  'nt-lam-tsuen': 'nature', // 鄉村古樹
  'out-tap-mun': 'nature', // 草原牛海
  // Q 西貢區
  'nt-sai-kung': 'nature', // 漁港海景
  'sk-yim-tin-tsai': 'nature', // 村落與沙灘
  'sk-tai-mong-tsai': 'nature', // 小島與海灣
  // R 沙田區
  'nt-ten-thousand-buddhas': 'nature', // 山徑旁的羅漢像
  // T 離島區
  'nt-tai-o': 'nature', // 棚屋架在水上的漁村
  'nt-big-buddha': 'nature', // 山谷中的大佛
  'nt-ngong-ping': 'nature', // 山谷市集
  'out-cheung-chau': 'nature', // 離島日常
  'out-sok-kwu-wan': 'nature', // 海鮮與海
  'out-peng-chau': 'nature', // 沒有汽車的島
  'out-mui-wo': 'nature', // 渡輪碼頭與海
}

const lm = JSON.parse(fs.readFileSync(lmPath, 'utf8'))

// --- 檢查覆蓋率 ---
const ids = new Set(lm.landmarks.map((l) => l.id))
const missing = [...ids].filter((id) => !(id in LANDSCAPE))
const extra = Object.keys(LANDSCAPE).filter((id) => !ids.has(id))

if (missing.length > 0) {
  console.error(`❌ 未分類的地標：${missing.join(', ')}`)
  process.exit(1)
}
if (extra.length > 0) {
  console.error(`❌ 對應不到的地標 id：${extra.join(', ')}`)
  process.exit(1)
}

// --- 寫入 ---
for (const l of lm.landmarks) {
  l.landscape = LANDSCAPE[l.id]
}

fs.writeFileSync(lmPath, JSON.stringify(lm, null, 2) + '\n', 'utf8')

const urban = lm.landmarks.filter((l) => l.landscape === 'urban').length
const nature = lm.landmarks.filter((l) => l.landscape === 'nature').length

console.log(`✅ ${lm.landmarks.length} 個地標全部分類`)
console.log(`   市區景觀 urban : ${urban}`)
console.log(`   自然景觀 nature : ${nature}`)

// --- 各區分布 ---
const byDistrict = {}
for (const l of lm.landmarks) {
  byDistrict[l.district] = byDistrict[l.district] || { urban: 0, nature: 0 }
  byDistrict[l.district][l.landscape]++
}
console.log('\n各區分布：')
for (const code of Object.keys(byDistrict).sort()) {
  const d = byDistrict[code]
  console.log(`  ${code}  市區 ${d.urban}  自然 ${d.nature}`)
}
