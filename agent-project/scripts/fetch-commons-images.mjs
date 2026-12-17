/**
 * 重取已審圖的 Commons 縮圖。只寫指定的暫存目錄，不改正式檔案。
 * node agent-project/scripts/fetch-commons-images.mjs P:/Tools/commons-cache
 * 選片及署名以 agent-project/data/landmark-images.json 為準，不採搜尋首項。
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const dir = process.argv[2]
if (!dir) throw new Error('請指定縮圖暫存目錄')
mkdirSync(dir, { recursive: true })
const { images } = JSON.parse(readFileSync(new URL('../data/landmark-images.json', import.meta.url)))
const pending = images.filter(({ sha256 }) => {
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('無效的 SHA-256')
  return !existsSync(join(dir, sha256 + '.jpg'))
})

async function request(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'HongKongWanyouGuide/1.0 (https://github.com/Faixiang/The-Hitchhikers-Guide-to-the-Hong-Kong)' },
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}，請稍後重試：${url}`)
  return response
}

for (let start = 0; start < pending.length; start += 10) {
  const batch = pending.slice(start, start + 10)
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2',
    titles: batch.map(({ title }) => 'File:' + title).join('|'),
    prop: 'imageinfo', iiprop: 'url', iiurlwidth: '320',
  })
  const data = await (await request('https://commons.wikimedia.org/w/api.php?' + params)).json()
  if (!data.query?.pages) throw new Error(data.error?.info ?? 'Commons 沒有回傳檔案資料')
  for (const { title, sha256 } of batch) {
    const page = data.query.pages.find((p) => p.title === 'File:' + title)
    const url = page?.imageinfo?.[0]?.thumburl
    if (!/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url)) throw new Error('沒有可信縮圖：' + title)
    await sleep(1000)
    const bytes = Buffer.from(await (await request(url)).arrayBuffer())
    if (createHash('sha256').update(bytes).digest('hex') !== sha256) {
      throw new Error('縮圖內容有變，請重新核對圖片及授權：' + title)
    }
    writeFileSync(join(dir, sha256 + '.jpg'), bytes, { flag: 'wx' })
    console.log(title, bytes.length)
  }
}
