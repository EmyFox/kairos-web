import { NavLink } from 'react-router-dom'
import { AlertCircle, ArrowRight, CalendarClock, ClipboardList, Gauge, History, ListChecks, Network, Play } from 'lucide-react'
import { cn } from '../lib/utils'
import { MODE_LABELS } from './ProgressBadge'
import { STAGE_LABELS, STATUS_LABELS, formatDate, isOverdue } from '../lib/production'

const TYPE_LABELS = { module: 'Módulo', item: 'Recurso', page: 'Página', assignment: 'Tarea' }

function RailKpi({ icon: Icon, label, value, detail, to, onClick, ariaLabel }) {
  const body = (
    <>
      <span className="flex items-center gap-1 text-[8.5px] font-bold uppercase tracking-[0.1em] text-ink/55 dark:text-ink-dark/55">
        <Icon className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
        {label}
      </span>
      <span className="mt-0.5 block text-[15px] font-extrabold leading-none tabular-nums text-ink dark:text-ink-dark">{value}</span>
      <span className="mt-0.5 block text-[8.5px] font-semibold leading-tight text-ink/55 line-clamp-2 dark:text-ink-dark/55">{detail}</span>
    </>
  )
  const classes = 'flex min-w-0 flex-col rounded-lg border border-line/50 bg-canvas/40 px-2 py-1.5 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-line-dark/50 dark:bg-canvas-dark/30 dark:hover:border-brand-800 dark:hover:bg-brand-500/10'
  if (to) {
    return (
      <NavLink to={to} aria-label={ariaLabel} className={classes}>
        {body}
      </NavLink>
    )
  }
  return (
    <button type="button" onClick={onClick} aria-label={ariaLabel} className={classes}>
      {body}
    </button>
  )
}

/** Resumen compacto de la materia: vive bajo "En esta página" en escritorio y en flujo en móvil. */
export default function CourseRailSummary({
  courseId,
  progress,
  summary,
  checklist,
  production,
  team,
  recents = [],
  currentPath,
  onConfigure,
  onOpenDrawer,
  loading = false,
  className,
}) {
  // El avance principal en el espacio DW es el de Integración web (course_progress);
  // el promedio de las seis áreas de producción se consulta dentro de Producción.
  const percent = progress ? Math.round(progress.computed?.percent ?? progress.manual_percent ?? 0) : null
  const productionConfigured = Boolean(production?.plan_configured)
  const productionOverdue = production?.due_date && production?.status !== 'aprobado' ? isOverdue(production.due_date, false) : false
  const pending = summary?.pending_count || 0
  const byStatus = summary?.by_status || {}
  const pendingParts = [
    byStatus.pendiente ? `${byStatus.pendiente} pend.` : null,
    byStatus.faltante ? `${byStatus.faltante} falt.` : null,
    byStatus.en_trabajo ? `${byStatus.en_trabajo} en trabajo` : null,
    byStatus.correccion ? `${byStatus.correccion} correc.` : null,
  ].filter(Boolean)
  const pendingDetail = pending > 0 ? (pendingParts.join(' · ') || 'Requieren atención') : 'Sin pendientes activos'
  const checklistModules = checklist?.modules || 0
  const checklistReady = checklist?.listos || 0
  const checklistPercent = Math.round(checklist?.avance || 0)
  const people = team?.people_count || 0
  const roles = team?.roles_filled || 0

  const visibleRecents = recents.filter((item) => item.to !== currentPath)
  const continueItem = visibleRecents[0] || null
  const recentItems = visibleRecents.slice(1, 4)

  if (loading) {
    return (
      <aside
        data-home-rail
        aria-busy="true"
        aria-label="Cargando inicio de la materia"
        className={cn(
          'pointer-events-auto rounded-xl border border-line/60 bg-surface/95 p-2.5 shadow-sm backdrop-blur-xl dark:border-line-dark/60 dark:bg-surface-dark/90',
          className
        )}
      >
        <div className="space-y-2.5 motion-safe:animate-pulse">
          <div className="space-y-1.5">
            <div className="h-2 w-2/3 rounded bg-surface2 dark:bg-surface2-dark" />
            <div className="h-11 rounded-lg bg-surface2/80 dark:bg-surface2-dark/80" />
          </div>
          <div className="space-y-1 border-t border-line/50 pt-2 dark:border-line-dark/50">
            <div className="h-2 w-1/2 rounded bg-surface2 dark:bg-surface2-dark" />
            <div className="h-7 rounded-md bg-surface2/70 dark:bg-surface2-dark/70" />
          </div>
          <div className="grid grid-cols-2 gap-1.5 border-t border-line/50 pt-2 dark:border-line-dark/50">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="h-14 rounded-lg bg-surface2/70 dark:bg-surface2-dark/70" />
            ))}
          </div>
        </div>
      </aside>
    )
  }

  return (
    <aside
      data-home-rail
      aria-label="Inicio de la materia"
      className={cn(
        'pointer-events-auto rounded-xl border border-line/60 bg-surface/95 p-2.5 shadow-sm backdrop-blur-xl dark:border-line-dark/60 dark:bg-surface-dark/90',
        className
      )}
    >
      <div className="space-y-2.5">
        {continueItem && (
          <div>
            <p className="px-1 text-[9px] font-bold uppercase tracking-[0.12em] text-ink/55 dark:text-ink-dark/55">Continuar donde lo dejaste</p>
            <NavLink
              to={continueItem.to}
              className="group mt-1 flex items-start gap-2 rounded-lg border border-brand-200/60 bg-brand-50/50 px-2 py-1.5 transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-brand-500/20 dark:bg-brand-500/10 dark:hover:bg-brand-500/15"
            >
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-500 text-white" aria-hidden="true">
                <Play className="h-3 w-3" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block line-clamp-2 text-[11px] font-bold leading-snug text-ink dark:text-ink-dark">{continueItem.label}</span>
                <span className="mt-0.5 block text-[9px] font-semibold text-ink/55 dark:text-ink-dark/55">{TYPE_LABELS[continueItem.type] || 'Recurso'}</span>
              </span>
              <ArrowRight className="mt-1 h-3 w-3 shrink-0 text-ink/30 transition-transform group-hover:translate-x-0.5 dark:text-ink-dark/30" aria-hidden="true" />
            </NavLink>
          </div>
        )}

        {recentItems.length > 0 && (
          <div className={cn((continueItem || recentItems.length > 0) && 'border-t border-line/50 pt-2 dark:border-line-dark/50')}>
            <p className="flex items-center gap-1 px-1 text-[9px] font-bold uppercase tracking-[0.12em] text-ink/55 dark:text-ink-dark/55">
              <History className="h-2.5 w-2.5" aria-hidden="true" />
              Recientes
            </p>
            <div className="mt-1 space-y-0.5">
              {recentItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className="flex items-start gap-1.5 rounded-md px-1.5 py-1 transition-colors hover:bg-surface2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-surface2-dark"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[8px] font-bold uppercase tracking-[0.1em] text-ink/55 dark:text-ink-dark/55">{TYPE_LABELS[item.type] || 'Recurso'}</span>
                    <span className="block truncate text-[10px] font-semibold text-ink/80 dark:text-ink-dark/80">{item.label}</span>
                  </span>
                </NavLink>
              ))}
            </div>
          </div>
        )}

        {productionConfigured && (
          <div className="border-t border-line/50 pt-2 dark:border-line-dark/50">
            <NavLink
              to={`/course/${courseId}/produccion`}
              className="block rounded-lg border border-line/60 bg-canvas/40 px-2 py-1.5 transition-colors hover:border-brand-200 hover:bg-brand-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-line-dark/60 dark:bg-canvas-dark/30 dark:hover:border-brand-800 dark:hover:bg-brand-500/10"
            >
              <span className="flex items-center gap-1.5">
                <ListChecks className="h-2.5 w-2.5 text-brand-600 dark:text-brand-300" aria-hidden="true" />
                <span className="text-[8.5px] font-bold uppercase tracking-[0.1em] text-ink/55 dark:text-ink-dark/55">Producción</span>
                <ArrowRight className="ml-auto h-3 w-3 text-ink/30 dark:text-ink-dark/30" aria-hidden="true" />
              </span>
              <span className="mt-0.5 block truncate text-[10px] font-bold text-ink/80 dark:text-ink-dark/80">
                {STATUS_LABELS[production.status] || production.status} · {STAGE_LABELS[production.stage] || 'Sin etapa'}
              </span>
              {(production.due_date || production.open_tasks > 0) && (
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[8.5px] font-semibold text-ink/55 dark:text-ink-dark/55">
                  {production.due_date && (
                    <span className={cn('inline-flex items-center gap-0.5', productionOverdue && 'font-bold text-red-600 dark:text-red-300')}>
                      <CalendarClock className="h-2.5 w-2.5" aria-hidden="true" />{formatDate(production.due_date, { short: true })}
                    </span>
                  )}
                  {production.open_tasks > 0 && <span>{production.open_tasks} tarea{production.open_tasks === 1 ? '' : 's'}</span>}
                </span>
              )}
            </NavLink>
          </div>
        )}

        <div className={cn('border-t border-line/50 pt-2 dark:border-line-dark/50')}>
          <div className="grid grid-cols-2 gap-1.5">
            <RailKpi
              icon={Gauge}
              label="Integración web"
              value={percent != null ? `${percent}%` : '—'}
              detail={progress ? MODE_LABELS[progress.mode] || 'Configurado' : 'Sin configurar'}
              onClick={onConfigure}
              ariaLabel={percent != null ? `Integración web: ${percent}%. Abrir configuración` : 'Configurar avance de Integración web'}
            />
            <RailKpi
              icon={AlertCircle}
              label="Pendientes"
              value={String(pending)}
              detail={pendingDetail}
              onClick={onOpenDrawer}
              ariaLabel={pending > 0 ? `${pending} pendientes activos. Abrir seguimiento` : 'Sin pendientes activos. Abrir seguimiento'}
            />
            <RailKpi
              icon={ClipboardList}
              label="Checklist"
              value={checklistModules > 0 ? `${checklistReady}/${checklistModules}` : '—'}
              detail={checklistModules > 0 ? `${checklistPercent}% completado` : 'Sin checklist'}
              to={`/course/${courseId}/checklist`}
              ariaLabel={checklistModules > 0 ? `Checklist: ${checklistReady} de ${checklistModules} módulos listos` : 'Abrir checklist de la materia'}
            />
            <RailKpi
              icon={Network}
              label="Equipo"
              value={people > 0 ? String(people) : '—'}
              detail={people > 0 ? `${roles} roles cubiertos` : 'Sin asignaciones'}
              to={`/course/${courseId}/equipo`}
              ariaLabel={people > 0 ? `Equipo: ${people} personas, ${roles} roles cubiertos` : 'Abrir equipo de la materia'}
            />
          </div>
        </div>
      </div>
    </aside>
  )
}
