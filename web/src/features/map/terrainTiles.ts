import type { AddProtocolAction } from 'maplibre-gl'

const ROOT = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/'
export const TERRARIUM_URL = ROOT + '{z}/{x}/{y}.png'

// 僅適用香港近景。保留正常負值及大帽山；遠景瓦片可能含外地高山及深海。
function plausible(raw: number) {
  return raw >= (32768 - 100) * 256 && raw <= (32768 + 1000) * 256
}

/** Terrarium RGB 是以 1/256 米為單位的 24 位整數，零點為 32768 米。 */
export function repairTerrain({ data, width, height }: ImageData): number {
  const read = (i: number) => data[i]! * 65536 + data[i + 1]! * 256 + data[i + 2]!
  const repairs: [number, number][] = []
  for (let i = 0; i < data.length; i += 4) {
    if (plausible(read(i))) continue
    const x = (i / 4) % width, y = Math.floor(i / 4 / width)
    const samples: number[] = []
    // 只取原圖有效鄰點，避免連續壞點沿掃描方向傳播，也不跨行繞到另一邊。
    for (let r = 1; r <= 8 && samples.length < 3; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue
          if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue
          const raw = read(((y + dy) * width + x + dx) * 4)
          if (plausible(raw)) samples.push(raw)
        }
      }
    }
    if (!samples.length) throw new Error('DEM 缺乏有效鄰點，不能推算高程')
    samples.sort((a, b) => a - b)
    repairs.push([i, samples[Math.floor(samples.length / 2)]!])
  }
  for (const [i, raw] of repairs) {
    data[i] = raw >> 16
    data[i + 1] = (raw >> 8) & 255
    data[i + 2] = raw & 255
  }
  return repairs.length
}

/** 只轉接固定的 Nextzen 來源；MapLibre 仍管理請求、取消及相鄰瓦片補邊。 */
export const loadTerrainTile: AddProtocolAction = async ({ url }, { signal }) => {
  const match = /^hk-dem:\/\/(\d+)\/(\d+)\/(\d+)$/.exec(url)
  if (!match) throw new Error('無效的地形瓦片位址')
  const [, z, x, y] = match
  const response = await fetch(`${ROOT}${z}/${x}/${y}.png`, { signal })
  if (!response.ok) throw new Error(`DEM ${z}/${x}/${y}: HTTP ${response.status}`)
  const bytes = await response.arrayBuffer()
  // 低縮放或境外瓦片不可套香港高程範圍；舊瀏覽器保留 MapLibre 原生解碼。
  const n = 2 ** Number(z)
  const lon = (column: number) => column / n * 360 - 180
  const lat = (row: number) => Math.atan(Math.sinh(Math.PI * (1 - 2 * row / n))) * 180 / Math.PI
  if (Number(z) < 11 || lon(Number(x)) > 114.52 || lon(Number(x) + 1) < 113.8 ||
      lat(Number(y)) < 22.13 || lat(Number(y) + 1) > 22.57 || typeof createImageBitmap !== 'function') {
    return { data: bytes }
  }
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }))
  let transfer = false
  try {
    signal.throwIfAborted()
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('無法讀取 DEM')
    ctx.drawImage(bitmap, 0, 0)
    const pixels = ctx.getImageData(0, 0, bitmap.width, bitmap.height)
    if (repairTerrain(pixels)) return { data: await createImageBitmap(pixels) }
    transfer = true
    return { data: bitmap }
  } finally {
    if (!transfer) bitmap.close()
  }
}
