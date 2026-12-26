import { ArrowRight, Gauge, ListChecks, Settings2 } from 'lucide-react'
import Button from './ui/button'
import { MODE_LABELS, percentColor } from './ProgressBadge'
import { ACTIVE_STATUSES, statusMeta } from '../lib/statusMeta'
import { STAGE_LABELS, STATUS_LABELS } from '../lib/production'
import { cn } from '../lib/utils'

const barColors = { emerald: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-red-500' }

export default function SidebarProgressTracking({ progress, summary, production, canManage, onConfigure, onOpenProduction, onOpenDrawer, drawerOpen }) {
  const productionConfigured = Boolean(production?.plan_configured)
  const computed = progress?.computed || {}
  // El avance principal en el espacio DW es Integración web (course_progress);
  // el promedio de áreas de producción no lo sustituye.
  const percent = progress ? (computed.percent ?? progress?.manual_percent ?? 0) : null
  const color = percent != null ? percentColor(percent) : 'amber'
  const modeLabel = progress ? MODE_LABELS[progress.mode] || progress.mode : null
  const hasBar = Boolean(progress)
  const lines = computed.lines || []
  const total = summary?.total || 0
  const active = summary?.pending_count || 0
  const byStatus = summary?.by_status || {}
  const visibleStatuses = ACTIVE_STATUSES.filter((s) => byStatus[s] > 0)
  const productionLabel = `${STATUS_LABELS[production?.status] || 'Por hacer'} · ${STAGE_LABELS[production?.stage] || 'Sin etapa'}`

  // Sin nada que mostrar y sin permiso: no renderizar para ahorrar espacio
  if (!progress && !productionConfigured && !summary?.total && !canManage) return null

  const showAction = Boolean(canManage && onConfigure)

  return (
    <section
      className="shrink-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-sm dark:border-line-dark dark:bg-surface-dark"
      aria-label="Avance y seguimiento"
    >
      {/* fila superior: avance + barra */}
      <div className="flex items-center gap-2.5 px-3.5 pt-3">
        <span
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
            hasBar ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300' : 'bg-surface2 text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60',
          )}
        >
          <Gauge className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0">
            <span className="text-base font-bold tabular-nums tracking-tight text-ink dark:text-ink-dark">
              {hasBar ? `${percent}%` : active > 0 ? `${active} por atender` : 'Sin pendientes'}
            </span>
            {hasBar && (
              <span className="text-[10px] font-bold uppercase tracking-wide text-ink/40 dark:text-ink-dark/40">
                · Integración web
                {modeLabel ? <span className="font-semibold normal-case tracking-normal"> · {modeLabel.toLowerCase()}</span> : null}
              </span>
            )}
            {!hasBar && total > 0 && <span className="text-[10px] font-bold tabular-nums text-ink/40 dark:text-ink-dark/40">· {total} anot.</span>}
            {progress && computed.pending_count > 0 && computed.mode === 'correccion' && (
              <span className="text-[10px] font-semibold text-ink/45 dark:text-ink-dark/45">{computed.pending_count} restando</span>
            )}
          </div>
          {hasBar && (
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark">
              <div className={cn('h-full rounded-full transition-[width] duration-300', barColors[color])} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
            </div>
          )}
          {productionConfigured && onOpenProduction && (
            <button
              type="button"
              onClick={onOpenProduction}
              aria-label={`Abrir producción de la materia: ${productionLabel}`}
              className="mt-1 inline-flex max-w-full items-center gap-1 rounded-sm text-left text-[10px] font-semibold text-ink/45 transition-colors hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-ink-dark/45 dark:hover:text-brand-300"
            >
              <span className="truncate">Producción: {productionLabel}</span>
              <ArrowRight className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
        {showAction && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onConfigure}
            aria-label="Configurar avance de Integración web"
            title="Configurar avance de Integración web"
            className="h-7 w-7 shrink-0"
          >
            <Settings2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* líneas de descuento (modo corrección) o resumen construcción */}
      {progress && computed.mode === 'correccion' && lines.length > 0 && (
        <div className="flex flex-wrap gap-1 px-3.5 pt-2">
          {lines.map((line) => {
            const meta = statusMeta(line.status)
            const Icon = meta.icon
            return (
              <span
                key={line.status}
                className="inline-flex items-center gap-1 rounded-full border border-line bg-surface2/60 px-2 py-1 text-[10px] font-bold leading-none text-ink/70 dark:border-line-dark dark:bg-surface2-dark/60 dark:text-ink-dark/70"
                title={`${meta.label}: ${line.count} × −${line.subtrahend}%`}
              >
                <Icon className="h-3 w-3 shrink-0 opacity-70" aria-hidden />
                {line.count} {meta.label.toLowerCase()}
                <strong className="tabular-nums text-red-600 dark:text-red-300">−{line.subtrahend}%</strong>
              </span>
            )
          })}
        </div>
      )}
      {progress && computed.mode === 'construccion' && (
        <p className="px-3.5 pt-2 text-[11px] leading-snug text-ink/50 dark:text-ink-dark/50">
          Manual {computed.manual_percent ?? percent}% · {computed.items_count ?? 0} recurso{(computed.items_count ?? 0) === 1 ? '' : 's'} · {computed.total_weight ?? 0}% peso
        </p>
      )}

      {/* seguimiento (siempre visible si hay summary) */}
      {summary && total > 0 && (
        <div className={cn('mx-3.5 flex items-center gap-2', hasBar ? 'mt-3 border-t border-line/70 pt-2.5 dark:border-line-dark/70' : 'mt-2')}>
          <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white', active > 0 ? 'bg-amber-500' : 'bg-emerald-500')}>
            <ListChecks className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold leading-tight text-ink dark:text-ink-dark">
              {active > 0 ? `${active} por atender` : 'Sin pendientes activos'}
            </p>
            <p className="text-[10px] leading-tight text-ink/45 dark:text-ink-dark/45">{total} anotación{total === 1 ? '' : 'es'} en total</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-expanded={drawerOpen}
            onClick={() => onOpenDrawer?.('')}
            aria-label="Abrir seguimiento"
            title="Abrir seguimiento"
            className={drawerOpen ? 'bg-violet-600 text-white hover:bg-violet-700 dark:bg-violet-600 dark:text-white' : 'h-7 w-7'}
          >
            <ListChecks className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* filtros rápidos por estado */}
      {visibleStatuses.length > 0 && (
        <div className="uax-scrollbar flex gap-1 overflow-x-auto px-3.5 pb-3 pt-2">
          {visibleStatuses.map((status) => {
            const meta = statusMeta(status)
            const Icon = meta.icon
            return (
              <button
                key={status}
                type="button"
                onClick={() => onOpenDrawer?.(status)}
                className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 text-[10px] font-bold ${meta.inactiveClass}`}
                title={`${meta.label}: ${byStatus[status]}`}
              >
                <Icon className="h-3 w-3" />
                {meta.label}
                <strong className="tabular-nums">{byStatus[status]}</strong>
              </button>
            )
          })}
        </div>
      )}
      {visibleStatuses.length === 0 && <div className="pb-2" aria-hidden />}
    </section>
  )
}
