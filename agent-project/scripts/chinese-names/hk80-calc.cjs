const fs = require('fs')

/**
 * WGS84 → HK1980 Grid (EPSG 102140) 換算，並計算 ArcGIS 圖磚座標。
 *
 * 投影參數（官方 HK1980 Grid）：
 *   中央經線 114.1785555555556
 *   原點緯度  22.3121333333333
 *   尺度因子  1.0
 *   False Easting  836694.05
 *   False Northing 819069.8
 *   橢球 International 1924 (a=6378388, 1/f=297)
 */

// International 1924 橢球
const A = 6378388.0
const F = 1 / 297
const E2 = F * (2 - F)
const EP2 = E2 / (1 - E2)

const LON0 = 114.1785555555556
const LAT0 = 22.3121333333333
const FE = 836694.05
const FN = 819069.8
const K0 = 1.0

const DEG = Math.PI / 180

function wgs84ToHK80(lng, lat) {
  const phi = lat * DEG
  const lam = lng * DEG
  const phi0 = LAT0 * DEG
  const lam0 = LON0 * DEG

  const e2 = E2
  const N = A / Math.sqrt(1 - e2 * Math.sin(phi) ** 2)
  const T = Math.tan(phi) ** 2
  const C = EP2 * Math.cos(phi) ** 2
  const Aa = Math.cos(phi) * (lam - lam0)

  const M =
    A *
    ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * phi -
      ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * phi) +
      ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * phi) -
      ((35 * e2 ** 3) / 3072) * Math.sin(6 * phi))
  const M0 =
    A *
    ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * phi0 -
      ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) * Math.sin(2 * phi0) +
      ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * phi0) -
      ((35 * e2 ** 3) / 3072) * Math.sin(6 * phi0))

  const e = (N * Aa * Aa) / 2
  const ee = (N * Aa * Aa * Aa) / 24
  const eee = (N * Aa * Aa * Aa * Aa) / 720
  const e4 = (N * Aa * Aa * Aa * Aa * Aa) / 40320
  const Mdiff = M - M0

  const easting =
    FE + K0 * N * (Aa + ((1 - T + C) * e) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * EP2) * ee) / 120 + ((61 - 479 * T + 179 * T * T - T * T * T) * eee) / 720)
  const northing =
    FN + K0 * (Mdiff + N * Math.tan(phi) * (e / 2 + ((5 - T + 9 * C + 4 * C * C) * ee) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * EP2) * eee) / 720))

  return [easting, northing]
}

const svc = JSON.parse(fs.readFileSync('P:/Tools/hk-names/svc.json', 'utf8'))
const ti = svc.tileInfo
const lod = ti.lods.find((l) => l.level === 14)
const origin = lod.origin ?? ti.origin
const tileSize = lod.scale * (ti.dpi / 96)

const spots = [
  ['中環', 114.159, 22.283],
  ['油尖旺', 114.169, 22.311],
  ['西貢', 114.12, 22.42],
  ['屯門', 113.98, 22.32],
]

const out = []
for (const [name, lng, lat] of spots) {
  const [e, n] = wgs84ToHK80(lng, lat)
  const col = Math.floor((e - origin.x) / tileSize)
  const row = Math.floor((origin.y - n) / tileSize)
  console.log(`${name}: HK80(${e.toFixed(1)}, ${n.toFixed(1)}) → z14 row=${row} col=${col}`)
  out.push({ name, lng, lat, easting: e, northing: n, row, col })
}

fs.writeFileSync('P:/Tools/hk-names/hk80-tiles.json', JSON.stringify(out, null, 2))
console.log('\ntileInfo: rows/cols', ti.rows, ti.cols, '| origin', JSON.stringify(origin), '| tileSize', tileSize.toFixed(1))
