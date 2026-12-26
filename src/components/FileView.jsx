import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { ExternalLink, FileText } from 'lucide-react'
import { fileUrl, getFileMeta } from '../api'
import { useApp } from '../App'
import { previewKind, previewSource } from '../lib/filePreview'
import ContentPreview from './ContentPreview'
import CourseRouteNav from './CourseRouteNav'
import ResourceSkeleton from './ResourceSkeleton'
import CommentsPanel from './CommentsPanel'

export default function FileView() {
  const { courseId, fileId } = useParams()
  const [search] = useSearchParams()
  const { canvasBase } = useApp()
  const [meta, setMeta] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [frameFailed, setFrameFailed] = useState(false)

  const fallbackUrl = search.get('fallback_url')
  const verifier = search.get('verifier')

  const originalUrl = useMemo(() => {
    if (fallbackUrl) return fallbackUrl
    if (!canvasBase) return null
    const base = canvasBase.replace(/\/$/, '')
    const v = verifier ? `?verifier=${encodeURIComponent(verifier)}` : ''
    return `${base}/courses/${courseId}/files/${fileId}/download${v}`
  }, [fallbackUrl, canvasBase, courseId, fileId, verifier])

  const canvasPageUrl = useMemo(() => {
    if (fallbackUrl) return fallbackUrl
    if (!canvasBase) return null
    return `${canvasBase.replace(/\/$/, '')}/courses/${courseId}/files/${fileId}`
  }, [fallbackUrl, canvasBase, courseId, fileId])

  useEffect(() => {
    if (!originalUrl) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    getFileMeta(originalUrl)
      .then(setMeta)
      .catch((e) => setError(String(e.message || e)))
      .finally(() => setLoading(false))
  }, [originalUrl])

  if (loading) return <ResourceSkeleton type="page" />
  if (error || !meta) {
    return (
      <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-6">
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <FileText className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">No se pudo previsualizar este archivo dentro de Kairos.</p>
            <p className="mt-1 opacity-80">
              {error || 'Archivo no disponible.'} Puedes abrirlo en Canvas (requiere tu sesión de Canvas).
            </p>
            {canvasPageUrl && (
              <a href={canvasPageUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700">
                <ExternalLink className="h-3.5 w-3.5" /> Abrir en Canvas
              </a>
            )}
          </div>
        </div>
        <div className="mt-6"><CourseRouteNav mode="pager" /></div>
      </article>
    )
  }

  const direct = previewSource(meta)
  const proxied = direct ? fileUrl(direct) : null
  const name = meta.display_name || `Archivo ${fileId}`
  const kind = previewKind(meta)
  const isPdf = kind === 'pdf'
  const isImage = kind === 'image'

  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-6">
      <div className="mb-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-ink/45 dark:text-ink-dark/45">Archivo</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink dark:text-ink-dark">{name}</h1>
        {meta.size != null && <p className="mt-1 text-xs text-ink/45 dark:text-ink-dark/45">{Math.round(meta.size / 1024)} KB</p>}
      </div>
      <ContentPreview>
        {proxied && isPdf && !frameFailed && (
          <iframe src={proxied} title={name} className="h-[70vh] w-full rounded-xl border border-line bg-white dark:border-line-dark" onError={() => setFrameFailed(true)} />
        )}
        {proxied && !isPdf && isImage && !frameFailed && (
          <img src={proxied} alt={name} className="max-h-[70vh] w-full rounded-xl border border-line object-contain dark:border-line-dark" onError={() => setFrameFailed(true)} />
        )}
        {(!proxied || (!isPdf && !isImage) || frameFailed) && (
          <div className="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800 dark:border-brand-900 dark:bg-brand-900/20 dark:text-brand-200">
            <FileText className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p>Este archivo no tiene vista previa en línea.</p>
              {proxied && (
                <a href={proxied} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 font-semibold underline underline-offset-2">
                  Descargar / abrir
                </a>
              )}
            </div>
          </div>
        )}
      </ContentPreview>
      <div className="mt-4 flex flex-wrap gap-2">
        {proxied && (
          <a href={proxied} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-bold text-ink/70 hover:bg-surface2 dark:border-line-dark dark:text-ink-dark/70">
            Descargar
          </a>
        )}
        {canvasPageUrl && (
          <a href={canvasPageUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-bold text-ink/70 hover:bg-surface2 dark:border-line-dark dark:text-ink-dark/70">
            <ExternalLink className="h-3.5 w-3.5" /> Abrir en Canvas
          </a>
        )}
      </div>
      <div className="mt-6"><CourseRouteNav mode="pager" /></div>
      <CommentsPanel resourceType="file" resourceId={String(fileId)} courseId={courseId} />
    </article>
  )
}
