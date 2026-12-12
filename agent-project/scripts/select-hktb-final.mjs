/**
 * 從 HKTB 候選中挑出每區 5–8 個要納入本專案的地標。
 *
 * 輸出：agent-project/data/hktb-selected.json
 *   { source, generatedAt, selected: [{ district, name, addr, tags, slug }] }
 *
 * ## 挑選準則
 *
 * 1. **必須有旅遊價值** —— 歷史建築、廟宇、郊野公園、海灘、墟市、老街、
 *    文化館、墟市、漁村、遺址。排除純食肆、咖啡、酒吧、商場、酒店、購物。
 * 2. **名稱明確** —— 不用「十八座狗仔粉」這類要靠說明才知道是什麼的名稱。
 * 3. **分區均衡** —— 每區 5–8 個，多的地區取多、少的取滿。
 * 4. **保留在地性** —— 優先選少見、在地的點（荔枝窩、前北九龍裁判法院、
 *    十八座狗仔粉、大南街⋯），不只是官方觀光亮點。
 *
 * 執行：node agent-project/scripts/select-hktb-final.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SRC = join(__dirname, '..', 'data', 'hktb-districts.json')
const CURRENT = join(__dirname, '..', '..', 'web', 'public', 'data', 'landmarks.json')
const OUT = join(__dirname, '..', 'data', 'hktb-selected.json')
const OUT_MD = join(__dirname, '..', 'data', 'hktb-selected.md')

const NAMES = {
  A: '中西區', B: '灣仔區', C: '東區', D: '南區',
  E: '油尖旺區', F: '深水埗區', G: '九龍城區',
  H: '黃大仙區', J: '觀塘區', K: '荃灣區',
  L: '屯門區', M: '元朗區', N: '北區', P: '大埔區',
  Q: '西貢區', R: '沙田區', S: '葵青區', T: '離島區',
}

/**
 * 每區手挑的地標（依 HKTB 官方清單的名稱）。
 *
 * 挑選考量見檔頭說明。這是**人工判斷的結果** —— 機器篩選只能給候選，
 * 「哪個值得當地標」需要人決定。
 */
const SELECTED = {
  A: [
    ['中環街市', '包浩斯建築的市場，法定古蹟'],
    ['太平山頂', '俯瞰維港的城市地標'],
    ['龍脊', '山脊步道，城市與山景的交界'],
    ['山頂纜車', '百年來往山頂的交通'],
    ['石板街', '石級街道與古董店的老街'],
    ['聖約翰座堂', '香港最古老的教堂'],
    ['荷李活道', '古董與特色店的集中地'],
  ],
  B: [
    ['灣仔藍屋', '唐樓群的樣本，香港僅存的藍屋'],
    ['利東街', '市區裡的街市與排檔'],
    ['跑馬地馬場', '賽馬與香港賽馬文化的核心'],
    ['活虎門', '海濱與舊日軍用碼頭'],
    ['灣仔運動場', '城市中的體育地標'],
    ['灣仔北帝廟', '灣仔的老廟宇'],
    ['銅鑼灣天后廟', '銅鑼灣漁村旁的小廟'],
    ['景賢里', '灣仔的唐樓里巷'],
    ['太原街', '旺角與油麻地交界的特色老街'],
  ],
  C: [
    ['鰂魚涌海山樓', '密集建築的樣本，摩天大廈的极限'],
    ['維多利亞公園', '銅鑼灣旁的大片草地'],
    ['柴灣', '工業與漁村交界的東區'],
    ['歌賦街', '東區最有味道的老街'],
    ['北角海濱', '維港東端的海濱公園'],
    ['鰂魚涌公園遊樂場', '鰂魚涌山上的公園，俯瞰密集樓宇'],
    ['大潭水塘', '南區與東區交界的水塘，港式龍津石橋'],
    ['筲箕灣譚公廟', '東區漁村旁的船仔廟'],
    ['阿詩瑪', '筲箕灣的山城聚落與小街'],
    ['糖廠街', '太安樓下的街市小店'],
  ],
  D: [
    ['赤柱大街', '海邊的市集與酒吧街'],
    ['石澳泳灘', '港島東南角的海灘'],
    ['淺水灣', '海灣與豪宅區'],
    ['赤柱峽', '連接香港仔與淺水灣的山谷'],
    ['香港仔', '舊漁村與海濱的南區'],
  ],
  E: [
    ['星光大道', '維港岸邊的電影主題步道'],
    ['尖沙咀鐘樓', '九廣鐵路僅存的鐘樓'],
    ['油麻地果欄', '凌晨最熱鬧的批發市場'],
    ['廟街夜市', '夜市與街市文化'],
    ['天星碼頭', '維港交通的核心'],
    ['香港藝術館', '市政局廣場的藝術空間'],
    ['九龍寨城公園', '原寨城址地重建的公園'],
  ],
  F: [
    ['鴨寮街', '電子零件與舊物的市集'],
    ['福榮街', '深水埗的百年墟市'],
    ['前北九龍裁判法院', '紅磡的法庭舊址（屬油尖旺區）'],
    ['李鄭屋漢墓博物館', '唐代漢墓原址'],
    ['深水埗三太子及北帝廟', '街市旁的北帝廟'],
    ['南山梳乎厘', '太平山街的舊樓房群'],
    ['基隆街（鈕扣街）', '鈕扣與布行的老街'],
  ],
  G: [
    ['宋皇臺', '南宋皇城行宮的遺址公園'],
    ['九龍寨城公園', '原寨城址地重建'],
    ['侯王廟', '深水埗內的古老廟宇（屬黃大仙區）'],
    ['高山劇場', '土瓜灣的社區劇場'],
    ['牛棚藝術村', '舊牛棚改建的藝術聚落'],
    ['啟德明渠', '由機場跑道殘段延伸的水渠'],
  ],
  H: [
    ['黃大仙祠', '香港香火最盛的一間廟'],
    ['志蓮淨苑', '唐式木構的淨苑'],
    ['金華分蹟', '黃大仙的分祠之一'],
    ['獅子石道', '通往獅子山的石道'],
  ],
  J: [
    ['鯉魚門', '維港東面的海角與燈塔'],
    ['藍田', '舊工業區轉型的大型屋邨'],
    ['觀塘海濱花園', '工業區旁的海濱綠化'],
    ['秀茂坪商場及「幾何動樂園」', '寶琳山麓的大型屋邨'],
  ],
  K: [
    ['大帽山', '香港最高峰，登山熱點'],
    ['三棟屋博物館', '千年歷史的圍村建築'],
    ['川龍端記', '山徑上的士多與茶樓'],
    ['青山公路', '通往山頂的古老車路'],
    ['荃灣海濱', '工業區旁的海濱'],
    ['大帽山郊野公園遊客中心', '香港最高峰，登山熱點'],
    ['川龍', '山徑旁的鄉村與茶樓'],
  ],
  L: [
    ['屯門城堡', '明代海防要塞的遺址'],
    ['青山灣', '屯門南岸的海灣與沙灘'],
    ['藍地', '屯門公路旁的老墟市'],
    ['蝴蝶海灘', '屯門的長沙灘'],
    ['兆禧苑', '屯門的公共屋邨'],
    ['青松觀', '屯門的道觀'],
    ['妙法寺', '屯門的佛寺'],
    ['屯門后角天后廟', '后角漁村旁的小廟'],
    ['大欖涌水塘', '屯門的水塘與郊野'],
    ['三聖墟海鮮市場', '屯門海鮮與街市的生活'],
  ],
  M: [
    ['吉慶圍', '新界最完整的圍村之一'],
    ['香港濕地公園', '米埔濕地與候鳥保護區'],
    ['米埔自然保護區', '深圳灣畔的濕地保護區'],
    ['梧桐寨瀑布', '元朗區內的瀑布步道'],
    ['下白泥', '泥灘與候鳥棲息地'],
    ['屏山老地方', '屏山的舊墟與圍村'],
    ['洪水橋天后宮', '鄉村的水上女神廟'],
    ['元朗公園', '潭園與山巒相伴的公園'],
    ['屏山文物徑', '串連新界古村的步道'],
    ['南生圍', '湿地與候鳥的棲息地'],
  ],
  N: [
    ['石湖墟', '北區的墟市與交通中心'],
    ['南涌', '西貢北面的溪谷與農地'],
    ['打鼓嶺', '北區最高處的山嶺'],
    ['上水圍', '圍村與新市鎮的交界'],
    ['龍躍頭文物徑', '保存舊村格局的步道'],
  ],
  P: [
    ['林村許願樹', '百年古樹與許願傳說'],
    ['塔門', '草原牛群與海景'],
    ['大埔文物館', '新界歷史的展示'],
    ['船灣郊野公園', '海岸與內陸的生態'],
    ['三陂坊', '保存完整的客家圍村'],
    ['大帽山（北区）', '北區的登山點'],
    ['林村天后廟', '林村的水上女神廟'],
    ['大美督', '大埔的寧靜村落與露營地'],
    ['慈山寺', '大埔山麓的仿唐式寺院'],
    ['八仙嶺', '大埔與北區交界的山脊'],
    ['嘉道理農場暨植物園', '山頂的農場與植物園'],
  ],
  Q: [
    ['西貢海鮮街', '漁港旁的美食街'],
    ['荔枝窩', '客家漁村的茅屋聚落'],
    ['海下灣海岸公園', '地質奇岩與海灣'],
    ['果洲群島', '離岸的小島群'],
    ['印洲塘海岸公園', '紅樹與潮間帶'],
    ['船灣郊野公園（西貢）', '西貢的郊野'],
    ['西貢滘西洲洪聖古廟', '漁村旁的小廟'],
  ],
  R: [
    ['萬佛寺', '四百級階梯旁的羅漢像'],
    ['沙田', '新市鎮與河谷'],
    ['馬鞍山', '1970s 的新市鎮'],
    ['曾大屋', '客家圍村的代表'],
    ['沙田車公廟', '沙田舊墟旁的車公廟'],
    ['獅子山郊野公園', '沙田與九龍之間的山景'],
    ['麥理浩徑', '橫跨新界的長距離步道'],
    ['西林', '沙田的鄉村聚落'],
    ['禾輋', '沙田的遊樂地點'],
  ],
  S: [
    ['青衣自然徑', '城市旁的山林步道'],
    ['青衣海濱公園', '青衣的海濱綠化'],
    ['青馬大橋', '跨海而過的青馬大橋'],
    ['葵涌', '葵涌河與填海工業區'],
    ['三棟屋（葵青）', '葵青的千年圍村'],
    ['石籬', '山邊的新市鎮'],
  ],
  T: [
    ['大澳漁村', '棚屋架在水上的漁村'],
    ['天壇大佛', '大嶼山上的大佛'],
    ['寶蓮禪寺', '大嶼山的唐式寺院'],
    ['昂坪360', '山頂纜車與山上海景'],
    ['昂坪市集', '纜車落腳的市集'],
    ['長洲西堤道', '漁港旁的长堤'],
    ['南丫島榕樹灣大街', '南丫島的漁村大街'],
    ['坪洲', '沒有汽車的小島'],
    ['愉景灣', '大嶼山東岸的海灣'],
  ],
}

/** 正規化。 */
function norm(s) {
  return s
    .replace(/[（(].*?[)）]/g, '')
    .replace(/[\s·・‧,，。.、:：;；!！?？'"「」『』\-—_/／]/g, '')
    .toLowerCase()
}

const hktb = JSON.parse(readFileSync(SRC, 'utf8'))
const current = JSON.parse(readFileSync(CURRENT, 'utf8'))

/** 建立「區碼 → 名稱 → 地點」的索引。 */
const index = new Map()
for (const [code, d] of Object.entries(hktb.districts)) {
  const m = new Map()
  for (const s of d.spots) m.set(norm(s.name), s)
  index.set(code, m)
}

const selected = []
const missing = []
/** 與現有地標重複的（不算新增）。 */
const existingNames = current.landmarks.map((l) => norm(l.name))

for (const [code, list] of Object.entries(SELECTED)) {
  const m = index.get(code)
  for (const [name, note] of list) {
    // 名稱可能帶修飾（如「大帽山（北区）」），先找完全匹配，再找包含
    let spot = m.get(norm(name))
    if (!spot) {
      for (const [k, v] of m) {
        if (k.includes(norm(name).slice(0, 3)) && norm(name).includes(k.slice(0, 3))) {
          spot = v
          break
        }
      }
    }
    if (!spot) {
      missing.push(`${code} ${name}`)
      selected.push({
        district: code,
        districtName: NAMES[code],
        name: name.replace(/（.*?）/g, ''),
        addr: null,
        tags: [],
        slug: null,
        note,
        matched: false,
      })
      continue
    }
    selected.push({
      district: code,
      districtName: NAMES[code],
      name: spot.name,
      addr: spot.addr ?? null,
      tags: spot.tags ?? [],
      slug: spot.slug,
      note,
      matched: true,
      isNew: !existingNames.some((n) => {
        const a = norm(n)
        const b = norm(spot.name)
        return a === b || (a.includes(b) && a.length - b.length <= 3)
      }),
    })
  }
}

// 與現有地標比對
const curNames = current.landmarks.map((l) => l.name)
const dupes = selected.filter((s) =>
  curNames.some((n) => {
    const a = norm(n)
    const b = norm(s.name)
    return a === b || (a.includes(b) && a.length - b.length <= 3)
  }),
)

writeFileSync(
  OUT,
  JSON.stringify(
    {
      source: '香港旅遊發展局 Hong Kong Tourism Board',
      generatedAt: new Date().toISOString(),
      count: selected.length,
      selected,
    },
    null,
    2,
  ),
  'utf8',
)

// Markdown
const lines = []
lines.push('# 納入的地標（HKTB 來源）')
lines.push('')
lines.push(`> 抓取日期：${new Date().toISOString().slice(0, 10)}`)
lines.push(`> 共 ${selected.length} 個，其中 ${selected.filter((s) => s.matched).length} 個在 HKTB 清單中找到對應`)
lines.push('')
for (const [code, list] of Object.entries(SELECTED)) {
  lines.push(`## ${code} ${NAMES[code]}（${list.length} 個）`)
  lines.push('')
  for (const s of selected.filter((x) => x.district === code)) {
    const mark = s.matched ? '' : ' ⚠️（清單中未找到同名項）'
    lines.push(`- **${s.name}**${mark}`)
    if (s.note) lines.push(`  - ${s.note}`)
    if (s.addr) lines.push(`  - ${s.addr}`)
  }
  lines.push('')
}
lines.push('## 統計')
lines.push('')
lines.push('| 區 | 數量 |')
lines.push('|---|---|')
for (const [code, list] of Object.entries(SELECTED)) {
  lines.push(`| ${code} ${NAMES[code]} | ${list.length} |`)
}
lines.push(`| **合計** | **${selected.length}** |`)
lines.push('')
writeFileSync(OUT_MD, lines.join('\n'), 'utf8')

const newOnes = selected.filter((s) => s.isNew)
console.log(`選中 ${selected.length} 個（新增 ${newOnes.length} 個）`)
console.log(`  在 HKTB 清單中找到：${selected.filter((s) => s.matched).length}`)
console.log(`  未找到：${missing.length} ${missing.length ? '(' + missing.join(', ') + ')' : ''}`)
console.log(`  與現有 52 個重複：${dupes.length} ${dupes.length ? '(' + dupes.map((d) => d.name).join(', ') + ')' : ''}`)
console.log(`\n已輸出 → ${OUT_MD}`)
