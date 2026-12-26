import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { FolderOpen, ClipboardCheck, FileText, ExternalLink, Wrench, Heading, ListVideo } from 'lucide-react'
import { addComment, canvasProxy, getComments, removeComment, updateComment } from '../api'
import { useApp } from '../App'
import { useCourse } from '../courseContext'
import BlockGutter from './BlockGutter'
import Badge from './ui/badge'
import CommentsPanel from './CommentsPanel'
import CourseRouteNav from './CourseRouteNav'
import CanvasErrorState from './CanvasErrorState'
import OpenInCanvas from './OpenInCanvas'
import ResourceSkeleton from './ResourceSkeleton'

const CONTENT_LABELS = {
  Assignment: 'Tarea',
  Page: 'Página',
  File: 'Archivo',
  Quiz: 'Examen',
  ExternalUrl: 'Enlace externo',
  ExternalTool: 'Herramienta externa',
  SubHeader: 'Encabezado',
  Discussion: 'Foro',
}

const TYPE_VARIANT = {
  Assignment: 'warning',
  Page: 'success',
  Quiz: 'danger',
  Discussion: 'accent',
  File: 'surface',
  ExternalUrl: 'surface',
  ExternalTool: 'surface',
  SubHeader: 'surface',
}

// Mismo lenguaje de color que las etiquetas de tipo (Badge) para que el icono identifique el recurso de un vistazo.
const TYPE_ICON_STYLES = {
  Assignment: 'bg-amber-100 text-amber-700 dark:bg-yellow/15 dark:text-yellow',
  Page: 'bg-emerald-100 text-emerald-700 dark:bg-green/15 dark:text-green',
  Quiz: 'bg-red-100 text-red-700 dark:bg-red/15 dark:text-red',
  Discussion: 'bg-violet-100 text-violet-700 dark:bg-mauve/20 dark:text-mauve',
}

const FALLBACK_ICON_STYLE = 'bg-surface2 text-ink/55 dark:bg-surface2-dark dark:text-ink-dark/55'

const TYPE_ICONS = {
  Assignment: ClipboardCheck,
  Page: FileText,
  File: FolderOpen,
  Quiz: ListVideo,
  ExternalUrl: ExternalLink,
  ExternalTool: Wrench,
  Discussion: ListVideo,
}

export default function ModuleView() {
  const { courseId, moduleId } = useParams()
  const { canvasBase } = useApp()
  const { mode, presetStatus, onAnnotationCreated, annotationRevision } = useCourse()
  const frameRef = useRef(null)
  const contentRef = useRef(null)
  const [mod, setMod] = useState(null)
  const [annotations, setAnnotations] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [retryKey, setRetryKey] = useState(0)
  const annotationsRequest = useRef(0)

  useEffect(() => {
    setLoading(true)
    setError(null)
    setAnnotations([])
    canvasProxy(`courses/${courseId}/modules/${moduleId}?include[]=items`)
      .then(setMod)
      .catch((e) => setError(e))
      .finally(() => setLoading(false))
  }, [courseId, moduleId, retryKey])

  const refreshAnnotations = useCallback(async () => {
    const requestId = ++annotationsRequest.current
    setAnnotations([])
    try {
      const data = await getComments('module', String(moduleId), courseId)
      if (requestId === annotationsRequest.current) setAnnotations(data)
    } catch (error) {
      if (requestId === annotationsRequest.current) {
        setAnnotations([])
        toast.error('No se pudieron cargar las anotaciones del módulo.', { id: `annotations-module-${moduleId}`, description: error?.message })
      }
    }
  }, [courseId, moduleId])

  useEffect(() => { refreshAnnotations() }, [annotationRevision, refreshAnnotations])

  const handleCreate = useCallback(async ({ elementId, text, status, notion_url }) => {
    await addComment({
      resource_type: 'module',
      resource_id: String(moduleId),
      course_id: Number(courseId),
      element_id: elementId,
      text,
      status,
      notion_url,
      anchor_kind: 'block',
    })
    await refreshAnnotations()
    onAnnotationCreated?.()
  }, [courseId, moduleId, onAnnotationCreated, refreshAnnotations])

  const handleUpdate = useCallback(async (id, patch) => {
    await updateComment(id, patch)
    await refreshAnnotations()
    onAnnotationCreated?.()
  }, [onAnnotationCreated, refreshAnnotations])

  const handleDelete = useCallback(async (id) => {
    await removeComment(id)
    await refreshAnnotations()
    onAnnotationCreated?.()
  }, [onAnnotationCreated, refreshAnnotations])

  if (loading)
    return (
      <ResourceSkeleton type="module" />
    )
  if (error)
    return (
      <CanvasErrorState
        error={error}
        onRetry={() => setRetryKey((value) => value + 1)}
        canvasUrl={canvasBase ? `${canvasBase.replace(/\/$/, '')}/courses/${courseId}/modules/${moduleId}` : null}
      />
    )
  if (!mod) return null

  const items = mod.items || []
  const canvasUrl = mod.html_url || (canvasBase
    ? `${canvasBase.replace(/\/$/, '')}/courses/${courseId}/modules/${mod.id}`
    : null)

  return (
    <div ref={frameRef} className="relative overflow-hidden rounded-2xl border border-line bg-surface shadow-sm dark:border-line-dark dark:bg-surface-dark">
      <div ref={contentRef}>
      <div data-annotation-eid="module-header" className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-5 dark:border-line-dark sm:p-6">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold tracking-tight text-ink dark:text-ink-dark">{mod.name}</h1>
          <p className="mt-1 text-sm text-ink/55 dark:text-ink-dark/55">
            {items.length} ítem{items.length === 1 ? '' : 's'}
          </p>
        </div>
        <OpenInCanvas href={canvasUrl} />
      </div>

      {items.length === 0 ? (
        <div className="p-6 text-sm text-ink/45 dark:text-ink-dark/45">Módulo sin ítems.</div>
      ) : (
        <ol className="divide-y divide-line dark:divide-line-dark">
          {items.map((item, idx) => {
            if (item.type === 'SubHeader') {
              return (
                <li key={item.id} data-annotation-eid={`item-${item.id}`} className="flex items-center gap-3 px-5 py-4 sm:px-6">
                  <Heading className="h-5 w-5 shrink-0 text-ink/40 dark:text-ink-dark/40" />
                  <span className="text-[15px] font-semibold text-ink/70 dark:text-ink-dark/70">
                    {item.title}
                  </span>
                </li>
              )
            }
            const Icon = TYPE_ICONS[item.type] || FileText
            const label = CONTENT_LABELS[item.type] || item.type
            const iconStyle = TYPE_ICON_STYLES[item.type] || FALLBACK_ICON_STYLE
            return (
              <li key={item.id} data-annotation-eid={`item-${item.id}`}>
                <Link
                  to={`/course/${courseId}/item/${item.id}`}
                  className="flex items-center gap-3.5 px-5 py-4 transition-colors hover:bg-surface2 dark:hover:bg-surface2-dark sm:gap-4 sm:px-6 sm:py-5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface2 text-sm font-bold text-ink/55 dark:bg-surface2-dark dark:text-ink-dark/55">
                    {idx + 1}
                  </span>
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconStyle}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink dark:text-ink-dark sm:text-base">
                    {item.title}
                  </span>
                  <Badge variant={TYPE_VARIANT[item.type] || 'surface'}>{label}</Badge>
                </Link>
              </li>
            )
          })}
        </ol>
      )}
      </div>
      <BlockGutter
        frameRef={frameRef}
        contentRef={contentRef}
        resourceType="module"
        resourceId={String(moduleId)}
        annotations={annotations}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
        mode={mode}
        presetStatus={presetStatus}
      />
      <div className="p-5 pt-0 sm:p-6 sm:pt-0">
        <CourseRouteNav mode="pager" />
        <CommentsPanel
          resourceType="module"
          resourceId={String(moduleId)}
          courseId={courseId}
          onCreated={() => {
            refreshAnnotations()
            onAnnotationCreated?.()
          }}
        />
      </div>
    </div>
  )
}
