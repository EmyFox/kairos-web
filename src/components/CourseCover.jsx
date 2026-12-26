import GeneratedCourseCover from './GeneratedCourseCover'
import { coverSrcSet, coverVariantUrl, isGeneratedCover, resolveCourseCover } from '../lib/courseCover'

const DEFAULT_SIZES = '(min-width: 1280px) 320px, (min-width: 640px) 45vw, 100vw'

/** Imagen de portada o patrón generado, con el mismo encuadre en tarjetas y hero. */
export default function CourseCover({ cover, presetId, alt, className, loading, fetchPriority, style, sizes = DEFAULT_SIZES }) {
  if (isGeneratedCover(cover, presetId)) {
    return <GeneratedCourseCover className={className} />
  }
  const src = resolveCourseCover(cover, presetId)
  const srcSet = coverSrcSet(cover?.url)
  return (
    <img
      src={cover?.url ? coverVariantUrl(cover.url, 640) : src}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      className={className}
      loading={loading}
      fetchPriority={fetchPriority}
      decoding="async"
      style={style}
    />
  )
}
