import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { fetchAssignmentFull, getComments } from '../api'
import { useApp } from '../App'
import { useCourse } from '../courseContext'
import Badge from './ui/badge'
import AssignmentBody from './AssignmentBody'
import CommentsPanel from './CommentsPanel'
import CourseRouteNav from './CourseRouteNav'
import CanvasErrorState from './CanvasErrorState'
import OpenInCanvas from './OpenInCanvas'
import ResourceSkeleton from './ResourceSkeleton'

export default function AssignmentView() {
  const { courseId, assignmentId } = useParams()
  const { canvasBase } = useApp()
  const { mode, presetStatus, onAnnotationCreated, annotationRevision } = useCourse()
  const [assignment, setAssignment] = useState(null)
  const [annotations, setAnnotations] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [retryKey, setRetryKey] = useState(0)
  const annotationsRequest = useRef(0)

  const refreshAnnotations = useCallback(async () => {
    if (!assignment?.id) return
    const requestId = ++annotationsRequest.current
    setAnnotations([])
    try {
      const data = await getComments('assignment', String(assignment.id), courseId)
      if (requestId === annotationsRequest.current) setAnnotations(data)
    } catch (error) {
      if (requestId === annotationsRequest.current) {
        setAnnotations([])
        toast.error('No se pudieron cargar las anotaciones de la tarea.', { id: `annotations-assignment-${assignment.id}`, description: error?.message })
      }
    }
  }, [assignment, courseId])

  useEffect(() => {
    refreshAnnotations()
  }, [annotationRevision, refreshAnnotations])

  useEffect(() => {
    setLoading(true)
    setError(null)
    setAnnotations([])
    fetchAssignmentFull(courseId, assignmentId)
      .then(setAssignment)
      .catch((e) => setError(e))
      .finally(() => setLoading(false))
  }, [courseId, assignmentId, retryKey])

  const handleBlockCreate = useCallback(async ({ elementId, text, status, notion_url }) => {
    if (!assignment?.id) throw new Error('Contenido aún cargando, espera un segundo y reintenta')
    const { addComment } = await import('../api')
    await addComment({ resource_type: 'assignment', resource_id: String(assignment.id), course_id: Number(courseId), element_id: elementId, text, status, notion_url, anchor_kind: 'block' })
    await refreshAnnotations()
    onAnnotationCreated?.()
  }, [assignment, courseId, refreshAnnotations, onAnnotationCreated])
  const handleUpdate = useCallback(async (id, patch) => { const { updateComment } = await import('../api'); await updateComment(id, patch); await refreshAnnotations(); onAnnotationCreated?.() }, [refreshAnnotations, onAnnotationCreated])
  const handleDelete = useCallback(async (id) => { const { removeComment } = await import('../api'); await removeComment(id); await refreshAnnotations(); onAnnotationCreated?.() }, [refreshAnnotations, onAnnotationCreated])

  if (loading)
    return (
      <ResourceSkeleton type="assignment" />
    )
  if (error)
    return (
      <CanvasErrorState
        error={error}
        onRetry={() => setRetryKey((value) => value + 1)}
        canvasUrl={canvasBase ? `${canvasBase.replace(/\/$/, '')}/courses/${courseId}/assignments/${assignmentId}` : null}
      />
    )
  if (!assignment) return null

  const canvasUrl = assignment.html_url || (canvasBase
    ? `${canvasBase.replace(/\/$/, '')}/courses/${courseId}/assignments/${assignment.id}`
    : null)

  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-6">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Badge variant="accent" className="mb-2">
            Tarea
          </Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink dark:text-ink-dark">
            {assignment.name}
          </h1>
        </div>
        <OpenInCanvas href={canvasUrl} />
      </div>
      <AssignmentBody assignment={assignment} annotations={annotations} mode={mode} presetStatus={presetStatus} onCreateBlockComment={handleBlockCreate} onUpdateComment={handleUpdate} onDeleteComment={handleDelete} />
      <div className="mt-6"><CourseRouteNav mode="pager" /></div>
      <CommentsPanel
        resourceType="assignment"
        resourceId={String(assignment.id)}
        courseId={courseId}
        onCreated={() => {
          refreshAnnotations()
          onAnnotationCreated?.()
        }}
      />
    </article>
  )
}
