import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { CalendarClock, ChevronRight, ListChecks } from 'lucide-react'
import { getProductionSummaries } from '../api'
import { useAuth } from '../auth'
import { cn } from '../lib/utils'
import {
  PRIORITY_LABELS,
  STAGE_LABELS,
  STATUS_LABELS,
  STATUS_TONES,
  formatDate,
  progressTone,
} from '../lib/production'

export default function ProductionSidebarCard({ courseId, collapsed = false, summary: providedSummary }) {
  const { can } = useAuth()
  const canManage = can('course.production.manage')
  const [ownSummary, setOwnSummary] = useState(null)
  const summary = providedSummary !== undefined ? providedSummary : ownSummary

  useEffect(() => {
    if (providedSummary !== undefined) return undefined
    let cancelled = false
    const load = () => {
      getProductionSummaries([Number(courseId)])
        .then((result) => {
          if (cancelled) return
          const item = result.items?.find((entry) => Number(entry.course_id) === Number(courseId))
          setOwnSummary(item || null)
        })
        .catch(() => {
          if (!cancelled) setOwnSummary(null)
        })
    }
    load()
    const onChange = (event) => {
      if (event.detail?.courseId && Number(event.detail.courseId) !== Number(courseId)) return
      load()
    }
    window.addEventListener('uax-production-changed', onChange)
    return () => {
      cancelled = true
      window.removeEventListener('uax-production-changed', onChange)
    }
  }, [courseId, providedSummary])

  const configured = Boolean(summary?.configured)
  const status = summary?.status || 'por_hacer'
  const percent = configured ? Number(summary?.progress_percent || 0) : null
  const dueDate = summary?.due_date
  const openTasks = Number(summary?.open_tasks || 0)
  const overdueTasks = Number(summary?.overdue_tasks || 0)

  if (collapsed) {
    return (
      <NavLink
        to={`/course/${courseId}/produccion`}
        title={`Producción: ${configured ? STATUS_LABELS[status] : 'sin configurar'}`}
        aria-label={`Producción de la materia: ${configured ? STATUS_LABELS[status] : 'sin configurar'}`}
        className={({ isActive }) =>
          cn(
            'mt-1 flex h-9 w-full items-center justify-center rounded-xl transition-colors',
            isActive
              ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
              : 'text-ink/55 hover:bg-surface2 hover:text-ink dark:text-ink-dark/55 dark:hover:bg-surface2-dark dark:hover:text-ink-dark'
          )
        }
      >
        <ListChecks className="h-4 w-4" />
      </NavLink>
    )
  }

  return (
    <NavLink
      to={`/course/${courseId}/produccion`}
      aria-label={configured ? `Producción de la materia: ${STATUS_LABELS[status]}, ${percent}% de avance` : 'Abrir producción de la materia'}
      className={({ isActive }) =>
        cn(
          'mt-2.5 block shrink-0 overflow-hidden rounded-2xl border bg-surface shadow-sm transition-colors dark:bg-surface-dark',
          isActive
            ? 'border-brand-300 ring-1 ring-brand-300/40 dark:border-brand-800 dark:ring-brand-800/40'
            : 'border-line hover:border-brand-200 dark:border-line-dark dark:hover:border-brand-900'
        )
      }
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
          <ListChecks className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-brand-700 dark:text-brand-300">Producción</p>
          <p className="truncate text-xs font-bold text-ink dark:text-ink-dark">
            {configured ? `${STATUS_LABELS[status] || status} · ${STAGE_LABELS[summary?.stage] || 'Sin etapa'}` : 'Sin configurar'}
          </p>
        </div>
        {configured && <span className="shrink-0 text-sm font-bold tabular-nums text-ink dark:text-ink-dark">{percent}%</span>}
        <ChevronRight className="h-4 w-4 shrink-0 text-ink/30 dark:text-ink-dark/30" />
      </div>
      {configured ? (
        <div className="px-3 pb-2.5">
          <div className="h-1 overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark">
            <div
              className={cn('h-full rounded-full transition-[width] duration-300', progressTone(percent))}
              style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-semibold text-ink/55 dark:text-ink-dark/55">
            <span className="rounded-full border border-line px-1.5 py-px text-[9px] font-bold text-ink/60 dark:border-line-dark dark:text-ink-dark/60">
              Prioridad {PRIORITY_LABELS[summary?.priority] || 'Media'}
            </span>
            {dueDate && (
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="h-3 w-3" aria-hidden="true" />
                {formatDate(dueDate, { short: true })}
              </span>
            )}
            {openTasks > 0 && (
              <span className={cn(overdueTasks > 0 && 'text-red-600 dark:text-red-300')}>
                {openTasks} tarea{openTasks === 1 ? '' : 's'}{overdueTasks > 0 ? ` · ${overdueTasks} vencida${overdueTasks === 1 ? '' : 's'}` : ''}
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className="px-3 pb-2.5 text-[10px] leading-snug text-ink/55 dark:text-ink-dark/55">
          {canManage ? 'Define estado, fechas y avance por área.' : 'Aún no hay producción configurada.'}
        </p>
      )}
    </NavLink>
  )
}
