import { AlertTriangle } from 'lucide-react'
import { TASK_STATUS_LABELS, TASK_STATUS_TONES } from '../../lib/production'
import { cn } from '../../lib/utils'
import { STATUS_META, alertSeverityRank, progressBarTone } from './programUtils'

export const CARD = 'rounded-2xl border border-line bg-surface shadow-sm dark:border-line-dark dark:bg-surface-dark'
export const MUTED_TEXT = 'text-ink/65 dark:text-ink-dark/80'
export const FOCUS_RING = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface dark:focus-visible:ring-brand-300 dark:focus-visible:ring-offset-surface-dark'
export const ICON_BTN = 'inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink/65 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/80 dark:hover:bg-surface2-dark dark:hover:text-ink-dark'
export const SECONDARY_BTN = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-bold text-ink/75 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:pointer-events-none disabled:opacity-50 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/85 dark:hover:bg-surface2-dark dark:hover:text-ink-dark sm:h-9'

export function StatusPill({ status, className }) {
  const meta = STATUS_META[status] || STATUS_META.por_hacer
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold', meta.chip, className)}>
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', meta.dot)} aria-hidden="true" />
      {meta.label}
    </span>
  )
}

// En P1 el estado es solo consulta. El cambio de estado queda para P2.
export function StatusControl({ subject, className }) {
  const status = subject?.production?.plan_configured
    ? (STATUS_META[subject.production.status] ? subject.production.status : 'por_hacer')
    : 'sin_configurar'
  return <StatusPill status={status} className={className} />
}

export function PriorityLabel({ priority, className }) {
  if (!priority) return null
  const label = { alta: 'Alta', media: 'Media', baja: 'Baja' }[priority] || priority
  const dot = { alta: 'bg-red-500', media: 'bg-amber-500', baja: 'bg-sky-500' }[priority] || 'bg-slate-400'
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[11px] font-bold text-ink/75 dark:text-ink-dark/85', className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', dot)} aria-hidden="true" />
      {label}
    </span>
  )
}

export function AlertPill({ alert, className }) {
  if (!alert) return null
  const high = alert.severity === 'high'
  const medium = alert.severity === 'medium'
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-bold leading-tight',
        high && 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
        medium && 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
        !high && !medium && 'bg-surface2/80 text-ink/70 dark:bg-surface2-dark/60 dark:text-ink-dark/80',
        className
      )}
    >
      {(high || medium) && <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />}
      <span className="truncate">{alert.text}</span>
    </span>
  )
}

export function AlertList({ alerts, max = 2, className }) {
  const sorted = [...(alerts || [])].sort((a, b) => alertSeverityRank(a.severity) - alertSeverityRank(b.severity))
  if (sorted.length === 0) return null
  const visible = sorted.slice(0, max)
  const rest = sorted.length - visible.length
  return (
    <span className={cn('flex flex-wrap items-center gap-1', className)}>
      {visible.map((alert, index) => (
        <AlertPill key={`${alert.kind}-${index}`} alert={alert} />
      ))}
      {rest > 0 && (
        <span
          className="inline-flex items-center rounded-md bg-surface2/80 px-1.5 py-0.5 text-[10.5px] font-bold text-ink/70 dark:bg-surface2-dark/60 dark:text-ink-dark/80"
          title={sorted.slice(max).map((alert) => alert.text).join(' · ')}
        >
          +{rest}
        </span>
      )}
    </span>
  )
}

export function ProgressBar({ value, className, toneClass, heightClass = 'h-1.5' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <div className={cn('w-full overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark', heightClass, className)} aria-hidden="true">
      <div
        className={cn('h-full w-full origin-left rounded-full transition-transform duration-300 motion-reduce:transition-none', toneClass || progressBarTone(clamped))}
        style={{ transform: `scaleX(${clamped / 100})` }}
      />
    </div>
  )
}

export function TaskStatusPill({ status }) {
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap rounded-full border px-1.5 py-px text-[10px] font-bold', TASK_STATUS_TONES[status] || TASK_STATUS_TONES.sin_iniciar)}>
      {TASK_STATUS_LABELS[status] || status}
    </span>
  )
}

export function DetailStat({ label, children, className }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-ink/60 dark:text-ink-dark/75">{label}</dt>
      <dd className="mt-1 text-[12.5px] font-semibold text-ink/85 dark:text-ink-dark/90">{children}</dd>
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      {Icon && (
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface2/80 text-ink/55 dark:bg-surface2-dark/60 dark:text-ink-dark/70">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      )}
      <p className="text-sm font-bold text-ink dark:text-ink-dark">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[12.5px] font-medium leading-relaxed text-ink/65 dark:text-ink-dark/80">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
