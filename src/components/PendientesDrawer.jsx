import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Columns3, ExternalLink, GripVertical, Kanban, List, ListChecks, LocateFixed, Maximize2, MessageSquare, Minimize2, Plus, Search, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../auth'
import { getCommentsByCourse, prefetchCanvas } from '../api'
import { useCourse } from '../courseContext'
import { ACTIVE_STATUSES, STATUS_FILTERS, TRACKING_STATUSES, statusMeta } from '../lib/statusMeta'
import { EASE_OUT } from '../lib/motion'
import Button from './ui/button'
import Input from './ui/input'
import Textarea from './ui/textarea'
import Badge from './ui/badge'
import AnnotationMeta from './AnnotationMeta'
import TrackingBoard from './TrackingBoard'
import BlockConversation from './BlockConversation'

const RESOURCE_FALLBACK = { module: 1, module_item: 2, page: 3, assignment: 4, course: 5 }
const TRACKING_SECTIONS = STATUS_FILTERS.filter((filter) => filter.value)

const LOCATE_BTN = 'bg-blue-100 text-blue-700 ring-1 ring-inset ring-blue-400/50 hover:bg-blue-200 focus-visible:ring-blue-400 dark:bg-blue-500/15 dark:text-blue-300 dark:hover:bg-blue-500/25'
const EXPAND_BTN = 'bg-violet-100 text-violet-700 ring-1 ring-inset ring-violet-400/50 hover:bg-violet-200 focus-visible:ring-violet-400 dark:bg-violet-500/15 dark:text-violet-300 dark:hover:bg-violet-500/25'

function annotationResourceKey(resourceType, resourceId) {
  return `${resourceType}:${resourceId}`
}

function buildResourceRanks(modules, pages, assignments) {
  const ranks = new Map()
  let cursor = 0
  const remember = (type, id, rank = cursor) => {
    if (id == null) return
    const key = annotationResourceKey(type, id)
    if (!ranks.has(key)) ranks.set(key, rank)
  }

  modules.forEach((module) => {
    remember('module', module.id)
    cursor += 1
    ;(module.items || []).forEach((item) => {
      remember('module_item', item.id)
      if (item.type === 'Page') remember('page', item.page_url)
      if (item.type === 'Assignment') remember('assignment', item.content_id)
      cursor += 1
    })
  })
  pages.forEach((page) => { remember('page', page.url); cursor += 1 })
  assignments.forEach((assignment) => { remember('assignment', assignment.id); cursor += 1 })
  return ranks
}

function fallbackElementRank(elementId) {
  if (elementId === 'module-header' || elementId === 'resource') return 0
  const match = /^el-(\d+)$/.exec(String(elementId || ''))
  return match ? Number(match[1]) + 1 : Number.MAX_SAFE_INTEGER
}

function compareTrackingPosition(left, right, resourceRanks, annotationOrders) {
  const leftKey = annotationResourceKey(left.resource_type, left.resource_id)
  const rightKey = annotationResourceKey(right.resource_type, right.resource_id)
  const leftResourceRank = resourceRanks.get(leftKey) ?? 1_000_000 + (RESOURCE_FALLBACK[left.resource_type] || 9) * 10_000
  const rightResourceRank = resourceRanks.get(rightKey) ?? 1_000_000 + (RESOURCE_FALLBACK[right.resource_type] || 9) * 10_000
  if (leftResourceRank !== rightResourceRank) return leftResourceRank - rightResourceRank
  if (leftKey !== rightKey) return leftKey.localeCompare(rightKey, 'es', { numeric: true })

  const knownOrder = annotationOrders[leftKey] || []
  const leftKnownIndex = knownOrder.indexOf(left.element_id)
  const rightKnownIndex = knownOrder.indexOf(right.element_id)
  const leftElementRank = leftKnownIndex >= 0 ? leftKnownIndex : knownOrder.length + fallbackElementRank(left.element_id)
  const rightElementRank = rightKnownIndex >= 0 ? rightKnownIndex : knownOrder.length + fallbackElementRank(right.element_id)
  if (leftElementRank !== rightElementRank) return leftElementRank - rightElementRank
  return Number(left.id || 0) - Number(right.id || 0)
}

function resourceLabel(item) {
  if (item.resource_type === 'course') return 'Materia completa'
  if (item.resource_type === 'page') return `Página · ${item.resource_id}`
  if (item.resource_type === 'assignment') return `Tarea #${item.resource_id}`
  if (item.resource_type === 'module_item') return `Ítem #${item.resource_id}`
  if (item.resource_type === 'module') return `Módulo #${item.resource_id}`
  return `${item.resource_type} · ${item.resource_id}`
}

function canvasContentPath(courseId, resourceType, resourceId) {
  if (resourceType === 'page') return `courses/${courseId}/pages/${encodeURIComponent(resourceId)}`
  if (resourceType === 'assignment') return `courses/${courseId}/assignments/${resourceId}`
  if (resourceType === 'module_item') return `courses/${courseId}/modules/items/${resourceId}`
  if (resourceType === 'module') return `courses/${courseId}/modules/${resourceId}`
  return null
}

function BlockThreadItem({ item, canModerate, busy, onUpdate, onDelete }) {
  const meta = statusMeta(item.status)
  const StatusIcon = meta.icon
  return (
    <article className="min-w-0 rounded-xl border border-line bg-canvas/55 p-3 dark:border-line-dark dark:bg-canvas-dark/35">
      <div className="flex flex-wrap items-center gap-2"><Badge variant={meta.variant}><StatusIcon className="h-3.5 w-3.5" />{meta.label}</Badge></div>
      <AnnotationMeta item={item} compact className="mt-2" />
      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink/82 dark:text-ink-dark/82">{item.text}</p>
      {item.notion_url && <a href={item.notion_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:underline dark:text-violet-300"><ExternalLink className="h-3.5 w-3.5" />Abrir referencia</a>}
      {canModerate && <div className="mt-3 flex flex-wrap items-center gap-1.5">{item.status !== 'comentario' && TRACKING_STATUSES.map((value) => {
        const optionMeta = statusMeta(value)
        const OptionIcon = optionMeta.icon
        return <button key={value} type="button" disabled={busy} onClick={() => onUpdate(item.id, { status: value })} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold transition disabled:opacity-50 ${item.status === value ? optionMeta.activeClass : 'bg-surface2 text-ink/60 hover:text-ink dark:bg-surface2-dark dark:text-ink-dark/60'}`}><OptionIcon className="h-3 w-3" />{optionMeta.label}</button>
      })}<button type="button" disabled={busy} onClick={() => onDelete(item)} className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-950/30"><Trash2 className="h-3.5 w-3.5" />Eliminar</button></div>}
    </article>
  )
}

export default function PendientesDrawer({ courseId, open, onOpenChange, onNavigate, onOpenInEditor, onQuickLocate, activeId, initialStatus, onStatusChange, blockEditor, onCloseBlockEditor, onUpdateComment, onDeleteComment, onRestoreComment, onAddNote }) {
  const reduced = useReducedMotion()
  const { can } = useAuth()
  const { modules, pages, assignments, annotationOrders } = useCourse()
  const canWrite = can('comment.write')
  const canModerate = can('comment.moderate')
  const [items, setItems] = useState([])
  const [status, setStatus] = useState(initialStatus || '')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState(null)
  const [showNote, setShowNote] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [blockKind, setBlockKind] = useState('comentario')
  const [blockStatus, setBlockStatus] = useState('pendiente')
  const [blockText, setBlockText] = useState('')
  const [blockNotionUrl, setBlockNotionUrl] = useState('')
  const [blockCompact, setBlockCompact] = useState(false)
  const [hudHovered, setHudHovered] = useState(true)
  const [hudFocused, setHudFocused] = useState(false)
  const [detailId, setDetailId] = useState(null)
  const [view, setView] = useState(() => window.localStorage.getItem('cv-drawer-view') === 'board' ? 'board' : 'list')
  const [drawerWidth, setDrawerWidth] = useState(() => {
    const v = Number(window.localStorage.getItem('cv-drawer-width'))
    return v >= 320 && v <= 1120 ? v : 520
  })
  const [resizingDrawer, setResizingDrawer] = useState(false)
  const [hudWidth, setHudWidth] = useState(() => {
    const v = Number(window.localStorage.getItem('cv-hud-width'))
    return v >= 320 && v <= 560 ? v : 420
  })
  const [resizingHud, setResizingHud] = useState(false)
  const panelRef = useRef(null)
  const miniRef = useRef(null)
  const trackingListRef = useRef(null)
  const sectionRefs = useRef({})
  const miniSectionRefs = useRef({})
  const prevBoardStatus = useRef('')

  useEffect(() => {
    window.localStorage.setItem('cv-drawer-width', String(drawerWidth))
  }, [drawerWidth])

  useEffect(() => { window.localStorage.setItem('cv-drawer-status-filter', status); onStatusChange?.(status) }, [onStatusChange, status])
  useEffect(() => { window.localStorage.setItem('cv-drawer-view', view) }, [view])

  useEffect(() => {
    window.localStorage.setItem('cv-hud-width', String(hudWidth))
  }, [hudWidth])

  useEffect(() => {
    if (!open) setDetailId(null)
  }, [open])

  useEffect(() => {
    if (!blockEditor) return
    setHudHovered(true)
    setHudFocused(false)
  }, [blockEditor?.key])

  useEffect(() => {
    if (open && !blockEditor) setStatus(initialStatus || '')
  }, [blockEditor, initialStatus, open])

  useEffect(() => {
    if (!blockEditor) return
    setBlockKind(blockEditor.initialKind || 'comentario')
    setBlockStatus(blockEditor.initialStatus || 'pendiente')
    setBlockText('')
    setBlockNotionUrl('')
    setBlockCompact(Boolean(blockEditor.compact))
    setError(null)
  }, [blockEditor?.key])

  const load = useCallback(async () => {
    if (!open || !courseId) return
    setLoading(true)
    try {
      setItems(await getCommentsByCourse(courseId))
      setError(null)
    } catch (loadError) {
      setError(loadError?.message || 'No se pudo cargar el seguimiento.')
    } finally {
      setLoading(false)
    }
  }, [open, courseId])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => { if (event.key === 'Escape') onOpenChange(false) }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [open, onOpenChange])

  useEffect(() => {
    if (!open || !activeId) return
    const row = panelRef.current?.querySelector(`[data-drawer-id="${activeId}"]`)
    row?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }, [activeId, open, items, reduced])

  const counts = useMemo(() => items.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1
    return acc
  }, {}), [items])

  const activeCount = useMemo(() => items.filter((item) => !item.parent_id && ACTIVE_STATUSES.includes(item.status)).length, [items])

  const resourceRanks = useMemo(() => buildResourceRanks(modules, pages, assignments), [assignments, modules, pages])
  const orderedItems = useMemo(
    () => [...items].sort((left, right) => compareTrackingPosition(left, right, resourceRanks, annotationOrders)),
    [annotationOrders, items, resourceRanks]
  )

  const visibleItems = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return orderedItems.filter((item) => {
      if (status && item.status !== status) return false
      if (!needle) return true
      return [item.text, item.author, item.updated_by, item.resource_id, item.notion_url, resourceLabel(item)]
        .some((value) => String(value || '').toLowerCase().includes(needle))
    })
  }, [orderedItems, query, status])

  const groupedSections = useMemo(() => TRACKING_SECTIONS.map((section) => ({
    ...section,
    items: visibleItems.filter((item) => item.status === section.value),
  })).filter((section) => section.items.length > 0), [visibleItems])

  const groupedItems = useMemo(() => groupedSections.flatMap((section) => section.items), [groupedSections])
  const childIds = useMemo(() => new Set(items.filter((item) => item.parent_id).map((item) => item.id)), [items])
  const parentIds = useMemo(() => new Set(items.filter((item) => item.parent_id).map((item) => String(item.parent_id))), [items])
  const seriesCount = useMemo(() => items.filter((item) => !item.parent_id && parentIds.has(String(item.id))).length, [items, parentIds])

  const flatRoots = groupedItems

  const navFocusId = useMemo(() => {
    if (detailId != null && flatRoots.some((row) => row.id === detailId)) return detailId
    if (activeId != null && flatRoots.some((row) => row.id === activeId)) return activeId
    return null
  }, [activeId, detailId, flatRoots])

  const navIndex = useMemo(() => flatRoots.findIndex((row) => row.id === navFocusId), [flatRoots, navFocusId])
  const navLabel = navIndex >= 0 ? `${navIndex + 1} de ${flatRoots.length}` : `– de ${flatRoots.length}`
  const navPercent = flatRoots.length ? ((Math.max(0, navIndex) + 1) / flatRoots.length) * 100 : 0

  const gotoResult = useCallback((row) => {
    if (!row) return
    if (row.element_id) {
      setDetailId(null)
      onNavigate?.(row)
      return
    }
    setDetailId((current) => (current === row.id ? null : row.id))
  }, [onNavigate])

  const navigateResults = useCallback((offset) => {
    if (!flatRoots.length) return
    const nextIndex = navIndex < 0
      ? (offset > 0 ? 0 : flatRoots.length - 1)
      : Math.min(flatRoots.length - 1, Math.max(0, navIndex + offset))
    gotoResult(flatRoots[nextIndex])
  }, [flatRoots, gotoResult, navIndex])

  useEffect(() => {
    if (!open || navFocusId == null) return
    const row = panelRef.current?.querySelector(`[data-drawer-id="${navFocusId}"]`)
    row?.scrollIntoView({ block: "nearest", behavior: reduced ? "auto" : "smooth" })
  }, [navFocusId, open, items, reduced])

  useEffect(() => {
    if (!open || blockEditor) return undefined
    const onKey = (event) => {
      const target = event.target
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)
      if (typing || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === "ArrowLeft") { event.preventDefault(); navigateResults(-1) }
      else if (event.key === "ArrowRight") { event.preventDefault(); navigateResults(1) }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, blockEditor, navigateResults])

  const blockThread = useMemo(() => {
    if (!blockEditor) return []
    return items.filter((item) =>
      item.element_id === blockEditor.elementId &&
      item.resource_type === blockEditor.resourceType &&
      String(item.resource_id) === String(blockEditor.resourceId)
    )
  }, [blockEditor, items])

  const blockThreadSections = useMemo(() => TRACKING_SECTIONS.map((section) => ({
    ...section,
    items: blockThread.filter((item) => item.status === section.value),
  })).filter((section) => section.items.length > 0), [blockThread])

  const focusedBlockItem = useMemo(() => {
    if (!blockEditor?.focusCommentId) return null
    return blockThread.find((item) => String(item.id) === String(blockEditor.focusCommentId)) || null
  }, [blockEditor, blockThread])

  const locatableItems = useMemo(() => {
    const seen = new Set()
    return groupedItems.filter((item) => {
      if (!item.element_id) return false
      // Los hijos (partes de una serie) siempre se navegan, aunque compartan bloque con su raíz.
      if (item.parent_id) return true
      const key = `${item.resource_type}:${item.resource_id}:${item.element_id}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [groupedItems])
  const locatableSections = useMemo(() => TRACKING_SECTIONS.map((section) => ({
    ...section,
    items: locatableItems.filter((item) => item.status === section.value),
  })).filter((section) => section.items.length > 0), [locatableItems])
  const currentNavigationIndex = useMemo(() => {
    const focusedId = blockEditor?.focusCommentId ?? activeId
    return locatableItems.findIndex((item) => (
      blockEditor
        ? item.resource_type === blockEditor.resourceType && String(item.resource_id) === String(blockEditor.resourceId) && item.element_id === blockEditor.elementId
        : String(item.id) === String(focusedId)
    ))
  }, [activeId, blockEditor, locatableItems])
  const compactMeta = statusMeta(focusedBlockItem?.status || 'comentario')
  const CompactStatusIcon = compactMeta.icon
  const editing = Boolean(open && blockEditor && !blockCompact)
  const dockEnabled = typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches
  const hudFaded = dockEnabled && !hudHovered && !hudFocused && !editing && Boolean(open && blockEditor)
  const activeMiniId = currentNavigationIndex >= 0 ? locatableItems[currentNavigationIndex]?.id ?? null : null
  const navIndexLabel = currentNavigationIndex >= 0 ? currentNavigationIndex + 1 : '–'

  useEffect(() => {
    if (!open || !blockEditor || editing || activeMiniId == null) return
    const row = miniRef.current?.querySelector(`[data-drawer-id="${activeMiniId}"]`)
    row?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }, [activeMiniId, blockEditor, editing, open, reduced])

  const renderLocatableRow = (item) => {
    const meta = statusMeta(item.status)
    const StatusIcon = meta.icon
    const isActive = item.id === activeMiniId
    const isChild = childIds.has(item.id)
    const label = resourceLabel(item)
    return (
      <div key={item.id} data-drawer-id={item.id} className={`min-w-0 rounded-xl border p-2.5 transition ${isChild ? 'ml-4 border-dashed' : ''} ${isActive ? 'border-brand-300 bg-brand-50 ring-2 ring-brand-200/50 dark:border-brand-700 dark:bg-brand-900/15' : 'border-line bg-canvas/35 hover:border-brand-200 hover:bg-brand-50/30 dark:border-line-dark dark:bg-canvas-dark/20 dark:hover:border-brand-800'}`}>
        <div className="flex items-start gap-2">
          <button type="button" onClick={() => onQuickLocate?.(item)} title={`Ir a ${label}`} className="flex min-w-0 flex-1 items-start gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${meta.activeClass}`}><StatusIcon className="h-3.5 w-3.5" aria-hidden="true" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[10px] font-bold uppercase tracking-wide text-ink/42 dark:text-ink-dark/42">{label}{isChild ? ' · parte' : ''}</span>
              <span className="mt-0.5 line-clamp-2 break-words text-xs leading-snug text-ink/78 dark:text-ink-dark/78">{item.text}</span>
              <AnnotationMeta item={item} compact className="mt-1" />
            </span>
          </button>
          <button type="button" onClick={() => onOpenInEditor?.(item)} className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition ${EXPAND_BTN}`} aria-label={`Ver y editar la anotación de ${label}`} title="Ver y editar"><Maximize2 className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    )
  }

  const navigateRelative = (offset) => {
    if (!locatableItems.length) return
    if (currentNavigationIndex < 0) {
      if (offset > 0) onQuickLocate?.(locatableItems[0])
      return
    }
    const nextIndex = currentNavigationIndex + offset
    if (nextIndex < 0 || nextIndex >= locatableItems.length) return
    onQuickLocate?.(locatableItems[nextIndex])
  }

  const selectQuickFilter = (nextStatus) => {
    setStatus(nextStatus)
    const needle = query.trim().toLowerCase()
    const first = orderedItems.find((item) => {
      if (nextStatus && item.status !== nextStatus) return false
      if (needle && ![item.text, item.author, item.updated_by, item.resource_id, item.notion_url, resourceLabel(item)].some((value) => String(value || '').toLowerCase().includes(needle))) return false
      return Boolean(item.element_id)
    })
    window.requestAnimationFrame(() => {
      if (!nextStatus) miniRef.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
      else miniSectionRefs.current[nextStatus]?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
    })
    if (first) onQuickLocate?.(first)
  }

  const selectTrackingSection = (nextStatus) => {
    setStatus(nextStatus)
    window.requestAnimationFrame(() => {
      if (!nextStatus) {
        trackingListRef.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
        return
      }
      sectionRefs.current[nextStatus]?.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
    })
  }

  const isConvertMode = view === 'board' && status === 'comentario'
  const enterConvertMode = () => {
    if (status !== 'comentario') prevBoardStatus.current = status
    setStatus('comentario')
  }
  const exitConvertMode = () => {
    const restore = prevBoardStatus.current && prevBoardStatus.current !== 'comentario' ? prevBoardStatus.current : ''
    setStatus(restore)
  }

  // En modo convertir el mini-kanban muestra todos los pendientes (con búsqueda)
  // para ver dónde cae cada comentario; la lista de abajo conserva solo comentarios.
  const boardItems = useMemo(() => {
    if (!isConvertMode) return visibleItems
    const needle = query.trim().toLowerCase()
    if (!needle) return orderedItems
    return orderedItems.filter((item) => [item.text, item.author, item.updated_by, item.resource_id, item.notion_url, resourceLabel(item)]
      .some((value) => String(value || '').toLowerCase().includes(needle)))
  }, [isConvertMode, orderedItems, query, visibleItems])

  useEffect(() => {
    if (!open || blockEditor || loading || !initialStatus) return
    const timer = window.setTimeout(() => selectTrackingSection(initialStatus), 0)
    return () => window.clearTimeout(timer)
  }, [blockEditor, initialStatus, loading, open])

  useEffect(() => {
    if (!open || !blockEditor) return undefined
    const onKey = (event) => {
      const target = event.target
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      if (typing || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'ArrowLeft' && !editing) { event.preventDefault(); navigateRelative(-1) }
      else if (event.key === 'ArrowRight' && !editing) { event.preventDefault(); navigateRelative(1) }
      else if (event.key === 'e' || event.key === 'E') { event.preventDefault(); setBlockCompact((current) => !current) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, blockEditor, editing, navigateRelative, setBlockCompact])

  useEffect(() => {
    if (!open || !blockEditor || editing) return
    const current = locatableItems[currentNavigationIndex]
    const currentKey = current ? annotationResourceKey(current.resource_type, current.resource_id) : null
    for (const offset of [-1, 1]) {
      const item = locatableItems[currentNavigationIndex + offset]
      if (!item) continue
      if (currentKey === annotationResourceKey(item.resource_type, item.resource_id)) continue
      prefetchCanvas(canvasContentPath(courseId, item.resource_type, item.resource_id))
    }
  }, [open, blockEditor, editing, currentNavigationIndex, locatableItems, courseId])

  const startResizeDrawer = (event) => {
    event.preventDefault()
    const startX = event.clientX
    const startW = drawerWidth
    const onMove = (e) => setDrawerWidth(Math.min(1120, Math.max(320, startW + (startX - e.clientX))))
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      setResizingDrawer(false)
    }
    setResizingDrawer(true)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const startResizeHud = (event) => {
    event.preventDefault()
    const startX = event.clientX
    const startW = hudWidth
    const onMove = (e) => setHudWidth(Math.min(560, Math.max(320, startW + (startX - e.clientX))))
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      setResizingHud(false)
    }
    setResizingHud(true)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const mutate = async (id, operation) => {
    setBusyId(id)
    setError(null)
    try {
      await operation()
      await load()
    } catch (mutationError) {
      setError(mutationError?.message || 'No se pudo actualizar la anotación.')
    } finally {
      setBusyId(null)
    }
  }

  const deleteWithUndo = (item, operation) => mutate(`delete-${item.id}`, async () => {
    await operation()
    toast.success('Anotación eliminada', {
      description: resourceLabel(item),
      action: onRestoreComment ? {
        label: 'Deshacer',
        onClick: async () => {
          try {
            await onRestoreComment(item)
            await load()
            toast.success('Anotación restaurada')
          } catch (restoreError) {
            toast.error('No se pudo restaurar la anotación.', { description: restoreError?.message })
          }
        },
      } : undefined,
    })
  })

  const moveBoardItem = (item, nextStatus) => mutate(item.id, async () => {
    await onUpdateComment?.(item.id, { status: nextStatus })
    toast.success(`Movido a ${statusMeta(nextStatus).label}`)
  })

  const saveBlock = async () => {
    if (!blockEditor || !blockText.trim() || busyId) return
    await mutate('block-create', async () => {
      await blockEditor.onCreate?.({
        elementId: blockEditor.elementId,
        text: blockText.trim(),
        status: blockKind === 'comentario' ? 'comentario' : blockStatus,
        notion_url: blockKind === 'pendiente' ? blockNotionUrl.trim() || undefined : undefined,
      })
      setBlockText('')
      setBlockNotionUrl('')
      const where = resourceLabel({ resource_type: blockEditor.resourceType, resource_id: blockEditor.resourceId })
      toast.success(blockKind === 'comentario' ? `Comentario creado en ${where}` : `Pendiente creado en ${where}`, { description: blockKind === 'pendiente' ? statusMeta(blockStatus).label : undefined, action: { label: 'Ver en Seguimiento', onClick: () => { setBlockCompact(false); onCloseBlockEditor?.() } } })
    })
  }

  const updateBlockItem = (id, patch) => mutate(`block-${id}`, async () => {
    await blockEditor?.onUpdate?.(id, patch)
    if (patch.status) toast.success(`Estado actualizado: ${statusMeta(patch.status).label}`)
    else toast.success('Anotación actualizada')
  })
  const deleteBlockItem = (item) => {
    if (!window.confirm('¿Eliminar esta anotación? Podrás deshacerlo desde el aviso.')) return
    deleteWithUndo(item, () => blockEditor?.onDelete?.(item.id))
  }

  const renderTrackingRow = (item, { child = false, allowConvert = false } = {}) => {
    const meta = statusMeta(item.status)
    const StatusIcon = meta.icon
    const selected = item.id === activeId || item.id === detailId
    const expanded = detailId === item.id
    const showConvert = allowConvert && canModerate && item.status === 'comentario'
    let swipeStartX = null
    return (
      <article key={item.id} data-drawer-id={item.id} onTouchStart={(event) => { swipeStartX = event.touches[0]?.clientX ?? null }} onTouchEnd={(event) => { const endX = event.changedTouches[0]?.clientX; if (swipeStartX == null || endX == null || endX - swipeStartX < 70 || !canModerate || item.status === 'comentario') return; const index = TRACKING_STATUSES.indexOf(item.status); const next = TRACKING_STATUSES[Math.min(TRACKING_STATUSES.length - 1, index + 1)]; if (next && next !== item.status) moveBoardItem(item, next) }} className={`relative overflow-hidden rounded-xl border p-3 transition ${child ? "border-dashed" : ""} ${selected ? "border-brand-300 bg-brand-50 ring-2 ring-brand-200/50 dark:border-brand-700 dark:bg-brand-900/15" : "border-line bg-canvas/45 hover:border-brand-200 hover:bg-brand-50/30 dark:border-line-dark dark:bg-canvas-dark/25 dark:hover:border-brand-800"}`}>
        <div className="flex items-start gap-1.5">
          <button type="button" onClick={() => { if (item.element_id) onNavigate?.(item); else setDetailId((current) => (current === item.id ? null : item.id)) }} title={item.element_id ? `Ir a ${resourceLabel(item)}` : undefined} className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
            <div className="flex items-center gap-2">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${meta.activeClass}`}><StatusIcon className="h-3 w-3" aria-hidden="true" /></span>
              <span className="text-[11px] font-bold text-ink dark:text-ink-dark">{meta.label}</span>
              <span className="min-w-0 flex-1 truncate text-[10px] font-bold uppercase tracking-wide text-ink/40 dark:text-ink-dark/40">{resourceLabel(item)}{item.parent_id ? " · parte" : ""}</span>
              {!item.element_id && (expanded
                ? <Minimize2 className="h-3.5 w-3.5 shrink-0 text-brand-500 dark:text-brand-300" aria-hidden="true" />
                : <Maximize2 className="h-3.5 w-3.5 shrink-0 text-ink/35 dark:text-ink-dark/35" aria-hidden="true" />)}
            </div>
            <AnnotationMeta item={item} compact className="mt-1.5" />
            <p className={`mt-1.5 text-sm leading-snug text-ink/78 dark:text-ink-dark/78 ${expanded ? "whitespace-pre-wrap" : "line-clamp-2"}`}>{item.text}</p>
          </button>
          {item.element_id && (
            <button type="button" onClick={() => onQuickLocate?.(item)} className={`mt-0.5 flex w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 transition ${LOCATE_BTN}`} aria-label={`Localizar: ${resourceLabel(item)}`} title="Ir al problema en el contenido">
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
              <span className="text-[9px] font-bold leading-none">Localizar</span>
            </button>
          )}
        </div>
        {(item.notion_url || canModerate || showConvert) && (
          <div className="mt-2 flex items-center gap-2 border-t border-line/60 pt-1.5 dark:border-line-dark/60">
            {item.notion_url && <a href={item.notion_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600 hover:underline dark:text-violet-300"><ExternalLink className="h-3 w-3" />Referencia</a>}
            {canModerate && item.status !== "comentario" && <select aria-label="Cambiar estado" value={item.status} disabled={busyId === item.id} onChange={(event) => { const nextStatus = event.target.value; mutate(item.id, async () => { await onUpdateComment?.(item.id, { status: nextStatus }); toast.success(`Estado actualizado: ${statusMeta(nextStatus).label}`) }) }} className="ml-auto h-7 rounded-lg border border-line bg-surface px-1.5 text-[11px] font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark">{TRACKING_STATUSES.map((value) => <option key={value} value={value}>{statusMeta(value).label}</option>)}</select>}
            {showConvert && <label className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink/55 dark:text-ink-dark/55">Convertir a<select aria-label={`Convertir comentario ${item.id} en pendiente`} value="" disabled={busyId === item.id} onChange={(event) => { const nextStatus = event.target.value; if (nextStatus) moveBoardItem(item, nextStatus) }} className="h-7 rounded-lg border border-line bg-surface px-1.5 text-[11px] font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark"><option value="" disabled>Mover a…</option>{TRACKING_STATUSES.map((value) => <option key={value} value={value}>{statusMeta(value).label}</option>)}</select></label>}
            {canModerate && <button type="button" disabled={busyId === item.id} onClick={() => { if (window.confirm("¿Eliminar esta anotación? Podrás deshacerlo desde el aviso.")) deleteWithUndo(item, () => onDeleteComment?.(item.id)) }} className={`${item.status !== "comentario" && !showConvert ? "" : showConvert ? "" : "ml-auto"} rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-300 dark:hover:bg-red-950/30`} aria-label="Eliminar anotación"><Trash2 className="h-3.5 w-3.5" /></button>}
          </div>
        )}
      </article>
    )
  }


  return (
    <>
    <AnimatePresence initial={false}>
      {open && blockEditor && (
        <motion.section
          key="hud-open"
          data-block-conversation={editing && blockKind === 'comentario' ? 'true' : undefined}
          aria-label={editing ? 'Conversación del bloque' : 'Navegación rápida de anotaciones'}
          aria-keyshortcuts="ArrowLeft ArrowRight E Escape"
          onMouseEnter={() => setHudHovered(true)}
          onMouseLeave={() => setHudHovered(false)}
          onFocusCapture={() => setHudFocused(true)}
          onBlurCapture={() => setHudFocused(false)}
          initial={reduced ? undefined : { opacity: 0, x: 24, y: 8 }}
          animate={{ opacity: hudFaded ? 0.94 : 1, scale: 1, x: 0, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, x: 20, scale: 0.98 }}
          transition={reduced ? { duration: 0 } : { duration: 0.22, ease: EASE_OUT }}
          className="fixed bottom-24 right-2 z-40 flex max-h-[min(72vh,640px)] w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-2xl border border-line/60 bg-surface/90 shadow-popover backdrop-blur-xl dark:border-line-dark/60 dark:bg-surface-dark/90 sm:right-5"
          style={{ maxWidth: hudWidth }}
        >
          <div aria-hidden className="absolute inset-x-3 top-1.5 h-px bg-line/30 dark:bg-line-dark/30" />
          <div onPointerDown={startResizeHud} role="separator" aria-label="Redimensionar bloque localizado" aria-orientation="vertical" aria-valuemin={320} aria-valuemax={560} aria-valuenow={hudWidth} title="Arrastra para redimensionar" className={`absolute bottom-0 left-0 top-0 z-10 hidden w-2 touch-none cursor-col-resize select-none items-center justify-center transition-colors sm:flex ${resizingHud ? 'bg-brand-100 dark:bg-brand-900/25' : 'hover:bg-brand-50 dark:hover:bg-brand-900/15'}`}>
            <GripVertical className="h-4 w-4 text-ink/20 dark:text-ink-dark/20" />
          </div>
          <header className={`flex shrink-0 items-center gap-2 px-3 py-2.5 ${editing ? 'border-b border-line/60 dark:border-line-dark/60' : 'border-b border-line/40 dark:border-line-dark/40'}`}>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${editing ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/35 dark:text-blue-300' : compactMeta.activeClass}`}>{editing ? <MessageSquare className="h-4 w-4" /> : <CompactStatusIcon className="h-4 w-4" />}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-xs font-semibold leading-tight text-ink dark:text-ink-dark">{editing ? 'Conversación del bloque' : 'Bloque localizado'}</h2>
                {!editing && focusedBlockItem && <Badge variant={compactMeta.variant} className="shrink-0 px-1.5 py-0 text-[10px]"><CompactStatusIcon className="h-3 w-3" />{compactMeta.label}</Badge>}
              </div>
              {editing ? (
                <p className="truncate text-[11px] leading-tight text-ink/45 dark:text-ink-dark/45">{resourceLabel({ resource_type: blockEditor.resourceType, resource_id: blockEditor.resourceId })} · {blockThread.length} anotación{blockThread.length === 1 ? '' : 'es'}</p>
              ) : (
                <p className="truncate text-[11px] leading-tight text-ink/45 dark:text-ink-dark/45" title={blockEditor.snippet}>“{blockEditor.snippet}” · {resourceLabel({ resource_type: blockEditor.resourceType, resource_id: blockEditor.resourceId })}</p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button type="button" variant="ghost" size="icon" className={`${LOCATE_BTN} h-7 w-7`} onClick={() => blockEditor.onRelocate?.()} aria-label="Volver a localizar el bloque" title="Volver a localizar"><LocateFixed className="h-3.5 w-3.5" /></Button>
              {editing && <Button type="button" variant="ghost" size="icon" className={`${EXPAND_BTN} h-7 w-7`} onClick={() => setBlockCompact(true)} aria-label="Volver a navegación" title="Volver a navegación"><Minimize2 className="h-3.5 w-3.5" /></Button>}
              {!editing && <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => onCloseBlockEditor?.()} aria-label="Abrir centro de seguimiento" title="Abrir centro de seguimiento"><ListChecks className="h-3.5 w-3.5" /></Button>}
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => onOpenChange(false)} aria-label="Cerrar navegación" title="Cerrar"><X className="h-3.5 w-3.5" /></Button>
            </div>
          </header>

          {editing ? (
            <div className="uax-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
              {blockEditor.missing && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/25 dark:text-amber-200">El bloque ya no está en el contenido. Puedes revisar sus anotaciones.</p>}
              <div className="rounded-xl bg-canvas/40 px-3 py-2.5 dark:bg-canvas-dark/30">
                <p className="line-clamp-2 text-sm leading-snug text-ink/70 dark:text-ink-dark/70">“{blockEditor.snippet}”</p>
                <p className="mt-1 truncate text-xs font-medium text-ink/40 dark:text-ink-dark/40">{resourceLabel({ resource_type: blockEditor.resourceType, resource_id: blockEditor.resourceId })} · {blockThread.length} anotación{blockThread.length === 1 ? '' : 'es'}</p>
              </div>

              {blockKind === 'comentario' && <BlockConversation key={blockEditor.key} items={blockThread} editor={blockEditor} courseId={courseId} canWrite={canWrite} canModerate={canModerate} busy={Boolean(busyId)} onRefresh={load} onUpdate={async (id, patch) => { await blockEditor.onUpdate(id, patch); await load() }} onDelete={deleteBlockItem} />}
              {blockKind !== 'comentario' && <>
              <section className="min-w-0">
                <div className="flex items-center gap-2 px-1 pb-1.5"><h3 className="text-[11px] font-bold uppercase tracking-wide text-ink/60 dark:text-ink-dark/60">Historial</h3><span className="rounded-full bg-surface2 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60">{blockThread.length}</span></div>
                {blockThread.length === 0 ? <div className="rounded-xl border border-dashed border-line/60 px-3 py-7 text-center text-sm text-ink/40 dark:border-line-dark/60 dark:text-ink-dark/40">Sin anotaciones aún.</div> : <div className="space-y-3">{blockThreadSections.map((section) => {
                  const SectionIcon = section.icon
                  return <section key={section.value}><h4 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-ink/45 dark:text-ink-dark/45"><SectionIcon className="h-3 w-3" />{section.label}<span className="tabular-nums opacity-50">{section.items.length}</span></h4><div className="space-y-2">{section.items.map((item) => <BlockThreadItem key={item.id} item={item} canModerate={canModerate} busy={Boolean(busyId)} onUpdate={updateBlockItem} onDelete={deleteBlockItem} />)}</div></section>
                })}</div>}
              </section>

              </>}
              <section className="rounded-xl border border-line/60 bg-surface p-3 dark:border-line-dark/60 dark:bg-surface-dark">
                <h3 className="text-xs font-medium text-ink/60 dark:text-ink-dark/60">Tipo de anotación</h3>
                <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg bg-surface2 p-1 dark:bg-canvas-dark/60">
                  <button type="button" onClick={() => setBlockKind('comentario')} className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${blockKind === 'comentario' ? 'bg-blue-500 text-white shadow-sm' : 'text-ink/55 hover:text-ink dark:text-ink-dark/55'}`}>Comentario</button>
                  <button type="button" onClick={() => setBlockKind('pendiente')} className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${blockKind === 'pendiente' ? 'bg-brand-500 text-white shadow-sm' : 'text-ink/55 hover:text-ink dark:text-ink-dark/55'}`}>Pendiente</button>
                </div>
                {blockKind === 'pendiente' && <div className="mt-2 flex flex-wrap gap-1" aria-label="Estado inicial">{TRACKING_STATUSES.slice(0, 3).map((value) => {
                  const optionMeta = statusMeta(value)
                  const OptionIcon = optionMeta.icon
                  return <button key={value} type="button" onClick={() => setBlockStatus(value)} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${blockStatus === value ? optionMeta.activeClass : 'border border-line/60 bg-surface text-ink/60 dark:border-line-dark/60 dark:bg-surface-dark dark:text-ink-dark/60'}`}><OptionIcon className="h-3 w-3" />{optionMeta.label}</button>
                })}</div>}
                {blockKind !== 'comentario' && (canWrite ? <><Textarea autoFocus rows={3} className="mt-2 text-sm" value={blockText} onChange={(event) => setBlockText(event.target.value)} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') saveBlock() }} placeholder={blockKind === 'comentario' ? 'Observación clara…' : 'Qué falta y qué se necesita…'} />{blockKind === 'pendiente' && <Input className="mt-1.5 h-8 text-sm" type="url" value={blockNotionUrl} onChange={(event) => setBlockNotionUrl(event.target.value)} placeholder="Enlace (opcional)" />}<div className="mt-2 flex items-center gap-2"><span className="hidden text-[11px] text-ink/30 dark:text-ink-dark/30 sm:block">Ctrl+Enter</span><Button type="button" size="sm" className="ml-auto h-7 text-xs" disabled={Boolean(busyId) || !blockText.trim()} onClick={saveBlock}>{busyId === 'block-create' ? 'Guardando…' : blockKind === 'comentario' ? 'Publicar' : 'Crear'}</Button></div></> : <p className="mt-2 rounded-lg bg-surface2 px-2.5 py-2 text-xs text-ink/55 dark:bg-surface2-dark dark:text-ink-dark/55">Solo lectura con tu rol.</p>)}
                {error && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-2.5 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
              </section>
            </div>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* progreso fino — sin color extra, solo indica posición */}
              <div className="h-1 w-full shrink-0 bg-line/20 dark:bg-line-dark/20" aria-hidden>
                <div className="h-full bg-ink/15 transition-[width] duration-300 dark:bg-ink-dark/15" style={{ width: `${locatableItems.length ? ((Math.max(0, currentNavigationIndex) + 1) / locatableItems.length) * 100 : 0}%` }} />
              </div>
              {/* navegación + filtros — una sola fila, aire y jerarquía clara */}
              <div className="flex items-center gap-2 border-b border-line/30 px-2.5 py-2 dark:border-line-dark/30">
                <div className="flex shrink-0 items-center gap-1 rounded-full border border-line/60 bg-surface/60 p-0.5 dark:border-line-dark/60 dark:bg-surface-dark/60">
                  <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0" disabled={currentNavigationIndex <= 0} onClick={() => navigateRelative(-1)} aria-label="Ir a la anotación anterior" title="Anterior"><ChevronLeft className="h-3.5 w-3.5" /></Button>
                  <span className="min-w-10 text-center text-[11px] font-bold tabular-nums text-ink/60 dark:text-ink-dark/60">{navIndexLabel} de {locatableItems.length}</span>
                  <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0" disabled={!locatableItems.length || currentNavigationIndex === locatableItems.length - 1} onClick={() => navigateRelative(1)} aria-label="Ir a la anotación siguiente" title="Siguiente"><ChevronRight className="h-3.5 w-3.5" /></Button>
                </div>
                <div className="uax-scrollbar ml-auto flex min-w-0 gap-1 overflow-x-auto" aria-label="Filtrar navegación rápida por estado">
                  {STATUS_FILTERS.map((filter) => {
                    const FilterIcon = filter.icon
                    const count = filter.value ? counts[filter.value] || 0 : items.length
                    const isActive = status === filter.value
                    return (
                      <button
                        key={filter.value || 'all'}
                        type="button"
                        disabled={count === 0}
                        onClick={() => selectQuickFilter(filter.value)}
                        aria-pressed={isActive}
                        aria-label={`${filter.label}: ${count}`}
                        title={`${filter.label} · ${count}`}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] transition disabled:opacity-30 ${isActive ? filter.activeClass : `${filter.inactiveClass} border-transparent bg-transparent opacity-70 hover:opacity-100`}`}
                      >
                        <FilterIcon className="h-3.5 w-3.5" />
                      </button>
                    )
                  })}
                </div>
              </div>
              {/* bloque actual — texto completo, sin truncar, con etiqueta clara */}
              <div className="border-b border-line/20 bg-canvas/20 px-3 py-2.5 dark:bg-canvas-dark/10">
                <p className="text-xs font-semibold leading-snug text-ink/40 dark:text-ink-dark/40">
                  {focusedBlockItem ? <span>{resourceLabel(focusedBlockItem)} · {compactMeta.label}</span> : <span>{resourceLabel({ resource_type: blockEditor.resourceType, resource_id: blockEditor.resourceId })} · bloque</span>}
                  <span className="font-normal"> · {navIndexLabel} de {locatableItems.length}</span>
                </p>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink dark:text-ink-dark">{focusedBlockItem?.text || blockEditor.selectedText || 'Selecciona una anotación para verla aquí.'}</p>
                {focusedBlockItem && canModerate && focusedBlockItem.status !== 'comentario' && (
                  <div className="mt-2 flex flex-wrap gap-1" aria-label="Cambiar estado del bloque actual">
                    {TRACKING_STATUSES.map((value) => {
                      const optionMeta = statusMeta(value)
                      const OptionIcon = optionMeta.icon
                      const active = focusedBlockItem.status === value
                      return <button key={value} type="button" disabled={Boolean(busyId)} onClick={() => updateBlockItem(focusedBlockItem.id, { status: value })} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold transition disabled:opacity-50 ${active ? optionMeta.activeClass : 'bg-surface2 text-ink/55 hover:text-ink dark:bg-surface2-dark dark:text-ink-dark/55'}`}><OptionIcon className="h-3 w-3" />{optionMeta.label}</button>
                    })}
                  </div>
                )}
              </div>
              {/* lista — aire, secciones sutiles, filas legibles */}
              <div ref={miniRef} className="uax-scrollbar flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-2.5 py-3">
                {locatableItems.length === 0 && <p className="w-full py-10 text-center text-xs leading-relaxed text-ink/40 dark:text-ink-dark/40">Sin anotaciones con este filtro.<br /><span className="text-[11px]">Prueba “Todos” o cambia la búsqueda.</span></p>}
                {locatableSections.map((section) => {
                  const SectionIcon = section.icon
                  return (
                    <section key={section.value} ref={(node) => { miniSectionRefs.current[section.value] = node }} aria-labelledby={`mini-section-${section.value}`} className="scroll-mt-2">
                      <h3 id={`mini-section-${section.value}`} className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-[0.12em] text-ink/35 dark:text-ink-dark/35"><SectionIcon className="h-3 w-3" />{section.label}<span className="tabular-nums opacity-60">{section.items.length}</span></h3>
                      <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5">{section.items.map((item) => renderLocatableRow(item))}</div>
                    </section>
                  )
                })}
              </div>
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line/30 px-2.5 py-2 text-[10px] font-medium text-ink/30 dark:border-line-dark/30 dark:text-ink-dark/30">
                <span>← → navegar · <span className="font-bold">E</span> editar</span>
                <span className="rounded-full bg-surface2 px-2 py-0.5 text-[10px] font-bold tabular-nums text-ink/40 dark:bg-surface2-dark dark:text-ink-dark/40">{navIndexLabel} / {locatableItems.length}</span>
              </div>
            </div>
          )}
        </motion.section>
      )}
    </AnimatePresence>

    <AnimatePresence initial={false}>
      {open && !blockEditor && (
        <motion.section
          key="tracking-expanded"
          ref={panelRef}
          aria-label="Centro de seguimiento de la materia"
          initial={reduced ? undefined : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? undefined : { opacity: 0, y: 12, scale: 0.98 }}
          transition={reduced ? { duration: 0 } : { duration: 0.22, ease: EASE_OUT }}
          className="fixed inset-x-3 bottom-24 z-40 mx-auto flex max-h-[82vh] w-[min(96vw,1320px)] max-w-[1320px] flex-col overflow-hidden rounded-2xl border border-line/60 bg-surface/90 shadow-popover backdrop-blur-xl dark:border-line-dark/60 dark:bg-surface-dark/90 sm:inset-x-4"
        >
          <div aria-hidden className="absolute inset-x-3 top-1.5 h-px bg-line/30 dark:bg-line-dark/30" />
          <header className="flex shrink-0 items-center gap-2.5 border-b border-line/40 px-3 py-2.5 dark:border-line-dark/40 sm:px-4">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"><Kanban className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold leading-tight text-ink dark:text-ink-dark">Centro de seguimiento</h2>
              <p className="truncate text-xs leading-tight text-ink/45 dark:text-ink-dark/45">{activeCount} activos · {items.length} anotaciones{seriesCount > 0 ? ` · ${seriesCount} en serie` : ""}</p>
            </div>
            <div className="flex shrink-0 rounded-lg border border-line/60 bg-surface p-0.5 dark:border-line-dark/60 dark:bg-surface-dark" aria-label="Vista del seguimiento">
              <button type="button" onClick={() => setView('list')} aria-pressed={view === 'list'} className={`flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-bold transition ${view === 'list' ? 'bg-brand-500 text-white shadow-sm' : 'text-ink/40 hover:text-ink dark:text-ink-dark/40 dark:hover:text-ink-dark'}`}><List className="h-3 w-3" /><span className="hidden sm:inline">Lista</span></button>
              <button type="button" onClick={() => { setView('board'); setDrawerWidth((value) => Math.max(value, 720)) }} aria-pressed={view === 'board'} className={`flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-bold transition ${view === 'board' ? 'bg-brand-500 text-white shadow-sm' : 'text-ink/40 hover:text-ink dark:text-ink-dark/40 dark:hover:text-ink-dark'}`}><Columns3 className="h-3 w-3" /><span className="hidden sm:inline">Tablero</span></button>
            </div>
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => onOpenChange(false)} aria-label="Cerrar centro de seguimiento" title="Cerrar"><X className="h-3.5 w-3.5" /></Button>
          </header>

          <div className="shrink-0 border-b border-line/40 px-3 py-2.5 dark:border-line-dark/40 sm:px-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink/30 dark:text-ink-dark/30" />
              <Input id="tracking-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en el seguimiento…" className="h-8 pl-8 text-sm" />
            </div>
            {view === 'list' && (
              <div className="uax-scrollbar mt-2 flex gap-1 overflow-x-auto pb-0.5" aria-label="Filtrar por estado">
                {STATUS_FILTERS.map((filter) => {
                  const Icon = filter.icon
                  const count = filter.value ? counts[filter.value] || 0 : items.length
                  const isActive = status === filter.value
                  return (
                    <button
                      key={filter.value || "all"}
                      type="button"
                      disabled={Boolean(filter.value) && count === 0}
                      onClick={() => selectTrackingSection(filter.value)}
                      aria-pressed={isActive}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:opacity-30 ${isActive ? filter.activeClass : `${filter.inactiveClass} border-transparent opacity-75 hover:opacity-100`}`}
                      title={`${filter.label}: ${count}`}
                    >
                      <Icon className="h-3 w-3" /><span className="hidden sm:inline">{filter.label}</span><span className="tabular-nums opacity-70">{count}</span>
                    </button>
                  )
                })}
              </div>
            )}
            {view === 'board' && items.some((i) => i.status === 'comentario') && (
              <p className="mt-2 text-xs leading-snug text-ink/40 dark:text-ink-dark/40">{isConvertMode ? 'Modo convertir — arrastra un comentario a una columna o usa Convertir a…' : 'Kanban muestra solo pendientes — comentarios abajo'}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 px-3 py-1.5 sm:px-4">
            <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0" disabled={navIndex <= 0} onClick={() => navigateResults(-1)} aria-label="Resultado anterior" title="Anterior"><ChevronLeft className="h-3.5 w-3.5" /></Button>
            <span className="min-w-10 text-center text-xs font-bold tabular-nums text-ink/50 dark:text-ink-dark/50">{navLabel}</span>
            <Button type="button" variant="ghost" size="icon" className="h-6 w-6 shrink-0" disabled={!flatRoots.length || navIndex >= flatRoots.length - 1} onClick={() => navigateResults(1)} aria-label="Resultado siguiente" title="Siguiente"><ChevronRight className="h-3.5 w-3.5" /></Button>
            <p className="ml-2 hidden truncate text-xs text-ink/35 dark:text-ink-dark/35 sm:block">Clic para ir al bloque</p>
          </div>
          <div className="h-px w-full shrink-0 bg-line/20 dark:bg-line-dark/20" aria-hidden>
            <div className="h-full bg-brand-500/60 transition-[width] duration-300 dark:bg-brand-400/60" style={{ width: `${navPercent}%` }} />
          </div>

          {view === 'board' && (() => {
            const commentCount = visibleItems.filter((i) => i.status === 'comentario').length
            const totalComments = items.filter((i) => i.status === 'comentario').length
            if (totalComments === 0 && !isConvertMode) return null
            return (
              <div className="flex shrink-0 justify-center border-b border-line/40 bg-surface px-3 py-2 dark:border-line-dark/40 dark:bg-surface-dark">
                {isConvertMode ? (
                  <button
                    type="button"
                    onClick={exitConvertMode}
                    aria-pressed="true"
                    className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:opacity-90 dark:bg-ink-dark dark:text-ink"
                  >
                    <X className="h-4 w-4" />
                    Volver al tablero
                    {commentCount > 0 && <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-extrabold tabular-nums">{commentCount}</span>}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={enterConvertMode}
                    aria-pressed="false"
                    className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600"
                  >
                    <MessageSquare className="h-4 w-4" />
                    Ver comentarios
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-blue-600">{commentCount || totalComments}</span>
                    <ChevronRight className="h-3 w-3 opacity-80" />
                  </button>
                )}
              </div>
            )
          })()}

          <div ref={trackingListRef} className="uax-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 sm:px-4">
            {error && <div role="alert" className="mb-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}
            {loading && <p className="px-3 py-10 text-center text-sm text-ink/40 dark:text-ink-dark/40">Cargando seguimiento…</p>}
            {!loading && groupedItems.length === 0 && <div className="px-4 py-10 text-center"><p className="text-sm font-semibold text-ink/50 dark:text-ink-dark/50">No hay resultados</p><p className="mt-1 text-xs text-ink/35 dark:text-ink-dark/35">Cambia la búsqueda.</p></div>}
            {view === 'board' ? (
              <div className="space-y-3">
                <motion.div
                  initial={false}
                  animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: isConvertMode ? 0.97 : 1 }}
                  transition={reduced ? { duration: 0 } : { duration: 0.28, ease: EASE_OUT }}
                  style={{ transformOrigin: 'top center' }}
                >
                  <TrackingBoard
                    items={boardItems}
                    allItems={items}
                    canModerate={canModerate}
                    busyId={busyId}
                    highlightDrop={isConvertMode}
                    compact={isConvertMode}
                    onMove={moveBoardItem}
                    onOpen={(item) => item.element_id ? onQuickLocate?.(item) : setDetailId(item.id)}
                  />
                </motion.div>
                {(() => {
                  const commentItems = visibleItems.filter((item) => item.status === 'comentario')
                  if (commentItems.length === 0) {
                    if (!isConvertMode) return null
                    return (
                      <section aria-labelledby="tracking-comments" className="rounded-xl border border-dashed border-line/60 bg-canvas/20 p-4 text-center dark:border-line-dark/60 dark:bg-canvas-dark/20">
                        <h3 id="tracking-comments" className="text-xs font-bold text-ink/60 dark:text-ink-dark/60">Sin comentarios por convertir</h3>
                        <button type="button" onClick={exitConvertMode} className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-surface2 px-3 py-1.5 text-xs font-bold text-ink hover:opacity-90 dark:bg-surface2-dark dark:text-ink-dark"><X className="h-3.5 w-3.5" />Volver al tablero</button>
                      </section>
                    )
                  }
                  const CommentIcon = statusMeta('comentario').icon
                  const handleCommentDragStart = (event, item) => {
                    if (!canModerate) return
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', String(item.id))
                  }
                  return (
                    <motion.section
                      aria-labelledby="tracking-comments"
                      initial={reduced ? false : { opacity: 0, y: 20, scale: 0.99 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={reduced ? { duration: 0 } : { duration: 0.3, ease: EASE_OUT, delay: isConvertMode ? 0.08 : 0 }}
                      style={{ transformOrigin: 'top center' }}
                      className="scroll-mt-14 rounded-xl border border-line/60 bg-canvas/20 p-2.5 dark:border-line-dark/60 dark:bg-canvas-dark/20"
                    >
                      <h3 id="tracking-comments" className="mb-2 flex scroll-mt-14 items-center gap-1.5 text-xs font-bold text-ink/60 dark:text-ink-dark/60"><CommentIcon className="h-3.5 w-3.5 opacity-70" />Comentarios — arrastra a una columna para convertir en pendiente<span className="rounded-full bg-surface2 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60">{commentItems.length}</span></h3>
                      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                        {commentItems.map((item, index) => (
                          <div
                            key={item.id}
                            draggable={canModerate}
                            onDragStart={(event) => handleCommentDragStart(event, item)}
                            className={canModerate ? 'cursor-grab active:cursor-grabbing' : ''}
                          >
                            <motion.div
                              initial={reduced ? false : { opacity: 0, y: 12 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={reduced ? { duration: 0 } : { duration: 0.26, ease: EASE_OUT, delay: Math.min(index * 0.05, 0.25) }}
                            >
                              {renderTrackingRow(item, { child: childIds.has(item.id), allowConvert: true })}
                            </motion.div>
                          </div>
                        ))}
                      </div>
                    </motion.section>
                  )
                })()}
              </div>
            ) : (
              <div className="grid gap-4">
                {groupedSections.map((section) => {
                  const SectionIcon = section.icon
                  return (
                    <section key={section.value} ref={(node) => { sectionRefs.current[section.value] = node }} aria-labelledby={`tracking-section-${section.value}`} className="scroll-mt-3">
                      <div className="sticky top-0 z-[1] mb-1.5 flex items-center gap-1.5 rounded-lg bg-canvas/90 px-2 py-1.5 backdrop-blur-sm dark:bg-canvas-dark/90">
                        <span className={`flex h-5 w-5 items-center justify-center rounded-md ${section.activeClass}`}><SectionIcon className="h-3 w-3" /></span>
                        <h3 id={`tracking-section-${section.value}`} className="text-xs font-bold text-ink/70 dark:text-ink-dark/70">{section.label}</h3>
                        <span className="ml-auto text-xs font-bold tabular-nums text-ink/40 dark:text-ink-dark/40">{section.items.length}</span>
                      </div>
                      <div className="grid gap-2">{section.items.map((item) => renderTrackingRow(item, { child: childIds.has(item.id) }))}</div>
                    </section>
                  )
                })}
              </div>
            )}
          </div>

          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line/40 px-3 py-2 text-[11px] font-medium text-ink/35 dark:border-line-dark/40 dark:text-ink-dark/35 sm:px-4">
            <span>← → navegar · Esc cerrar</span>
            {canWrite && (showNote ? (
              <form onSubmit={async (event) => {
                event.preventDefault()
                if (!noteText.trim() || busyId) return
                await mutate("note", async () => { await onAddNote?.(noteText.trim()); setNoteText(""); setShowNote(false) })
              }} className="flex flex-1 items-center gap-2">
                <Input autoFocus value={noteText} onChange={(event) => setNoteText(event.target.value)} placeholder="Nota sobre la materia…" className="h-8 min-w-0 flex-1" />
                <Button type="submit" size="sm" disabled={!noteText.trim() || busyId === "note"}>{busyId === "note" ? "Guardando…" : "Guardar"}</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowNote(false)}>Cancelar</Button>
              </form>
            ) : (
              <button type="button" onClick={() => setShowNote(true)} className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-700 hover:text-brand-600 dark:text-brand-300"><Plus className="h-3.5 w-3.5" />Agregar nota general</button>
            ))}
          </footer>
        </motion.section>
      )}
    </AnimatePresence>
    </>
  )
}
