import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { cn } from '../../lib/utils'
import { CARD } from './programUi'
import { RISK_META, STATUS_META } from './programUtils'

const SEGMENTS = [
  { id: 'por_hacer', countKey: 'porHacer' },
  { id: 'en_produccion', countKey: 'enProduccion' },
  { id: 'aprobado', countKey: 'aprobadas' },
  { id: 'sin_configurar', countKey: 'sinConfigurar' },
]

const RISK_COUNTS = {
  vencidas: 'overdueDeliveries',
  por_vencer: 'dueSoon',
  sin_fecha: 'noDueDate',
  tareas_vencidas: 'overdueTasks',
}

const RISK_TONE = {
  red: {
    idle: 'bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20',
    active: 'bg-red-600 text-white shadow-sm hover:bg-red-700',
  },
  amber: {
    idle: 'bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20',
    active: 'bg-amber-700 text-white shadow-sm hover:bg-amber-800',
  },
}

export default function ProgramPulse({ stats, estado, onEstadoChange, riesgo, onRiesgoChange }) {
  const summaryText = SEGMENTS.map((segment) => `${STATUS_META[segment.id].label}: ${stats[segment.countKey]}`).join(', ')
  const risks = RISK_META.map((risk) => ({ ...risk, count: stats[RISK_COUNTS[risk.id]] || 0 }))
  const visibleRisks = risks.filter((risk) => risk.count > 0 || riesgo === risk.id)
  const hasRiskData = Boolean(stats.riskEvaluated) || visibleRisks.length > 0
  const noRiskReason = stats.total === 0
    ? 'Sin materias en el alcance actual'
    : 'Sin información de plan o tareas abiertas'

  return (
    <section className={cn(CARD, 'px-4 py-3.5 sm:px-5')} aria-label="Pulso del programa">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between xl:gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-ink/60 dark:text-ink-dark/75">Pulso del programa</span>
            <span
              className="text-[11.5px] font-semibold text-ink/65 dark:text-ink-dark/80"
              title={`Promedio de ${stats.progressCaptured} de ${stats.total} materias del alcance con avance capturado`}
            >
              Avance promedio{' '}
              <strong className="text-[13px] font-extrabold tabular-nums text-ink dark:text-ink-dark">
                {stats.avgProgress == null ? '—' : `${stats.avgProgress}%`}
              </strong>
              <span className="ml-1.5 text-[10.5px] font-semibold text-ink/60 dark:text-ink-dark/75">
                {stats.progressCaptured === 0
                  ? 'sin avances capturados'
                  : `${stats.progressCaptured} de ${stats.total} materia${stats.total === 1 ? '' : 's'}`}
              </span>
            </span>
          </div>

          <div
            className="mt-2 flex h-2 w-full gap-px overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark"
            role="img"
            aria-label={`Distribución de materias: ${summaryText}`}
          >
            {SEGMENTS.map((segment) => {
              const count = stats[segment.countKey] || 0
              if (count <= 0) return null
              return (
                <span
                  key={segment.id}
                  className={cn('h-full first:rounded-l-full last:rounded-r-full', STATUS_META[segment.id].bar)}
                  style={{ flexGrow: count, flexBasis: 0 }}
                />
              )
            })}
          </div>

          <div role="group" aria-label="Filtrar materias por estado" className="mt-2.5 flex flex-wrap items-center gap-1">
            {SEGMENTS.map((segment) => {
              const meta = STATUS_META[segment.id]
              const count = stats[segment.countKey] || 0
              const active = estado === segment.id
              const disabled = count === 0 && !active
              return (
                <button
                  key={segment.id}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  title={`${active ? 'Quitar filtro' : 'Filtrar'}: ${meta.label} (${count})`}
                  onClick={() => onEstadoChange(active ? 'todos' : segment.id)}
                  className={cn(
                    'inline-flex min-h-10 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:cursor-default disabled:opacity-50 dark:focus-visible:ring-brand-300 sm:min-h-0 sm:py-1',
                    active
                      ? 'bg-surface2 text-ink ring-1 ring-brand-400 dark:bg-surface2-dark dark:text-ink-dark dark:ring-brand-500/50'
                      : 'text-ink/70 hover:bg-surface2/70 hover:text-ink dark:text-ink-dark/80 dark:hover:bg-surface2-dark/60 dark:hover:text-ink-dark'
                  )}
                >
                  <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} aria-hidden="true" />
                  {meta.label}
                  <span className="tabular-nums text-ink/85 dark:text-ink-dark/90">{count}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div
          role="group"
          aria-label="Filtrar materias por riesgo"
          className="flex flex-wrap items-center gap-1.5 xl:max-w-[52%] xl:justify-end xl:border-l xl:border-line xl:pl-5 dark:xl:border-line-dark"
        >
          {visibleRisks.length > 0 ? (
            visibleRisks.map((risk) => {
              const active = riesgo === risk.id
              const tone = RISK_TONE[risk.tone]
              return (
                <button
                  key={risk.id}
                  type="button"
                  aria-pressed={active}
                  title={`${active ? 'Quitar filtro' : 'Filtrar'}: ${risk.label(risk.count)}`}
                  onClick={() => onRiesgoChange(active ? '' : risk.id)}
                  className={cn(
                    'inline-flex min-h-10 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300 sm:min-h-0 sm:py-1',
                    active ? tone.active : tone.idle
                  )}
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  {risk.label(risk.count)}
                </button>
              )
            })
          ) : hasRiskData ? (
            <span className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1.5 text-[11.5px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 sm:min-h-0 sm:py-1">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Sin riesgos activos
            </span>
          ) : (
            <span
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface2/80 px-2.5 py-1.5 text-[11.5px] font-bold text-ink/70 dark:bg-surface2-dark/60 dark:text-ink-dark/80 sm:min-h-0 sm:py-1"
              title="No hay plan de producción ni tareas abiertas en este alcance; no se puede afirmar que no haya riesgos."
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              {noRiskReason}
            </span>
          )}
        </div>
      </div>
    </section>
  )
}
