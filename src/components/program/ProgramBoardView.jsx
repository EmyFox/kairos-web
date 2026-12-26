import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown, SearchX } from 'lucide-react'
import { PRODUCTION_STATUSES, STAGE_LABELS } from '../../lib/production'
import { cn } from '../../lib/utils'
import { AlertList, EmptyState, PriorityLabel, ProgressBar, StatusPill } from './programUi'
import {
  STATUS_META,
  countCapturedAreas,
  dueMeta,
  overallProgress,
  subjectKey,
  subjectPlanConfigured,
  subjectProductionPath,
  subjectStatus,
} from './programUtils'

function BoardCard({ subject, onOpenSubject, today }) {
  const production = subject.production || {}
  const overall = overallProgress(subject)
  const coverage = countCapturedAreas(subject)
  const due = production.due_date ? dueMeta(production.due_date, production.status === 'aprobado', today) : null
  const openTasks = Number(production.open_tasks) || 0
  const overdueTasks = Number(production.overdue_tasks) || 0
  const alerts = subject.alerts || []
  const productionPath = subjectProductionPath(subject)
  return (
    <article className="group relative rounded-xl border border-line bg-surface p-3 shadow-sm transition-colors hover:border-brand-200 dark:border-line-dark dark:bg-surface-dark dark:hover:border-brand-500/30">
      <button
        type="button"
        onClick={() => onOpenSubject(subject)}
        className="block w-full rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300"
        aria-label={`Ver resumen de ${subject.nombre}`}
      >
        <span className="block text-[13px] font-bold leading-snug text-ink transition-colors group-hover:text-brand-700 group-hover:underline dark:text-ink-dark dark:group-hover:text-brand-300">
          {subject.nombre}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">
          <span>{subject.codigo || 'Sin código'}</span>
          <span>· {subject.ciclo || 'Sin ciclo'}</span>
          {subject.course_id == null && <span>· Sin vincular a Canvas</span>}
        </span>
      </button>

      <div className="mt-2.5">
        {overall == null ? (
          <p className="text-[11px] font-semibold text-ink/60 dark:text-ink-dark/75">Sin avance capturado · {coverage}/6 áreas</p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <ProgressBar value={overall} className="flex-1" />
              <span className={cn('shrink-0 text-[11.5px] font-extrabold tabular-nums', overall >= 100 ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink/80 dark:text-ink-dark/85')}>
                {overall}%
              </span>
            </div>
            <p className="mt-1 text-[10.5px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80">{coverage}/6 áreas con captura</p>
          </>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">
        {due && (
          <span className={cn('font-bold', due.overdue ? 'text-red-700 dark:text-red-300' : due.soon ? 'text-amber-800 dark:text-amber-300' : '')}>
            {due.overdue ? `Vencida · ${due.label}` : `${due.hint} · ${due.label}`}
          </span>
        )}
        {openTasks > 0 && (
          <span className={cn(overdueTasks > 0 && 'text-red-700 dark:text-red-300')}>
            {openTasks} tarea{openTasks === 1 ? '' : 's'}{overdueTasks > 0 ? ` · ${overdueTasks} venc.` : ''}
          </span>
        )}
        {production.stage && (
          <span className="truncate" title={STAGE_LABELS[production.stage] || production.stage}>
            {STAGE_LABELS[production.stage] || production.stage}
          </span>
        )}
      </div>

      {alerts.length > 0 && <AlertList alerts={alerts} max={2} className="mt-2" />}

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-line/70 pt-2 dark:border-line-dark/70">
        <PriorityLabel priority={production.priority} />
        {productionPath ? (
          <Link
            to={productionPath}
            aria-label={`Abrir producción de ${subject.nombre}`}
            title="Abrir producción"
            className="inline-flex min-h-8 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold text-ink/65 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/80 dark:hover:text-brand-300 dark:focus-visible:ring-brand-300"
          >
            Abrir producción
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </Link>
        ) : null}
      </div>
    </article>
  )
}

export default function ProgramBoardView({ groups, onOpenSubject, onClearFilters, hasFilters, today, catalogCount = groups.reduce((sum, group) => sum + group.subjects.length, 0) }) {
  const flat = groups.flatMap((group) => group.subjects)
  const [showUnconfigured, setShowUnconfigured] = useState(null)

  const configuredSubjects = flat.filter((subject) => subjectPlanConfigured(subject))
  const unconfigured = flat.filter((subject) => !subjectPlanConfigured(subject))
  const unconfiguredOpen = showUnconfigured ?? configuredSubjects.length === 0

  if (flat.length === 0) {
    const noCatalog = catalogCount === 0
    return (
      <EmptyState
        icon={SearchX}
        title={noCatalog ? 'Este programa aún no tiene materias en el catálogo' : 'No hay materias con estos filtros'}
        description={noCatalog
          ? 'Cuando el catálogo del programa tenga materias aparecerán aquí.'
          : 'Ajusta la búsqueda o limpia los filtros para volver a ver el tablero.'}
        action={!noCatalog && hasFilters ? (
          <button type="button" onClick={onClearFilters} className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-3 text-xs font-bold text-ink hover:bg-surface2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:bg-surface2-dark">
            Limpiar filtros
          </button>
        ) : null}
      />
    )
  }

  return (
    <div className="p-3 sm:p-4">
      <p className="mb-3 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">
        Agrupado por estado del plan de producción. Solo consulta.
      </p>

      <div className="grid gap-3.5 lg:grid-cols-3">
        {PRODUCTION_STATUSES.map((status) => {
          const columnSubjects = configuredSubjects.filter((subject) => subjectStatus(subject) === status)
          return (
            <section
              key={status}
              aria-label={`Columna ${STATUS_META[status]?.label || status}`}
              className="rounded-2xl border border-line bg-canvas/35 p-2.5 dark:border-line-dark dark:bg-canvas-dark/20"
            >
              <header className="flex items-center justify-between gap-2 px-1.5 pb-2.5 pt-0.5">
                <StatusPill status={status} />
                <span className="text-xs font-extrabold tabular-nums text-ink/65 dark:text-ink-dark/80">{columnSubjects.length}</span>
              </header>
              <div className="space-y-2.5">
                {columnSubjects.map((subject) => (
                  <BoardCard
                    key={subjectKey(subject)}
                    subject={subject}
                    onOpenSubject={onOpenSubject}
                    today={today}
                  />
                ))}
                {columnSubjects.length === 0 && (
                  <p className="rounded-xl border border-dashed border-line px-3 py-7 text-center text-[11.5px] font-semibold text-ink/65 dark:border-line-dark dark:text-ink-dark/80">
                    Sin materias en este estado
                  </p>
                )}
              </div>
            </section>
          )
        })}
      </div>

      {unconfigured.length > 0 && (
        <section className="mt-4 rounded-2xl border border-dashed border-line dark:border-line-dark" aria-label="Materias sin plan de producción">
          <button
            type="button"
            onClick={() => setShowUnconfigured(!unconfiguredOpen)}
            aria-expanded={unconfiguredOpen}
            aria-controls="board-unconfigured-list"
            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300"
          >
            <span className="flex flex-wrap items-center gap-2">
              <StatusPill status="sin_configurar" />
              <span className="text-xs font-extrabold tabular-nums text-ink/65 dark:text-ink-dark/80">{unconfigured.length}</span>
              <span className="text-[11.5px] font-semibold text-ink/65 dark:text-ink-dark/80">Sin plan de producción</span>
            </span>
            <ChevronDown className={cn('h-4 w-4 shrink-0 text-ink/60 transition-transform motion-reduce:transition-none dark:text-ink-dark/75', unconfiguredOpen && 'rotate-180')} aria-hidden="true" />
          </button>
          {unconfiguredOpen && (
            <div id="board-unconfigured-list" className="grid gap-2 border-t border-line/70 p-3 dark:border-line-dark/70 sm:grid-cols-2 xl:grid-cols-3">
              {unconfigured.map((subject) => {
                const overall = overallProgress(subject)
                const productionPath = subjectProductionPath(subject)
                return (
                  <div key={subjectKey(subject)} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 dark:border-line-dark dark:bg-surface-dark">
                    <button
                      type="button"
                      onClick={() => onOpenSubject(subject)}
                      className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300"
                    >
                      <span className="block truncate text-[12.5px] font-bold text-ink dark:text-ink-dark">{subject.nombre}</span>
                      <span className="mt-0.5 block truncate text-[10.5px] font-semibold text-ink/65 dark:text-ink-dark/80">
                        {subject.codigo || 'Sin código'} · {subject.ciclo || 'Sin ciclo'}
                        {subject.course_id == null ? ' · Sin vincular a Canvas' : ''}
                        {overall != null ? ` · Avance ${overall}%` : ' · Sin avance capturado'}
                      </span>
                    </button>
                    {productionPath ? (
                      <Link
                        to={productionPath}
                        className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-bold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:bg-brand-500/10 dark:focus-visible:ring-brand-300"
                      >
                        Abrir producción
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
