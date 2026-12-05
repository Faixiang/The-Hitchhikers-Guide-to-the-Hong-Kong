/**
 * 補齊地標描述 —— 為缺描述的地標加上旅遊文案。
 *
 * 文案原則（§2 旅遊化）：
 * - 一句話，說出「它是什麼 + 為什麼值得來」，不寫導遊手冊
 * - 具體、有畫面，不空泛
 * - 不虛構歷史或數字
 */
const fs = require('fs')
const path = require('path')

const lmPath = path.join(__dirname, '..', '..', 'web', 'public', 'data', 'landmarks.json')

/** 描述補齊表（id → 描述）。 */
const DESCRIPTIONS = {
  'sk-kwai-fong': '葵涌與葵芳之間，窩在山邊的一片安靜住宅區',
  'sk-tsing-yi-estate': '青衣嶼上最早的大型屋邨之一',
  'ssp-lai-chi-kok-park': '深水埗市區裡的一片綠地，荔枝角站的後花園',
  'ssp-nam-cheong-street': '深水埗最老的街道之一，舊物與潮店並排',
  'tm-lam-tei': '屯門公路旁的老墟市，街市與車站一起長大',
  'tm-pu-wei-tou': '屯門南岸的灣仔，海水退得遠，沙灘最闊',
  'yl-tin-hau-temple': '元朗洪水橋一帶的鄉村天后廟，供奉水上女神',
}

const lm = JSON.parse(fs.readFileSync(lmPath, 'utf8'))
let filled = 0
let skipped = 0

for (const l of lm.landmarks) {
  if (l.description) {
    skipped++
    continue
  }
  const desc = DESCRIPTIONS[l.id]
  if (!desc) {
    console.log(`⚠ ${l.id}（${l.name}）沒有預備描述`)
    continue
  }
  l.description = desc
  filled++
}

fs.writeFileSync(lmPath, JSON.stringify(lm, null, 2) + '\n', 'utf8')

console.log(`已補齊 ${filled} 個描述，原本已有 ${skipped} 個`)

const stillEmpty = lm.landmarks.filter((l) => !l.description)
console.log(
  stillEmpty.length
    ? `⚠ 仍缺描述：${stillEmpty.map((l) => l.id).join(', ')}`
    : '✅ 全部 52 個地標都有描述',
)
