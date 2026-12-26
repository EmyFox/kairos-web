import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { ChevronRight, ClipboardList } from 'lucide-react'
import { getChecklistsSummary } from '../api'
import { useAuth } from '../auth'
import { cn } from '../lib/utils'

export default function ChecklistSidebarCard({ courseId, collapsed = false, summary: providedSummary }) {
  const { can } = useAuth()
  const canManage = can('checklist.manage')
  const [ownSummary, setOwnSummary] = useState(null)
  const summary = providedSummary !== undefined ? providedSummary : ownSummary

  useEffect(() => {
    if (providedSummary !== undefined) return undefined
    let cancelled = false
    const load = () => {
      getChecklistsSummary([Number(courseId)])
        .then((result) => {
          if (cancelled) return
          const item = result.items?.find((entry) => Number(entry.course_id) === Number(courseId))
          setOwnSummary(item?.summary || null)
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
    window.addEventListener('uax-checklists-changed', onChange)
    return () => {
      cancelled = true
      window.removeEventListener('uax-checklists-changed', onChange)
    }
  }, [courseId, providedSummary])

  const modules = summary?.modules || 0
  const listos = summary?.listos || 0
  const avance = Math.round(summary?.avance || 0)
  const pendientes = summary
    ? (summary.en_revision || 0) + (summary.con_observaciones || 0)
    : 0

  if (collapsed) {
    return (
      <NavLink
        to={`/course/${courseId}/checklist`}
        title={`Checklist: ${modules ? `${listos}/${modules} listos` : 'sin checklist'}`}
        aria-label={`Checklist de la materia: ${modules ? `${listos} de ${modules} módulos listos` : 'sin checklist'}`}
        className={({ isActive }) =>
          cn(
            'mt-1 flex h-9 w-full items-center justify-center rounded-xl transition-colors',
            isActive
              ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
              : 'text-ink/55 hover:bg-surface2 hover:text-ink dark:text-ink-dark/55 dark:hover:bg-surface2-dark dark:hover:text-ink-dark'
          )
        }
      >
        <ClipboardList className="h-4 w-4" />
      </NavLink>
    )
  }

  return (
    <NavLink
      to={`/course/${courseId}/checklist`}
      aria-label={modules ? `Checklist de la materia: ${listos} de ${modules} módulos listos, ${avance}%` : 'Checklist de la materia sin iniciar'}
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
          <ClipboardList className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-brand-700 dark:text-brand-300">Checklist</p>
          <p className="truncate text-xs font-bold text-ink dark:text-ink-dark">
            {modules ? `${listos}/${modules} módulos listos` : 'Sin checklist'}
          </p>
        </div>
        {modules > 0 && <span className="shrink-0 text-sm font-bold tabular-nums text-ink dark:text-ink-dark">{avance}%</span>}
        <ChevronRight className="h-4 w-4 shrink-0 text-ink/30 dark:text-ink-dark/30" />
      </div>
      {modules > 0 ? (
        <div className="px-3 pb-2.5">
          <div className="h-1 overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark">
            <div
              className={cn('h-full rounded-full transition-[width] duration-300', avance >= 70 ? 'bg-emerald-500 dark:bg-green' : avance >= 40 ? 'bg-amber-500 dark:bg-yellow' : 'bg-red-500 dark:bg-red')}
              style={{ width: `${Math.max(0, Math.min(100, avance))}%` }}
            />
          </div>
          <p className="mt-1 text-[10px] font-semibold text-ink/55 dark:text-ink-dark/55">
            {pendientes > 0 ? `${pendientes} módulo${pendientes === 1 ? '' : 's'} por atender` : 'Todo listo para liberar'}
          </p>
        </div>
      ) : (
        <p className="px-3 pb-2.5 text-[10px] leading-snug text-ink/55 dark:text-ink-dark/55">
          {canManage ? 'Crea la primera checklist.' : 'Aún no hay checklist.'}
        </p>
      )}
    </NavLink>
  )
}
