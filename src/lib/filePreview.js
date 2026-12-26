import { fileUrl } from '../api'

export function previewKind(meta) {
  const mime = String(meta?.content_type || '').toLowerCase()
  const name = String(meta?.display_name || '')
  if (mime.includes('pdf') || name.toLowerCase().endsWith('.pdf')) return 'pdf'
  if (mime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(name)) return 'image'
  return 'other'
}

/** URL directa de Canvas preferida para previsualizar (preview_url es inline). */
export function previewSource(meta) {
  const kind = previewKind(meta)
  if (kind === 'pdf' || kind === 'image') {
    return meta?.preview_url || meta?.url || null
  }
  return meta?.url || meta?.preview_url || null
}

export function previewSrc(meta) {
  const direct = previewSource(meta)
  return direct ? fileUrl(direct) : null
}

export function formatSize(bytes) {
  if (bytes == null) return null
  const kb = Math.round(bytes / 1024)
  if (kb < 1024) return `${kb} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}

/**
 * Propiedades del enlace/botón original de Canvas.
 * Dice si la descarga es directa (baja al hacer clic) o no.
 */
export function describeLink(url, { downloadAttr = false, target = null } = {}) {
  const u = String(url || '')
  const isDownloadPath = u.includes('/download')
  const isPreviewPath = u.includes('/preview')
  const hasVerifier = u.includes('verifier=')
  let behavior
  let directDownload = false
  if (downloadAttr || isDownloadPath) {
    behavior = 'Descarga directa activa: en Canvas este botón descarga el archivo en cuanto se hace clic.'
    directDownload = true
  } else if (isPreviewPath) {
    behavior = 'Vista previa en línea: Canvas lo muestra sin descargarlo.'
  } else if (u.includes('/files/')) {
    behavior = 'Página de archivo: Canvas muestra la ficha del archivo (sin descarga inmediata).'
  } else {
    behavior = 'Enlace a Canvas.'
  }
  return {
    behavior,
    directDownload,
    hasVerifier,
    downloadAttr: Boolean(downloadAttr),
    targetBlank: target === '_blank',
  }
}
