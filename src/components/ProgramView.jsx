import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { CalendarClock, CalendarRange, Columns3, LayoutGrid, RefreshCw, Table2 } from 'lucide-react'
import { createProgramUpdate, deleteProgramUpdate, getProgramOverview } from '../api'
import { useAuth } from '../auth'
import { todayIso } from '../lib/production'
import { cn } from '../lib/utils'
import TopBar from './TopBar'
import ProgramHeader from './program/ProgramHeader'
import ProgramPulse from './program/ProgramPulse'
import ProgramToolbar from './program/ProgramToolbar'
import ProgressMatrixView from './program/ProgressMatrixView'
import ProgramTableView from './program/ProgramTableView'
import ProgramBoardView from './program/ProgramBoardView'
import ProgramCalendarView from './program/ProgramCalendarView'
import ProgramTimelineView from './program/ProgramTimelineView'
import ProgramTasksSection from './program/ProgramTasksSection'
import SubjectPeek from './program/SubjectPeek'
import ProgramUpdatesDrawer from './program/ProgramUpdatesDrawer'
import { CARD } from './program/programUi'
import { useProgramUrlState } from './program/useProgramUrlState'
import {
  buildProgramStats,
  buildSubjectsCsv,
  computeAreaAverages,
  downloadCsv,
  filterSubjects,
  groupByCiclo,
  hasSubjectFilters,
  parseOrder,
  sortSubjects,
  subjectKey,
} from './program/programUtils'

const VIEW_ITEMS = [
  { id: 'avances', label: 'Avances', icon: LayoutGrid },
  { id: 'tabla', label: 'Tabla', icon: Table2 },
  { id: 'tablero', label: 'Tablero', icon: Columns3 },
  { id: 'calendario', label: 'Calendario', icon: CalendarClock },
  { id: 'cronograma', label: 'Cronograma', icon: CalendarRange },
]

export default function ProgramView() {
  const { slug } = useParams()
  const { pathname } = useLocation()
  const { can } = useAuth()
  const canManageUpdates = can('course.production.manage')
  const { view, q, estado, ciclo, alertas, riesgo, orden, mes, update, clearFilters, clearScopeFilters, viewSearch } = useProgramUrlState()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)
  const [peekKey, setPeekKey] = useState(null)
  const [updatesOpen, setUpdatesOpen] = useState(false)

  const load = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    setError(null)
    try {
      setData(await getProgramOverview(slug))
    } catch (loadError) {
      setError(loadError?.message || 'No se pudo cargar el programa.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [slug])

  useEffect(() => {
    setData(null)
    setPeekKey(null)
    setUpdatesOpen(false)
    load()
  }, [load])

  const subjects = useMemo(() => data?.subjects || [], [data])
  const tasks = useMemo(() => data?.tasks || [], [data])
  const updates = useMemo(() => data?.updates || [], [data])
  const today = todayIso()

  const filters = useMemo(() => ({ q, estado, ciclo, alertas, riesgo }), [q, estado, ciclo, alertas, riesgo])
  const filtersActive = useMemo(() => hasSubjectFilters(filters), [filters])

  const cycles = useMemo(() => [...new Set(subjects.map((subject) => subject.ciclo).filter(Boolean))], [subjects])
  const filteredSubjects = useMemo(() => filterSubjects(subjects, filters, today), [subjects, filters, today])
  const orderedSubjects = useMemo(() => sortSubjects(filteredSubjects, orden), [filteredSubjects, orden])
  const groups = useMemo(() => groupByCiclo(orderedSubjects), [orderedSubjects])
  const areaAverages = useMemo(() => computeAreaAverages(orderedSubjects), [orderedSubjects])
  // El pulso resume el alcance de búsqueda y ciclo; los filtros de estado y riesgo actúan como interruptores sobre él.
  const pulseScope = useMemo(() => filterSubjects(subjects, { q, ciclo }, today), [subjects, q, ciclo, today])
  const stats = useMemo(() => buildProgramStats(pulseScope, today), [pulseScope, today])
  const peekSubject = useMemo(() => (peekKey ? subjects.find((subject) => subjectKey(subject) === peekKey) || null : null), [subjects, peekKey])
  const views = useMemo(() => VIEW_ITEMS.map((item) => ({ ...item, href: `${pathname}${viewSearch(item.id)}` })), [pathname, viewSearch])

  const openSubject = useCallback((subject) => setPeekKey(subjectKey(subject)), [])
  const closePeek = useCallback(() => setPeekKey(null), [])

  const handleSortArea = useCallback((area) => {
    const current = parseOrder(orden)
    const dir = current?.area === area ? (current.dir === 'desc' ? 'asc' : 'desc') : 'desc'
    update({ orden: `area:${area}:${dir}` })
  }, [orden, update])

  const exportCsv = useCallback(() => {
    if (orderedSubjects.length === 0) return
    try {
      const safeSlug = String(data?.program?.slug || slug || 'programa').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'programa'
      const csv = buildSubjectsCsv(orderedSubjects)
      downloadCsv(`programa-${safeSlug}-${today}.csv`, csv)
      toast.success(`Se exportaron ${orderedSubjects.length} materia${orderedSubjects.length === 1 ? '' : 's'} visibles a CSV.`)
    } catch (exportError) {
      toast.error(exportError?.message || 'No se pudo exportar el CSV.')
    }
  }, [data, orderedSubjects, slug, today])

  const createUpdate = useCallback(async (payload) => {
    const created = await createProgramUpdate(slug, payload)
    setData((current) => (current ? { ...current, updates: [created, ...(current.updates || [])] } : current))
    toast.success('Aviso publicado.')
  }, [slug])

  const deleteUpdate = useCallback(async (updateItem) => {
    await deleteProgramUpdate(updateItem.id)
    setData((current) => (current ? { ...current, updates: (current.updates || []).filter((item) => item.id !== updateItem.id) } : current))
    toast.success('Aviso eliminado.')
  }, [])

  const busy = loading || refreshing
  const showSkeleton = loading && !data

  return (
    <div className="min-h-screen bg-canvas dark:bg-canvas-dark">
      <TopBar />
      <main id="main-content" className="mx-auto max-w-[1500px] space-y-4 px-3 py-5 sm:px-6 sm:py-6">
        <ProgramHeader
          program={data?.program}
          subjectCount={subjects.length}
          exportCount={orderedSubjects.length}
          loading={busy}
          updates={updates}
          onOpenUpdates={() => setUpdatesOpen(true)}
          onExport={data ? exportCsv : undefined}
          onRefresh={() => load({ silent: Boolean(data) })}
        />

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            <span>{data ? `No se pudieron actualizar los datos; se muestra la última lectura. ${error}` : error}</span>
            <button
              type="button"
              onClick={() => load({ silent: Boolean(data) })}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-300 bg-surface px-3 text-xs font-bold text-red-700 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-red-500/40 dark:bg-surface-dark dark:text-red-300 dark:hover:bg-red-500/10"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin motion-reduce:animate-none')} aria-hidden="true" />
              Reintentar
            </button>
          </div>
        )}

        {showSkeleton ? (
          <div className="space-y-4" aria-busy="true" aria-label="Cargando programa">
            <div className="h-20 rounded-2xl border border-line bg-surface motion-safe:animate-pulse dark:border-line-dark dark:bg-surface-dark" />
            <div className="h-80 rounded-2xl border border-line bg-surface motion-safe:animate-pulse dark:border-line-dark dark:bg-surface-dark" />
          </div>
        ) : data ? (
          <>
            <ProgramPulse
              stats={stats}
              estado={estado}
              onEstadoChange={(value) => update({ estado: value })}
              riesgo={riesgo}
              onRiesgoChange={(value) => update({ riesgo: value })}
            />

            <section className={cn(CARD, 'overflow-visible')} aria-label="Avances y vistas del programa">
              <ProgramToolbar
                views={views}
                view={view}
                q={q}
                onQueryChange={(value) => update({ q: value })}
                estado={estado}
                onEstadoChange={(value) => update({ estado: value })}
                ciclo={ciclo}
                cicloOptions={cycles}
                onCicloChange={(value) => update({ ciclo: value })}
                alertas={alertas}
                onAlertasChange={(value) => update({ alertas: value })}
                riesgo={riesgo}
                onRiesgoChange={(value) => update({ riesgo: value })}
                orden={orden}
                onOrdenChange={(value) => update({ orden: value })}
                onClearFilters={clearFilters}
                onClearScopeFilters={clearScopeFilters}
                resultCount={orderedSubjects.length}
                totalCount={subjects.length}
              />

              <div className="border-t border-line dark:border-line-dark">
                {view === 'avances' && (
                  <ProgressMatrixView
                    groups={groups}
                    areaAverages={areaAverages}
                    onOpenSubject={openSubject}
                    onSortArea={handleSortArea}
                    orden={orden}
                    onClearFilters={clearFilters}
                    hasFilters={filtersActive}
                    totalSubjects={orderedSubjects.length}
                    catalogCount={subjects.length}
                  />
                )}
                {view === 'tabla' && (
                  <ProgramTableView
                    groups={groups}
                    onOpenSubject={openSubject}
                    onClearFilters={clearFilters}
                    hasFilters={filtersActive}
                    today={today}
                    catalogCount={subjects.length}
                  />
                )}
                {view === 'tablero' && (
                  <ProgramBoardView
                    groups={groups}
                    onOpenSubject={openSubject}
                    onClearFilters={clearFilters}
                    hasFilters={filtersActive}
                    today={today}
                    catalogCount={subjects.length}
                  />
                )}
                {view === 'calendario' && (
                  <ProgramCalendarView
                    subjects={orderedSubjects}
                    tasks={tasks}
                    filters={filters}
                    mes={mes}
                    onMesChange={(value) => update({ mes: value })}
                    today={today}
                    onOpenSubject={openSubject}
                    onClearFilters={clearFilters}
                    hasFilters={filtersActive}
                  />
                )}
                {view === 'cronograma' && (
                  <ProgramTimelineView
                    subjects={orderedSubjects}
                    tasks={tasks}
                    filters={filters}
                    today={today}
                    onOpenSubject={openSubject}
                    onClearFilters={clearFilters}
                    hasFilters={filtersActive}
                  />
                )}
              </div>
            </section>

            <ProgramTasksSection tasks={tasks} today={today} hasFilters={filtersActive} />

            <SubjectPeek subject={peekSubject} onClose={closePeek} />

            <ProgramUpdatesDrawer
              open={updatesOpen}
              onOpenChange={setUpdatesOpen}
              updates={updates}
              canManage={canManageUpdates}
              onCreate={createUpdate}
              onDelete={deleteUpdate}
            />
          </>
        ) : null}
      </main>
    </div>
  )
}
