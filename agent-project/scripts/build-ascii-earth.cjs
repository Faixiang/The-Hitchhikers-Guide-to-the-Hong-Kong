/**
 * 產生 ASCII 地球所需的資料。
 *
 * 資料來源：Natural Earth 110m 陸地輪廓（TopoJSON，公共領域）
 *   https://cdn.jsdelivr.net/npm/world-atlas@2/land-110m.json
 *
 * 輸出：
 *   web/public/data/earth-mask.png  —— 執行期用的陸地遮罩（1-bit PNG，約 6.5 KB）
 *   web/public/data/earth-land.json —— 解碼後的 ring 座標（工具與除錯用）
 *
 * 遮罩為等距柱狀投影（equirectangular），掃描線填充，
 * 所有 ring 一起做 even-odd，因此洞（湖泊）會自然被扣除。
 */
const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const OUT_DIR = path.join(__dirname, '..', '..', 'web', 'public', 'data')
const SRC_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/land-110m.json'

/** 遮罩尺寸（等距柱狀投影，2:1）。1024×512 足以讓香港可靠命中。 */
const MASK_W = 1024
const MASK_H = 512

/** CRC-32（PNG chunk 用）。 */
let CRC_TABLE = null
function crc32(buf) {
  if (!CRC_TABLE) {
    CRC_TABLE = []
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      CRC_TABLE[n] = c >>> 0
    }
  }
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** 組出 PNG chunk。 */
function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

/**
 * 把遮罩寫成 1-bit grayscale PNG。
 * 1 = 陸地（黑）、0 = 海洋（白）。
 */
function writeMaskPng(mask) {
  const rowBytes = Math.ceil(MASK_W / 8)
  const raw = Buffer.alloc(MASK_H * (1 + rowBytes))
  for (let y = 0; y < MASK_H; y++) {
    raw[y * (1 + rowBytes)] = 0 // filter type: None
    for (let x = 0; x < MASK_W; x++) {
      if (mask[y * MASK_W + x] === 1) {
        raw[y * (1 + rowBytes) + 1 + (x >> 3)] |= 0x80 >> (x & 7)
      }
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(MASK_W, 0)
  ihdr.writeUInt32BE(MASK_H, 4)
  ihdr[8] = 1 // bit depth
  ihdr[9] = 0 // color type: grayscale
  ihdr[10] = 0 // compression
  ihdr[11] = 0 // filter
  ihdr[12] = 0 // interlace

  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])

  fs.writeFileSync(path.join(OUT_DIR, 'earth-mask.png'), png)
  const kb = (png.length / 1024).toFixed(1)
  console.log('已輸出 earth-mask.png（' + kb + ' KB）')
}

/**
 * 解碼 TopoJSON 的 arcs → 絕對座標（經緯度）。
 */
function decodeArcs(topology) {
  const transform = topology.transform || {}
  const scale = transform.scale || [1, 1]
  const translate = transform.translate || [0, 0]
  return topology.arcs.map((arc) => {
    let x = 0
    let y = 0
    return arc.map(([dx, dy]) => {
      x += dx
      y += dy
      return [translate[0] + x * scale[0], translate[1] + y * scale[1]]
    })
  })
}

/**
 * 把 TopoJSON 的 land geometry 展開成 ring 陣列。
 */
function extractRings(topology) {
  const arcs = decodeArcs(topology)
  const land = topology.objects.land
  const rings = []

  /**
   * 依索引取得一條 arc 的座標。
   *
   * TopoJSON 約定：索引 >= 0 表示正序；索引 < 0 表示倒序
   * （-1 是最後一條 arc、-2 是倒數第二條）。
   */
  const arcPoints = (index) => {
    const pts = index < 0 ? arcs[arcs.length + index] : arcs[index]
    return index < 0 ? pts.slice().reverse() : pts
  }

  for (const geom of land.geometries) {
    for (const poly of geom.arcs) {
      for (const ringIndices of poly) {
        if (!ringIndices || ringIndices.length === 0) continue
        const points = []
        for (const idx of ringIndices) {
          for (const p of arcPoints(idx)) points.push(p)
        }
        if (points.length > 2) rings.push(points)
      }
    }
  }
  return rings
}

/**
 * 掃描線填充，把 ring 畫到遮罩上。
 */
function rasterize(rings, mask) {
  const edges = []
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]
      const b = ring[(i + 1) % ring.length]
      if (a[1] === b[1]) continue // 水平邊對掃描線無交點
      edges.push([a, b])
    }
  }

  for (let row = 0; row < MASK_H; row++) {
    const lat = 90 - ((row + 0.5) / MASK_H) * 180
    const xs = []
    for (const [a, b] of edges) {
      const y1 = a[1]
      const y2 = b[1]
      // 半開區間 [min, max) 避免頂點重複計數
      if ((lat >= y1 && lat < y2) || (lat >= y2 && lat < y1)) {
        const t = (lat - y1) / (y2 - y1)
        xs.push(a[0] + t * (b[0] - a[0]))
      }
    }
    if (xs.length < 2) continue
    xs.sort((p, q) => p - q)

    for (let i = 0; i + 1 < xs.length; i += 2) {
      let px0 = Math.round(((xs[i] + 180) / 360) * MASK_W)
      let px1 = Math.round(((xs[i + 1] + 180) / 360) * MASK_W)
      if (px1 < px0) {
        const tmp = px0
        px0 = px1
        px1 = tmp
      }
      if (px1 <= 0 || px0 >= MASK_W) continue
      px0 = Math.max(0, px0)
      px1 = Math.min(MASK_W - 1, px1)
      for (let px = px0; px <= px1; px++) {
        mask[row * MASK_W + px] = 1
      }
    }
  }
}

async function main() {
  const res = await fetch(SRC_URL)
  if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + SRC_URL)
  const topology = await res.json()

  const rings = extractRings(topology)
  console.log('解碼出 ' + rings.length + ' 個 ring')

  const mask = new Uint8Array(MASK_W * MASK_H)
  rasterize(rings, mask)

  let land = 0
  for (const v of mask) if (v === 1) land++
  const pct = ((land / mask.length) * 100).toFixed(1)
  console.log('遮罩 ' + MASK_W + '×' + MASK_H + '，陸地像素 ' + land + '（' + pct + '%）')

  // 驗證幾個已知地點
  const at = (lng, lat) => {
    const x = Math.floor(((lng + 180) / 360) * MASK_W)
    const y = Math.floor(((90 - lat) / 180) * MASK_H)
    return mask[y * MASK_W + x]
  }
  console.log('香港遮罩值 = ' + at(114.17, 22.3) + '（0=海 1=陸）')

  writeMaskPng(mask)

  const ringsOut = {
    version: 1,
    meta: {
      source: 'Natural Earth 110m land (public domain)',
      sourceUrl: SRC_URL,
      generatedAt: new Date().toISOString(),
    },
    rings: rings.map((r) =>
      r.map(([lng, lat]) => [Math.round(lng * 1000) / 1000, Math.round(lat * 1000) / 1000]),
    ),
  }
  fs.writeFileSync(path.join(OUT_DIR, 'earth-land.json'), JSON.stringify(ringsOut), 'utf8')
  const kb = (fs.statSync(path.join(OUT_DIR, 'earth-land.json')).size / 1024).toFixed(1)
  console.log('已輸出 earth-land.json（' + kb + ' KB）')
}

main().catch((e) => {
  console.error('失敗：', e.message)
  process.exit(1)
})
