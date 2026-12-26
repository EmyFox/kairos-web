import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, EyeOff, FilePenLine, GripVertical, LayoutDashboard, MoreVertical, ArrowRight, Play, Search, School, X } from 'lucide-react'
import { toast } from 'sonner'
import {
  canvasAll,
  canvasProxy,
  getCommentsSummaryBatch,
  getCourseImages,
  getCourseMeta,
  getInfo,
  getProgramCatalog,
  getProductionSummaries,
  getProgressBatch,
  getRecents,
  moveCourse,
} from '../api'
import { useAuth } from '../auth'
import CourseCard from './CourseCard'
import LongPressCourseCard from './LongPressCourseCard'
import AcademicCategoryBadge from './AcademicCategoryBadge'
import CourseExternalActions from './CourseExternalActions'
import CourseCover from './CourseCover'
import CanvasErrorState from './CanvasErrorState'
import CanvasBrandLabel from './CanvasBrandLabel'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu'
import Skeleton from './ui/skeleton'
import Input from './ui/input'
import TopBar from './TopBar'
import CubeWallPattern from './ui/CubeWallPattern'
import { cn } from '../lib/utils'
import { EASE_OUT } from '../lib/motion'
import { presetCourseCoverLabel } from '../lib/courseCover'
import { useApp } from '../App'
import useHotkeys from '../lib/useHotkeys'
import CommandPalette from './CommandPalette'

const PROGRAM_STORAGE_KEY = 'cv-program'
const EditCourseDialog = lazy(() => import('./EditCourseDialog'))

function CatalogPlaceholderCard({ materia, meta, cover, canvasUrl, canEdit, onEdit, canvasUnavailable, checking, summary, progress }) {
  const displayName = meta?.display_name || materia.nombre
  const category = meta?.category || materia.category
  const hasCanvasCourse = materia.canvas_id != null
  const pending = summary?.pending_count || 0
  const canvasDown = canvasUnavailable && hasCanvasCourse

  return (
    <article className={cn(
      'group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-surface shadow-sm transition-all duration-200 dark:bg-surface-dark',
      hasCanvasCourse
        ? 'border-line hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg dark:border-line-dark dark:hover:border-brand-800'
        : 'border-dashed border-line opacity-75 dark:border-line-dark'
    )}>
      <div className="relative h-24 overflow-hidden border-b border-line/70 bg-white dark:border-line-dark/70">
        <CourseCover
          cover={cover}
          presetId={meta?.cover_preset}
          alt={cover?.url ? displayName : `${displayName}: portada ${presetCourseCoverLabel(meta?.cover_preset)}`}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <span className="pointer-events-none absolute bottom-2.5 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-700 shadow-sm backdrop-blur dark:bg-slate-950/85 dark:text-slate-100">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
          {checking && hasCanvasCourse ? 'Consultando Canvas…' : canvasDown ? 'Canvas no disponible' : hasCanvasCourse ? 'Sin acceso' : 'Sin enlazar'}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-1.5">
          <h3 className="line-clamp-2 min-w-0 flex-1 font-bold leading-snug text-ink dark:text-ink-dark">
            {displayName}
          </h3>
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label={`Opciones de ${displayName}`} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink/40 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/40 dark:hover:bg-surface2-dark dark:hover:text-ink-dark">
                  <MoreVertical className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={(event) => { event.preventDefault(); onEdit() }}>
                  <FilePenLine className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  {hasCanvasCourse ? 'Editar ficha' : 'Enlazar con Canvas'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {materia.codigo && materia.codigo !== 'POR ASIGNAR' && (
            <span className="rounded-md bg-surface2 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-ink/55 dark:bg-surface2-dark dark:text-ink-dark/55">
              {materia.codigo}
            </span>
          )}
          <AcademicCategoryBadge category={category} />
          {progress && <span className="text-xs font-bold">Integración web · {progress.computed?.percent ?? progress.manual_percent ?? 0}%</span>}
          {pending > 0 && (
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-500/10 dark:text-red-300">
              {pending} pendiente{pending === 1 ? '' : 's'}
            </span>
          )}
        </div>
        <p className={cn(
          'mt-3 text-xs font-semibold',
          hasCanvasCourse
            ? 'text-amber-700 dark:text-amber-300'
            : 'text-ink/40 dark:text-ink-dark/40'
        )}>
          {checking && hasCanvasCourse ? 'Cargando contenido de Canvas…' : canvasDown
            ? 'No se pudo consultar Canvas; la ficha local sigue disponible'
            : hasCanvasCourse
              ? 'Curso no accesible con esta sesión'
              : 'Pendiente de crear en Canvas'}
        </p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3 dark:border-line-dark/70">
          {canEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-brand-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-400 dark:hover:text-brand-300"
            >
              <span className="truncate">{hasCanvasCourse ? 'Editar ficha' : 'Enlazar con Canvas'}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          ) : <span />}
          <CourseExternalActions canvasUrl={canvasUrl} notionUrl={meta?.notion_url} h5pUrl={meta?.h5p_url} />
        </div>
      </div>
    </article>
  )
}

export default function CourseList() {
  const reduced = useReducedMotion()
  const { can } = useAuth()
  const { courseIndex, setCourseIndex } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const canOrganize = can('course.meta.edit')
  const [courses, setCourses] = useState(null)
  const [programs, setPrograms] = useState([])
  const [selectedProgram, setSelectedProgram] = useState('')
  const [metaMap, setMetaMap] = useState({})
  const [coverMap, setCoverMap] = useState({})
  const [progressMap, setProgressMap] = useState({})
  const [productionMap, setProductionMap] = useState({})
  const [error, setError] = useState(null)
  const [canvasError, setCanvasError] = useState(null)
  const [checking, setChecking] = useState(false)
  const [editing, setEditing] = useState(null)
  const [summaries, setSummaries] = useState({})
  const [canvasBase, setCanvasBase] = useState('')
  const [lastRecent, setLastRecent] = useState(null)
  const [organizeMode, setOrganizeMode] = useState(false)
  const [dragging, setDragging] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)
  const [savingOrder, setSavingOrder] = useState(false)
  const dropTargetRef = useRef(null)
  const initialLoadStartedRef = useRef(false)
  const pullStartRef = useRef(null)
  const [pullDistance, setPullDistance] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  useHotkeys({
    commandPalette: () => setPaletteOpen(true),
    escape: () => setPaletteOpen(false),
  })

  const query = searchParams.get('q') || ''
  const onlyPending = searchParams.get('pendientes') === '1'
  const onlyWorking = searchParams.get('trabajo') === '1'
  const onlyInProduction = searchParams.get('produccion') === '1'
  const canViewHidden = can('course.hidden.view')
  const showHidden = canViewHidden && searchParams.get('ocultas') === '1'
  const rawSortOrder = searchParams.get('orden')
  const sortOrder = ['manual', 'nombre', 'avance', 'pendientes'].includes(rawSortOrder) ? rawSortOrder : 'manual'

  const updateParam = (key, value) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (value === true) next.set(key, '1')
      else if (value === false || value == null || value === '') next.delete(key)
      else next.set(key, String(value))
      return next
    }, { replace: true })
  }
  const setQuery = (value) => updateParam('q', value)
  const clearFilters = () => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('q')
      next.delete('pendientes')
      next.delete('trabajo')
      next.delete('produccion')
      return next
    }, { replace: true })
  }

  useEffect(() => {
    if (!selectedProgram || searchParams.get('programa') === selectedProgram) return
    setSearchParams((current) => {
      if (current.get('programa') === selectedProgram) return current
      const next = new URLSearchParams(current)
      next.set('programa', selectedProgram)
      return next
    }, { replace: true })
  }, [selectedProgram, searchParams, setSearchParams])

  useEffect(() => {
    let cancelled = false
    getRecents(null, 1)
      .then((data) => {
        if (!cancelled) setLastRecent(data?.items?.[0] || null)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (query.trim() || onlyPending || onlyWorking || onlyInProduction || sortOrder !== 'manual') {
      setOrganizeMode(false)
      setDragging(null)
      setDropTarget(null)
    }
  }, [onlyInProduction, onlyPending, onlyWorking, query, sortOrder])

  const chooseInitialProgram = (nextPrograms) => {
    const urlSlug = searchParams.get('programa') || ''
    let saved = ''
    try {
      saved = window.localStorage.getItem(PROGRAM_STORAGE_KEY) || ''
    } catch {
      // La preferencia es opcional; el catálogo sigue funcionando sin ella.
    }
    const preferred = urlSlug || saved
    return nextPrograms.some((program) => program.slug === preferred)
      ? preferred
      : nextPrograms[0]?.slug || ''
  }

  const load = async () => {
    if (checking) return false
    setError(null)
    setCanvasError(null)
    setChecking(true)
    try {
      // Canvas y las fuentes locales se consultan por separado: si Canvas falla,
      // el catálogo local, sus portadas y fichas siguen siendo navegables.
      const infoPromise = getInfo().catch(() => null)
      const canvasPromise = canvasAll('courses?enrollment_state=active&include[]=term')
        .then((data) => ({ ok: true, data: Array.isArray(data) ? data : [] }))
        .catch((loadError) => ({ ok: false, error: loadError }))
      const catalogData = await getProgramCatalog()
      const nextPrograms = Array.isArray(catalogData?.programs) ? catalogData.programs : []
      const catalogIds = [
        ...new Set(
          nextPrograms
            .flatMap((program) => program.groups || [])
            .flatMap((group) => group.materias || [])
            .map((materia) => materia.canvas_id)
            .filter((id) => id != null)
        ),
      ]
      const [meta, covers, progressData, productionData, summaryData, info] = await Promise.all([
        getCourseMeta(),
        catalogIds.length ? getCourseImages(catalogIds) : null,
        catalogIds.length ? getProgressBatch(catalogIds) : null,
        catalogIds.length ? getProductionSummaries(catalogIds) : null,
        catalogIds.length ? getCommentsSummaryBatch(catalogIds) : null,
        infoPromise,
      ])
      const nextMetaMap = Object.fromEntries(meta.map((item) => [String(item.course_id), item]))
      const visible = (id) => canViewHidden || !nextMetaMap[String(id)]?.hidden
      setCanvasBase((info?.canvas_base || '').replace(/\/$/, ''))
      setCourses((current) => current ?? [])
      setPrograms(nextPrograms)
      setSelectedProgram((current) => (
        nextPrograms.some((program) => program.slug === current)
          ? current
          : chooseInitialProgram(nextPrograms)
      ))
      setMetaMap(nextMetaMap)
      setCoverMap(Object.fromEntries((covers?.covers || []).map((item) => [String(item.course_id), item])))
      setProgressMap(Object.fromEntries((progressData?.items || []).map((item) => [String(item.course_id), item])))
      setProductionMap(Object.fromEntries((productionData?.items || []).map((item) => [String(item.course_id), item])))
      setSummaries(Object.fromEntries(
        (summaryData?.items || [])
          .filter((summary) => summary?.pending_count > 0)
          .map((summary) => [String(summary.course_id), summary])
      ))
      const canvasResult = await canvasPromise
      let list = []
      let nextCanvasError = null
      if (canvasResult.ok) {
        const activeCourses = canvasResult.data
        const activeIds = new Set(activeCourses.map((course) => String(course.id)))
        const missingIds = catalogIds.filter((id) => visible(id) && !activeIds.has(String(id)))
        const additionalCourses = await Promise.all(
          missingIds.map(async (id) => {
            try {
              return await canvasProxy(`courses/${id}?include[]=term`)
            } catch {
              return null
            }
          })
        )
        const byId = new Map(activeCourses.map((course) => [String(course.id), course]))
        for (const course of additionalCourses.filter(Boolean)) byId.set(String(course.id), course)
        list = [...byId.values()].filter((course) => visible(course.id))
      } else {
        nextCanvasError = canvasResult.error || new Error('Canvas no disponible')
      }

      setCanvasError(nextCanvasError)
      setCourses(list)
      setCourseIndex(list.map((course) => ({
        ...course,
        displayName: nextMetaMap[String(course.id)]?.display_name || course.name,
      })))
      return !nextCanvasError
    } catch (loadError) {
      setError(loadError)
      return false
    } finally {
      setChecking(false)
    }
  }

  const refreshOrganization = async () => {
    const [catalogData, meta] = await Promise.all([getProgramCatalog(), getCourseMeta()])
    setPrograms(Array.isArray(catalogData?.programs) ? catalogData.programs : [])
    setMetaMap(Object.fromEntries(meta.map((item) => [String(item.course_id), item])))
  }

  useEffect(() => {
    if (initialLoadStartedRef.current) return
    initialLoadStartedRef.current = true
    load()
  }, [])

  const activeProgram = useMemo(
    () => programs.find((program) => program.slug === selectedProgram) || programs[0] || null,
    [programs, selectedProgram]
  )
  const courseById = useMemo(
    () => new Map((courses || []).map((course) => [String(course.id), course])),
    [courses]
  )

  const displayName = (course, materia) => (
    metaMap[String(course?.id || materia?.canvas_id)]?.display_name || course?.name || materia?.nombre || 'Materia'
  )

  const groups = useMemo(() => {
    if (!courses || !activeProgram) return []
    const normalize = (value) => String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('es')
    const normalizedQuery = normalize(query.trim())
    const matches = (...values) => !normalizedQuery || values.some((value) => normalize(value).includes(normalizedQuery))
    const collator = new Intl.Collator('es', { sensitivity: 'base', numeric: true })
    const materiaKey = (card) => (card.materia.canvas_id == null ? null : String(card.materia.canvas_id))
    const progressPercent = (card) => {
      // Ordenar por "Mayor avance" usa Integración web (course_progress), no áreas de producción.
      const key = materiaKey(card)
      const progress = key == null ? null : progressMap[key]
      return progress ? Number(progress.computed?.percent ?? progress.manual_percent ?? 0) : -1
    }
    const pendingCount = (card) => {
      const key = materiaKey(card)
      return key == null ? 0 : summaries[key]?.pending_count || 0
    }
    const hasFilters = Boolean(normalizedQuery || onlyPending || onlyWorking || onlyInProduction)

    return (activeProgram.groups || [])
      .map((group) => {
        const cards = (group.materias || [])
          .map((materia) => {
            const course = materia.canvas_id == null ? null : courseById.get(String(materia.canvas_id))
            const meta = materia.canvas_id == null ? null : metaMap[String(materia.canvas_id)]
            if (meta?.hidden && !showHidden) return null
            const key = materia.canvas_id == null ? null : String(materia.canvas_id)
            if (onlyPending && (key == null || !summaries[key])) return null
            if (onlyWorking && !meta?.working) return null
            if (onlyInProduction && productionMap[key]?.status !== 'en_produccion') return null
            const name = displayName(course, materia)
            if (!matches(name, materia.nombre, materia.codigo, course?.course_code)) return null
            return {
              kind: course ? 'course' : 'placeholder',
              materia,
              course,
              meta,
              cover: materia.canvas_id == null ? null : coverMap[String(materia.canvas_id)],
            }
          })
          .filter(Boolean)
        if (sortOrder === 'nombre') {
          cards.sort((a, b) => collator.compare(displayName(a.course, a.materia), displayName(b.course, b.materia)))
        } else if (sortOrder === 'avance') {
          cards.sort((a, b) => progressPercent(b) - progressPercent(a))
        } else if (sortOrder === 'pendientes') {
          cards.sort((a, b) => pendingCount(b) - pendingCount(a))
        }
        return { ciclo: group.ciclo, cards }
      })
      .filter((group) => !hasFilters || group.cards.length > 0)
  }, [activeProgram, courseById, courses, coverMap, displayName, metaMap, onlyInProduction, onlyPending, onlyWorking, productionMap, progressMap, query, showHidden, sortOrder, summaries])

  const cicloOptions = useMemo(
    () => (activeProgram?.groups || []).map((group) => group.ciclo),
    [activeProgram]
  )
  const programStats = useMemo(() => {
    const materias = (activeProgram?.groups || []).flatMap((group) => group.materias || [])
    const pending = materias.filter((materia) => materia.canvas_id != null && summaries[String(materia.canvas_id)]).length
    return { total: materias.length, pending }
  }, [activeProgram, summaries])
  const categoryOptions = useMemo(() => {
    const values = new Set()
    for (const program of programs) {
      if (program.default_category) values.add(program.default_category)
      for (const group of program.groups || []) {
        for (const materia of group.materias || []) {
          if (materia.category) values.add(materia.category)
        }
      }
    }
    for (const meta of Object.values(metaMap)) {
      if (meta?.category) values.add(meta.category)
    }
    return [...values].sort((a, b) => a.localeCompare(b, 'es'))
  }, [metaMap, programs])

  const selectProgram = (slug) => {
    setSelectedProgram(slug)
    setQuery('')
    setOrganizeMode(false)
    setDragging(null)
    setDropTarget(null)
    try {
      window.localStorage.setItem(PROGRAM_STORAGE_KEY, slug)
    } catch {
      // La selección sigue activa durante la sesión aunque no se pueda persistir.
    }
  }

  const locateDropTarget = (point, draggedCourseId) => {
    const element = document.elementFromPoint(point.x, point.y)
    const section = element?.closest?.('[data-cycle-zone]')
    if (!section) return null
    const ciclo = section.dataset.cycleZone
    const targetCard = element.closest?.('[data-course-drop]')
    if (!targetCard) return { ciclo, targetCourseId: null, position: 'after' }
    const targetCourseId = Number(targetCard.dataset.courseDrop)
    if (!targetCourseId || targetCourseId === draggedCourseId) {
      return { ciclo, targetCourseId: draggedCourseId, position: 'self' }
    }
    const rect = targetCard.getBoundingClientRect()
    const sameRow = Math.abs(point.y - (rect.top + rect.height / 2)) < rect.height * 0.34
    const after = sameRow
      ? point.x > rect.left + rect.width / 2
      : point.y > rect.top + rect.height / 2
    return { ciclo, targetCourseId, position: after ? 'after' : 'before' }
  }

  const updateDropTarget = (point, card) => {
    const target = locateDropTarget(point, card.materia.canvas_id)
    dropTargetRef.current = target
    setDropTarget(target)
  }

  const finishDrag = async (card, point, cancelled) => {
    const target = cancelled
      ? null
      : locateDropTarget(point, card.materia.canvas_id) || dropTargetRef.current
    dropTargetRef.current = null
    setDropTarget(null)
    setDragging(null)
    if (!target || target.position === 'self') return

    const targetGroup = (activeProgram?.groups || []).find((group) => group.ciclo === target.ciclo)
    const orderedIds = (targetGroup?.materias || [])
      .map((materia) => materia.canvas_id)
      .filter((id) => id != null && id !== card.materia.canvas_id)
    let beforeCourseId = null
    if (target.targetCourseId) {
      const index = orderedIds.indexOf(target.targetCourseId)
      if (index >= 0) {
        const insertionIndex = target.position === 'after' ? index + 1 : index
        beforeCourseId = orderedIds[insertionIndex] || null
      }
    }

    setSavingOrder(true)
    try {
      await moveCourse(card.materia.canvas_id, {
        program_slug: activeProgram.slug,
        ciclo: target.ciclo,
        before_course_id: beforeCourseId,
      })
      await refreshOrganization()
      toast.success(`Materia movida a ${target.ciclo}`)
    } catch (moveError) {
      toast.error(String(moveError.message || moveError))
    } finally {
      setSavingOrder(false)
    }
  }

  if (error) {
    return (
      <div className="min-h-screen">
        <TopBar />
        <main id="main-content" className="mx-auto max-w-[1600px] px-4 py-16 sm:px-6">
          <CanvasErrorState
            error={error}
            title={error?.code === 'canvas_unavailable' || error?.code === 'network' || error?.code === 'timeout' ? undefined : 'No se pudieron cargar las materias'}
            onRetry={() => { setError(null); setCourses(null); load() }}
            className="max-w-2xl"
          />
        </main>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen">
      <TopBar onOpenSearch={() => setPaletteOpen(true)} />
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <CubeWallPattern className="wallpat-fade h-full w-full opacity-30 dark:opacity-40" />
      </div>
      <main
        id="main-content"
        className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6"
        onTouchStart={(event) => {
          if (window.scrollY <= 0) pullStartRef.current = event.touches[0]?.clientY ?? null
        }}
        onTouchMove={(event) => {
          if (pullStartRef.current == null) return
          const distance = Math.max(0, (event.touches[0]?.clientY || 0) - pullStartRef.current)
          setPullDistance(Math.min(92, distance * 0.55))
        }}
        onTouchEnd={async () => {
          const shouldRefresh = pullDistance >= 64 && !refreshing
          pullStartRef.current = null
          setPullDistance(0)
          if (!shouldRefresh) return
          setRefreshing(true)
          try {
            if (await load()) toast.success('Materias actualizadas')
          } finally {
            setRefreshing(false)
          }
        }}
      >
        {(pullDistance > 0 || refreshing) && <div role="status" className="mb-4 flex justify-center text-xs font-bold text-brand-700 dark:text-brand-300" style={{ transform: `translateY(${Math.min(12, pullDistance / 5)}px)`, opacity: refreshing ? 1 : Math.min(1, pullDistance / 64) }}>{refreshing ? 'Actualizando materias…' : pullDistance >= 64 ? 'Suelta para actualizar' : 'Desliza para actualizar'}</div>}
        <motion.div
          initial={reduced ? undefined : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.34, ease: EASE_OUT }}
          className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-brand-700 dark:text-brand-300">
              Catálogo · Especialidad DW
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-2">
              <h1 className="font-display text-3xl font-bold tracking-tight text-ink dark:text-ink-dark">
                Integración web
              </h1>
              <CanvasBrandLabel />
            </div>
            {activeProgram && (
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink/60 dark:text-ink-dark/60">
                <span>{activeProgram.name}</span>
                {programStats.total > 0 && (
                  <>
                    <span aria-hidden className="text-ink/25 dark:text-ink-dark/25">·</span>
                    <span className="font-semibold text-ink/65 dark:text-ink-dark/65">{programStats.total} materias</span>
                  </>
                )}
                {programStats.pending > 0 && (
                  <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700 dark:bg-red-500/10 dark:text-red-300">
                    {programStats.pending} con pendientes
                  </span>
                )}
                {activeProgram.order_note && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                    {activeProgram.order_note}
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="flex min-w-0 shrink-0 flex-col items-stretch gap-2 sm:items-end">
            {activeProgram && (
              <Link
                to={`/programa/${activeProgram.slug}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink/65 shadow-sm transition-colors hover:border-brand-200 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/65 dark:hover:border-brand-800"
              >
                <LayoutDashboard className="h-4 w-4 text-brand-600 dark:text-brand-300" aria-hidden="true" />
                Avances del programa
              </Link>
            )}
            {courses && lastRecent?.to?.startsWith('/course/') && (canViewHidden || !metaMap[lastRecent.to.split('/')[2]]?.hidden) && (
              <Link
                to={lastRecent.to}
                className="group flex min-w-0 shrink-0 items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-sm transition-colors hover:border-brand-200 dark:border-line-dark dark:bg-surface-dark dark:hover:border-brand-800 sm:max-w-md"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300" aria-hidden="true">
                  <Play className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-ink/40 dark:text-ink-dark/40">Continuar</span>
                  <span className="block truncate text-sm font-bold text-ink dark:text-ink-dark">{lastRecent.label}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-ink/30 transition-transform group-hover:translate-x-0.5 dark:text-ink-dark/30" aria-hidden="true" />
              </Link>
            )}
          </div>
        </motion.div>

        {canvasError && (
          <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="min-w-0 flex-1">
              <strong>Canvas no está disponible.</strong> El catálogo local, sus portadas y fichas siguen disponibles; no se pudieron consultar las materias de Canvas.
            </p>
            <button
              type="button"
              onClick={() => load()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-surface px-3 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 dark:border-amber-500/40 dark:bg-surface-dark dark:text-amber-200 dark:hover:bg-amber-500/15"
            >
              Reintentar
            </button>
          </div>
        )}

        {programs.length > 0 && (
          <div className="mb-6 inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-line bg-surface p-1.5 shadow-sm dark:border-line-dark dark:bg-surface-dark" role="tablist" aria-label="Programa académico">
            {programs.map((program) => {
              const selected = program.slug === activeProgram?.slug
              const count = (program.groups || []).reduce((total, group) => total + (group.materias?.length || 0), 0)
              return (
                <button
                  key={program.slug}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => selectProgram(program.slug)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:px-4 sm:py-2.5 sm:text-sm',
                    selected
                      ? 'bg-brand-600 text-white shadow-md dark:bg-brand-500'
                      : 'text-ink/60 hover:bg-surface2 hover:text-ink dark:text-ink-dark/60 dark:hover:bg-surface2-dark dark:hover:text-ink-dark'
                  )}
                >
                  {program.name}
                  <span className={cn('rounded-full px-2 py-0.5 text-xs', selected ? 'bg-white/20 text-white' : 'bg-surface2 text-ink/50 dark:bg-surface2-dark dark:text-ink-dark/50')}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        )}

        <motion.div
          initial={reduced ? undefined : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.34, delay: 0.06, ease: EASE_OUT }}
          className="mb-3 flex flex-wrap items-center gap-3"
        >
          <div className="relative min-w-[220px] max-w-md flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40 dark:text-ink-dark/40" />
            <Input
              name="buscar"
              className="pl-9 pr-9"
              placeholder={`Buscar en ${activeProgram?.name || 'materias'}…`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda de materias"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink/40 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/40 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {canOrganize && (
            <button
              type="button"
              onClick={() => {
                setOrganizeMode((value) => !value)
                setDragging(null)
                setDropTarget(null)
              }}
              disabled={savingOrder || Boolean(query.trim()) || onlyPending || onlyWorking || onlyInProduction || sortOrder !== 'manual'}
              aria-pressed={organizeMode}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                organizeMode
                  ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                  : 'border-line bg-surface text-ink/60 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:text-ink-dark'
              )}
            >
              {organizeMode ? <Check className="h-4 w-4" /> : <GripVertical className="h-4 w-4" />}
              {savingOrder ? 'Guardando…' : organizeMode ? 'Terminar organización' : 'Organizar materias'}
            </button>
          )}
          {can('course.hidden.view') && (
            <button
              type="button"
              onClick={() => updateParam('ocultas', !showHidden)}
              aria-pressed={showHidden}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors',
                showHidden
                  ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                  : 'border-line bg-surface text-ink/60 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:text-ink-dark'
              )}
            >
              <EyeOff className="h-4 w-4" />
              {showHidden ? 'Mostrando ocultas' : 'Mostrar ocultas'}
            </button>
          )}
        </motion.div>

        <motion.div
          initial={reduced ? undefined : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.3, delay: 0.08, ease: EASE_OUT }}
          className="mb-6 flex flex-wrap items-center gap-2"
        >
          <span className="text-[11px] font-bold uppercase tracking-wider text-ink/55 dark:text-ink-dark/55">Filtrar</span>
          <button
            type="button"
            aria-pressed={onlyPending}
            onClick={() => updateParam('pendientes', !onlyPending)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
              onlyPending
                ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300'
                : 'border-line bg-surface text-ink/55 hover:border-red-200 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/55 dark:hover:border-red-900 dark:hover:text-ink-dark'
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden="true" />
            Con pendientes
          </button>
          <button
            type="button"
            aria-pressed={onlyWorking}
            onClick={() => updateParam('trabajo', !onlyWorking)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
              onlyWorking
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-yellow/40 dark:bg-yellow/15 dark:text-yellow'
                : 'border-line bg-surface text-ink/55 hover:border-amber-200 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/55 dark:hover:border-yellow/30 dark:hover:text-ink-dark'
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
            En trabajo
          </button>
          <button
            type="button"
            aria-pressed={onlyInProduction}
            onClick={() => updateParam('produccion', !onlyInProduction)}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
              onlyInProduction
                ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                : 'border-line bg-surface text-ink/55 hover:border-brand-200 hover:text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/55 dark:hover:border-brand-800 dark:hover:text-ink-dark'
            )}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500" aria-hidden="true" />
            En producción
          </button>
          {(query.trim() || onlyPending || onlyWorking || onlyInProduction) && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-9 items-center gap-1 rounded-full px-2.5 text-xs font-bold text-brand-600 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-brand-300 dark:hover:bg-brand-500/10"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Limpiar filtros
            </button>
          )}
          <label className="ml-auto inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-ink/55 dark:text-ink-dark/55">
            Ordenar
            <select
              value={sortOrder}
              onChange={(event) => updateParam('orden', event.target.value === 'manual' ? '' : event.target.value)}
              className="h-9 rounded-lg border border-line bg-surface px-2 text-xs font-semibold normal-case tracking-normal text-ink/70 outline-none focus:border-brand-400 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/70"
            >
              <option value="manual">Manual</option>
              <option value="nombre">Nombre A–Z</option>
              <option value="avance">Mayor avance</option>
              <option value="pendientes">Más pendientes</option>
            </select>
          </label>
        </motion.div>

        {organizeMode && (
          <div className="mb-7 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/80 px-4 py-3 text-sm text-brand-900 dark:border-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
            <GripVertical className="mt-0.5 h-4 w-4 shrink-0" />
            <p><strong>Mantén presionada una tarjeta</strong> y arrástrala a la posición o ciclo que quieras. Los cambios se guardan automáticamente.</p>
          </div>
        )}

        {!courses ? (
          <motion.div initial={reduced ? undefined : { opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="mb-8 flex items-center gap-2 text-sm font-semibold text-ink/45 dark:text-ink-dark/45">
              <span className={cn('relative inline-flex h-2 w-2 rounded-full bg-brand-500', reduced ? '' : 'animate-pulse')} />
              Cargando tus materias…
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="overflow-hidden rounded-2xl border border-line shadow-sm dark:border-line-dark">
                  <Skeleton className="h-40 rounded-none" />
                  <div className="space-y-2 p-4"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
                </div>
              ))}
            </div>
          </motion.div>
        ) : groups.every((group) => group.cards.length === 0) ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line py-16 text-center dark:border-line-dark">
            <School className="h-10 w-10 text-ink/30 dark:text-ink-dark/30" />
            <p className="font-semibold text-ink/60 dark:text-ink-dark/60">
              {query ? 'No hay materias que coincidan.' : onlyPending || onlyWorking || onlyInProduction ? 'Ninguna materia cumple esos filtros.' : 'No hay materias visibles en este programa.'}
            </p>
            {(query.trim() || onlyPending || onlyWorking || onlyInProduction) && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-bold text-brand-600 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-line-dark dark:bg-surface-dark dark:text-brand-300 dark:hover:bg-brand-500/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <motion.div
            initial={reduced ? undefined : { opacity: 0, y: 8, scale: 0.992 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={reduced ? { duration: 0 } : { duration: 0.36, ease: EASE_OUT }}
            className="space-y-10"
          >
            {groups.map(({ ciclo, cards }) => {
              const activeDropZone = dragging && dropTarget?.ciclo === ciclo
              return (
                <motion.section
                  key={ciclo}
                  data-cycle-zone={ciclo}
                  initial={reduced ? undefined : { opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={reduced ? { duration: 0 } : { duration: 0.38, ease: EASE_OUT }}
                  className={cn(
                    'rounded-2xl transition-[background-color,box-shadow] duration-200',
                    organizeMode && 'p-3 -m-3',
                    activeDropZone && 'bg-brand-50/80 ring-2 ring-brand-300 dark:bg-brand-500/10 dark:ring-brand-700'
                  )}
                >
                  <div className="mb-4 flex items-center gap-2.5">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-ink/60 dark:text-ink-dark/60">{ciclo}</h2>
                    <span className="rounded-full bg-surface2 px-2.5 py-0.5 text-xs font-semibold text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60">{cards.length}</span>
                    <span className="h-px flex-1 bg-line dark:bg-line-dark" />
                  </div>
                  <div className={cn(
                    'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
                    organizeMode && cards.length === 0 && 'min-h-32 rounded-xl border-2 border-dashed border-brand-200 dark:border-brand-800'
                  )}>
                    {cards.map((card, cardIndex) => {
                      const courseId = card.materia.canvas_id
                      const cardKey = courseId == null ? `${activeProgram.slug}:${card.materia.nombre}` : courseId
                      const canvasUrl = card.materia.canvas_url || (courseId == null || !canvasBase ? null : `${canvasBase}/courses/${courseId}`)
                      const editCourse = card.course || (courseId == null ? null : {
                        id: courseId,
                        name: card.materia.nombre,
                        course_code: card.materia.codigo,
                      })
                      return (
                        <motion.div
                          key={cardKey}
                          initial={reduced ? undefined : { opacity: 0, y: 18, scale: 0.965 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={reduced ? { duration: 0 } : { duration: 0.42, delay: 0.05 + Math.min(cardIndex, 11) * 0.04, ease: EASE_OUT }}
                        >
                          <LongPressCourseCard
                            courseId={courseId}
                            ciclo={ciclo}
                            enabled={canOrganize && courseId != null && !query.trim() && !savingOrder}
                            organizeMode={organizeMode}
                            dragging={dragging?.materia.canvas_id === courseId}
                            dropPosition={dropTarget?.targetCourseId === courseId ? dropTarget.position : null}
                            onDragStart={(point) => {
                              setOrganizeMode(true)
                              setDragging(card)
                              updateDropTarget(point, card)
                            }}
                            onDragMove={(point) => updateDropTarget(point, card)}
                            onDragEnd={(point) => finishDrag(card, point, point.cancelled)}
                          >
                            {card.kind === 'course' ? (
                              <CourseCard
                                course={card.course}
                                code={card.materia.codigo}
                                displayName={displayName(card.course, card.materia)}
                                cover={card.cover}
                                meta={card.meta}
                                category={card.materia.category}
                                hidden={!!card.meta?.hidden}
                                summary={summaries[String(courseId)]}
                                progress={progressMap[String(courseId)]}
                                production={productionMap[String(courseId)]}
                                canvasUrl={card.course.html_url || canvasUrl}
                                onEdit={() => setEditing({ course: editCourse, catalogEntry: card.materia, canvasUrl: card.course.html_url || canvasUrl })}
                                onWorkingChange={(saved) => setMetaMap((current) => ({
                                  ...current,
                                  [String(courseId)]: { ...(current[String(courseId)] || {}), ...(saved || {}) },
                                }))}
                              />
                            ) : (
                              <CatalogPlaceholderCard
                                materia={card.materia}
                                meta={card.meta}
                                cover={card.cover}
                                canvasUrl={canvasUrl}
                                canEdit={canOrganize}
                                onEdit={() => setEditing({ course: editCourse, catalogEntry: card.materia, canvasUrl })}
                                canvasUnavailable={Boolean(canvasError)}
                                checking={checking}
                                progress={progressMap[String(courseId)]}
                                summary={summaries[String(courseId)]}
                              />
                            )}
                          </LongPressCourseCard>
                        </motion.div>
                      )
                    })}
                  </div>
                </motion.section>
              )
            })}
          </motion.div>
        )}
      </main>

      {editing && (
        <Suspense fallback={null}>
          <EditCourseDialog
            open={!!editing}
            onOpenChange={(open) => !open && setEditing(null)}
            course={editing.course}
            catalogEntry={editing.catalogEntry}
            canvasUrl={editing.canvasUrl}
            meta={editing.course?.id ? metaMap[String(editing.course.id)] : null}
            cover={editing.course?.id ? coverMap[String(editing.course.id)] : null}
            cicloOptions={cicloOptions}
            categoryOptions={categoryOptions}
            onSaved={load}
          />
        </Suspense>
      )}
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} courses={courseIndex} />
    </div>
  )
}
