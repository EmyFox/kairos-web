import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ExternalLink, Info } from 'lucide-react'
import { canvasProxy } from '../api'
import { useApp } from '../App'
import { useCourse } from '../courseContext'
import ContentPreview from './ContentPreview'
import RichContentViewer from './RichContentViewer'
import CommentsPanel from './CommentsPanel'
import CourseRouteNav from './CourseRouteNav'
import ResourceSkeleton from './ResourceSkeleton'

const KIND_CONFIG = {
  quiz: {
    label: 'Examen',
    resourceType: 'quiz',
    fetch: (cid, id) => canvasProxy(`courses/${cid}/quizzes/${id}`),
    fetchFallback: (cid, id) => canvasProxy(`courses/${cid}/assignments/${id}?include[]=rubric&include[]=rubric_settings`),
  },
  discussion: {
    label: 'Foro',
    resourceType: 'discussion',
    fetch: (cid, id) => canvasProxy(`courses/${cid}/discussion_topics/${id}`),
  },
  announcement: {
    label: 'Anuncio',
    resourceType: 'announcement',
    fetch: (cid, id) => canvasProxy(`courses/${cid}/discussion_topics/${id}?only_announcements=true`),
  },
  tool: {
    label: 'Herramienta externa',
    resourceType: 'external_tool',
    fetch: (cid, id) => canvasProxy(`courses/${cid}/external_tools/${id}`),
  },
}

function pickHtml(data) {
  return data?.message || data?.description || data?.body || ''
}

export default function CanvasResourceView({ kind }) {
  const cfg = KIND_CONFIG[kind] || KIND_CONFIG.quiz
  const params = useParams()
  const { courseId } = params
  const id = params.quizId || params.topicId || params.toolId
  const { canvasBase } = useApp()
  const { mode, presetStatus, onAnnotationCreated, annotationRevision } = useCourse()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    setData(null)
    cfg
      .fetch(courseId, encodeURIComponent(id))
      .catch(() => (cfg.fetchFallback ? cfg.fetchFallback(courseId, encodeURIComponent(id)) : Promise.reject(new Error('No disponible'))))
      .then((d) => {
        if (alive) setData(d)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, id, kind, annotationRevision])

  const canvasUrl =
    data?.html_url ||
    (canvasBase
      ? `${canvasBase.replace(/\/$/, '')}/courses/${courseId}/${kind === 'quiz' ? 'quizzes' : kind === 'tool' ? 'external_tools' : kind === 'announcement' ? 'announcements' : 'discussion_topics'}/${id}`
      : null)

  if (loading) return <ResourceSkeleton type="page" />

  if (error || !data) {
    return (
      <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-6">
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">{cfg.label} no disponible en el visor.</p>
            <p className="mt-1 opacity-80">
              {error || 'Requiere sesión de Canvas, está bloqueado o no publicado.'} Puedes abrirlo en Canvas.
            </p>
            {canvasUrl && (
              <a href={canvasUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700">
                <ExternalLink className="h-3.5 w-3.5" /> Abrir en Canvas
              </a>
            )}
          </div>
        </div>
        <div className="mt-6"><CourseRouteNav mode="pager" /></div>
      </article>
    )
  }

  const title = data.title || data.name || `${cfg.label} ${id}`
  const html = pickHtml(data)

  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-6">
      <div className="mb-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-ink/45 dark:text-ink-dark/45">{cfg.label}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink dark:text-ink-dark">{title}</h1>
        {canvasUrl && (
          <a href={canvasUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 underline underline-offset-2 dark:text-brand-400">
            <ExternalLink className="h-3.5 w-3.5" /> Abrir en Canvas
          </a>
        )}
      </div>
      {html ? (
        <ContentPreview>
          <RichContentViewer html={html} resourceType={cfg.resourceType} resourceId={String(data.id || id)} courseId={String(courseId)} />
        </ContentPreview>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border border-line bg-canvas p-4 text-sm text-ink/70 dark:border-line-dark dark:bg-canvas-dark dark:text-ink-dark/70">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Este {cfg.label.toLowerCase()} no tiene descripción. Usa “Abrir en Canvas” para interactuar (cuestionarios y herramientas LTI requieren sesión de Canvas).</p>
        </div>
      )}
      <div className="mt-6"><CourseRouteNav mode="pager" /></div>
      <CommentsPanel resourceType={cfg.resourceType} resourceId={String(data.id || id)} courseId={courseId} />
    </article>
  )
}
