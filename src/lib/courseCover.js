import pendingCoverUrl from '../assets/course-pending.png'
import developmentCoverUrl from '../assets/course-cover-development.jpeg'
import checklistCoverUrl from '../assets/course-cover-checklist.jpeg'
import completeCoverUrl from '../assets/course-cover-complete.jpeg'

export const DEFAULT_COURSE_COVER = pendingCoverUrl

export const COURSE_COVER_PRESETS = [
  { id: 'pending', label: 'Pendiente', description: 'Todavía no iniciada', url: pendingCoverUrl },
  { id: 'development', label: 'En desarrollo', description: 'Producción activa', url: developmentCoverUrl },
  { id: 'checklist', label: 'Checklist final', description: 'Revisión de cierre', url: checklistCoverUrl },
  { id: 'complete', label: 'Completo', description: 'Materia terminada', url: completeCoverUrl },
  { id: 'kairos', label: 'Kairos', description: 'Patrón institucional, sin texto', url: null, generated: true },
]

const PRESET_BY_ID = Object.fromEntries(COURSE_COVER_PRESETS.map((preset) => [preset.id, preset]))

export function presetCourseCover(presetId) {
  const preset = PRESET_BY_ID[presetId]
  return preset ? preset.url : DEFAULT_COURSE_COVER
}

export function isGeneratedCover(cover, presetId) {
  return !cover?.url && Boolean(PRESET_BY_ID[presetId]?.generated)
}

export function presetCourseCoverLabel(presetId) {
  return PRESET_BY_ID[presetId]?.label || PRESET_BY_ID.pending.label
}

export function resolveCourseCover(cover, presetId) {
  return cover?.url || presetCourseCover(presetId)
}

export const COVER_DERIVED_WIDTHS = [640, 1600]

/** URL de un derivado WebP para portadas manuales; otros orígenes quedan igual. */
export function coverVariantUrl(url, width) {
  if (!url || !url.startsWith('/api/course-image/')) return url
  if (!COVER_DERIVED_WIDTHS.includes(Number(width))) return url
  return `${url}${url.includes('?') ? '&' : '?'}w=${width}`
}

/** srcset para portadas manuales: 640 para tarjetas, 1600 para hero. */
export function coverSrcSet(url) {
  if (!url || !url.startsWith('/api/course-image/')) return undefined
  return `${coverVariantUrl(url, 640)} 640w, ${coverVariantUrl(url, 1600)} 1600w`
}
