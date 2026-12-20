// node agent-project/scripts/build-building-offsets.mjs <buildings.pmtiles> <new-output.json>
// 地政總署 CSDI（經 mapStyle.DEFAULT_SOURCES.buildings）。只輸出塔樓離裙樓地面的米數，
// 不用 DEM 猜平台，也不讓同一幢塔樓因縮放、切片或載入順序而改變基準。
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'

const require = createRequire(new URL('../../web/package.json', import.meta.url))
const { PMTiles } = require('pmtiles')
const { VectorTile } = require('@mapbox/vector-tile')
// pbf 4 是預設匯出，5 起改為具名 PbfReader。
const pbf = require('pbf')
const PbfReader = pbf.PbfReader ?? pbf.default ?? pbf
const [, , input, output] = process.argv
const bytes = readFileSync(input)
const pm = new PMTiles({
  getKey: () => input,
  getBytes: async (start, length) => ({ data: bytes.buffer.slice(bytes.byteOffset + start, bytes.byteOffset + start + length) }),
})
const { maxZoom, minZoom, minLon, maxLon, minLat, maxLat } = await pm.getHeader()
const lonTile = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z)
const latTile = (lat, z) => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z)

function contains(rings, x, y) {
  let inside = false
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1], b = ring[i]
      if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside
    }
  }
  return inside
}

const matches = new Map()
let tiles = 0
// 用較粗層級補足在 z16 被切開的塔樓。z13 有密度抽稀，不參與配對。
for (let z = maxZoom; z > minZoom; z--) {
  for (let x = lonTile(minLon, z); x <= lonTile(maxLon, z); x++) {
    for (let y = latTile(maxLat, z); y <= latTile(minLat, z); y++) {
      const tile = await pm.getZxy(z, x, y)
      if (!tile) continue
      tiles++
      const layer = new VectorTile(new PbfReader(new Uint8Array(tile.data))).layers.buildings
      const features = Array.from({ length: layer.length }, (_, i) => layer.feature(i))
      const podiums = features.filter(f => f.properties.BuildingBlockType === 'Podium')
        .map(f => ({ p: f.properties, rings: f.loadGeometry() }))
      if (!podiums.length) continue
      for (const f of features) {
        const { BuildingCSUID: id, BuildingBlockType: type, BaseHeight: base, TopHeight: top } = f.properties
        if (!id || type !== 'Tower' || !(top > base)) continue
        const [x0, y0, x1, y1] = f.bbox()
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
        // 不採用只剩切片邊緣的碎片。中心須同時在兩者內部，且塔底須落在裙樓標高範圍內。
        if (x0 < 0 || y0 < 0 || x1 > f.extent || y1 > f.extent || !contains(f.loadGeometry(), cx, cy)) continue
        for (const { p, rings } of podiums) {
          if (!(base > p.BaseHeight && base <= p.TopHeight && top > p.TopHeight) || !contains(rings, cx, cy)) continue
          const offset = +(base - p.BaseHeight).toFixed(2)
          // 同一塔樓若有多個衝突基準，不猜測。
          if (!matches.has(id)) matches.set(id, offset)
          else if (matches.get(id) !== offset) matches.set(id, null)
        }
      }
    }
  }
}
const entries = [...matches].filter(([, offset]) => offset !== null).sort(([a], [b]) => a.localeCompare(b, 'en'))
writeFileSync(output, JSON.stringify(Object.fromEntries(entries)) + '\n', { flag: 'wx' })
console.log({ sha256: createHash('sha256').update(bytes).digest('hex'), tiles, offsets: entries.length, ambiguous: matches.size - entries.length })
