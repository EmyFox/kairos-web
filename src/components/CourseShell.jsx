import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronDown, ClipboardCheck, ClipboardList, FileText, FolderOpen, GripVertical, ListChecks, LoaderCircle, Maximize2, RefreshCw, Search, SearchX, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { createPortal } from 'react-dom'
import { canvasAll, canvasProxy, getCommentsSummary, getCourseImages, getCourseMeta, getProgramCatalog, getProgress, peekCanvasCache, prefetchCanvas, setCourseWorking } from '../api'
import { useApp, useListReturn } from '../App'
import { CourseContext } from '../courseContext'
import { TocChromeProvider } from '../tocChrome'
import { DEVICES, activeDeviceFor, initialDevice } from '../device'
import { cn } from '../lib/utils'
import TopBar from './TopBar'
import HeroBanner from './HeroBanner'
import AssignmentView from './AssignmentView'
import CanvasResourceView from './CanvasResourceView'
import DefaultHome from './DefaultHome'
import FilePreviewModal from './FilePreviewModal'
import FileView from './FileView'
import ModuleItemView from './ModuleItemView'
import ModuleView from './ModuleView'
import PageView from './PageView'
import FloatingActions from './FloatingActions'
import Button from './ui/button'
import CourseLoader from './ui/CourseLoader'
import { CurtainLink, TRANSITION_DONE_EVENT, useCurtain } from './ui/Curtain'
import SidebarProgressTracking from './SidebarProgressTracking'
import { useAuth } from '../auth'
import { EASE_OUT } from '../lib/motion'
import { buildResourceList, findResourceByPath } from '../lib/useResourceNav'
import { markCourseLoaded } from '../lib/sessionReady'
import { useAnimDisabled } from '../lib/motionPref'
import useHotkeys from '../lib/useHotkeys'
import { useChecklistSummary, useProductionSummary, useTeamSummary } from '../lib/courseSummary'
import { useRecentResources } from '../lib/recentResources'
import { formatRelativeTime } from '../lib/relativeTime'
import CommandPalette from './CommandPalette'
import ShortcutsHelp from './ShortcutsHelp'
import ReadingProgress from './ReadingProgress'
import CourseRouteNav from './CourseRouteNav'
import CanvasErrorState from './CanvasErrorState'
import CourseRailSummary from './CourseRailSummary'

// Vistas de trabajo de la materia: no son contenido Canvas, así que no aplican
// vista previa por dispositivo, progreso de lectura ni anotaciones por bloque.
const WORKSPACE_VIEWS = new Set(['equipo', 'checklist', 'produccion'])

// Si falla Canvas, solo se ofrece lectura de la producción de una materia
// confirmada por el catálogo local filtrado para esta cuenta.
function LocalProduction({ courseId, summary }) {
  const [subject, setSubject] = useState(null)
  useEffect(() => {
    let active = true
    getProgramCatalog().then(({ programs }) => {
      const match = programs.flatMap((program) => program.groups)
        .flatMap((group) => group.materias)
        .find((item) => item.canvas_id != null && String(item.canvas_id) === courseId)
      if (active) setSubject(match)
    }).catch(() => { if (active) setSubject(null) })
    return () => { active = false }
  }, [courseId])
  if (!subject) return null
  return (
    <CourseContext.Provider value={{ courseId, displayName: subject.nombre, summary }}>
      <section className="mx-auto mt-6 max-w-6xl">
        <p role="status" className="mb-4 text-sm font-semibold">Datos locales de producción · Solo lectura mientras Canvas no esté disponible.</p>
        <Suspense fallback={<WorkspaceFallback />}><CourseProductionView readOnly /></Suspense>
      </section>
    </CourseContext.Provider>
  )
}

const ConfigureProgressDialog = lazy(() => import('./ConfigureProgressDialog'))
const ChecklistView = lazy(() => import('./ChecklistView'))
const CourseProductionView = lazy(() => import('./CourseProductionView'))
const CourseTeamView = lazy(() => import('./CourseTeamView'))
const PendientesDrawer = lazy(() => import('./PendientesDrawer'))

function WorkspaceFallback() {
  return <div className="h-64 rounded-2xl border border-line bg-surface motion-safe:animate-pulse dark:border-line-dark dark:bg-surface-dark" aria-hidden="true" />
}

const GROUP_COLORS = {
  violet: {
    header: 'text-violet-600 dark:text-mauve',
    pill: 'bg-violet-100 text-violet-700 dark:bg-mauve/20 dark:text-mauve',
    icon: 'text-violet-500 dark:text-mauve',
    active:
      'bg-violet-100 font-semibold text-violet-700 hover:bg-violet-100 hover:text-violet-700 dark:bg-mauve/20 dark:text-mauve dark:hover:bg-mauve/20 dark:hover:text-mauve',
  },
  green: {
    header: 'text-emerald-600 dark:text-green',
    pill: 'bg-emerald-100 text-emerald-700 dark:bg-green/20 dark:text-green',
    icon: 'text-emerald-500 dark:text-green',
    active:
      'bg-emerald-100 font-semibold text-emerald-700 hover:bg-emerald-100 hover:text-emerald-700 dark:bg-green/20 dark:text-green dark:hover:bg-green/20 dark:hover:text-green',
  },
  amber: {
    header: 'text-amber-600 dark:text-yellow',
    pill: 'bg-amber-100 text-amber-700 dark:bg-yellow/20 dark:text-yellow',
    icon: 'text-amber-500 dark:text-yellow',
    active:
      'bg-amber-100 font-semibold text-amber-700 hover:bg-amber-100 hover:text-amber-700 dark:bg-yellow/20 dark:text-yellow dark:hover:bg-yellow/20 dark:hover:text-yellow',
  },
}

function initialSidebarWidth() {
  const saved = Number(window.localStorage.getItem('cv-sidebar-width'))
  return Number.isFinite(saved) && saved >= 220 && saved <= 520 ? saved : 288
}

function readNavGroups() {
  // v2: Módulos arranca colapsado; Páginas y Tareas heredan la preferencia previa.
  try {
    const saved = JSON.parse(window.localStorage.getItem(NAV_GROUPS_KEY) || 'null')
    if (saved && typeof saved === 'object') {
      return {
        modules: saved.modules === true,
        pages: saved.pages !== false,
        assignments: saved.assignments !== false,
      }
    }
    const legacy = JSON.parse(window.localStorage.getItem(LEGACY_NAV_GROUPS_KEY) || '{}')
    return {
      ...DEFAULT_NAV_GROUPS,
      pages: legacy.pages !== false,
      assignments: legacy.assignments !== false,
    }
  } catch {
    return { ...DEFAULT_NAV_GROUPS }
  }
}

const ACTIVE_TRACKING = new Set(['faltante', 'pendiente', 'en_trabajo', 'correccion'])
const URGENCY = ['faltante', 'pendiente', 'en_trabajo', 'correccion']
const DOT_COLOR = { faltante: 'bg-red-500', pendiente: 'bg-amber-500', en_trabajo: 'bg-blue-500', correccion: 'bg-orange-500' }
const SCROLL_POSITIONS = new Map()
const NAV_GROUPS_KEY = 'cv-nav-groups-v2'
const LEGACY_NAV_GROUPS_KEY = 'cv-nav-groups'
const DEFAULT_NAV_GROUPS = { modules: false, pages: true, assignments: true }

function plainPreview(value) {
  const html = value?.body || value?.description || value?.message || ''
  if (!html) return ''
  const doc = new DOMParser().parseFromString(String(html), 'text/html')
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 150)
}

function normalizeSearch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
}

function SidebarGroup({ icon: Icon, title, items, to, canvasPath, resourceKind, color = 'violet', badges, collapsed = false, onNavigate, onExpand, layout = 'list', open = true, onToggle, narrow = false, positionOf, featured = false }) {
  const c = GROUP_COLORS[color] || GROUP_COLORS.violet
  if (collapsed) {
    return (
      <div className="flex justify-center py-1">
        <button
          type="button"
          onClick={onExpand}
          title={`Expandir navegación: ${title} (${items.length})`}
          aria-label={`Expandir navegación: ${title}, ${items.length} elementos`}
          className={cn(
            'relative flex h-9 w-9 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400',
            featured
              ? 'bg-violet-600 text-white shadow-sm hover:bg-violet-700 dark:bg-violet-500 dark:hover:bg-violet-400'
              : cn('bg-surface2 hover:bg-brand-100 dark:bg-surface2-dark dark:hover:bg-brand-900/30', c.icon)
          )}
        >
          <Icon className="h-4 w-4" />
          {items.length > 0 && (
            <span className={cn(
              'absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-0.5 text-[8px] font-bold tabular-nums',
              featured ? 'bg-white text-violet-700 dark:bg-violet-950 dark:text-violet-200' : 'bg-brand-500 text-white'
            )}>
              {items.length}
            </span>
          )}
        </button>
      </div>
    )
  }

  const grid = layout === 'grid'
  const childCount = grid ? items.reduce((sum, item) => sum + (Array.isArray(item.items) ? item.items.length : 0), 0) : null
  const header = (
    <>
      <Icon className={cn('h-3.5 w-3.5 shrink-0', c.icon)} />
      <span className={c.header}>{title}</span>
      <span className={cn('rounded-full px-1.5 py-px text-[10px] tabular-nums', c.pill)}>{items.length}</span>
      {onToggle && <ChevronDown className={cn('ml-auto h-3.5 w-3.5 shrink-0 opacity-50 transition-transform duration-200', !open && '-rotate-90')} aria-hidden="true" />}
    </>
  )
  const featuredHeader = (
    <>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white shadow-sm dark:bg-violet-500">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.13em] text-violet-700 dark:text-violet-300">{title}</span>
          <span className={cn('rounded-full px-1.5 py-px text-[10px] font-bold tabular-nums', c.pill)}>{items.length}</span>
        </span>
        <span className="mt-0.5 block truncate text-[10px] font-semibold text-ink/45 dark:text-ink-dark/45">
          {items.length === 0
            ? 'Sin módulos publicados'
            : `${items.length} módulo${items.length === 1 ? '' : 's'}${childCount ? ` · ${childCount} recurso${childCount === 1 ? '' : 's'}` : ''}`}
        </span>
      </span>
      {onToggle && (
        <span className="flex shrink-0 items-center gap-1">
          {!narrow && <span className="text-[9px] font-bold uppercase tracking-wider text-violet-600/70 dark:text-violet-300/70">{open ? 'Ocultar' : 'Abrir'}</span>}
          <ChevronDown className={cn('h-4 w-4 text-violet-600/70 transition-transform duration-200 dark:text-violet-300/70', !open && '-rotate-90')} aria-hidden="true" />
        </span>
      )}
    </>
  )

  return (
    <section className="min-w-0">
      <h3 className={cn('sticky top-0 z-10 -mx-2.5 mb-1.5 bg-surface/95 backdrop-blur-sm dark:bg-surface-dark/95', featured ? 'px-2.5 py-1.5' : 'px-2.5 py-1')}>
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className={cn(
              'flex w-full items-center gap-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400',
              featured
                ? 'rounded-xl border border-violet-200/80 bg-gradient-to-r from-violet-50 to-transparent px-2.5 py-2 shadow-[0_2px_10px_rgba(109,40,217,0.06)] transition-colors hover:border-violet-300 hover:from-violet-100/80 dark:border-violet-500/20 dark:from-violet-500/15 dark:hover:border-violet-500/35'
                : 'rounded-lg text-[11px] font-bold uppercase tracking-wider'
            )}
          >
            {featured ? featuredHeader : header}
          </button>
        ) : (
          <div className={cn('flex w-full items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider', featured && 'rounded-xl border border-violet-200/60 bg-violet-50/60 px-2.5 py-2 dark:border-violet-500/20 dark:bg-violet-500/10')}>
            {featured ? featuredHeader : header}
          </div>
        )}
      </h3>
      {open && (
        <div>
          {items.length === 0 && (
            <div className="px-2.5 py-1 text-xs text-ink/40 dark:text-ink-dark/40">Sin ítems</div>
          )}
          {items.length > 0 && !grid && (
            <div className="space-y-0.5">
              {items.map((item) => {
                const key = item.page_id ?? item.id
                const label = item.name || item.title
                const badge = badges?.get(String(item.url ?? key))
                return (
                  <SidebarResourceLink key={key} item={item} label={label} destination={to(item)} fetchPath={canvasPath(item)} resourceKind={resourceKind} colorClasses={c} badge={badge} onNavigate={onNavigate} />
                )
              })}
            </div>
          )}
          {items.length > 0 && grid && (
            <div className={cn('grid gap-1.5 px-0.5', narrow ? 'grid-cols-1' : 'grid-cols-2')}>
              {items.map((item, index) => {
                const key = item.page_id ?? item.id
                const label = item.name || item.title
                const badge = badges?.get(String(item.url ?? key))
                const number = positionOf?.(item) ?? index + 1
                return (
                  <SidebarModuleCard key={key} number={number} narrow={narrow} label={label} destination={to(item)} fetchPath={canvasPath(item)} resourceKind={resourceKind} colorClasses={c} badge={badge} itemCount={Array.isArray(item.items) ? item.items.length : null} onNavigate={onNavigate} />
                )
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function SidebarModuleCard({ number, narrow, label, destination, fetchPath, resourceKind, colorClasses, badge, itemCount, onNavigate }) {
  const timerRef = useRef(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [preview, setPreview] = useState(() => plainPreview(peekCanvasCache(fetchPath)))
  const [previewPosition, setPreviewPosition] = useState({ top: 0, left: 0 })
  const loadPreview = () => {
    prefetchCanvas(fetchPath)?.then((value) => setPreview(plainPreview(value)))
  }
  const beginPreview = (event, immediate = false) => {
    const rect = event.currentTarget.getBoundingClientRect()
    setPreviewPosition({ top: Math.max(72, Math.min(window.innerHeight - 170, rect.top)), left: Math.min(window.innerWidth - 272, rect.right + 8) })
    window.clearTimeout(timerRef.current)
    if (immediate) loadPreview()
    timerRef.current = window.setTimeout(() => {
      setPreviewOpen(true)
      if (!immediate) loadPreview()
    }, 300)
  }
  const endPreview = () => { window.clearTimeout(timerRef.current); setPreviewOpen(false) }
  return (
    <div className="relative min-w-0" onMouseEnter={beginPreview} onMouseLeave={endPreview}>
      <NavLink
        to={destination}
        onClick={onNavigate}
        onFocus={(event) => beginPreview(event, true)}
        onBlur={endPreview}
        title={label}
        aria-label={`Módulo ${number}: ${label}${itemCount != null ? `, ${itemCount} recursos` : ''}${badge ? `, ${badge.count} pendientes` : ''}`}
        className={({ isActive }) => cn(
          'nav-active-rail group flex rounded-xl border text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400',
          narrow ? 'min-h-[2.5rem] flex-row items-center gap-2 p-2' : 'min-h-[4.25rem] flex-col p-2',
          isActive
            ? cn(colorClasses.active, 'border-violet-400 shadow-sm ring-1 ring-violet-300/50 dark:ring-violet-700/40')
            : 'border-line bg-canvas/50 hover:-translate-y-px hover:border-violet-300 hover:bg-violet-50/70 hover:shadow-sm dark:border-line-dark dark:bg-canvas-dark/30 dark:hover:border-violet-800 dark:hover:bg-violet-500/10',
        )}
      >
        {narrow ? (
          <>
            <span className="shrink-0 rounded-md bg-violet-100 px-1.5 py-0.5 text-[9px] font-extrabold tabular-nums text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">M{number}</span>
            <span className="nav-label min-w-0 flex-1 truncate text-[11px] font-bold text-ink/80 dark:text-ink-dark/80">{label}</span>
            {badge && <span className={`flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full px-1 text-[9px] font-extrabold text-white ${DOT_COLOR[badge.status] || 'bg-slate-500'}`} aria-hidden>{badge.count}</span>}
            {itemCount != null && <span className="shrink-0 text-[9px] font-semibold tabular-nums text-ink/40 dark:text-ink-dark/40" title={`${itemCount} recurso${itemCount === 1 ? '' : 's'}`}>{itemCount} rec.</span>}
          </>
        ) : (
          <>
            <span className="flex items-center gap-1">
              <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-[9px] font-extrabold tabular-nums text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">M{number}</span>
              {badge && <span className={`ml-auto flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-extrabold text-white ${DOT_COLOR[badge.status] || 'bg-slate-500'}`} aria-hidden>{badge.count}</span>}
            </span>
            <span className="nav-label mt-1.5 line-clamp-2 break-words text-[11px] font-bold leading-snug text-ink/80 dark:text-ink-dark/80">{label}</span>
            {itemCount != null && <span className="mt-auto pt-1 text-[9px] font-semibold tabular-nums text-ink/40 dark:text-ink-dark/40">{itemCount} recurso{itemCount === 1 ? '' : 's'}</span>}
          </>
        )}
      </NavLink>
      {previewOpen && createPortal(<div role="tooltip" className="pointer-events-none fixed z-[75] hidden w-64 rounded-xl border border-line bg-surface/98 p-3 shadow-popover backdrop-blur lg:block dark:border-line-dark dark:bg-surface-dark/98" style={previewPosition}><p className="text-sm font-bold text-ink dark:text-ink-dark">{label}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-ink/40 dark:text-ink-dark/40">{resourceKind}{badge ? ` · ${badge.count} activos` : ''}</p><p className="mt-2 line-clamp-3 text-xs leading-relaxed text-ink/55 dark:text-ink-dark/55">{preview || 'Vista previa disponible al abrir el recurso.'}</p></div>, document.body)}
    </div>
  )
}

function SidebarResourceLink({ label, destination, fetchPath, resourceKind, colorClasses, badge, onNavigate }) {
  const timerRef = useRef(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [preview, setPreview] = useState(() => plainPreview(peekCanvasCache(fetchPath)))
  const [previewPosition, setPreviewPosition] = useState({ top: 0, left: 0 })
  const loadPreview = () => {
    prefetchCanvas(fetchPath)?.then((value) => setPreview(plainPreview(value)))
  }
  const beginPreview = (event, immediate = false) => {
    const rect = event.currentTarget.getBoundingClientRect()
    setPreviewPosition({ top: Math.max(72, Math.min(window.innerHeight - 170, rect.top)), left: Math.min(window.innerWidth - 272, rect.right + 8) })
    window.clearTimeout(timerRef.current)
    if (immediate) loadPreview()
    timerRef.current = window.setTimeout(() => {
      setPreviewOpen(true)
      if (!immediate) loadPreview()
    }, 300)
  }
  const endPreview = () => { window.clearTimeout(timerRef.current); setPreviewOpen(false) }
  return (
    <div className="relative" onMouseEnter={beginPreview} onMouseLeave={endPreview}>
      <NavLink to={destination} onClick={onNavigate} onFocus={(event) => beginPreview(event, true)} onBlur={endPreview} className={({ isActive }) => cn('nav-active-rail uax-density-row group flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-ink/75 transition-colors duration-200 hover:bg-surface2 hover:text-ink dark:text-ink-dark/75 dark:hover:bg-surface2-dark dark:hover:text-ink-dark', isActive && colorClasses.active, !isActive && 'nav-link-underline')}>
        <span className="nav-label min-w-0 flex-1 truncate">{label}</span>
        {badge && <span className={`flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-extrabold text-white ${DOT_COLOR[badge.status] || 'bg-slate-500'}`} aria-label={`${badge.count} pendientes`}>{badge.count}</span>}
      </NavLink>
      {previewOpen && createPortal(<div role="tooltip" className="pointer-events-none fixed z-[75] hidden w-64 rounded-xl border border-line bg-surface/98 p-3 shadow-popover backdrop-blur lg:block dark:border-line-dark dark:bg-surface-dark/98" style={previewPosition}><p className="text-sm font-bold text-ink dark:text-ink-dark">{label}</p><p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-ink/40 dark:text-ink-dark/40">{resourceKind}{badge ? ` · ${badge.count} activos` : ''}</p><p className="mt-2 line-clamp-3 text-xs leading-relaxed text-ink/55 dark:text-ink-dark/55">{preview || 'Vista previa disponible al abrir el recurso.'}</p></div>, document.body)}
    </div>
  )
}

function CourseSidebarContents({ progress, onConfigure, canManage, summary, drawerOpen, onOpenDrawer, modules, pages, assignments, query, setQuery, badges, collapsed, courseId, onNavigate, narrow = false, mobile = false, onExpandSidebar, openGroups, onToggleGroup, onOpenGroup, checklistSummary, productionSummary, teamSummary, showManagement = true }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const navRef = useRef(null)
  const activeGroup = pathname.includes('/module/') ? 'modules' : pathname.includes('/page/') ? 'pages' : pathname.includes('/assignment/') ? 'assignments' : null

  useEffect(() => {
    if (activeGroup) onOpenGroup(activeGroup)
  }, [activeGroup, pathname, onOpenGroup])

  useEffect(() => {
    if (collapsed && query) setQuery('')
  }, [collapsed, query, setQuery])

  const normalizedQuery = normalizeSearch(query).trim()
  const searching = Boolean(normalizedQuery)
  const matches = (item) => !normalizedQuery || normalizeSearch(item.name || item.title).includes(normalizedQuery)
  const filteredModules = modules.filter(matches)
  const filteredPages = pages.filter(matches)
  const filteredAssignments = assignments.filter(matches)
  const visibleTotal = filteredModules.length + filteredPages.length + filteredAssignments.length
  const totalResources = modules.length + pages.length + assignments.length
  const modulePositions = useMemo(() => new Map(modules.map((item, index) => [item.id, Number(item.position) || index + 1])), [modules])
  const activeGroupOpen = activeGroup ? Boolean(openGroups[activeGroup]) : true

  useEffect(() => {
    if (collapsed) return undefined
    const frame = window.requestAnimationFrame(() => {
      const nav = navRef.current
      if (!nav) return
      if (normalizedQuery) {
        nav.scrollTop = 0
        return
      }
      const active = nav.querySelector('[aria-current="page"]')
      if (!active) return
      const navRect = nav.getBoundingClientRect()
      const activeRect = active.getBoundingClientRect()
      const stickyOffset = 34
      if (activeRect.top < navRect.top + stickyOffset) nav.scrollTop += activeRect.top - navRect.top - stickyOffset
      else if (activeRect.bottom > navRect.bottom - 8) nav.scrollTop += activeRect.bottom - navRect.bottom + 8
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pathname, activeGroupOpen, normalizedQuery, collapsed, mobile])

  const groupOpen = (key) => searching || openGroups[key]

  return <>
    {showManagement && !collapsed && (
      <SidebarProgressTracking
        progress={progress}
        summary={summary}
        production={productionSummary}
        canManage={canManage}
        onConfigure={onConfigure}
        onOpenProduction={() => {
          onNavigate?.()
          navigate(`/course/${courseId}/produccion`)
        }}
        onOpenDrawer={onOpenDrawer}
        drawerOpen={drawerOpen}
      />
    )}
    <div className={`uax-density-panel flex flex-col overflow-visible rounded-2xl border border-line bg-surface shadow-[0_8px_28px_rgba(53,35,17,0.055)] dark:border-line-dark dark:bg-surface-dark ${collapsed ? 'mt-0 p-1' : mobile ? 'mt-2.5' : 'mt-2.5 min-h-0 flex-1'}`}>
      {!collapsed && (
        <div className="border-b border-line px-3.5 py-2.5 dark:border-line-dark">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-ink dark:text-ink-dark">Contenido</h2>
            <span className="rounded-full bg-surface2 px-1.5 py-px text-[10px] font-bold tabular-nums text-ink/50 dark:bg-surface2-dark dark:text-ink-dark/55">{totalResources}</span>
          </div>
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink/35 dark:text-ink-dark/35" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar en la materia…"
              className="h-10 w-full rounded-lg border border-line bg-canvas/45 pl-8 pr-9 text-xs font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark sm:h-8"
              aria-label="Buscar recursos de la materia"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda de contenido"
                className="absolute right-1 top-1/2 flex h-8 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink/40 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-ink-dark/40 dark:hover:bg-surface2-dark dark:hover:text-ink-dark sm:h-6"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
      <nav
        ref={navRef}
        aria-label="Contenido de la materia"
        className={cn(
          'uax-scrollbar overscroll-contain',
          collapsed ? 'space-y-1 py-1' : 'space-y-5 px-2.5 py-4',
          !collapsed && !mobile && 'min-h-0 flex-1 overflow-y-auto',
        )}
      >
        {searching && visibleTotal === 0 ? (
          <div className="flex flex-col items-center justify-center px-2 py-10 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface2 text-ink/35 dark:bg-surface2-dark dark:text-ink-dark/35">
              <SearchX className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-bold text-ink dark:text-ink-dark">Sin coincidencias</p>
            <p className="mt-1 max-w-[15rem] text-xs leading-relaxed text-ink/50 dark:text-ink-dark/50">
              No hay módulos, páginas ni tareas para «{query.trim()}».
            </p>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setQuery('')}>
              Limpiar filtro
            </Button>
          </div>
        ) : (
          <>
            {(!searching || filteredModules.length > 0) && (
              <SidebarGroup
                icon={FolderOpen}
                title="Módulos"
                resourceKind="Módulo"
                items={filteredModules}
                color="violet"
                layout="grid"
                to={(item) => `module/${item.id}`}
                canvasPath={(item) => `courses/${courseId}/modules/${item.id}?include[]=items`}
                badges={badges.module}
                collapsed={collapsed}
                onNavigate={onNavigate}
                onExpand={onExpandSidebar}
                open={groupOpen('modules')}
                onToggle={searching ? undefined : () => onToggleGroup('modules')}
                narrow={narrow}
                featured
                positionOf={(item) => modulePositions.get(item.id) || 1}
              />
            )}
            {(!searching || filteredPages.length > 0) && (
              <SidebarGroup
                icon={FileText}
                title="Páginas"
                resourceKind="Página"
                items={filteredPages}
                color="green"
                to={(item) => `page/${encodeURIComponent(item.url)}`}
                canvasPath={(item) => `courses/${courseId}/pages/${encodeURIComponent(item.url)}`}
                badges={badges.page}
                collapsed={collapsed}
                onNavigate={onNavigate}
                onExpand={onExpandSidebar}
                open={groupOpen('pages')}
                onToggle={searching ? undefined : () => onToggleGroup('pages')}
              />
            )}
            {(!searching || filteredAssignments.length > 0) && (
              <SidebarGroup
                icon={ClipboardCheck}
                title="Tareas"
                resourceKind="Tarea"
                items={filteredAssignments}
                color="amber"
                to={(item) => `assignment/${item.id}`}
                canvasPath={(item) => `courses/${courseId}/assignments/${item.id}?include[]=rubric&include[]=rubric_settings`}
                badges={badges.assignment}
                collapsed={collapsed}
                onNavigate={onNavigate}
                onExpand={onExpandSidebar}
                open={groupOpen('assignments')}
                onToggle={searching ? undefined : () => onToggleGroup('assignments')}
              />
            )}
          </>
        )}
      </nav>
      {!collapsed && (
        <div className="border-t border-line px-3.5 py-2 text-[10px] font-semibold text-ink/40 dark:border-line-dark dark:text-ink-dark/45" aria-live="polite">
          {searching ? (
            `${visibleTotal} coincidencia${visibleTotal === 1 ? '' : 's'}`
          ) : (
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="inline-flex items-center gap-1"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-violet-500" />{modules.length} módulos</span>
              <span className="inline-flex items-center gap-1"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{pages.length} páginas</span>
              <span className="inline-flex items-center gap-1"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-500" />{assignments.length} tareas</span>
            </span>
          )}
        </div>
      )}
    </div>
  </>
}

export default function CourseShell() {
  const { courseId } = useParams()
  const { canvasBase, courseIndex, setCourseIndex } = useApp()
  const catalogPath = useListReturn('/integracion')
  const { can } = useAuth()
  const reduced = useReducedMotion()
  const location = useLocation()
  const navigate = useNavigate()
  const navigationSequenceRef = useRef(0)
  const splitRef = useRef(null)
  const contentColumnRef = useRef(null)
  const [course, setCourse] = useState(null)
  const [modules, setModules] = useState([])
  const [pages, setPages] = useState([])
  const [assignments, setAssignments] = useState([])
  const [meta, setMeta] = useState(null)
  const [cover, setCover] = useState(null)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [loading, setLoading] = useState(true)
  // Remate: al cargar, el contenido se monta y el muro termina su caída encima.
  const [finishing, setFinishing] = useState(false)
  const [fetchDone, setFetchDone] = useState(false)
  const [coverReady, setCoverReady] = useState(false)

  // Si se llegó con cortina global, ella manda: este shell solo avisa al terminar.
  const { active: curtainActive, release: curtainRelease } = useCurtain()
  const animOff = useAnimDisabled()
  const curtainRef = useRef({ active: false, release: () => {} })
  curtainRef.current = { active: curtainActive, release: curtainRelease }
  const [device, setDevice] = useState(initialDevice)
  const [summary, setSummary] = useState(null)
  const [progress, setProgress] = useState(null)
  const [progressOpen, setProgressOpen] = useState(false)
  // El Centro siempre arranca cerrado al abrir materia (sin recuerdo global).
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [trackingMounted, setTrackingMounted] = useState(false)
  const [activePendingId, setActivePendingId] = useState(null)
  const [mode, setMode] = useState(null) // 'anotar' | 'comentar' | null
  const [presetStatus, setPresetStatus] = useState('pendiente')
  const [drawerStatus, setDrawerStatus] = useState(() => window.localStorage.getItem('cv-drawer-status-filter') || '')
  const [blockEditor, setBlockEditor] = useState(null)
  const [pendingAnnotationTarget, setPendingAnnotationTarget] = useState(null)
  const [annotationOrders, setAnnotationOrders] = useState({})
  const [sidebarWidth, setSidebarWidth] = useState(initialSidebarWidth)
  const [resizingSidebar, setResizingSidebar] = useState(false)
  const [commentFocus, setCommentFocus] = useState(null)
  const [annotationRevision, setAnnotationRevision] = useState(0)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.localStorage.getItem('cv-sidebar-collapsed') === 'true')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [sidebarQuery, setSidebarQuery] = useState('')
  const [navGroupsOpen, setNavGroupsOpen] = useState(readNavGroups)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [filePreview, setFilePreview] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [workingBusy, setWorkingBusy] = useState(false)
  const [lastRefreshed, setLastRefreshed] = useState(() => window.localStorage.getItem(`cv-updated-${courseId}`))
  const [clock, setClock] = useState(() => Date.now())

  const checklistSummary = useChecklistSummary(courseId)
  const productionSummary = useProductionSummary(courseId)
  const teamSummary = useTeamSummary(courseId)

  useEffect(() => {
    setLastRefreshed(window.localStorage.getItem(`cv-updated-${courseId}`))
  }, [courseId])

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (drawerOpen) setTrackingMounted(true)
  }, [drawerOpen])

  const contentZoom = 100
  const edgeSwipeRef = useRef(null)

  const cancelAnnotationNavigation = useCallback(() => {
    setPendingAnnotationTarget(null)
  }, [])

  const completeAnnotationNavigation = useCallback((requestId) => {
    setPendingAnnotationTarget((current) => current?.requestId === requestId ? null : current)
  }, [])

  const failAnnotationNavigation = useCallback((requestId, message = 'No se encuentra ese elemento. Es posible que el contenido haya cambiado o ya no exista.') => {
    setPendingAnnotationTarget((current) => {
      if (current?.requestId !== requestId) return current
      window.setTimeout(() => {
        setBlockEditor(null)
        setDrawerOpen(true)
        toast.error(message, { duration: 6500 })
      }, 0)
      return null
    })
  }, [])

  const registerAnnotationOrder = useCallback((resourceType, resourceId, elementIds, orderGroup = 'content') => {
    if (!resourceType || resourceId == null || !elementIds?.length) return
    const key = `${resourceType}:${resourceId}`
    setAnnotationOrders((current) => {
      const previous = current[key] || []
      const isRubricId = (value) => String(value).startsWith('rubric-')
      const next = orderGroup === 'rubric'
        ? [...previous.filter((value) => !isRubricId(value)), ...elementIds]
        : [...elementIds, ...previous.filter(isRubricId)]
      if (previous.length === next.length && previous.every((value, index) => value === next[index])) return current
      return { ...current, [key]: next }
    })
  }, [])

  const openDrawer = useCallback((status = '') => {
    cancelAnnotationNavigation()
    setDrawerStatus(status)
    setBlockEditor(null)
    setDrawerOpen(true)
  }, [cancelAnnotationNavigation])

  const openBlockEditor = useCallback((editor) => {
    setDrawerStatus('')
    setMode(null)
    setBlockEditor(editor)
    setDrawerOpen(true)
  }, [])

  const closeTracking = useCallback(() => {
    cancelAnnotationNavigation()
    setDrawerOpen(false)
    setBlockEditor(null)
  }, [cancelAnnotationNavigation])

  useEffect(() => {
    window.localStorage.setItem('cv-device', device)
  }, [device])

  useEffect(() => {
    window.localStorage.setItem('cv-sidebar-width', String(Math.round(sidebarWidth)))
  }, [sidebarWidth])

  useEffect(() => { window.localStorage.setItem('cv-drawer-status-filter', drawerStatus) }, [drawerStatus])
  useEffect(() => { window.localStorage.setItem('cv-sidebar-collapsed', String(sidebarCollapsed)) }, [sidebarCollapsed])

  useEffect(() => {
    const path = location.pathname
    window.requestAnimationFrame(() => window.scrollTo({ top: SCROLL_POSITIONS.get(path) || 0, behavior: 'auto' }))
    return () => SCROLL_POSITIONS.set(path, window.scrollY)
  }, [location.pathname])

  // Deep-link desde la bandeja: enfoca y resalta el comentario, una sola vez.
  useEffect(() => {
    const focusId = location.state?.focusComment
    if (focusId == null) return
    setCommentFocus({ id: Number(focusId), ts: Date.now() })
    navigate(location.pathname, { replace: true })
  }, [location.state, location.pathname, navigate])

  const toggleNavGroup = useCallback((key) => {
    setNavGroupsOpen((current) => {
      const next = { ...current, [key]: !current[key] }
      try {
        // Solo las decisiones manuales se persisten; la autoapertura del grupo activo es efímera.
        window.localStorage.setItem(NAV_GROUPS_KEY, JSON.stringify(next))
      } catch {
        /* sin almacenamiento */
      }
      return next
    })
  }, [])

  const openNavGroup = useCallback((key) => {
    setNavGroupsOpen((current) => current[key] ? current : { ...current, [key]: true })
  }, [])

  const resizeSidebarFromPointer = useCallback((event) => {
    if (!resizingSidebar || !splitRef.current) return
    event.preventDefault()
    const rect = splitRef.current.getBoundingClientRect()
    const maximum = Math.max(220, Math.min(520, rect.width - 480))
    setSidebarWidth(Math.min(maximum, Math.max(220, event.clientX - rect.left)))
  }, [resizingSidebar])

  const resizeSidebarFromKeyboard = useCallback((event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return
    event.preventDefault()
    const rect = splitRef.current?.getBoundingClientRect()
    const maximum = Math.max(220, Math.min(520, (rect?.width || 1000) - 480))
    setSidebarWidth((current) => event.key === 'Home' ? 288 : Math.min(maximum, Math.max(220, current + (event.key === 'ArrowRight' ? 20 : -20))))
  }, [])

  const refreshProgress = useCallback(() => {
    getProgress(courseId)
      .then(setProgress)
      .catch(() => setProgress(null))
  }, [courseId])

  const refreshSummary = useCallback(() => {
    getCommentsSummary(courseId)
      .then(setSummary)
      .catch(() => setSummary(null))
    refreshProgress()
  }, [courseId, refreshProgress])

  const refreshResourceAnnotations = useCallback(() => {
    setAnnotationRevision((value) => value + 1)
    refreshSummary()
  }, [refreshSummary])

  useEffect(() => {
    refreshSummary()
  }, [refreshSummary])

  useEffect(() => {
    setPendingAnnotationTarget(null)
    setAnnotationOrders({})
    setSidebarQuery('')
    // Materia nueva = Centro cerrado y sin editor heredado.
    setDrawerOpen(false)
    setBlockEditor(null)
    setActivePendingId(null)
    try {
      window.localStorage.removeItem('cv-drawer-open')
    } catch {
      /* sin almacenamiento */
    }
  }, [courseId])

  useEffect(() => {
    if (!pendingAnnotationTarget) return undefined
    const requestId = pendingAnnotationTarget.requestId
    const timeout = window.setTimeout(() => {
      failAnnotationNavigation(requestId, 'No se pudo encontrar ese elemento en el contenido actual de la materia.')
    }, 20000)
    return () => window.clearTimeout(timeout)
  }, [failAnnotationNavigation, pendingAnnotationTarget])

  const handleSelectPending = useCallback(
    (c, presentation = {}) => {
      setActivePendingId(c.id)
      setBlockEditor(null)
      const rt = c.resource_type
      const rid = c.resource_id
      let targetPath = `/course/${courseId}`
      if (rt === 'page') targetPath = `/course/${courseId}/page/${encodeURIComponent(rid)}`
      else if (rt === 'assignment') targetPath = `/course/${courseId}/assignment/${rid}`
      else if (rt === 'module_item') targetPath = `/course/${courseId}/item/${rid}`
      else if (rt === 'module') targetPath = `/course/${courseId}/module/${rid}`

      const currentPath = location.pathname.replace(/\/+$/, '')
      const nextPath = targetPath.replace(/\/+$/, '')

      if (currentPath !== nextPath) navigate(targetPath)
      if (!c.element_id) {
        cancelAnnotationNavigation()
        if (rt === 'course') {
          setDrawerOpen(true)
          return
        }
        if (!presentation.locateOnly) setDrawerOpen(false)
        setCommentFocus({ id: c.id, ts: Date.now() })
        return
      }
      if (!presentation.locateOnly) setDrawerOpen(false)
      setPendingAnnotationTarget({
        requestId: ++navigationSequenceRef.current,
        commentId: c.id,
        resourceType: rt,
        resourceId: String(rid),
        elementId: String(c.element_id),
        label: c.text || 'Anotación seleccionada',
        presentation,
      })
    },
    [cancelAnnotationNavigation, courseId, location.pathname, navigate]
  )

  const handleDrawerExpand = useCallback(
    (c) => {
      handleSelectPending(c, { compact: false })
    },
    [handleSelectPending]
  )

  const handleDrawerQuickLocate = useCallback(
    (c) => {
      handleSelectPending(c, { compact: true })
    },
    [handleSelectPending]
  )

  const handleDrawerNavigate = useCallback(
    (c) => {
      handleSelectPending(c, { locateOnly: true })
    },
    [handleSelectPending]
  )

  const handleDrawerUpdate = useCallback(
    async (id, patch) => {
      const { updateComment } = await import('../api')
      await updateComment(id, patch)
      refreshResourceAnnotations()
    },
    [refreshResourceAnnotations]
  )

  const handleDrawerDelete = useCallback(
    async (id) => {
      const { removeComment } = await import('../api')
      await removeComment(id)
      refreshResourceAnnotations()
    },
    [refreshResourceAnnotations]
  )

  const handleRestoreComment = useCallback(async (item) => {
    const { addComment } = await import('../api')
    await addComment({
      resource_type: item.resource_type,
      resource_id: String(item.resource_id),
      course_id: item.course_id == null ? Number(courseId) : Number(item.course_id),
      element_id: item.element_id || undefined,
      text: item.text,
      status: item.status,
      notion_url: item.notion_url || undefined,
      anchor_x: item.anchor_x ?? undefined,
      anchor_y: item.anchor_y ?? undefined,
      anchor_kind: item.anchor_kind || 'block',
      parent_id: item.parent_id ?? undefined,
    })
    refreshResourceAnnotations()
  }, [courseId, refreshResourceAnnotations])

  const handleAddNote = useCallback(
    async (text) => {
      const { addComment } = await import('../api')
      await addComment({
        resource_type: 'course',
        resource_id: String(courseId),
        course_id: Number(courseId),
        text,
        status: 'comentario',
        anchor_kind: 'block',
      })
      refreshResourceAnnotations()
    },
    [courseId, refreshResourceAnnotations]
  )

  const fetchCourseData = useCallback(
    () =>
      Promise.all([
        canvasProxy(`courses/${courseId}`),
        canvasAll(`courses/${courseId}/modules?include[]=items`),
        canvasAll(`courses/${courseId}/pages?published=true`),
        canvasAll(`courses/${courseId}/assignments?include[]=rubric_settings`),
        getCourseMeta(),
        getCourseImages([courseId]),
      ]),
    [courseId]
  )

  const markRefreshed = useCallback(() => {
    const iso = new Date().toISOString()
    setLastRefreshed(iso)
    try {
      window.localStorage.setItem(`cv-updated-${courseId}`, iso)
    } catch {
      /* sin almacenamiento */
    }
  }, [courseId])

  const applyCourseData = useCallback(
    ([c, mods, pgs, asg, metas, covers]) => {
      setCourse(c)
      setModules(mods)
      setPages(pgs)
      setAssignments(asg)
      setMeta(metas.find((m) => String(m.course_id) === String(courseId)) || null)
      setCover(covers.covers[0] || null)
      markRefreshed()
      markCourseLoaded(courseId)
    },
    [courseId, markRefreshed]
  )

  useEffect(() => {
    let alive = true
    setLoading(true)
    setFinishing(false)
    setFetchDone(false)
    setCoverReady(false)
    setError(null)
    fetchCourseData()
      .then((data) => {
        if (!alive) return
        applyCourseData(data)
        if (alive) setFetchDone(true)
      })
      .catch((e) => {
        if (alive) {
          setError(e)
          setLoading(false)
          curtainRef.current.release()
        }
      })
    return () => {
      alive = false
    }
  }, [courseId, fetchCourseData, applyCourseData, reloadKey])

  // Actualización discreta: recarga módulos/páginas/tareas sin cortina
  // ni animación de carga (para cuando Canvas se actualiza).
  const handleRefresh = useCallback(async () => {
    if (refreshing) return
    setRefreshing(true)
    try {
      applyCourseData(await fetchCourseData())
      refreshSummary()
    } catch (e) {
      toast.error('No se pudo actualizar el contenido.', {
        description: String(e.message || e),
      })
    } finally {
      setRefreshing(false)
    }
  }, [refreshing, fetchCourseData, applyCourseData, refreshSummary])

  // Marca de trabajo también desde dentro de la materia.
  const toggleWorking = useCallback(async () => {
    if (workingBusy || !can('course.meta.edit')) return
    const next = !meta?.working
    setWorkingBusy(true)
    try {
      const saved = await setCourseWorking(courseId, next)
      setMeta((current) => ({
        ...(current || {}),
        ...(saved || {}),
        working: saved?.working ?? (next ? 1 : 0),
      }))
      toast.success(next ? 'Materia marcada como trabajando.' : 'Materia marcada como pendiente.')
    } catch (error) {
      toast.error('No se pudo actualizar la marca de trabajo.', { description: String(error?.message || error) })
    } finally {
      setWorkingBusy(false)
    }
  }, [can, courseId, meta?.working, workingBusy])

  // Compuerta: el remate arranca solo con datos listos Y muro construido
  // (o movimiento reducido, o red de seguridad de 8s). Rápida pero completa.
  // Con cortina global activa, ella cubre la pantalla: solo se le avisa.
  useEffect(() => {
    if (!fetchDone || !loading) return undefined
    if (curtainRef.current.active) {
      curtainRef.current.release()
      setLoading(false)
      return undefined
    }
    if (coverReady || reduced || animOff) {
      setLoading(false)
      setFinishing(true)
      return undefined
    }
    const safety = window.setTimeout(() => {
      setLoading(false)
      setFinishing(true)
    }, 8000)
    return () => window.clearTimeout(safety)
  }, [animOff, coverReady, fetchDone, loading, reduced])

  useEffect(() => {
    if (!finishing) return undefined
    const timer = window.setTimeout(() => {
      setFinishing(false)
      try {
        window.dispatchEvent(new Event(TRANSITION_DONE_EVENT))
      } catch {
        /* sin DOM */
      }
    }, reduced ? 350 : 2100)
    return () => window.clearTimeout(timer)
  }, [courseId, finishing, reduced])

  const resources = useMemo(() => buildResourceList(courseId, modules, pages, assignments), [assignments, courseId, modules, pages])
  const currentResourceIndex = useMemo(() => resources.findIndex((item) => item.to.replace(/\/+$/, '') === location.pathname.replace(/\/+$/, '')), [location.pathname, resources])
  const previousResource = currentResourceIndex > 0 ? resources[currentResourceIndex - 1] : null
  const nextResource = currentResourceIndex >= 0 && currentResourceIndex < resources.length - 1 ? resources[currentResourceIndex + 1] : null
  const recentResource = useMemo(() => findResourceByPath(courseId, location.pathname, modules, pages, assignments), [assignments, courseId, location.pathname, modules, pages])
  const recentResources = useRecentResources(courseId, recentResource)
  const railSummary = useMemo(() => ({
    courseId,
    progress,
    summary,
    checklist: checklistSummary,
    production: productionSummary,
    team: teamSummary,
    recents: recentResources,
    currentPath: location.pathname,
    onConfigure: () => setProgressOpen(true),
    onOpenDrawer: () => { if (!drawerOpen) openDrawer() },
    loading: !summary && !teamSummary && !checklistSummary && !progress,
  }), [checklistSummary, courseId, drawerOpen, location.pathname, openDrawer, productionSummary, progress, recentResources, summary, teamSummary])

  const resourceBadges = useMemo(() => {
    const maps = { module: new Map(), page: new Map(), assignment: new Map() }
    for (const item of summary?.items || []) {
      if (item.parent_id || !ACTIVE_TRACKING.has(item.status) || !maps[item.resource_type]) continue
      const key = String(item.resource_id)
      const current = maps[item.resource_type].get(key) || { count: 0, status: item.status }
      current.count += 1
      if (URGENCY.indexOf(item.status) < URGENCY.indexOf(current.status)) current.status = item.status
      maps[item.resource_type].set(key, current)
    }
    return maps
  }, [summary])

  useEffect(() => {
    for (const resource of [previousResource, nextResource]) {
      prefetchCanvas(resource?.canvasPath)
      prefetchCanvas(resource?.contentPath)
    }
  }, [nextResource, previousResource])

  useEffect(() => {
    if (!course) return
    setCourseIndex((current) => {
      const next = { ...course, displayName: meta?.display_name || course.name }
      const index = current.findIndex((item) => String(item.id) === String(course.id))
      if (index < 0) return [...current, next]
      const copy = [...current]
      copy[index] = next
      return copy
    })
  }, [course, meta?.display_name, setCourseIndex])

  const hotkeyHandlers = useMemo(() => ({
    commandPalette: () => setPaletteOpen(true),
    toggleSidebar: () => setSidebarCollapsed((value) => !value),
    toggleTracking: () => { if (drawerOpen) closeTracking(); else openDrawer(drawerStatus) },
    quickPending: () => {
      closeTracking()
      setMode('anotar')
      setPresetStatus('pendiente')
      toast.info('Selecciona el bloque donde quieres crear el pendiente.')
    },
    previous: !drawerOpen && !paletteOpen && previousResource ? () => navigate(previousResource.to) : null,
    next: !drawerOpen && !paletteOpen && nextResource ? () => navigate(nextResource.to) : null,
    escape: () => {
      if (paletteOpen) setPaletteOpen(false)
      else if (mobileNavOpen) setMobileNavOpen(false)
      else if (drawerOpen) closeTracking()
      else if (mode) setMode(null)
    },
  }), [closeTracking, drawerOpen, drawerStatus, mobileNavOpen, mode, navigate, nextResource, openDrawer, paletteOpen, previousResource])
  useHotkeys(hotkeyHandlers)

  const progressResources = useMemo(() => {
    const list = []
    for (const p of pages || []) {
      list.push({ resource_type: 'page', resource_id: p.url, kind: 'page', label: p.title || p.url })
    }
    for (const a of assignments || []) {
      list.push({ resource_type: 'assignment', resource_id: String(a.id), kind: 'assignment', label: a.name || String(a.id) })
    }
    return list
  }, [pages, assignments])

  if (loading) {
    return (
      <div className="min-h-screen">
        <TopBar wide />
        <main id="main-content" className="w-full px-4 py-6 sm:px-6">
          {!curtainActive && <CourseLoader message="Preparando la materia…" courseId={courseId} onCoverReady={() => setCoverReady(true)} />}
        </main>
      </div>
    )
  }

  if (error || !course) {
    return (
      <div className="min-h-screen">
        <TopBar wide />
        <main id="main-content" className="w-full px-4 py-16 sm:px-6">
          <Link to={catalogPath} className="mb-4 inline-flex items-center gap-2 text-sm font-bold"><ArrowLeft className="h-4 w-4" />Integración web</Link>
          <CanvasErrorState
            error={error}
            onRetry={() => setReloadKey((value) => value + 1)}
            canvasUrl={canvasBase ? `${canvasBase.replace(/\/$/, '')}/courses/${courseId}` : null}
            className="max-w-2xl"
          />
          {location.pathname === `/course/${courseId}/produccion` && <LocalProduction key={courseId} courseId={courseId} summary={summary} />}
        </main>
      </div>
    )
  }

  const displayName = meta?.display_name || course.name
  const activeDevice = activeDeviceFor(device)
  const routeSegments = location.pathname.split('/').filter(Boolean)
  const routeView = routeSegments[2] || 'portada'
  const isWorkspaceView = WORKSPACE_VIEWS.has(routeView)
  const canvasUrl = course.html_url || (canvasBase ? `${canvasBase.replace(/\/$/, '')}/courses/${courseId}` : null)
  const heroBanner = (
    <HeroBanner course={course} displayName={displayName} category={meta?.category} notionUrl={meta?.notion_url} h5pUrl={meta?.h5p_url} coverUrl={cover?.url} coverPreset={meta?.cover_preset} canvasUrl={canvasUrl} working={!!meta?.working} canManageWorking={can('course.meta.edit')} onToggleWorking={toggleWorking} workingBusy={workingBusy} titleAs={routeView === 'portada' ? 'h1' : 'p'} />
  )
  const workspaceNav = (
    <nav aria-label="Vistas de trabajo de la materia" className="mb-3 flex flex-wrap items-center gap-1.5 print:hidden">
      {[
        { key: 'produccion', label: 'Producción', icon: ListChecks },
        { key: 'checklist', label: 'Checklist', icon: ClipboardList },
        { key: 'equipo', label: 'Equipo', icon: Users },
      ].map((item) => {
        const Icon = item.icon
        return (
          <NavLink
            key={item.key}
            to={`/course/${courseId}/${item.key}`}
            className={({ isActive }) => cn(
              'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400',
              isActive
                ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                : 'border-line bg-surface text-ink/55 hover:border-brand-200 hover:bg-surface2 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/55 dark:hover:border-brand-800 dark:hover:bg-surface2-dark dark:hover:text-ink-dark'
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {item.label}
          </NavLink>
        )
      })}
    </nav>
  )

  return (
    <TocChromeProvider key={courseId} courseId={courseId} rail={routeView === 'portada' ? railSummary : null}>
    <CourseContext.Provider value={{ course, courseId, modules, pages, assignments, device, mode, setMode, presetStatus, setPresetStatus, onAnnotationCreated: refreshResourceAnnotations, openBlockEditor, closeBlockEditor: () => setBlockEditor(null), openFilePreview: setFilePreview, pendingAnnotationTarget, completeAnnotationNavigation, failAnnotationNavigation, cancelAnnotationNavigation, annotationOrders, registerAnnotationOrder, commentFocus, setCommentFocus, summary, displayName, contentZoom, annotationRevision }}>
      <div className="min-h-screen" onTouchStart={(event) => { const touch = event.touches[0]; edgeSwipeRef.current = touch?.clientX < 28 ? { x: touch.clientX, y: touch.clientY } : null }} onTouchEnd={(event) => { const start = edgeSwipeRef.current; const touch = event.changedTouches[0]; edgeSwipeRef.current = null; if (start && touch && touch.clientX - start.x > 72 && Math.abs(touch.clientY - start.y) < 80) setMobileNavOpen(true) }}>
        <TopBar wide onOpenSearch={() => setPaletteOpen(true)} onToggleNavigation={() => setMobileNavOpen(true)} onToggleSidebar={() => setSidebarCollapsed((value) => !value)} sidebarCollapsed={sidebarCollapsed} />
        <AnimatePresence>
          {finishing && !animOff && <CourseLoader key="course-finish" phase="drop" startAt={0.48} message="Materia lista" />}
        </AnimatePresence>
        <AnimatePresence>
          {mobileNavOpen && (
            <>
              <motion.button
                type="button"
                aria-label="Cerrar navegación"
                className="fixed inset-0 top-16 z-50 bg-ink/25 backdrop-blur-sm lg:hidden dark:bg-black/45"
                initial={reduced ? undefined : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduced ? undefined : { opacity: 0 }}
                onClick={() => setMobileNavOpen(false)}
              />
              <motion.aside
                aria-label="Navegación móvil"
                className="fixed bottom-0 left-0 top-16 z-[60] flex w-[min(88vw,360px)] flex-col overflow-y-auto bg-canvas p-3 shadow-popover lg:hidden dark:bg-canvas-dark print:hidden"
                initial={reduced ? undefined : { x: '-100%' }}
                animate={{ x: 0 }}
                exit={reduced ? undefined : { x: '-100%' }}
                transition={{ duration: reduced ? 0 : 0.24, ease: EASE_OUT }}
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink dark:text-ink-dark">Materia</p>
                    <p className="mt-0.5 text-[11px] font-semibold text-ink/45 dark:text-ink-dark/45">Navegación y gestión</p>
                  </div>
                  <button type="button" onClick={() => setMobileNavOpen(false)} className="rounded-lg p-2 text-ink/50 hover:bg-surface2 dark:text-ink-dark/50 dark:hover:bg-surface2-dark" aria-label="Cerrar navegación">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <CourseSidebarContents
                  progress={progress}
                  onConfigure={() => { setMobileNavOpen(false); setProgressOpen(true) }}
                  canManage={can('course.progress.manage')}
                  summary={summary}
                  drawerOpen={drawerOpen}
                  onOpenDrawer={(status) => { setMobileNavOpen(false); openDrawer(status) }}
                  modules={modules}
                  pages={pages}
                  assignments={assignments}
                  query={sidebarQuery}
                  setQuery={setSidebarQuery}
                  badges={resourceBadges}
                  collapsed={false}
                  courseId={courseId}
                  onNavigate={() => setMobileNavOpen(false)}
                  openGroups={navGroupsOpen}
                  onToggleGroup={toggleNavGroup}
                  onOpenGroup={openNavGroup}
                  checklistSummary={checklistSummary}
                  productionSummary={productionSummary}
                  teamSummary={teamSummary}
                  showManagement={routeView !== 'portada'}
                  mobile
                />
              </motion.aside>
            </>
          )}
        </AnimatePresence>
        <main id="main-content" className="w-full px-4 pb-32 pt-6 sm:px-6 print:p-0">
          <CurtainLink
            to={catalogPath}
            autoReleaseMs={900}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink/60 transition-colors hover:text-brand-600 dark:text-ink-dark/60 dark:hover:text-brand-400 print:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
            Integración web
          </CurtainLink>

          {/* Móvil/tablet: banner completo arriba de los paneles */}
          <div className="mt-3 lg:hidden print:hidden">{heroBanner}</div>
          {progressOpen && (
            <Suspense fallback={null}>
              <ConfigureProgressDialog
                open={progressOpen}
                onOpenChange={setProgressOpen}
                courseId={courseId}
                resources={progressResources}
                progress={progress}
                summary={summary}
                onSaved={refreshSummary}
              />
            </Suspense>
          )}

          <div ref={splitRef} style={{ '--sidebar-width': `${sidebarCollapsed ? 52 : sidebarWidth}px` }} className="mt-3 flex flex-col gap-6 lg:flex-row lg:gap-1">
            <motion.aside
              initial={reduced ? undefined : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={reduced ? { duration: 0 } : { duration: 0.3, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="hidden w-full shrink-0 flex-col lg:sticky lg:top-20 lg:flex lg:h-[calc(100vh-9rem)] lg:w-[var(--sidebar-width)] lg:self-start print:hidden"
            >
              <CourseSidebarContents
                progress={progress}
                onConfigure={() => setProgressOpen(true)}
                canManage={can('course.progress.manage')}
                summary={summary}
                drawerOpen={drawerOpen}
                onOpenDrawer={(status) => { if (!status && drawerOpen) closeTracking(); else openDrawer(status) }}
                modules={modules}
                pages={pages}
                assignments={assignments}
                query={sidebarQuery}
                setQuery={setSidebarQuery}
                badges={resourceBadges}
                collapsed={sidebarCollapsed}
                courseId={courseId}
                narrow={sidebarWidth < 280}
                onExpandSidebar={() => setSidebarCollapsed(false)}
                openGroups={navGroupsOpen}
                onToggleGroup={toggleNavGroup}
                onOpenGroup={openNavGroup}
                checklistSummary={checklistSummary}
                productionSummary={productionSummary}
                teamSummary={teamSummary}
                showManagement={routeView !== 'portada'}
              />
            </motion.aside>

            <div
              role="separator"
              aria-label="Redimensionar Navegación y Vista previa"
              aria-orientation="vertical"
              aria-valuemin={220}
              aria-valuemax={520}
              aria-valuenow={Math.round(sidebarWidth)}
              tabIndex={0}
              onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setResizingSidebar(true) }}
              onPointerMove={resizeSidebarFromPointer}
              onPointerUp={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); setResizingSidebar(false) }}
              onPointerCancel={() => setResizingSidebar(false)}
              onLostPointerCapture={() => setResizingSidebar(false)}
              onDoubleClick={() => setSidebarCollapsed((value) => !value)}
              onKeyDown={resizeSidebarFromKeyboard}
              title="Arrastra para redimensionar · doble clic para modo lectura"
              className={`group hidden w-5 shrink-0 touch-none select-none items-center justify-center rounded-full outline-none lg:flex ${resizingSidebar ? 'cursor-col-resize bg-brand-100 dark:bg-brand-900/25' : 'cursor-col-resize hover:bg-brand-50 focus-visible:bg-brand-100 dark:hover:bg-brand-900/15 dark:focus-visible:bg-brand-900/25'}`}
            >
              <span className={`flex h-16 w-2 items-center justify-center rounded-full transition-colors ${resizingSidebar ? 'bg-brand-500 text-white' : 'bg-line text-ink/35 group-hover:bg-brand-300 group-focus-visible:bg-brand-400 dark:bg-line-dark dark:text-ink-dark/35'}`}><GripVertical className="h-4 w-4 shrink-0" /></span>
            </div>

<div ref={contentColumnRef} className="course-preview-column min-w-0 flex-1">
  {/* Escritorio: el banner vive dentro de la columna de vista previa, a la altura del inicio de la barra lateral */}
  <div className="mb-4 hidden lg:block print:hidden">{heroBanner}</div>
  {routeView !== 'portada' && <div className="print:hidden"><CourseRouteNav mode="breadcrumbs" /></div>}
  {routeView === 'portada' && (
    <div className="mb-4 xl:hidden print:hidden">
      <CourseRailSummary {...railSummary} />
    </div>
  )}
  {workspaceNav}
  {!isWorkspaceView && (
  <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
    <span className="text-[11px] font-bold uppercase tracking-wider text-ink/45 dark:text-ink-dark/45">
      Vista previa
    </span>
    <div className="flex rounded-lg border border-line bg-surface p-0.5 dark:border-line-dark dark:bg-surface-dark">
      {DEVICES.map((d) => {
        const isActive = device === d.id
        return (
          <button
            key={d.id}
            onClick={() => setDevice(d.id)}
            aria-pressed={isActive}
            className={cn(
              'relative flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
              isActive ? 'text-white' : 'text-ink/60 hover:text-ink dark:text-ink-dark/60 dark:hover:text-ink-dark'
            )}
          >
            {isActive && (
              <motion.span
                layoutId="device-preview-pill"
                aria-hidden="true"
                className="absolute inset-0 rounded-md bg-brand-500 shadow-sm"
                transition={reduced ? { duration: 0 } : { duration: 0.22, ease: EASE_OUT }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              <d.icon className="h-3.5 w-3.5" />
              {d.label}
            </span>
          </button>
        )
      })}
    </div>
    {device !== 'desktop' && (
      <span className="text-xs text-ink/40 dark:text-ink-dark/40">
        {activeDevice.width === 'max-w-[768px]' ? '768px' : '390px'} · vista previa del contenido
      </span>
    )}
    <button type="button" onClick={handleRefresh} disabled={refreshing} title="Actualizar contenido de la materia" aria-label="Actualizar contenido de la materia" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink/55 transition-colors hover:bg-surface2 hover:text-ink disabled:opacity-60 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/55 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"><RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin motion-reduce:animate-none' : ''}`} /></button>
    {lastRefreshed && (
      <span className="text-[11px] font-semibold text-ink/40 dark:text-ink-dark/40" title={`Actualizado: ${new Date(lastRefreshed).toLocaleString('es-MX')}`}>
        Actualizado {formatRelativeTime(lastRefreshed, clock)}
      </span>
    )}
    <button type="button" onClick={() => setSidebarCollapsed((value) => !value)} className="hidden h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-bold text-ink/55 hover:bg-surface2 hover:text-ink lg:flex dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/55 dark:hover:bg-surface2-dark" aria-pressed={sidebarCollapsed}><Maximize2 className="h-3.5 w-3.5" />{sidebarCollapsed ? 'Restaurar' : 'Expandir'}</button>
  </div>
  )}

  {!isWorkspaceView && <div className="print:hidden"><ReadingProgress targetRef={contentColumnRef} resetKey={location.pathname} /></div>}

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={location.pathname} initial={reduced ? undefined : { opacity: 0, y: 6 }} animate={reduced ? { opacity: 1, y: 0 } : { opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT } }} exit={reduced ? undefined : { opacity: 0, transition: { duration: 0.12 } }} className="w-full">
                    <Routes location={location}>
                      <Route index element={<DefaultHome />} />
                      <Route path="checklist" element={<Suspense fallback={<WorkspaceFallback />}><ChecklistView /></Suspense>} />
                      <Route path="checklist/:checklistId" element={<Suspense fallback={<WorkspaceFallback />}><ChecklistView /></Suspense>} />
                      <Route path="equipo" element={<Suspense fallback={<WorkspaceFallback />}><CourseTeamView /></Suspense>} />
                      <Route path="produccion" element={<Suspense fallback={<WorkspaceFallback />}><CourseProductionView /></Suspense>} />
                      <Route path="page/:pageUrl" element={<PageView />} />
                      <Route path="assignment/:assignmentId" element={<AssignmentView />} />
                      <Route path="module/:moduleId" element={<ModuleView />} />
                      <Route path="item/:itemId" element={<ModuleItemView />} />
                      <Route path="file/:fileId" element={<FileView />} />
                      <Route path="quiz/:quizId" element={<CanvasResourceView kind="quiz" />} />
                      <Route path="discussion/:topicId" element={<CanvasResourceView kind="discussion" />} />
                      <Route path="announcement/:topicId" element={<CanvasResourceView kind="announcement" />} />
                      <Route path="tool/:toolId" element={<CanvasResourceView kind="tool" />} />
                    </Routes>
                  </motion.div>
                </AnimatePresence>
              </div>
          </div>
        </main>
        <AnimatePresence>
          {pendingAnnotationTarget && (
            <motion.div
              role="status"
              aria-live="polite"
              initial={reduced ? undefined : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: 6 }}
              transition={reduced ? { duration: 0 } : { duration: 0.22, ease: EASE_OUT }}
              className="fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-line/80 bg-surface/90 px-4 py-3 shadow-[0_16px_48px_rgba(38,28,18,0.16)] backdrop-blur-xl dark:border-line-dark/80 dark:bg-surface-dark/90"
            >
              <LoaderCircle className="h-5 w-5 shrink-0 animate-spin text-brand-600 motion-reduce:animate-none dark:text-brand-300" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink dark:text-ink-dark">Buscando el bloque exacto…</p>
                <p className="truncate text-xs text-ink/55 dark:text-ink-dark/55">{pendingAnnotationTarget.label}</p>
              </div>
              <button type="button" onClick={cancelAnnotationNavigation} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink/45 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-ink-dark/45 dark:hover:bg-surface2-dark dark:hover:text-ink-dark" aria-label="Cancelar búsqueda del bloque">
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="print:hidden">
          {trackingMounted && (
            <Suspense fallback={null}>
              <PendientesDrawer courseId={courseId} open={drawerOpen} onOpenChange={(next) => { if (next) setDrawerOpen(true); else closeTracking() }} onNavigate={handleDrawerNavigate} onOpenInEditor={handleDrawerExpand} onQuickLocate={handleDrawerQuickLocate} activeId={activePendingId} initialStatus={drawerStatus} onStatusChange={setDrawerStatus} blockEditor={blockEditor} onCloseBlockEditor={() => setBlockEditor(null)} onUpdateComment={handleDrawerUpdate} onDeleteComment={handleDrawerDelete} onRestoreComment={handleRestoreComment} onAddNote={handleAddNote} />
            </Suspense>
          )}
          {!isWorkspaceView && (
            <FloatingActions pendingCount={summary?.pending_count || 0} trackingOpen={drawerOpen} mode={mode} presetStatus={presetStatus} onToggleMode={(m) => { closeTracking(); setMode((cur) => (cur === m ? null : m)); if (m !== 'anotar') setPresetStatus('pendiente') }} onPickStatus={setPresetStatus} onOpenDrawer={() => { if (drawerOpen) closeTracking(); else openDrawer() }} />
          )}
          <ShortcutsHelp />
          <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} courses={courseIndex} resources={resources} pendingItems={summary?.items || []} courseId={courseId} onOpenPending={(item) => handleSelectPending(item, { compact: true })} />
          <FilePreviewModal preview={filePreview} onClose={() => setFilePreview(null)} />
        </div>
      </div>
    </CourseContext.Provider>
    </TocChromeProvider>
  )
}
