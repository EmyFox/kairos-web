import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowRight, ImageOff } from 'lucide-react'
import { addComment, canvasProxy, getComments, removeComment, updateComment } from '../api'
import { useCourse } from '../courseContext'
import CommentsPanel from './CommentsPanel'
import ContentPreview from './ContentPreview'
import RichContentViewer from './RichContentViewer'
import CourseRouteNav from './CourseRouteNav'

function HomeSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-6" aria-busy="true" aria-label="Cargando portada de la materia">
      <div className="h-5 w-48 rounded bg-surface2 motion-safe:animate-pulse dark:bg-surface2-dark" />
      <div className="mt-5 space-y-2.5">
        {[92, 100, 84, 96, 72, 88].map((width, index) => (
          <div key={index} className="h-3.5 rounded bg-surface2/80 motion-safe:animate-pulse dark:bg-surface2-dark/80" style={{ width: `${width}%` }} />
        ))}
      </div>
    </div>
  )
}

function EmptyHome({ course, firstModule }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center shadow-sm dark:border-line-dark dark:bg-surface-dark">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface2 text-ink/40 dark:bg-surface2-dark dark:text-ink-dark/40">
        <ImageOff className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 className="mt-3 text-lg font-bold text-ink dark:text-ink-dark">Esta materia aún no tiene portada en Canvas</h2>
      <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-ink/50 dark:text-ink-dark/50">
        El contenido de inicio no está publicado o no fue posible cargarlo. Puedes abrirlo directamente en Canvas o entrar al primer módulo.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {course?.html_url && (
          <a
            href={course.html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            Abrir en Canvas
          </a>
        )}
        {firstModule && (
          <Link
            to={`module/${firstModule.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-xs font-bold text-ink/65 transition-colors hover:bg-surface2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/65 dark:hover:bg-surface2-dark"
          >
            Ir al primer módulo
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  )
}

export default function DefaultHome() {
  const { courseId } = useParams()
  const { course, modules, mode, presetStatus, onAnnotationCreated, annotationRevision } = useCourse()
  const [page, setPage] = useState(null)
  const [pageState, setPageState] = useState('loading')
  const [annotations, setAnnotations] = useState([])
  const annotationsRequest = useRef(0)

  useEffect(() => {
    setAnnotations([])
    setPage(null)
    setPageState('loading')
    let cancelled = false
    canvasProxy(`courses/${courseId}/front_page`)
      .then((result) => {
        if (cancelled) return
        setPage(result)
        setPageState(result ? 'ready' : 'empty')
      })
      .catch(() => {
        if (cancelled) return
        setPage(null)
        setPageState('empty')
      })
    return () => {
      cancelled = true
    }
  }, [courseId])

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
        toast.error('No se pudieron cargar las anotaciones de la portada.', { id: `annotations-home-${page.url}`, description: error?.message })
      }
    }
  }, [page, courseId])

  useEffect(() => { refreshAnnotations() }, [annotationRevision, refreshAnnotations])

  const handleCreate = useCallback(async ({ elementId, text, status, notion_url }) => {
    if (!page?.url) throw new Error('La portada todavía no termina de cargar')
    await addComment({
      resource_type: 'page',
      resource_id: page.url,
      course_id: Number(courseId),
      element_id: elementId,
      text,
      status,
      notion_url,
      anchor_kind: 'block',
    })
    await refreshAnnotations()
    onAnnotationCreated?.()
  }, [courseId, onAnnotationCreated, page, refreshAnnotations])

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

  if (pageState === 'loading') return <HomeSkeleton />
  if (pageState === 'empty') return <EmptyHome course={course} firstModule={modules[0]} />

  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-6">
      <ContentPreview>
        <RichContentViewer
          html={page.body}
          resourceType="page"
          resourceId={page.url}
          annotations={annotations}
          mode={mode}
          presetStatus={presetStatus}
          onCreateBlockComment={handleCreate}
          onUpdateComment={handleUpdate}
          onDeleteComment={handleDelete}
        />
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
