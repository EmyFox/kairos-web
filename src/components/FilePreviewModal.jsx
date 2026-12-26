import { useEffect, useState } from 'react'
import { ChevronDown, Download, ExternalLink, FileText } from 'lucide-react'
import { getFileMeta } from '../api'
import { useApp } from '../App'
import { describeLink, formatSize, previewKind, previewSrc } from '../lib/filePreview'
import Badge from './ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import Skeleton from './ui/skeleton'

function PropRow({ label, children }) {
  return (
    <div className="flex flex-col gap-0.5 py-2">
      <dt className="text-[11px] font-bold uppercase tracking-wider text-ink/40 dark:text-ink-dark/40">
        {label}
      </dt>
      <dd className="min-w-0 text-sm leading-relaxed text-ink/80 dark:text-ink-dark/80">{children}</dd>
    </div>
  )
}

/**
 * Vista previa de un archivo Canvas como modal (no navega).
 * preview: { courseId, fileId, verifier?, fallbackUrl?, linkText?, linkTarget?, linkDownload? } | null
 */
export default function FilePreviewModal({ preview, onClose }) {
  const { canvasBase } = useApp()
  const [meta, setMeta] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [frameFailed, setFrameFailed] = useState(false)

  const open = Boolean(preview)

  useEffect(() => {
    if (!preview) {
      setMeta(null)
      setError(null)
      setFrameFailed(false)
      return
    }
    let alive = true
    setLoading(true)
    setError(null)
    setMeta(null)
    setFrameFailed(false)
    let original = preview.fallbackUrl
    if (!original && canvasBase) {
      const base = canvasBase.replace(/\/$/, '')
      const v = preview.verifier ? `?verifier=${encodeURIComponent(preview.verifier)}` : ''
      original = `${base}/courses/${preview.courseId}/files/${preview.fileId}/download${v}`
    }
    if (!original) {
      setLoading(false)
      setError('Sin URL de archivo.')
      return
    }
    getFileMeta(original)
      .then((m) => {
        if (alive) setMeta(m)
      })
      .catch((e) => {
        if (alive) setError(String(e.message || e))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [preview, canvasBase])

  const kind = meta ? previewKind(meta) : null
  const src = meta ? previewSrc(meta) : null
  const name = meta?.display_name || (preview ? `Archivo ${preview.fileId}` : 'Archivo')
  const size = meta ? formatSize(meta.size) : null
  const canvasUrl =
    preview?.fallbackUrl ||
    (canvasBase && preview
      ? `${canvasBase.replace(/\/$/, '')}/courses/${preview.courseId}/files/${preview.fileId}`
      : null)
  const link = describeLink(preview?.fallbackUrl, {
    downloadAttr: preview?.linkDownload,
    target: preview?.linkTarget,
  })

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose?.()}>
      <DialogContent className="w-[min(96vw,1200px)] max-w-none p-0">
        <DialogHeader className="px-6 pt-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-brand-700 dark:text-brand-300">
            Vista previa
          </p>
          <DialogTitle className="pr-8">{loading ? 'Cargando archivo…' : name}</DialogTitle>
          {size && !loading && <DialogDescription>{size}</DialogDescription>}
        </DialogHeader>

        <div className="grid max-h-[78vh] gap-6 overflow-y-auto px-6 py-4 lg:grid-cols-[minmax(0,1fr)_290px]">
          <div className="uax-rise-in min-w-0">
            {loading && (
              <div role="status" aria-label="Cargando archivo">
                <Skeleton className="h-[50vh] min-h-64 w-full rounded-xl" />
                <span className="sr-only">Cargando archivo…</span>
              </div>
            )}
            {!loading && (error || !meta) && (
              <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas/60 p-4 text-sm text-ink/70 dark:border-line-dark dark:bg-canvas-dark/60 dark:text-ink-dark/70">
                <FileText className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  {error || 'Archivo no disponible.'} Puedes descargarlo o abrirlo en Canvas.
                </p>
              </div>
            )}
            {!loading && meta && src && kind === 'pdf' && !frameFailed && (
              <iframe
                src={src}
                title={name}
                className="h-[58vh] w-full rounded-xl border border-line/70 bg-white dark:border-line-dark"
                onError={() => setFrameFailed(true)}
              />
            )}
            {!loading && meta && src && kind === 'image' && (
              <img
                src={src}
                alt={name}
                className="max-h-[58vh] w-full rounded-xl border border-line/70 object-contain dark:border-line-dark"
                onError={() => setFrameFailed(true)}
              />
            )}
            {!loading && meta && (frameFailed || !src || kind === 'other') && (
              <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas/60 p-4 text-sm text-ink/70 dark:border-line-dark dark:bg-canvas-dark/60 dark:text-ink-dark/70">
                <FileText className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  {frameFailed
                    ? 'No se pudo mostrar aquí. Usa Descargar o Abrir en Canvas.'
                    : 'Este archivo no tiene vista previa en línea.'}
                </p>
              </div>
            )}
          </div>

          <aside
            aria-label="Propiedades del enlace"
            className="uax-rise-in min-w-0"
            style={{ animationDelay: '70ms' }}
          >
            <details open className="group rounded-xl border border-line/70 dark:border-line-dark">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-ink/50 outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-ink-dark/50 dark:hover:text-ink-dark [&::-webkit-details-marker]:hidden">
                Propiedades del enlace
                <ChevronDown className="h-4 w-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="px-4 pb-3">
                <dl className="divide-y divide-line/60 dark:divide-line-dark/60">
                  {preview?.linkText && <PropRow label="Texto">“{preview.linkText}”</PropRow>}
                  <PropRow label="Comportamiento">
                    <span className="mr-2 inline-flex align-middle">
                      <Badge variant={link.directDownload ? 'warning' : 'accent'}>
                        {link.directDownload ? 'Descarga directa' : 'Sin descarga inmediata'}
                      </Badge>
                    </span>
                    {link.behavior}
                  </PropRow>
                  <PropRow label="Acceso directo">
                    {link.hasVerifier
                      ? 'Sí: el enlace trae código (verifier), abre sin pedir sesión de Canvas.'
                      : 'No: puede pedir tu sesión de Canvas.'}
                  </PropRow>
                  <PropRow label="Destino">
                    {preview?.linkTarget
                      ? link.targetBlank
                        ? 'Pestaña nueva'
                        : 'Misma pestaña'
                      : 'No indicado (Kairos lo abre aquí)'}
                  </PropRow>
                  {meta?.content_type && <PropRow label="Tipo">{meta.content_type}</PropRow>}
                  {size && <PropRow label="Tamaño">{size}</PropRow>}
                  {preview?.fallbackUrl && (
                    <PropRow label="URL">
                      <span className="block break-all font-mono text-xs" title={preview.fallbackUrl}>
                        {preview.fallbackUrl}
                      </span>
                    </PropRow>
                  )}
                </dl>
              </div>
            </details>
          </aside>
        </div>

        <DialogFooter className="uax-fade-in flex-wrap border-t border-line/70 px-6 pb-6 pt-4 dark:border-line-dark" style={{ animationDelay: '120ms' }}>
          {src && (
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-700"
            >
              <Download className="h-3.5 w-3.5" /> Descargar
            </a>
          )}
          {canvasUrl && (
            <a
              href={canvasUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-4 py-2 text-xs font-bold text-ink/70 transition-colors hover:bg-surface2 dark:border-line-dark dark:text-ink-dark/70 dark:hover:bg-surface2-dark"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Ver en Canvas
            </a>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
