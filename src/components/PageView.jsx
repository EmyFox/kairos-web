import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { canvasProxy, getComments } from '../api'
import { useApp } from '../App'
import { useCourse } from '../courseContext'
import Badge from './ui/badge'
import CommentsPanel from './CommentsPanel'
import ContentPreview from './ContentPreview'
import RichContentViewer from './RichContentViewer'
import CourseRouteNav from './CourseRouteNav'
import CanvasErrorState from './CanvasErrorState'
import OpenInCanvas from './OpenInCanvas'
import ResourceSkeleton from './ResourceSkeleton'

export default function PageView() {
  const { courseId, pageUrl } = useParams()
  const { canvasBase } = useApp()
  const { mode, presetStatus, onAnnotationCreated, annotationRevision } = useCourse()
  const [page, setPage] = useState(null)
  const [annotations, setAnnotations] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [retryKey, setRetryKey] = useState(0)
  const annotationsRequest = useRef(0)

  const refreshAnnotations = useCallback(async () => {
    if (!page?.url) return
    const requestId = ++annotationsRequest.current
    setAnnotations([])
    try {
      const data = await getComments('page', page.url, courseId)
      if (requestId === annotationsRequest.current) setAnnotations(data)
    } catch (error) {
      if (requestId === annotationsRequest.current) {
        setAnnotations([])
        toast.error('No se pudieron cargar las anotaciones de la página.', { id: `annotations-page-${page.url}`, description: error?.message })
      }
    }
  }, [page, courseId])

  useEffect(() => {
    refreshAnnotations()
  }, [annotationRevision, refreshAnnotations])

  useEffect(() => {
    setLoading(true)
    setError(null)
    setAnnotations([])
    canvasProxy(`courses/${courseId}/pages/${pageUrl}`)
      .then(setPage)
      .catch((e) => setError(e))
      .finally(() => setLoading(false))
  }, [courseId, pageUrl, retryKey])

  const handleBlockCreate = useCallback(async ({ elementId, text, status, notion_url }) => {
    if (!page?.url) throw new Error('Contenido aún cargando, espera un segundo y reintenta')
    const { addComment } = await import('../api')
    await addComment({ resource_type: 'page', resource_id: page.url, course_id: Number(courseId), element_id: elementId, text, status, notion_url, anchor_kind: 'block' })
    await refreshAnnotations()
    onAnnotationCreated?.()
  }, [page, courseId, onAnnotationCreated, refreshAnnotations])
  const handleUpdate = useCallback(async (id, patch) => { const { updateComment } = await import('../api'); await updateComment(id, patch); await refreshAnnotations(); onAnnotationCreated?.() }, [onAnnotationCreated, refreshAnnotations])
  const handleDelete = useCallback(async (id) => { const { removeComment } = await import('../api'); await removeComment(id); await refreshAnnotations(); onAnnotationCreated?.() }, [onAnnotationCreated, refreshAnnotations])

  if (loading)
    return (
      <ResourceSkeleton type="page" />
    )
  if (error)
    return (
      <CanvasErrorState
        error={error}
        onRetry={() => setRetryKey((value) => value + 1)}
        canvasUrl={canvasBase ? `${canvasBase.replace(/\/$/, '')}/courses/${courseId}/pages/${encodeURIComponent(pageUrl)}` : null}
      />
    )
  if (!page) return null

  const canvasUrl = canvasBase
    ? `${canvasBase.replace(/\/$/, '')}/courses/${courseId}/pages/${encodeURIComponent(page.url)}`
    : null

  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-6">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Badge variant="accent" className="mb-2">
            Página
          </Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink dark:text-ink-dark">
            {page.title}
          </h1>
        </div>
        <OpenInCanvas href={canvasUrl} />
      </div>
      <ContentPreview>
        <RichContentViewer html={page.body} resourceType="page" resourceId={page.url} annotations={annotations} mode={mode} presetStatus={presetStatus} onCreateBlockComment={handleBlockCreate} onUpdateComment={handleUpdate} onDeleteComment={handleDelete} />
      </ContentPreview>
      <div className="mt-6"><CourseRouteNav mode="pager" /></div>
      <CommentsPanel
        resourceType="page"
        resourceId={page.url}
        courseId={courseId}
        onCreated={() => {
          refreshAnnotations()
          onAnnotationCreated?.()
        }}
      />
    </article>
  )
}
