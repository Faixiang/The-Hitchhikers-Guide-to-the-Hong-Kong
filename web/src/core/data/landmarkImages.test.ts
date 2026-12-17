import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadBundledImages, parseLandmarkImages } from './landmarkImages'

const photo = {
  landmarkId: 'hki-blue-house',
  title: 'Blue House HK.jpg',
  author: 'Pedist',
  license: 'CC BY-SA 3.0',
}

describe('地標圖片', () => {
  it('從 id 建立同源縮圖，檔案頁與授權條款分開連結', () => {
    const images = parseLandmarkImages({ images: [photo] })
    expect(images.get(photo.landmarkId)).toMatchObject({
      thumbUrl: './data/landmark-images/hki-blue-house.jpg',
      author: 'Pedist',
      pageUrl: 'https://commons.wikimedia.org/wiki/File:Blue_House_HK.jpg',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    })
    expect(images.get('no-photo')).toBeUndefined()
  })

  it.each([
    ['CC0', 'publicdomain/zero/1.0/'],
    ['CC BY 3.0', 'licenses/by/3.0/'],
    ['CC BY-SA 2.5', 'licenses/by-sa/2.5/'],
  ])('識別 %s', (license, path) => {
    const images = parseLandmarkImages({ images: [{ ...photo, license }] })
    expect(images.get(photo.landmarkId)?.licenseUrl).toBe('https://creativecommons.org/' + path)
  })

  it('略過不完整署名、不支援的授權及路徑，保留第一筆有效資料', () => {
    const images = parseLandmarkImages({ images: [
      null, { ...photo, author: ' ' }, { ...photo, title: null },
      { ...photo, license: 'unknown' }, { ...photo, landmarkId: '../outside' },
      photo, { ...photo, author: 'duplicate' },
    ] })
    expect(images.size).toBe(1)
    expect(images.get(photo.landmarkId)?.author).toBe(photo.author)
    expect(parseLandmarkImages(null).size).toBe(0)
  })

  afterEach(() => vi.unstubAllGlobals())

  it('共用未完成請求；載入失敗可重試，成功後沿用索引', async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(new Response('missing', { status: 404 }))
      .mockResolvedValueOnce(Response.json({ images: [photo] }))
    vi.stubGlobal('fetch', request)
    const initial = loadBundledImages()
    expect(loadBundledImages()).toBe(initial)
    expect((await initial).size).toBe(0)
    expect((await loadBundledImages()).size).toBe(1)
    expect((await loadBundledImages()).size).toBe(1)
    expect(request).toHaveBeenCalledTimes(2)
  })
})
