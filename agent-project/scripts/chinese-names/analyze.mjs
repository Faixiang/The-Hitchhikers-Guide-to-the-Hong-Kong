import fs from 'fs'
import { VectorTile } from '@mapbox/vector-tile'
import Pbf from 'pbf'

const idx = JSON.parse(fs.readFileSync('P:/Tools/hk-names/official-names.json', 'utf8'))
const dir = 'P:/Tools/hk-names'
let total = 0, needZh = 0, matched = 0
const byClass = {}, unmatched = []

for (const f of fs.readdirSync(dir).filter((n) => n.startsWith('t14-'))) {
  const tile = new VectorTile(new Pbf(fs.readFileSync(dir + '/' + f)))
  const layer = tile.layers.poi
  if (!layer) continue
  for (let i = 0; i < layer.length; i++) {
    const p = layer.feature(i).properties
    total++
    if (p['name:zh'] || p['name:zh-Hant'] || p['name:zh-Hans']) continue
    needZh++
    const en = p['name:en']
    if (en && idx[en]) { matched++; byClass[p.class] = (byClass[p.class] || 0) + 1 }
    else if (unmatched.length < 12) unmatched.push({ name: p.name || '', en: en || '', class: p.class })
  }
}
console.log('=== 離線精確統計（4 個中環 z14 瓦片）===')
console.log('POI 總數:', total)
console.log('缺中文名:', needZh, '(' + Math.round(needZh / total * 100) + '%)')
console.log('官方索引可補:', matched, '(' + Math.round(matched / Math.max(1, needZh) * 100) + '% of gap)')
console.log('可補的分類:', JSON.stringify(byClass))
console.log('仍缺樣本:', JSON.stringify(unmatched, null, 1))
