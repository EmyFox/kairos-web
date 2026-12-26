import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronDown, ListChecks } from 'lucide-react'
import { cn } from '../../lib/utils'
import { TaskStatusPill } from './programUi'
import { dueMeta, shortDate } from './programUtils'

const PRIORITY_ORDER = { alta: 0, media: 1, baja: 2 }

function sortOpenTasks(tasks, today) {
  return [...tasks]
    .filter((task) => task.status !== 'terminado')
    .sort((a, b) => {
      const aOver = Boolean(a.due_date && a.due_date < today)
      const bOver = Boolean(b.due_date && b.due_date < today)
      if (aOver !== bOver) return aOver ? -1 : 1
      const aDue = a.due_date || '9999-12-31'
      const bDue = b.due_date || '9999-12-31'
      if (aDue !== bDue) return aDue.localeCompare(bDue)
      const aPriority = PRIORITY_ORDER[a.priority] ?? 9
      const bPriority = PRIORITY_ORDER[b.priority] ?? 9
      if (aPriority !== bPriority) return aPriority - bPriority
      return String(a.title || '').localeCompare(String(b.title || ''), 'es')
    })
}

export default function ProgramTasksSection({ tasks, today, hasFilters = false }) {
  const [open, setOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const openTasks = sortOpenTasks(tasks || [], today)
  const visible = showAll ? openTasks : openTasks.slice(0, 6)
  const overdueCount = openTasks.filter((task) => task.due_date && task.due_date < today).length

  return (
    <section className="rounded-2xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark" aria-label="Tareas abiertas del programa">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="program-tasks-list"
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:bg-canvas/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-canvas-dark/20 dark:focus-visible:ring-brand-300"
      >
        <span className="flex flex-wrap items-center gap-2">
          <ListChecks className="h-4 w-4 text-ink/60 dark:text-ink-dark/75" aria-hidden="true" />
          <span className="text-[13px] font-bold text-ink dark:text-ink-dark">Tareas abiertas del programa</span>
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-surface2 px-1.5 text-[10.5px] font-extrabold tabular-nums text-ink/75 dark:bg-surface2-dark dark:text-ink-dark/85">
            {openTasks.length}
          </span>
          {hasFilters && (
            <span
              className="rounded-full border border-line px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink/65 dark:border-line-dark dark:text-ink-dark/80"
              title="Esta lista muestra todas las tareas abiertas del programa; no aplica los filtros de la vista."
            >
              Programa completo
            </span>
          )}
          {overdueCount > 0 ? (
            <span className="text-[11px] font-bold text-red-700 dark:text-red-300">
              {overdueCount} vencida{overdueCount === 1 ? '' : 's'}
            </span>
          ) : openTasks.length === 0 ? (
            <span className="text-[11px] font-semibold text-ink/60 dark:text-ink-dark/75">Sin tareas abiertas en el programa</span>
          ) : null}
        </span>
        <ChevronDown className={cn('h-4 w-4 shrink-0 text-ink/60 transition-transform duration-150 motion-reduce:transition-none dark:text-ink-dark/75', open && 'rotate-180')} aria-hidden="true" />
      </button>

      {open && (
        <div id="program-tasks-list" className="border-t border-line dark:border-line-dark">
          {openTasks.length === 0 ? (
            <p className="px-4 py-5 text-center text-xs font-semibold text-ink/60 dark:text-ink-dark/75">Sin tareas abiertas en el programa.</p>
          ) : (
            <>
              <ul className="divide-y divide-line dark:divide-line-dark">
                {visible.map((task) => {
                  const overdue = Boolean(task.due_date && task.due_date < today)
                  const due = task.due_date ? dueMeta(task.due_date, false, today) : null
                  const path = task.course_id != null ? `/course/${task.course_id}/produccion` : null
                  const inner = (
                    <>
                      <TaskStatusPill status={task.status} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-bold text-ink dark:text-ink-dark">{task.title}</span>
                        <span className="mt-0.5 block truncate text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">
                          {task.course_name || (task.course_id != null ? `Materia ${task.course_id}` : 'Sin materia')}
                          {task.assignee?.display_name ? ` · ${task.assignee.display_name}` : ''}
                        </span>
                      </span>
                      {due && (
                        <span className={cn('shrink-0 text-[11px] font-bold tabular-nums', overdue ? 'text-red-700 dark:text-red-300' : due.soon ? 'text-amber-800 dark:text-amber-300' : 'text-ink/65 dark:text-ink-dark/80')}>
                          {overdue ? `Vencida · ${shortDate(task.due_date)}` : `${due.hint} · ${due.label}`}
                        </span>
                      )}
                      {path && <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink/50 dark:text-ink-dark/65" aria-hidden="true" />}
                    </>
                  )
                  const rowClass = 'flex min-h-11 w-full flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-2.5 transition-colors hover:bg-canvas/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:hover:bg-canvas-dark/20 dark:focus-visible:ring-brand-300'
                  return (
                    <li key={task.id}>
                      {path ? (
                        <Link to={path} className={rowClass} aria-label={`Abrir producción de ${task.course_name || `Materia ${task.course_id}`} para la tarea ${task.title}`}>
                          {inner}
                        </Link>
                      ) : (
                        <div className={rowClass}>{inner}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
              {openTasks.length > 6 && (
                <div className="border-t border-line px-4 py-2 dark:border-line-dark">
                  <button
                    type="button"
                    onClick={() => setShowAll((value) => !value)}
                    className="inline-flex min-h-9 items-center rounded-md px-1 text-[11.5px] font-bold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:focus-visible:ring-brand-300"
                  >
                    {showAll ? 'Mostrar menos' : `Ver las ${openTasks.length} tareas abiertas`}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  )
}
