/**
 * 從 ascii.live 的 frames/earth.go 產生 ASCII 地球影格。
 *
 * 來源：https://github.com/hugomd/ascii-live （frames/earth.go）
 * 該專案為 ASCII 藝術動畫伺服器；`earth` 是其地球影格集合。
 *
 * 為何用它：這是使用者指定的樣式（`curl ascii.live/earth` 的效果），
 * 其特徵是**以字元的濃淡表現球面深度** —— 中央用 @，邊緣用 ~，
 * 因此有真正的球體立體感，與單純「land/water 兩種字元」不同。
 *
 * 輸出：
 *   web/public/data/ascii-earth.json —— { frames: string[], width, height }
 *
 * 影格數多（300+），每格約 30 行 × 80 字元 → 檔案約 300 KB。
 * 為控制首屏負擔，本腳本可指定只取前 N 影格（--frames=N）。
 */
const fs = require('fs')
const path = require('path')

const OUT_PATH = path.join(__dirname, '..', '..', 'web', 'public', 'data', 'ascii-earth.json')
const SRC_URL = 'https://raw.githubusercontent.com/hugomd/ascii-live/master/frames/earth.go'

/** 要保留的影格數（0 = 全部）。 */
const frameLimit = (() => {
  const arg = process.argv.find((a) => a.startsWith('--frames='))
  if (!arg) return 0
  return parseInt(arg.split('=')[1], 10) || 0
})()

async function main() {
  const res = await fetch(SRC_URL)
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const src = await res.text()

  // 解析 `var earthframes = []string{ ... }`
  const start = src.indexOf('var earthframes = []string{')
  if (start < 0) throw new Error('找不到 earthframes')
  const open = src.indexOf('{', start)
  const close = src.indexOf('\n}', open)
  if (close < 0) throw new Error('找不到 earthframes 的結尾')

  const body = src.slice(open + 1, close)

  // 每個影格是反引號包住的字串（可能含反引號跳脫）
  const frames = []
  let i = 0
  while (i < body.length) {
    const tick = body.indexOf('`', i)
    if (tick < 0) break
    // 找結尾的反引號（跳過 \`）
    let j = tick + 1
    let buf = ''
    while (j < body.length) {
      if (body[j] === '\\' && body[j + 1] === '`') {
        buf += '`'
        j += 2
        continue
      }
      if (body[j] === '`') break
      buf += body[j]
      j++
    }
    if (j >= body.length) break
    frames.push(buf.replace(/\r/g, ''))
    i = j + 1
  }

  if (frames.length === 0) throw new Error('沒有解析到任何影格')
  console.log('解析出 ' + frames.length + ' 個影格')

  const kept = frameLimit > 0 ? frames.slice(0, frameLimit) : frames
  const width = Math.max(...kept.map((f) => Math.max(...f.split('\n').map((l) => l.length))))
  const height = kept[0].split('\n').length
  console.log('影格尺寸 ' + width + '×' + height)

  const out = {
    version: 1,
    meta: {
      source: 'ascii.live / hugomd/ascii-live frames/earth.go',
      sourceUrl: SRC_URL,
      license: '見上游倉庫 LICENSE',
      generatedAt: new Date().toISOString(),
      frameCount: kept.length,
      width,
      height,
    },
    frames: kept,
  }

  fs.writeFileSync(OUT_PATH, JSON.stringify(out), 'utf8')
  const kb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1)
  console.log('已輸出 ascii-earth.json（' + kb + ' KB，' + kept.length + ' 影格）')
}

main().catch((e) => {
  console.error('失敗：', e.message)
  process.exit(1)
})
