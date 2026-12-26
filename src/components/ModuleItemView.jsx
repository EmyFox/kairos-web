import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Info, LinkIcon } from 'lucide-react'
import { canvasAll, canvasProxy, fetchAssignmentFull, fileUrl, getComments } from '../api'
import { useApp } from '../App'
import { useCourse } from '../courseContext'
import Badge from './ui/badge'
import AssignmentBody from './AssignmentBody'
import BlockGutter from './BlockGutter'
import CommentsPanel from './CommentsPanel'
import ContentPreview from './ContentPreview'
import ModuleNav from './ModuleNav'
import RichContentViewer from './RichContentViewer'
import CourseRouteNav from './CourseRouteNav'
import CanvasErrorState from './CanvasErrorState'
import OpenInCanvas from './OpenInCanvas'
import ResourceSkeleton from './ResourceSkeleton'

const NOTICE = {
  Quiz: 'Los exámenes se intentan mostrar en el visor; si requieren sesión de Canvas se ofrece abrir en Canvas.',
  SubHeader: 'Encabezado de sección del módulo.',
}

function findInModules(modules, itemId) {
  const mod = modules.find((m) => (m.items || []).some((i) => String(i.id) === String(itemId)))
  if (!mod) return null
  const items = [...mod.items].sort((a, b) => (a.position || 0) - (b.position || 0))
  const idx = items.findIndex((i) => String(i.id) === String(itemId))
  return { moduleId: mod.id, moduleName: mod.name, items, idx }
}

export default function ModuleItemView() {
  const { courseId, itemId } = useParams()
  const navigate = useNavigate()
  const { canvasBase } = useApp()
  const { modules, mode, presetStatus, onAnnotationCreated, annotationRevision, openFilePreview } = useCourse()
  const resourceFrameRef = useRef(null)
  const resourceContentRef = useRef(null)
  const [item, setItem] = useState(null)
  const [extra, setExtra] = useState(null)
  const [annotations, setAnnotations] = useState([])
  const [nav, setNav] = useState({ prevId: null, nextId: null, moduleName: '' })
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [retryKey, setRetryKey] = useState(0)
  const annotationsRequest = useRef(0)

  const refreshAnnotations = useCallback(async () => {
    if (!item) return
    const rt = item.type === 'Assignment' ? 'assignment' : item.type === 'Page' ? 'page' : 'module_item'
    const rid = rt === 'assignment' ? String(extra?.id || item.content_id) : rt === 'page' ? extra?.url || item.page_url : String(item.id || itemId)
    if (!rid) return
    const requestId = ++annotationsRequest.current
    setAnnotations([])
    try {
      const data = await getComments(rt, rid, courseId)
      if (requestId === annotationsRequest.current) setAnnotations(data)
    } catch (error) {
      if (requestId === annotationsRequest.current) {
        setAnnotations([])
        toast.error('No se pudieron cargar las anotaciones del recurso.', { id: `annotations-${rt}-${rid}`, description: error?.message })
      }
    }
  }, [courseId, extra, item])

  useEffect(() => {
    refreshAnnotations()
  }, [annotationRevision, refreshAnnotations])

  const handleBlockCreate = useCallback(async ({ elementId, text, status, notion_url }) => {
    if (!item) throw new Error('Contenido aún cargando, espera un segundo y reintenta')
    const rt = item.type === 'Assignment' ? 'assignment' : item.type === 'Page' ? 'page' : 'module_item'
    const rid = rt === 'assignment' ? String(extra?.id || item.content_id) : rt === 'page' ? extra?.url || item.page_url : String(item.id || itemId)
    if (!rid) throw new Error('Contenido aún cargando, espera un segundo y reintenta')
    const { addComment } = await import('../api')
    await addComment({ resource_type: rt, resource_id: rid, course_id: Number(courseId), element_id: elementId, text, status, notion_url, anchor_kind: 'block' })
    await refreshAnnotations()
    onAnnotationCreated?.()
  }, [item, itemId, extra, courseId, refreshAnnotations, onAnnotationCreated])
  const handleUpdate = useCallback(async (id, patch) => { const { updateComment } = await import('../api'); await updateComment(id, patch); await refreshAnnotations(); onAnnotationCreated?.() }, [refreshAnnotations, onAnnotationCreated])
  const handleDelete = useCallback(async (id) => { const { removeComment } = await import('../api'); await removeComment(id); await refreshAnnotations(); onAnnotationCreated?.() }, [refreshAnnotations, onAnnotationCreated])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    setExtra(null)
    setAnnotations([])
    const run = async () => {
      try {
        let found = findInModules(modules, itemId)
        if (!found) {
          const mods = await canvasAll(`courses/${courseId}/modules?include[]=items`)
          found = findInModules(mods, itemId)
        }
        if (!found || !found.moduleId) throw new Error('Ítem no encontrado en ningún módulo')
        setNav({
          prevId: found.idx > 0 ? found.items[found.idx - 1].id : null,
          nextId:
            found.idx >= 0 && found.idx < found.items.length - 1
              ? found.items[found.idx + 1].id
              : null,
          moduleName: found.moduleName || '',
        })
        const it = await canvasProxy(
          `courses/${courseId}/modules/${found.moduleId}/items/${itemId}?include[]=content_details`
        )
        if (!alive) return
        setItem(it)
        if (it.type === 'Assignment') {
          const a = await fetchAssignmentFull(courseId, it.content_id)
          if (alive) setExtra(a)
        } else if (it.type === 'Page') {
          const p = await canvasProxy(`courses/${courseId}/pages/${it.page_url}`)
          if (alive) setExtra(p)
        }
      } catch (e) {
        if (alive) setError(e)
      } finally {
        if (alive) setLoading(false)
      }
    }
    run()
    return () => {
      alive = false
    }
  }, [courseId, itemId, modules, retryKey])

  if (loading)
    return (
      <ResourceSkeleton type="page" />
    )
  if (error)
    return (
      <CanvasErrorState
        error={error}
        onRetry={() => setRetryKey((value) => value + 1)}
      />
    )
  if (!item) return null
  const isStandaloneResource = item.type !== 'Assignment' && item.type !== 'Page'
  const canvasUrl = (() => {
    if (!canvasBase) return null
    const prefix = `${canvasBase.replace(/\/$/, '')}/courses/${courseId}`
    if (item.type === 'Page' && extra?.url) {
      return extra.html_url || `${prefix}/pages/${encodeURIComponent(extra.url)}`
    }
    if (item.type === 'Assignment') {
      const id = extra?.id ?? item.content_id
      return extra?.html_url || (id ? `${prefix}/assignments/${id}` : null)
    }
    if (typeof item.html_url === 'string' && item.html_url.startsWith(prefix)) return item.html_url
    if (typeof item.url === 'string' && item.url.startsWith(prefix)) return item.url
    return null
  })()

  return (
    <article className="rounded-2xl border border-line bg-surface p-5 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Badge variant="accent" className="mb-2">
            {item.type}
          </Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink dark:text-ink-dark">
            {item.title}
          </h1>
        </div>
        <OpenInCanvas href={canvasUrl} />
      </div>

      <ModuleNav
        prevId={nav.prevId}
        nextId={nav.nextId}
        moduleName={nav.moduleName}
        onNavigate={(id) => navigate(`/course/${courseId}/item/${id}`)}
      />

      {item.type === 'Assignment' && extra && (
        <>
          <AssignmentBody assignment={extra} annotations={annotations} mode={mode} presetStatus={presetStatus} onCreateBlockComment={handleBlockCreate} onUpdateComment={handleUpdate} onDeleteComment={handleDelete} />
          <div className="mt-6"><CourseRouteNav mode="pager" /></div>
          <CommentsPanel
            resourceType="assignment"
            resourceId={String(extra.id)}
            courseId={courseId}
            onCreated={() => {
              refreshAnnotations()
              onAnnotationCreated?.()
            }}
          />
        </>
      )}
      {item.type === 'Page' && extra && (
        <>
          <ContentPreview>
            <RichContentViewer html={extra.body} resourceType="page" resourceId={extra.url} annotations={annotations} mode={mode} presetStatus={presetStatus} onCreateBlockComment={handleBlockCreate} onUpdateComment={handleUpdate} onDeleteComment={handleDelete} />
          </ContentPreview>
          <div className="mt-6"><CourseRouteNav mode="pager" /></div>
          <CommentsPanel
            resourceType="page"
            resourceId={extra.url}
            courseId={courseId}
            onCreated={() => {
              refreshAnnotations()
              onAnnotationCreated?.()
            }}
          />
        </>
      )}
      {isStandaloneResource && (
        <>
        <div ref={resourceFrameRef} className="relative">
        <div ref={resourceContentRef} data-annotation-eid="resource" className="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 pr-12 text-sm text-brand-800 dark:border-brand-900 dark:bg-brand-900/20 dark:text-brand-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            {item.type === 'File' && item.content_id && (
              <>
                Archivo:{' '}
                <button
                  type="button"
                  onClick={() => openFilePreview?.({ courseId: String(courseId), fileId: String(item.content_id), verifier: null, fallbackUrl: item.html_url || item.url || null, linkText: item.content_details?.display_name || item.title || null })}
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
                >
                  <LinkIcon className="h-3.5 w-3.5" />
                  {item.content_details?.display_name || item.title || 'Ver archivo'}
                </button>{' '}
                <span className="opacity-70">(vista previa sin salir de aquí)</span>
              </>
            )}
            {item.type === 'File' && !item.content_id && item.url && (
              <>
                Archivo:{' '}
                <a
                  href={fileUrl(item.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
                >
                  <LinkIcon className="h-3.5 w-3.5" />
                  {item.content_details?.display_name || 'Descargar'}
                </a>
              </>
            )}
            {item.type === 'Quiz' && item.content_id && (
              <>
                Examen:{' '}
                <a href={`/course/${courseId}/quiz/${item.content_id}`} className="font-semibold underline underline-offset-2">
                  ver examen
                </a>
              </>
            )}
            {(item.type === 'Discussion' || item.type === 'DiscussionTopic') && item.content_id && (
              <>
                Foro:{' '}
                <a href={`/course/${courseId}/discussion/${item.content_id}`} className="font-semibold underline underline-offset-2">
                  ver foro
                </a>
              </>
            )}
            {item.type === 'ExternalUrl' && (
              <>
                Recurso externo:{' '}
                <a
                  href={item.external_url || item.html_url || item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline underline-offset-2"
                >
                  abrir en pestaña nueva
                </a>
              </>
            )}
            {item.type === 'ExternalTool' && (
              <>
                Herramienta externa:{' '}
                {item.content_id ? (
                  <a href={`/course/${courseId}/tool/${item.content_id}`} className="font-semibold underline underline-offset-2">
                    ver detalle
                  </a>
                ) : (
                  <a
                    href={item.external_url || item.html_url || item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline underline-offset-2"
                  >
                    abrir en pestaña nueva
                  </a>
                )}
              </>
            )}
            {NOTICE[item.type] && <span>{NOTICE[item.type]}</span>}
            {!item.url && !item.external_url && !item.html_url && !item.content_id && !NOTICE[item.type] && <span>Recurso de tipo {item.type}. Puedes dejar aquí una anotación o pendiente de revisión.</span>}
          </div>
        </div>
        <BlockGutter
          frameRef={resourceFrameRef}
          contentRef={resourceContentRef}
          resourceType="module_item"
          resourceId={String(item.id || itemId)}
          annotations={annotations}
          onCreate={handleBlockCreate}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          mode={mode}
          presetStatus={presetStatus}
        />
        </div>
        <div className="mt-6"><CourseRouteNav mode="pager" /></div>
        <CommentsPanel
          resourceType="module_item"
          resourceId={String(item.id || itemId)}
          courseId={courseId}
          onCreated={() => {
            refreshAnnotations()
            onAnnotationCreated?.()
          }}
        />
        </>
      )}
    </article>
  )
}
