import { Gauge, Settings2 } from 'lucide-react'
import Button from './ui/button'
import { MODE_LABELS, percentColor } from './ProgressBadge'
import { statusMeta } from '../lib/statusMeta'
import { cn } from '../lib/utils'

const barColors = {
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
}

export default function CourseProgressPanel({ progress, onConfigure, canManage }) {
  const modeLabel = progress ? MODE_LABELS[progress.mode] || progress.mode : null
  const computed = progress?.computed || {}
  const percent = computed.percent ?? 0
  const color = percentColor(percent)

  if (!progress) {
    if (!canManage) return null
    return (
      <section className="shrink-0 overflow-hidden rounded-2xl border border-dashed border-line bg-surface/60 dark:border-line-dark dark:bg-surface-dark/60" aria-label="Avance de la materia">
        <div className="flex items-center gap-2.5 px-4 pt-3.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface2 text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60">
            <Gauge className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-ink/55 dark:text-ink-dark/55">Avance de la materia</p>
            <p className="truncate text-[11px] text-ink/40 dark:text-ink-dark/40">Todavía no configurado</p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onConfigure} aria-label="Configurar avance" title="Configurar avance">
            <Settings2 className="h-4 w-4" />
            <span className="hidden sm:inline">Configurar</span>
          </Button>
        </div>
        <p className="px-4 pb-3.5 pt-2 text-xs text-ink/45 dark:text-ink-dark/45">
          Define el porcentaje de construcción o los descuentos por pendientes para mostrar el avance en la ficha.
        </p>
      </section>
    )
  }

  return (
    <section className="shrink-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-sm dark:border-line-dark dark:bg-surface-dark" aria-label="Avance de la materia">
      <div className="flex items-center gap-2.5 px-4 pt-3.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
          <Gauge className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.13em] text-brand-700 dark:text-brand-300">Avance de la materia</p>
          <p className="truncate text-[11px] text-ink/45 dark:text-ink-dark/45">Modo {modeLabel.toLowerCase()}</p>
        </div>
        {canManage && (
          <Button type="button" variant="ghost" size="sm" onClick={onConfigure} aria-label="Configurar avance" title="Configurar avance">
            <Settings2 className="h-4 w-4" />
            <span className="hidden sm:inline">Configurar</span>
          </Button>
        )}
      </div>

      <div className="px-4 pb-3.5 pt-3">
        <div className="flex items-end justify-between gap-2">
          <span className="text-3xl font-bold tabular-nums tracking-tight text-ink dark:text-ink-dark">{percent}%</span>
          {computed.mode === 'correccion' && computed.pending_count > 0 && (
            <span className="text-[11px] font-semibold text-ink/50 dark:text-ink-dark/50">{computed.pending_count} pendiente{computed.pending_count === 1 ? '' : 's'} restando</span>
          )}
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark" role="presentation">
          <div className={cn('h-full rounded-full transition-[width] duration-300', barColors[color])} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
        </div>

        {computed.mode === 'correccion' && computed.lines?.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {computed.lines.map((line) => {
              const meta = statusMeta(line.status)
              const Icon = meta.icon
              return (
                <li key={line.status} className="flex items-center gap-2 text-xs text-ink/70 dark:text-ink-dark/70">
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{line.count} {meta.label.toLowerCase()}{line.count === 1 ? '' : 's'}</span>
                  <span className="font-bold tabular-nums text-red-600 dark:text-red">−{line.subtrahend}%</span>
                </li>
              )
            })}
          </ul>
        )}

        {computed.mode === 'construccion' && (
          <p className="mt-2.5 text-xs text-ink/55 dark:text-ink-dark/55">
            Estimado manual de {computed.manual_percent ?? percent}% · composición: {computed.items_count ?? 0} recurso{computed.items_count === 1 ? '' : 's'} con {computed.total_weight ?? 0}% repartido
          </p>
        )}
      </div>
    </section>
  )
}
