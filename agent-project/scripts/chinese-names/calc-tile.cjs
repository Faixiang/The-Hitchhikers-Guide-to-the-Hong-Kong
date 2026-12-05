const fs = require('fs')
const j = JSON.parse(fs.readFileSync('P:/Tools/hk-names/arcsis.json', 'utf8'))
const ti = j.tileInfo
console.log('format:', ti.format, '| rows/cols:', ti.rows, ti.cols, '| dpi:', ti.dpi)
console.log('origin:', JSON.stringify(ti.origin))
console.log('extent:', JSON.stringify(ti.extent))
console.log('lods (前 4 級):')
for (const l of ti.lods.slice(0, 4)) {
  console.log('  level', l.level, 'scale', l.scale, 'origin', JSON.stringify(l.origin))
}

// 以香港中心算 z14 的 row/col
const lod = ti.lods.find((l) => l.level === 14)
const origin = lod.origin ?? ti.origin
const R = 6378137
const lng = 114.1772
const lat = 22.3027
const mx = R * (lng * Math.PI) / 180
const my = R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
const tileSize = lod.scale * (ti.dpi / 96)
const col = Math.floor((mx - origin.x) / tileSize)
const row = Math.floor((origin.y - my) / tileSize)
console.log('\nz14 tileSize:', tileSize)
console.log('z14 col:', col, 'row:', row)
fs.writeFileSync(
  'P:/Tools/hk-names/tile-coords.json',
  JSON.stringify({ level: 14, col, row, origin, scale: lod.scale, dpi: ti.dpi, tileSize }),
)
