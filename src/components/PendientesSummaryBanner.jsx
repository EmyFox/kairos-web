import { CheckCircle2, ListChecks } from 'lucide-react'
import { ACTIVE_STATUSES, statusMeta } from '../lib/statusMeta'
import Button from './ui/button'

export default function PendientesSummaryBanner({ summary, open = false, onOpenDrawer, compact = false }) {
  if (!summary || !summary.total) return null
  const active = summary.pending_count || 0
  const byStatus = summary.by_status || {}
  const visibleStatuses = ACTIVE_STATUSES.filter((status) => byStatus[status] > 0)

  if (compact) {
    return (
      <section className={`shrink-0 overflow-hidden rounded-2xl border p-3 ${active > 0 ? 'border-amber-200 bg-amber-50/75 dark:border-amber-900/50 dark:bg-amber-950/18' : 'border-emerald-200 bg-emerald-50/75 dark:border-emerald-900/50 dark:bg-emerald-950/18'}`} aria-label="Resumen de seguimiento">
        <div className="flex items-center gap-2.5">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active > 0 ? 'bg-amber-500 text-white' : 'bg-emerald-500 text-white'}`}>{active > 0 ? <ListChecks className="h-4.5 w-4.5" /> : <CheckCircle2 className="h-4.5 w-4.5" />}</span>
          <div className="min-w-0 flex-1"><h2 className="truncate text-xs font-bold text-ink dark:text-ink-dark">{active > 0 ? `${active} por atender` : 'Sin pendientes activos'}</h2><p className="text-[10px] text-ink/45 dark:text-ink-dark/45">{summary.total} anotación{summary.total === 1 ? '' : 'es'} en total</p></div>
          <Button type="button" variant="ghost" size="icon" aria-expanded={open} onClick={() => onOpenDrawer?.('')} aria-label="Abrir seguimiento" title="Abrir seguimiento" className={open ? 'bg-violet-600 text-white hover:bg-violet-700' : ''}><ListChecks className="h-4 w-4" /></Button>
        </div>
        {visibleStatuses.length > 0 && <div className="uax-scrollbar mt-2 flex gap-1 overflow-x-auto" aria-label="Estados activos">{visibleStatuses.map((status) => {
          const meta = statusMeta(status)
          const StatusIcon = meta.icon
          return <button key={status} type="button" onClick={() => onOpenDrawer?.(status)} className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2 text-[10px] font-bold ${meta.inactiveClass}`} title={`${meta.label}: ${byStatus[status]}`}><StatusIcon className="h-3.5 w-3.5" /><span>{meta.label}</span><strong>{byStatus[status]}</strong></button>
        })}</div>}
      </section>
    )
  }

  return (
    <section className={`mt-4 flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${active > 0 ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/15' : 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/15'}`} aria-label="Resumen de seguimiento">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${active > 0 ? 'bg-amber-500 text-white' : 'bg-emerald-500 text-white'}`}>
        {active > 0 ? <ListChecks className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-bold text-ink dark:text-ink-dark">{active > 0 ? `${active} pendiente${active === 1 ? '' : 's'} por atender` : 'Sin pendientes activos'}</h2>
          {visibleStatuses.map((status) => {
            const meta = statusMeta(status)
            const StatusIcon = meta.icon
            return <button key={status} type="button" onClick={() => onOpenDrawer?.(status)} className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition hover:-translate-y-0.5 hover:shadow-sm ${meta.inactiveClass}`}><span className={`flex h-7 w-7 items-center justify-center rounded-lg ${meta.activeClass}`}><StatusIcon className="h-4 w-4" aria-hidden="true" /></span>{meta.label} <strong>{byStatus[status]}</strong></button>
          })}
        </div>
        <p className="mt-1 text-xs text-ink/50 dark:text-ink-dark/50">{summary.total} anotación{summary.total === 1 ? '' : 'es'} en total entre comentarios y seguimiento.</p>
      </div>
      <Button type="button" variant="outline" aria-expanded={open} onClick={() => onOpenDrawer?.('')} className="shrink-0">{open ? 'Seguimiento abierto' : 'Abrir seguimiento'}</Button>
    </section>
  )
}
