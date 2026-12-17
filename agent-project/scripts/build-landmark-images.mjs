/**
 * node agent-project/scripts/build-landmark-images.mjs [P:/Tools/commons-cache]
 * 不傳參數時使用已入庫的縮圖，離線校驗並重建前端索引。
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const data = fileURLToPath(new URL('../../web/public/data/', import.meta.url))
const dir = join(data, 'landmark-images')
const { images } = JSON.parse(readFileSync(new URL('../data/landmark-images.json', import.meta.url)))
const { landmarks } = JSON.parse(readFileSync(join(data, 'landmarks.json')))
const ids = new Set(landmarks.map(({ id }) => id))
const cache = process.argv[2]

// 先通過全批校驗，任何欄位或檔案不符都不覆寫現有索引。
if (!images.length) throw new Error('圖片清單不可為空')
const approved = images.map(({ landmarkId, title, author, license, sha256 }) => {
  if (!/^[a-z0-9-]+$/.test(landmarkId) || !ids.delete(landmarkId)) {
    throw new Error('未知或重複的地標：' + landmarkId)
  }
  if (!title?.trim() || !author?.trim() || !/^(CC0|CC BY(-SA)? (2\.0|2\.5|3\.0|4\.0))$/.test(license)) {
    throw new Error('署名或授權不完整：' + landmarkId)
  }
  if (!/^[a-f0-9]{64}$/.test(sha256)) throw new Error('無效的 SHA-256：' + landmarkId)
  const path = cache ? join(cache, sha256 + '.jpg') : join(dir, landmarkId + '.jpg')
  const bytes = readFileSync(path)
  if (bytes.readUInt16BE() !== 0xffd8 || createHash('sha256').update(bytes).digest('hex') !== sha256) {
    throw new Error('縮圖與核准紀錄不符：' + landmarkId)
  }
  return { meta: { landmarkId, title, author, license }, bytes }
})

if (cache) {
  mkdirSync(dir, { recursive: true })
  for (const { meta, bytes } of approved) writeFileSync(join(dir, meta.landmarkId + '.jpg'), bytes)
}
const manifest = { images: approved.map(({ meta }) => meta) }
writeFileSync(join(data, 'landmark-images.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(approved.length, '張，合計', approved.reduce((sum, item) => sum + item.bytes.length, 0), 'bytes')
