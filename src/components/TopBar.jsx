import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Bell, BookOpen, CalendarClock, CheckCircle2, ChevronDown, GraduationCap, Home, LayoutDashboard, ListChecks, LogOut, Menu, Moon, Palette, PanelLeft, Rows3, Search, Sun, Users, X, Zap, ZapOff } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useApp, useListReturn } from '../App'
import { useTheme } from '../theme'
import { TRANSITION_DONE_EVENT } from './ui/Curtain'
import { setAnimDisabled, useAnimDisabled } from '../lib/motionPref'
import { useAuth } from '../auth'
import { useUnread } from '../lib/useUnread'
import { resourcePath } from '../lib/useResourceNav'
import { APP_FULL_NAME } from '../brand'
import BrandLogo from './ui/BrandLogo'
import BrandMark from './ui/BrandMark'
import { CurtainLink } from './ui/Curtain'
import { EASE_OUT } from '../lib/motion'
import { cn } from '../lib/utils'
import { getMyNotifications } from '../api'
import { formatDate } from '../lib/production'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown-menu'

const RESOURCE_LABEL = {
  course: 'la materia',
  page: 'una página',
  assignment: 'una tarea',
  module: 'un módulo',
  module_item: 'un recurso',
  quiz: 'un examen',
  discussion: 'un foro',
  announcement: 'un anuncio',
  external_tool: 'una herramienta',
  file: 'un archivo',
}

function timeAgo(iso) {
  const ms = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(ms) || ms < 0) return 'ahora'
  const min = Math.floor(ms / 60000)
  if (min < 1) return 'ahora mismo'
  if (min < 60) return `hace ${min} min`
  const hours = Math.floor(min / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 30) return `hace ${days} d`
  return new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
}

function plainSnippet(text) {
  return (text || '').replace(/\s+/g, ' ').trim().slice(0, 140)
}

function InboxRow({ item, courseName, onOpen }) {
  const where = RESOURCE_LABEL[item.resource_type] || 'un recurso'
  const action = item.kind === 'reply' ? 'te respondió en' : item.kind === 'mention' ? 'te mencionó en' : 'comentó en'
  return (
    <DropdownMenuItem
      onSelect={onOpen}
      className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-surface2 dark:hover:bg-surface2-dark"
    >
      <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-100 to-brand-200 text-xs font-extrabold text-brand-800 dark:from-brand-800 dark:to-brand-900 dark:text-brand-200">
        {String(item.author || '?').slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] text-ink dark:text-ink-dark">
          <strong>{item.author}</strong> {action} {where} · {courseName}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-ink/55 dark:text-ink-dark/55">
          {plainSnippet(item.text)}
        </span>
        <span className="mt-1 block text-[11px] font-semibold text-ink/40 dark:text-ink-dark/40">
          {timeAgo(item.created_at)}
        </span>
      </span>
      <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" />
    </DropdownMenuItem>
  )
}

function TaskInboxRow({ task, onOpen }) {
  const overdue = task.urgency === 'overdue'
  const dueSoon = task.urgency === 'due_soon'
  return (
    <DropdownMenuItem onSelect={onOpen} className="flex items-start gap-2.5 rounded-xl px-3 py-2.5">
      <span className={cn(
        'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
        overdue ? 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300'
          : dueSoon ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
            : 'bg-surface2 text-ink/50 dark:bg-surface2-dark dark:text-ink-dark/50'
      )}>
        {overdue ? <AlertTriangle className="h-3.5 w-3.5" /> : <ListChecks className="h-3.5 w-3.5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-bold text-ink dark:text-ink-dark">{task.title}</span>
        <span className="mt-0.5 block truncate text-[11px] font-semibold text-ink/50 dark:text-ink-dark/50">
          {task.course_name || `Materia ${task.course_id}`}
          {task.assignee?.display_name ? ` · ${task.assignee.display_name}` : ''}
        </span>
        <span className={cn(
          'mt-1 inline-flex items-center gap-1 text-[10px] font-bold',
          overdue ? 'text-red-600 dark:text-red-300' : dueSoon ? 'text-amber-700 dark:text-amber-300' : 'text-ink/40 dark:text-ink-dark/40'
        )}>
          <CalendarClock className="h-3 w-3" />
          {task.due_date ? `${overdue ? 'Vencida' : dueSoon ? 'Próxima' : 'Entrega'} ${formatDate(task.due_date, { short: true })}` : 'Sin fecha'}
        </span>
      </span>
      {overdue && <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-500" />}
      {dueSoon && <span aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" />}
    </DropdownMenuItem>
  )
}

function InboxBell() {
  const navigate = useNavigate()
  const { unread, courseNames, markCourseSeen, markAllSeen } = useUnread()
  const [taskNotes, setTaskNotes] = useState({ person: null, tasks: [], summary: { open: 0, overdue: 0, due_soon: 0 } })

  const loadTaskNotes = useCallback(() => {
    getMyNotifications()
      .then((result) => setTaskNotes(result || { person: null, tasks: [], summary: { open: 0, overdue: 0, due_soon: 0 } }))
      .catch(() => {})
  }, [])

  useEffect(() => {
    loadTaskNotes()
    const onChange = () => loadTaskNotes()
    window.addEventListener('uax-production-changed', onChange)
    window.addEventListener('uax-team-changed', onChange)
    return () => {
      window.removeEventListener('uax-production-changed', onChange)
      window.removeEventListener('uax-team-changed', onChange)
    }
  }, [loadTaskNotes])

  const taskTotal = taskNotes?.summary?.open || 0
  const total = (unread.total || 0) + taskTotal

  const openItem = (item) => {
    const cid = item.course_id
    navigate(resourcePath(cid, item.resource_type, item.resource_id), {
      state: { focusComment: Number(item.id) },
    })
    void markCourseSeen(cid)
  }

  const nameOf = (cid) => courseNames[cid] || `Materia ${cid}`
  const groups = [
    unread.mentions?.length ? { title: 'Te mencionaron', items: unread.mentions } : null,
    unread.replies.length ? { title: 'Te respondieron', items: unread.replies } : null,
    unread.fresh.length ? { title: 'Nuevos en tus materias', items: unread.fresh } : null,
  ].filter(Boolean)
  const tasks = taskNotes?.tasks || []
  const totalUnreadComments = unread.total || 0

  return (
    <DropdownMenu onOpenChange={(open) => { if (open) loadTaskNotes() }}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={total > 0 ? `Bandeja: ${total} pendiente${total === 1 ? '' : 's'}` : 'Bandeja: sin novedades'}
          title="Bandeja"
          className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink/60 transition hover:bg-surface2 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
        >
          <Bell className="h-4 w-4" />
          {total > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[9px] font-extrabold text-white">
              {total > 99 ? '99+' : total}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70vh] w-[min(92vw,380px)] overflow-y-auto rounded-2xl p-2 shadow-popover">
        <div className="flex items-center justify-between px-3 py-2">
          <p className="text-sm font-bold text-ink dark:text-ink-dark">Bandeja</p>
          {totalUnreadComments > 0 && (
            <button
              type="button"
              onClick={markAllSeen}
              className="rounded-lg px-2 py-1 text-xs font-bold text-brand-700 hover:bg-surface2 dark:text-brand-300 dark:hover:bg-surface2-dark"
            >
              Marcar comentarios como leídos
            </button>
          )}
        </div>
        {tasks.length > 0 && (
          <div>
            <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-ink/40 dark:text-ink-dark/40">
              Mis tareas abiertas · {taskTotal}
            </p>
            {tasks.slice(0, 5).map((task) => (
              <TaskInboxRow key={`task-${task.id}`} task={task} onOpen={() => navigate(`/course/${task.course_id}/produccion`)} />
            ))}
            {tasks.length > 5 && (
              <DropdownMenuItem onSelect={() => navigate('/mi-trabajo')} className="rounded-xl px-3 py-2 text-xs font-bold text-brand-700 dark:text-brand-300">
                Ver las {tasks.length} tareas en Mi trabajo
              </DropdownMenuItem>
            )}
          </div>
        )}
        {groups.map((group) => (
          <div key={group.title}>
            <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-ink/40 dark:text-ink-dark/40">
              {group.title}
            </p>
            {group.items.map((item) => (
              <InboxRow key={item.id} item={item} courseName={nameOf(item.course_id)} onOpen={() => openItem(item)} />
            ))}
          </div>
        ))}
        {groups.length === 0 && tasks.length === 0 && (
          <p className="px-3 pb-3 pt-1 text-[13px] text-ink/50 dark:text-ink-dark/50">
            Sin novedades. Te avisaremos aquí cuando te respondan, haya comentarios nuevos o tengas tareas asignadas.
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const workspaceLinks = [
  { to: '/', label: 'Inicio', icon: Home },
  { to: '/produccion', label: 'Producción', icon: LayoutDashboard },
  { to: '/equipo', label: 'Equipo', icon: Users },
  { to: '/integracion', label: 'Integración web', icon: BookOpen },
]

function WorkspaceNav({ mobile = false }) {
  const { pathname } = useLocation()
  const current = pathname.startsWith('/programa/') ? '/produccion' : pathname
  const links = mobile ? [...workspaceLinks.slice(0, 2), { to: '/mi-trabajo', label: 'Mi trabajo', icon: ListChecks }] : workspaceLinks
  return (
    <nav aria-label="Principal" className={mobile
      ? 'flex justify-evenly gap-0.5 border-t border-line px-1 dark:border-line-dark lg:hidden'
      : 'ml-3 hidden items-center gap-1 border-l border-line pl-5 dark:border-line-dark lg:flex'}>
      {links.map(({ to, label, icon: Icon }) => (
        <Link key={to} to={to} aria-current={current === to ? 'page' : undefined}
          className={cn(
            'flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400',
            mobile ? 'min-h-11 flex-1 px-0.5 text-xs' : 'h-10 px-2 text-[13px] xl:px-3',
            current === to
              ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'
              : 'text-ink/70 hover:bg-surface2 dark:text-ink-dark dark:hover:bg-surface2-dark'
          )}>
          <Icon aria-hidden className={cn('h-4 w-4', mobile && 'hidden sm:block', current === to && 'text-brand-600 dark:text-brand-300')} />
          {label}
        </Link>
      ))}
      {mobile && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={cn('flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-bold', ['/integracion', '/equipo'].includes(current) && 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200')}>
              Más <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {workspaceLinks.slice(2).map(({ to, label, icon: Icon }) => (
              <DropdownMenuItem asChild key={to}>
                <Link to={to} aria-current={current === to ? 'page' : undefined} className="min-h-11"><Icon className="h-4 w-4" />{label}</Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </nav>
  )
}

export default function TopBar({ onOpenSearch, onToggleNavigation, onToggleSidebar, sidebarCollapsed = false, wide = false }) {
  const reduced = useReducedMotion()
  const { theme, toggle, contentTheme, toggleContentTheme } = useTheme()
  const { pathname } = useLocation()
  const { courseIndex } = useApp()
  const catalogPath = useListReturn('/integracion')
  const { courseId } = useParams()
  const { user, can, logout } = useAuth()
  const inCourse = pathname.startsWith('/course/')
  const inMyWork = pathname.startsWith('/mi-trabajo')
  const routeCourseId = courseId || pathname.split('/')[2]
  const activeCourse = inCourse ? courseIndex.find((item) => String(item.id) === String(routeCourseId)) : null
  const courseName = activeCourse?.displayName || activeCourse?.name || null
  const courseCode = activeCourse?.course_code && activeCourse.course_code !== 'POR ASIGNAR' ? activeCourse.course_code : null
  const [compact, setCompact] = useState(() => window.localStorage.getItem('cv-ui-density') === 'compact')
  const animOff = useAnimDisabled()
  const [logoSpin, setLogoSpin] = useState(0)
  const [themeDetail, setThemeDetail] = useState(false)
  const themeTrigger = useRef(null)
  const closeThemeDetail = () => {
    themeTrigger.current?.focus()
    setThemeDetail(false)
  }

  // Al terminar una transición, el logo da su giro una vez.
  useEffect(() => {
    const onTransitionDone = () => {
      if (!reduced && !animOff) setLogoSpin((value) => value + 1)
    }
    window.addEventListener(TRANSITION_DONE_EVENT, onTransitionDone)
    return () => window.removeEventListener(TRANSITION_DONE_EVENT, onTransitionDone)
  }, [reduced, animOff])

  useEffect(() => {
    document.body.classList.toggle('density-compact', compact)
    window.localStorage.setItem('cv-ui-density', compact ? 'compact' : 'comfortable')
  }, [compact])

  return (
    <>
    <motion.header onPointerDown={() => { if (!reduced && !animOff) setLogoSpin((value) => value + 1) }} initial={reduced ? undefined : { opacity: 0, y: -18 }} animate={{ opacity: 1, y: 0 }} transition={reduced ? { duration: 0 } : { duration: 0.44, ease: EASE_OUT }} className="sticky top-0 z-40 border-b border-line/80 bg-surface/92 shadow-[0_1px_12px_rgba(53,35,17,0.045)] backdrop-blur-xl dark:border-line-dark/70 dark:bg-surface-dark/92 print:hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-clip">
      <motion.div aria-hidden className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-brand-200/45 to-transparent blur-xl dark:via-brand-400/18" initial={{ opacity: 0, x: '-20%' }} animate={reduced ? { opacity: 0 } : { opacity: [0, 0.8, 0], x: ['-20%', '420%'] }} transition={reduced ? { duration: 0 } : { duration: 0.95, delay: 0.08, ease: EASE_OUT }} />
      </div>
      <motion.div initial={reduced ? undefined : { opacity: 0, y: -6, scale: 0.99 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={reduced ? { duration: 0 } : { duration: 0.36, delay: 0.1, ease: EASE_OUT }} className={`flex h-16 items-center gap-2 px-2 sm:gap-3 sm:px-6 lg:px-8 ${wide ? 'w-full' : 'mx-auto max-w-[1500px]'}`}>
        <CurtainLink to="/" autoReleaseMs={900} title={APP_FULL_NAME} aria-label={`${APP_FULL_NAME} · Inicio`} className="group flex min-w-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
          <BrandLogo size={40} spinToken={logoSpin} />
          <BrandMark size="sm" className={inCourse ? 'hidden sm:inline-flex' : undefined} />
        </CurtainLink>

        {!inCourse ? <WorkspaceNav /> : (
        <nav aria-label="Ubicación actual" className="hidden min-w-0 items-center gap-2 border-l border-line pl-4 dark:border-line-dark md:flex">
          <CurtainLink to={catalogPath} className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-ink/70 transition hover:bg-surface2 dark:text-ink-dark dark:hover:bg-surface2-dark"><BookOpen className="h-3.5 w-3.5" />Integración web</CurtainLink>
          {courseName && (
            <span className="hidden min-w-0 items-center gap-2 lg:flex">
              <span className="text-ink/25 dark:text-ink-dark/25">/</span>
              <span className="flex min-w-0 items-center gap-1.5 rounded-lg border border-brand-200/70 bg-brand-50/70 px-2 py-1 text-xs font-bold text-brand-700 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-300" title={courseName}>
                <GraduationCap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="max-w-[12rem] truncate xl:max-w-[18rem]">{courseName}</span>
                {courseCode && (
                  <span className="shrink-0 rounded-md bg-surface/90 px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide text-brand-700 shadow-sm dark:bg-surface-dark/80 dark:text-brand-300">
                    {courseCode}
                  </span>
                )}
              </span>
            </span>
          )}
        </nav>)}

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {onToggleNavigation && <button type="button" onClick={onToggleNavigation} className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink/60 transition hover:bg-surface2 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:bg-surface2-dark lg:hidden" aria-label="Abrir navegación de la materia" title="Navegación"><Menu className="h-4 w-4" /></button>}

          {onToggleSidebar && <button type="button" onClick={onToggleSidebar} aria-pressed={sidebarCollapsed} className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink/60 transition hover:bg-surface2 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:bg-surface2-dark lg:flex" aria-label={sidebarCollapsed ? 'Expandir navegación' : 'Activar modo lectura'} title={sidebarCollapsed ? 'Expandir navegación' : 'Modo lectura (Ctrl/⌘ \\)'}><PanelLeft className="h-4 w-4" /></button>}

          {onOpenSearch && <button type="button" onClick={onOpenSearch} className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-2.5 text-ink/60 transition hover:bg-surface2 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:bg-surface2-dark sm:px-3" aria-label="Abrir búsqueda rápida" title="Buscar (Ctrl/⌘ K)"><Search className="h-4 w-4" /><span className="hidden text-xs font-bold xl:inline">Buscar</span><kbd className="hidden rounded border border-line px-1 py-0.5 text-[9px] font-bold opacity-45 dark:border-line-dark 2xl:inline">⌘ K</kbd></button>}

          {user && (
            <Link to="/mi-trabajo" aria-label="Mi trabajo" title="Mi trabajo" aria-current={inMyWork ? 'page' : undefined} className={cn('flex h-10 w-10 items-center justify-center rounded-xl border transition', !inCourse && 'hidden lg:flex xl:w-auto xl:px-3', inMyWork ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-500/10 dark:text-brand-300' : 'border-line bg-surface text-ink/60 hover:bg-surface2 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:bg-surface2-dark dark:hover:text-ink-dark')}>
              <ListChecks className="h-4 w-4" />
              {!inCourse && <span className="ml-1.5 hidden text-xs font-bold xl:inline">Mi trabajo</span>}
            </Link>
          )}

          {user && <InboxBell />}

          <div
            className="contents"
            onMouseEnter={() => setThemeDetail(true)}
            onMouseLeave={(event) => { if (!event.currentTarget.contains(document.activeElement)) setThemeDetail(false) }}
            onFocus={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setThemeDetail(true) }}
            onKeyDown={(event) => { if (event.key === 'Escape') closeThemeDetail() }}
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setThemeDetail(false) }}
          >
          <button ref={themeTrigger} type="button" onClick={toggle} aria-expanded={themeDetail} aria-haspopup="dialog" aria-label={theme === 'dark' ? 'Usar tema claro' : 'Usar tema oscuro'} title={theme === 'dark' ? 'Tema claro' : 'Tema oscuro'} className="hidden h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink/60 transition-colors hover:bg-surface2 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:bg-surface2-dark dark:hover:text-ink-dark sm:flex">
            <motion.span key={theme} initial={reduced ? undefined : { rotate: -55, opacity: 0, scale: 0.72 }} animate={{ rotate: 0, opacity: 1, scale: 1 }} transition={reduced ? { duration: 0 } : { duration: 0.22 }} className="flex">{theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</motion.span>
          </button>
          <AnimatePresence>
            {themeDetail && (
              <motion.div
                role="dialog"
                aria-label="Tema del contenido"
                initial={reduced ? undefined : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -6 }}
                transition={reduced ? { duration: 0 } : { duration: 0.22, ease: EASE_OUT }}
                className="fixed right-4 top-20 z-[60] w-72 rounded-2xl border border-line bg-surface p-3.5 shadow-popover dark:border-line-dark dark:bg-surface-dark"
              >
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-brand-500" />
                  <p className="min-w-0 flex-1 text-xs font-bold text-ink dark:text-ink-dark">Contenido</p>
                  <button type="button" onClick={closeThemeDetail} aria-label="Cerrar tema del contenido" className="rounded-lg p-1 text-ink/40 hover:bg-surface2 hover:text-ink dark:text-ink-dark/40 dark:hover:bg-surface2-dark"><X className="h-3.5 w-3.5" /></button>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={contentTheme}
                  aria-label="Modo oscuro del contenido"
                  onClick={toggleContentTheme}
                  className="mt-2.5 flex w-full items-center gap-2.5 rounded-xl bg-canvas/60 px-2.5 py-2 text-left dark:bg-canvas-dark/60"
                >
                  <span aria-hidden className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${contentTheme ? 'bg-brand-500' : 'bg-surface2 dark:bg-surface2-dark'}`}>
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${contentTheme ? 'left-[22px]' : 'left-0.5'}`} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-ink dark:text-ink-dark">Modo oscuro</span>
                    <span className="block text-[11px] font-medium text-ink/50 dark:text-ink-dark/50">Independiente del tema de la app.</span>
                  </span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          </div>

          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="Abrir menú de usuario" className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface p-1.5 pr-2 text-ink transition hover:bg-surface2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:bg-surface2-dark sm:pr-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-100 to-brand-200 text-xs font-extrabold text-brand-800 dark:from-brand-800 dark:to-brand-900 dark:text-brand-200">{user.username.slice(0, 1).toUpperCase()}</span>
                  <span className="hidden max-w-28 truncate text-xs font-bold sm:block">{user.username}</span>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-ink/35 dark:text-ink-dark/35 sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 rounded-2xl p-2 shadow-popover">
                <div className="px-3 py-2.5">
                  <p className="truncate text-sm font-bold text-ink dark:text-ink-dark">{user.username}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-green">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {user.role === 'admin' ? 'Super admin' : user.role === 'editor' ? 'Editor' : user.role === 'supervisor' ? 'Supervisor' : 'Visor'} · Sesión conectada
                  </p>
                </div>
                <DropdownMenuSeparator />
                {inCourse && workspaceLinks.map(({ to, label, icon: Icon }) => (
                  <DropdownMenuItem asChild key={to}><Link to={to}><Icon className="h-4 w-4" />{label}</Link></DropdownMenuItem>
                ))}
                <DropdownMenuItem asChild><Link to="/mi-trabajo"><ListChecks className="h-4 w-4" />Mi trabajo</Link></DropdownMenuItem>
                {can('user.manage') && <DropdownMenuItem asChild><Link to="/users"><Users className="h-4 w-4" />Administrar usuarios</Link></DropdownMenuItem>}
                {inCourse && <DropdownMenuItem onSelect={toggleContentTheme}><Palette className="h-4 w-4" />{contentTheme ? 'Usar contenido claro' : 'Adaptar contenido al tema'}</DropdownMenuItem>}
                <DropdownMenuItem onSelect={toggle}>{theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}{theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setCompact((value) => !value)}><Rows3 className="h-4 w-4" />{compact ? 'Usar vista cómoda' : 'Usar vista compacta'}</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setAnimDisabled(!animOff)}>{animOff ? <Zap className="h-4 w-4" /> : <ZapOff className="h-4 w-4" />}{animOff ? 'Activar animaciones' : 'Desactivar animaciones'}</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={logout} className="text-red-600 focus:bg-red-50 dark:text-red-300 dark:focus:bg-red-950/30"><LogOut className="h-4 w-4" />Cerrar sesión</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </motion.div>
      {!inCourse && <WorkspaceNav mobile />}
      <motion.div aria-hidden className="absolute inset-x-0 bottom-0 h-px origin-center bg-gradient-to-r from-transparent via-brand-400/70 to-transparent" initial={{ opacity: 0, scaleX: 0 }} animate={{ opacity: [0, 1, 0.35], scaleX: 1 }} transition={reduced ? { duration: 0 } : { duration: 0.65, delay: 0.2, ease: EASE_OUT }} />
    </motion.header>
    </>
  )
}
