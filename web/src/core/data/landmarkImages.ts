/** Commons 縮圖由建置腳本校驗，前端只接受同源圖片及已知授權。 */
export interface LandmarkImage {
  thumbUrl: string
  title: string
  author: string
  pageUrl: string
  license: string
  licenseUrl: string
}

function creativeCommonsUrl(license: string): string | null {
  if (license === 'CC0') return 'https://creativecommons.org/publicdomain/zero/1.0/'
  const match = /^CC BY(-SA)? (2\.0|2\.5|3\.0|4\.0)$/.exec(license)
  if (!match) return null
  return `https://creativecommons.org/licenses/${match[1] ? 'by-sa' : 'by'}/${match[2]}/`
}

export function parseLandmarkImages(raw: unknown): ReadonlyMap<string, LandmarkImage> {
  const images = new Map<string, LandmarkImage>()
  if (!raw || typeof raw !== 'object' || !('images' in raw) || !Array.isArray(raw.images)) {
    return images
  }

  for (const row of raw.images) {
    if (!row || typeof row !== 'object') continue
    const { landmarkId, title, author, license } = row
    if (typeof landmarkId !== 'string' || !/^[a-z0-9-]+$/.test(landmarkId) || images.has(landmarkId)) continue
    if (typeof author !== 'string' || !author.trim() || typeof license !== 'string') continue
    const licenseUrl = creativeCommonsUrl(license)
    if (!licenseUrl || typeof title !== 'string' || !title.trim()) continue

    images.set(landmarkId, {
      thumbUrl: `./data/landmark-images/${landmarkId}.jpg`,
      title,
      author,
      pageUrl: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(title.replaceAll(' ', '_')),
      license,
      licenseUrl,
    })
  }
  return images
}

// 首次開啟地標卡片才請求索引；StrictMode 重掛及切換卡片共用同一個 Promise。
let pending: Promise<ReadonlyMap<string, LandmarkImage>> | undefined

export function loadBundledImages(): Promise<ReadonlyMap<string, LandmarkImage>> {
  pending ??= fetch('./data/landmark-images.json')
    .then(async (response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return parseLandmarkImages(await response.json())
    })
    .catch(() => {
      pending = undefined // 本次保留文字卡片；下一次開啟允許重試
      return new Map<string, LandmarkImage>()
    })
  return pending
}
