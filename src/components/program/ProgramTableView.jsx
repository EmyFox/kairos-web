import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown, ChevronRight, SearchX } from 'lucide-react'
import { STAGE_LABELS, formatDate } from '../../lib/production'
import { cn } from '../../lib/utils'
import {
  AlertList,
  DetailStat,
  EmptyState,
  FOCUS_RING,
  PriorityLabel,
  ProgressBar,
  StatusControl,
} from './programUi'
import {
  countCapturedAreas,
  dueMeta,
  overallProgress,
  subjectKey,
  subjectPlanConfigured,
  subjectProductionPath,
} from './programUtils'

function cycleAverage(subjects) {
  const values = subjects.map((subject) => overallProgress(subject)).filter((value) => value != null)
  if (values.length === 0) return null
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
}

function detailIdFor(key, suffix) {
  return `subject-detail-${suffix}-${String(key).replace(/[^a-zA-Z0-9_-]/g, '_')}`
}

function EmptyLabel({ text }) {
  return (
    <span className="text-[12px] font-semibold text-ink/60 dark:text-ink-dark/75" title={text}>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{text}</span>
    </span>
  )
}

function ExpandedDetails({ subject }) {
  const production = subject.production || {}
  const configured = subjectPlanConfigured(subject)
  const checklist = subject.checklist || { modules: 0, listos: 0, avance: 0 }
  const productionPath = subjectProductionPath(subject)
  const openTasks = Number(production.open_tasks) || 0
  const overdueTasks = Number(production.overdue_tasks) || 0
  const coverage = countCapturedAreas(subject)
  return (
    <div className="rounded-xl border border-line bg-surface/75 p-3.5 dark:border-line-dark dark:bg-surface-dark/50">
      <dl className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3 xl:grid-cols-4">
        <DetailStat label="Prioridad">{configured ? <PriorityLabel priority={production.priority} /> : 'Sin plan'}</DetailStat>
        <DetailStat label="Etapa">{configured ? STAGE_LABELS[production.stage] || 'Sin etapa' : 'Sin plan'}</DetailStat>
        <DetailStat label="Tareas">
          {openTasks > 0 ? (
            <span className={cn(overdueTasks > 0 && 'text-red-700 dark:text-red-300')}>
              {openTasks} abierta{openTasks === 1 ? '' : 's'}
              {overdueTasks > 0 ? ` · ${overdueTasks} vencida${overdueTasks === 1 ? '' : 's'}` : ''}
            </span>
          ) : 'Sin tareas abiertas'}
        </DetailStat>
        <DetailStat label="Pendientes activos">{Number(subject.pending_count) || 0}</DetailStat>
        <DetailStat label="Checklist de integración">
          {checklist.modules > 0 ? `${checklist.listos}/${checklist.modules} módulos · ${Math.round(checklist.avance || 0)}%` : 'Sin iniciar'}
        </DetailStat>
        <DetailStat label="Cobertura de áreas">{coverage}/6 áreas con captura</DetailStat>
        <DetailStat label="Fecha de brief">{configured && production.brief_date ? formatDate(production.brief_date) : '—'}</DetailStat>
        <DetailStat label="Próxima tarea">{configured && production.next_task_due ? formatDate(production.next_task_due) : '—'}</DetailStat>
        <DetailStat label="Producción">
          {productionPath ? (
            <Link to={productionPath} className={cn('inline-flex items-center gap-1 rounded font-bold text-brand-700 hover:underline dark:text-brand-300', FOCUS_RING)}>
              Abrir producción
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : 'Sin vincular a Canvas'}
        </DetailStat>
      </dl>
    </div>
  )
}

function DueCell({ subject, today }) {
  const configured = subjectPlanConfigured(subject)
  const production = subject.production || {}
  const due = configured && production.due_date ? dueMeta(production.due_date, production.status === 'aprobado', today) : null
  const openTasks = Number(production.open_tasks) || 0
  const overdueTasks = Number(production.overdue_tasks) || 0
  if (!due && openTasks === 0) {
    return <EmptyLabel text="Sin entrega ni tareas abiertas" />
  }
  return (
    <div className="space-y-0.5">
      {due && (
        <>
          <p className={cn('text-[12px] font-bold tabular-nums', due.overdue ? 'text-red-700 dark:text-red-300' : 'text-ink/85 dark:text-ink-dark/90')}>{due.label}</p>
          <p className={cn('text-[10.5px] font-semibold', due.overdue ? 'text-red-700 dark:text-red-300' : due.soon ? 'text-amber-800 dark:text-amber-300' : 'text-ink/65 dark:text-ink-dark/80')}>
            {due.hint}
          </p>
        </>
      )}
      {openTasks > 0 && (
        <p className={cn('text-[10.5px] font-semibold', overdueTasks > 0 ? 'text-red-700 dark:text-red-300' : 'text-ink/65 dark:text-ink-dark/80')}>
          {openTasks} tarea{openTasks === 1 ? '' : 's'} abierta{openTasks === 1 ? '' : 's'}
          {overdueTasks > 0 ? ` · ${overdueTasks} vencida${overdueTasks === 1 ? '' : 's'}` : ''}
        </p>
      )}
    </div>
  )
}

function CoverageCell({ overall, coverage }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        {overall == null ? (
          <EmptyLabel text="Sin avance capturado" />
        ) : (
          <>
            <span className={cn('text-[11.5px] font-extrabold tabular-nums', overall >= 100 ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink/85 dark:text-ink-dark/90')}>
              {overall}%
            </span>
            <ProgressBar value={overall} className="w-16" />
          </>
        )}
      </div>
      <span className="text-[10.5px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80">{coverage}/6 áreas</span>
    </div>
  )
}

export default function ProgramTableView({ groups, onOpenSubject, onClearFilters, hasFilters, today, catalogCount = groups.reduce((sum, group) => sum + group.subjects.length, 0) }) {
  const [collapsed, setCollapsed] = useState(() => new Set())
  const [expanded, setExpanded] = useState(() => new Set())

  const toggleCollapsed = (ciclo) => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(ciclo)) next.delete(ciclo)
      else next.add(ciclo)
      return next
    })
  }
  const toggleExpanded = (key) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  if (groups.length === 0) {
    const noCatalog = catalogCount === 0
    return (
      <EmptyState
        icon={SearchX}
        title={noCatalog ? 'Este programa aún no tiene materias en el catálogo' : 'No hay materias con estos filtros'}
        description={noCatalog
          ? 'Cuando el catálogo del programa tenga materias aparecerán aquí.'
          : 'Ajusta la búsqueda o limpia los filtros para volver a ver el tracker completo.'}
        action={!noCatalog && hasFilters ? (
          <button type="button" onClick={onClearFilters} className={cn('inline-flex h-10 items-center rounded-lg border border-line bg-surface px-3 text-xs font-bold text-ink hover:bg-surface2 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:bg-surface2-dark', FOCUS_RING)}>
            Limpiar filtros
          </button>
        ) : null}
      />
    )
  }

  return (
    <div>
      {/* Tabla (escritorio) */}
      <div className="uax-scrollbar hidden max-h-[calc(100dvh-11rem)] overflow-auto [scroll-padding-top:3.25rem] lg:block">
        <table className="w-full min-w-[1040px] border-separate border-spacing-0 text-left">
          <caption className="sr-only">Tracker de materias del programa agrupadas por ciclo. Solo consulta.</caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-30 w-[300px] min-w-[260px] border-b border-r border-line bg-surface px-4 py-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-ink/65 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/80">Materia</th>
              <th scope="col" className="sticky top-0 z-20 w-[140px] border-b border-line bg-surface px-3 py-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-ink/65 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/80">Estado</th>
              <th scope="col" className="sticky top-0 z-20 w-[150px] border-b border-line bg-surface px-3 py-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-ink/65 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/80">Avance</th>
              <th scope="col" className="sticky top-0 z-20 w-[176px] border-b border-line bg-surface px-3 py-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-ink/65 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/80">Entrega / tareas</th>
              <th scope="col" className="sticky top-0 z-20 w-[220px] border-b border-line bg-surface px-3 py-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-ink/65 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/80">Alertas</th>
              <th scope="col" className="sticky top-0 z-20 w-[60px] border-b border-line bg-surface px-3 py-2.5">
                <span className="sr-only">Abrir producción</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => {
              const isCollapsed = collapsed.has(group.ciclo)
              const avg = cycleAverage(group.subjects)
              const capturedInCycle = group.subjects.filter((subject) => overallProgress(subject) != null).length
              return (
                <Fragment key={group.ciclo}>
                  <tr>
                    <th colSpan={6} scope="colgroup" className="border-b border-line bg-canvas px-4 py-1.5 text-left font-normal dark:border-line-dark dark:bg-canvas-dark">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <button
                          type="button"
                          onClick={() => toggleCollapsed(group.ciclo)}
                          aria-expanded={!isCollapsed}
                          className={cn('inline-flex min-h-8 items-center gap-1.5 rounded-md py-1 text-[11.5px] font-extrabold text-ink/80 transition-colors hover:text-ink dark:text-ink-dark/85 dark:hover:text-ink-dark', FOCUS_RING)}
                        >
                          <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-150 motion-reduce:transition-none', isCollapsed && '-rotate-90')} aria-hidden="true" />
                          {group.ciclo}
                          <span className="font-semibold text-ink/65 dark:text-ink-dark/80">
                            · {group.subjects.length} materia{group.subjects.length === 1 ? '' : 's'} · {capturedInCycle} con avance capturado
                          </span>
                        </button>
                        <span className="text-[11px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80">
                          Promedio del ciclo: <strong className="font-extrabold text-ink/85 dark:text-ink-dark/90">{avg == null ? '—' : `${avg}%`}</strong>
                        </span>
                      </div>
                    </th>
                  </tr>
                  {!isCollapsed && group.subjects.map((subject) => {
                    const key = subjectKey(subject)
                    const detailId = detailIdFor(key, 'table')
                    const configured = subjectPlanConfigured(subject)
                    const overall = overallProgress(subject)
                    const coverage = countCapturedAreas(subject)
                    const productionPath = subjectProductionPath(subject)
                    const isExpanded = expanded.has(key)
                    const alerts = subject.alerts || []
                    return (
                      <Fragment key={key}>
                        <tr className="group/row">
                          <td className="sticky left-0 z-10 max-w-[340px] border-b border-r border-line/70 bg-surface px-4 py-3 align-middle transition-colors group-hover/row:bg-canvas dark:border-line-dark/70 dark:bg-surface-dark dark:group-hover/row:bg-canvas-dark">
                            <div className="flex items-start gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleExpanded(key)}
                                aria-expanded={isExpanded}
                                aria-controls={detailId}
                                aria-label={`${isExpanded ? 'Ocultar' : 'Ver'} detalle de ${subject.nombre}`}
                                className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink/60 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/75 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
                              >
                                <ChevronRight className={cn('h-4 w-4 transition-transform duration-150 motion-reduce:transition-none', isExpanded && 'rotate-90')} aria-hidden="true" />
                              </button>
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onOpenSubject(subject)}
                                  className="block max-w-[290px] rounded-sm text-left text-[13px] font-bold leading-snug text-ink transition-colors hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark dark:hover:text-brand-300 dark:focus-visible:ring-brand-300"
                                >
                                  {subject.nombre}
                                </button>
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">
                                  <span>{subject.codigo || 'Sin código'}</span>
                                  {subject.course_id == null && (
                                    <span className="rounded border border-dashed border-line px-1 py-px text-[9.5px] font-bold uppercase tracking-wide text-ink/65 dark:border-line-dark dark:text-ink-dark/80">Sin vincular a Canvas</span>
                                  )}
                                  {!configured && (
                                    <span className="rounded border border-dashed border-line px-1 py-px text-[9.5px] font-bold uppercase tracking-wide text-ink/65 dark:border-line-dark dark:text-ink-dark/80">Sin plan</span>
                                  )}
                                  {subject.hidden && <span>· Oculta</span>}
                                  {subject.working && <span>· Trabajando</span>}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap border-b border-line/70 px-3 py-3 align-middle dark:border-line-dark/70">
                            <StatusControl subject={subject} />
                          </td>
                          <td className="border-b border-line/70 px-3 py-3 align-middle dark:border-line-dark/70">
                            <CoverageCell overall={overall} coverage={coverage} />
                          </td>
                          <td className="border-b border-line/70 px-3 py-3 align-middle dark:border-line-dark/70">
                            <DueCell subject={subject} today={today} />
                          </td>
                          <td className="max-w-[230px] border-b border-line/70 px-3 py-3 align-middle dark:border-line-dark/70">
                            {alerts.length > 0 ? <AlertList alerts={alerts} max={2} /> : <EmptyLabel text="Sin alertas" />}
                          </td>
                          <td className="border-b border-line/70 px-3 py-3 text-right align-middle dark:border-line-dark/70">
                            {productionPath ? (
                              <Link
                                to={productionPath}
                                title="Abrir producción"
                                aria-label={`Abrir producción de ${subject.nombre}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink/60 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/75 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
                              >
                                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                              </Link>
                            ) : <EmptyLabel text="Sin vincular a Canvas" />}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr id={detailId} className="bg-canvas/20 dark:bg-canvas-dark/10">
                            <td colSpan={6} className="border-b border-line/70 px-4 pb-4 pt-1 dark:border-line-dark/70">
                              <ExpandedDetails subject={subject} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Tarjetas (móvil y tablet) */}
      <div className="lg:hidden">
        {groups.map((group) => {
          const isCollapsed = collapsed.has(group.ciclo)
          return (
            <div key={group.ciclo}>
              <button
                type="button"
                onClick={() => toggleCollapsed(group.ciclo)}
                aria-expanded={!isCollapsed}
                className="flex min-h-11 w-full items-center gap-1.5 border-y border-line bg-canvas/50 px-4 py-2 text-left text-[11.5px] font-extrabold text-ink/80 first:border-t-0 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark/85"
              >
                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform motion-reduce:transition-none', isCollapsed && '-rotate-90')} aria-hidden="true" />
                {group.ciclo}
                <span className="font-semibold text-ink/65 dark:text-ink-dark/80">· {group.subjects.length}</span>
              </button>
              {!isCollapsed && group.subjects.map((subject) => {
                const key = subjectKey(subject)
                const detailId = detailIdFor(key, 'cards')
                const configured = subjectPlanConfigured(subject)
                const production = subject.production || {}
                const overall = overallProgress(subject)
                const coverage = countCapturedAreas(subject)
                const productionPath = subjectProductionPath(subject)
                const isExpanded = expanded.has(key)
                const alerts = subject.alerts || []
                const due = configured && production.due_date ? dueMeta(production.due_date, production.status === 'aprobado', today) : null
                const openTasks = Number(production.open_tasks) || 0
                const overdueTasks = Number(production.overdue_tasks) || 0
                return (
                  <article key={key} className="border-b border-line/80 px-4 py-3.5 last:border-b-0 dark:border-line-dark/70">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenSubject(subject)}
                        className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300"
                      >
                        <span className="block text-[13.5px] font-bold leading-snug text-ink dark:text-ink-dark">{subject.nombre}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">
                          <span>{subject.codigo || 'Sin código'}</span>
                          {subject.course_id == null && <span>· Sin vincular a Canvas</span>}
                          {!configured && <span>· Sin plan</span>}
                        </span>
                      </button>
                      <StatusControl subject={subject} className="shrink-0" />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      {overall != null ? (
                        <span className="inline-flex items-center gap-1.5">
                          <ProgressBar value={overall} className="w-16" />
                          <span className="text-[11.5px] font-extrabold tabular-nums text-ink dark:text-ink-dark">{overall}%</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">Sin avance capturado</span>
                      )}
                      <span className="text-[10.5px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80">{coverage}/6 áreas</span>
                      {due && (
                        <span className={cn('text-[11.5px] font-bold', due.overdue ? 'text-red-700 dark:text-red-300' : due.soon ? 'text-amber-800 dark:text-amber-300' : 'text-ink/70 dark:text-ink-dark/80')}>
                          {due.hint}
                        </span>
                      )}
                      {openTasks > 0 && (
                        <span className={cn('text-[11px] font-semibold', overdueTasks > 0 ? 'text-red-700 dark:text-red-300' : 'text-ink/65 dark:text-ink-dark/80')}>
                          {openTasks} tarea{openTasks === 1 ? '' : 's'}{overdueTasks > 0 ? ` · ${overdueTasks} vencida${overdueTasks === 1 ? '' : 's'}` : ''}
                        </span>
                      )}
                    </div>

                    {alerts.length > 0 && <AlertList alerts={alerts} max={2} className="mt-2" />}

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleExpanded(key)}
                        aria-expanded={isExpanded}
                        aria-controls={detailId}
                        className="inline-flex min-h-10 items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-bold text-ink/70 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/80 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
                      >
                        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform motion-reduce:transition-none', isExpanded && 'rotate-180')} aria-hidden="true" />
                        {isExpanded ? 'Ocultar detalle' : 'Ver detalle'}
                      </button>
                      {productionPath && (
                        <Link
                          to={productionPath}
                          className="inline-flex min-h-10 items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-bold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:focus-visible:ring-brand-300"
                        >
                          Abrir producción
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                    </div>

                    {isExpanded && <div id={detailId} className="mt-2.5"><ExpandedDetails subject={subject} /></div>}
                  </article>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
