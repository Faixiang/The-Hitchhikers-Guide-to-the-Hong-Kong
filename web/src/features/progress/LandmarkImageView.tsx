import { useEffect, useState } from 'react'
import { loadBundledImages, type LandmarkImage } from '../../core/data/landmarkImages'
import { t, type Lang } from '../../i18n'

interface LandmarkImageProps {
  landmarkId: string
  name: string
  lang: Lang
}

/** 卡片按地標 id 重新掛載，載入失敗只影響當前這一張照片。 */
export function LandmarkImageView({ landmarkId, name, lang }: LandmarkImageProps) {
  const [image, setImage] = useState<LandmarkImage>()
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadBundledImages().then((images) => {
      if (!cancelled) setImage(images.get(landmarkId))
    })
    return () => {
      cancelled = true
    }
  }, [landmarkId])

  if (!image) return null

  return (
    <figure className="landmark-image">
      <a
        className="landmark-image-link"
        href={image.pageUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={image.title}
      >
        <img
          className="landmark-image-img"
          src={image.thumbUrl}
          alt={name}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setImage(undefined)}
        />
      </a>
      {loaded && (
        <figcaption className="landmark-image-credit">
          <span>{t('landmark.photo', lang)}</span>
          <a href={image.pageUrl} target="_blank" rel="noopener noreferrer" title={image.title}>
            {image.author}
          </a>
          <span aria-hidden="true">·</span>
          <a
            href={image.licenseUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t('landmark.license', lang)}: ${image.license}`}
          >
            {image.license}
          </a>
          <span>· Wikimedia Commons</span>
        </figcaption>
      )}
    </figure>
  )
}
