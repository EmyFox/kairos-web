import { useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { CalendarRange, SearchX } from 'lucide-react'
import { STATUS_LABELS, TASK_STATUS_LABELS } from '../../lib/production'
import { cn } from '../../lib/utils'
import { EmptyState, FOCUS_RING } from './programUi'
import {
  hasSubjectFilters,
  isoToUtc,
  overallProgress,
  shortDate,
  subjectPlanConfigured,
  subjectProductionPath,
} from './programUtils'

const LABEL_COL = '240px'
const DAY_MS = 86400000

function formatRangeDate(minMs, maxMs) {
  const short = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const long = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return `${short.format(new Date(minMs))} – ${long.format(new Date(maxMs))}`
}

export default function ProgramTimelineView({
  subjects,
  tasks,
  filters,
  today,
  onOpenSubject,
  onClearFilters,
  hasFilters,
}) {
  const scrollRef = useRef(null)

  const rows = useMemo(() => {
    const list = []
    const filtered = hasSubjectFilters(filters)
    const visibleIds = new Set(subjects.map((subject) => subject.course_id).filter((id) => id != null))
    for (const subject of subjects) {
      if (!subjectPlanConfigured(subject)) continue
      const production = subject.production || {}
      const due = production.due_date
      if (!due) continue
      const brief = production.brief_date
      // Solo se dibuja intervalo cuando existe brief anterior o igual a la entrega.
      // Si solo se conoce la entrega, se usa un hito en esa fecha (no se inventa inicio).
      const hasInterval = Boolean(brief && brief <= due)
      const approved = production.status === 'aprobado'
      const percent = overallProgress(subject)
      list.push({
        key: `subject-${subject.course_id ?? subject.codigo ?? subject.nombre}`,
        type: 'subject',
        title: subject.nombre,
        subtitle: `${STATUS_LABELS[production.status] || 'Por hacer'} · ${percent == null ? 'Sin avance capturado' : `${percent}%`} · entrega ${shortDate(due)}`,
        start: hasInterval ? brief : due,
        end: due,
        hasInterval,
        overdue: !approved && due < today,
        approved,
        subject,
        courseId: subject.course_id,
        path: subjectProductionPath(subject),
      })
    }
    for (const task of tasks || []) {
      if (!task.due_date || task.status === 'terminado') continue
      if (filtered && (task.course_id == null || !visibleIds.has(task.course_id))) continue
      list.push({
        key: `task-${task.id}`,
        type: 'task',
        title: task.title,
        subtitle: `${task.course_name || `Materia ${task.course_id}`} · ${TASK_STATUS_LABELS[task.status] || task.status} · vence ${shortDate(task.due_date)}`,
        start: task.due_date,
        end: task.due_date,
        hasInterval: false,
        overdue: task.due_date < today,
        approved: false,
        courseId: task.course_id,
        path: task.course_id != null ? `/course/${task.course_id}/produccion` : null,
      })
    }
    return list.sort((a, b) => {
      if (a.end !== b.end) return String(a.end).localeCompare(String(b.end))
      if (a.type !== b.type) return a.type === 'subject' ? -1 : 1
      return String(a.title).localeCompare(String(b.title), 'es')
    })
  }, [subjects, tasks, filters, today])

  const range = useMemo(() => {
    if (rows.length === 0) return null
    const todayMs = isoToUtc(today)
    const allMs = rows.flatMap((row) => [isoToUtc(row.start), isoToUtc(row.end)])
    allMs.push(todayMs)
    const minMs = Math.min(...allMs) - DAY_MS * 3
    let maxMs = Math.max(...allMs) + DAY_MS * 3
    if (maxMs <= minMs) maxMs = minMs + DAY_MS * 14
    const totalDays = Math.max(1, Math.round((maxMs - minMs) / DAY_MS))
    const positionMs = (ms) => Math.max(0, Math.min(100, ((ms - minMs) / (maxMs - minMs)) * 100))
    const position = (iso) => positionMs(isoToUtc(iso))
    const monthTicks = []
    const cursor = new Date(minMs)
    const startCursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), 1))
    for (let index = 0; index < 36; index += 1) {
      const ms = startCursor.getTime()
      if (ms > maxMs) break
      if (ms >= minMs) {
        monthTicks.push({
          key: `${startCursor.getUTCFullYear()}-${startCursor.getUTCMonth()}`,
          label: startCursor.toLocaleDateString('es-MX', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
          left: positionMs(ms),
        })
      }
      startCursor.setUTCMonth(startCursor.getUTCMonth() + 1)
    }
    return {
      minMs,
      maxMs,
      totalDays,
      position,
      monthTicks,
      todayLeft: positionMs(todayMs),
      label: formatRangeDate(minMs, maxMs),
    }
  }, [rows, today])

  const notShown = useMemo(() => {
    const filtered = hasSubjectFilters(filters)
    const visibleIds = new Set(subjects.map((subject) => subject.course_id).filter((id) => id != null))
    const subjectsWithoutDue = subjects.filter((subject) => !subjectPlanConfigured(subject) || !subject.production?.due_date).length
    const tasksWithoutDue = (tasks || []).filter((task) => {
      if (task.status === 'terminado' || task.due_date) return false
      if (filtered && (task.course_id == null || !visibleIds.has(task.course_id))) return false
      return true
    }).length
    return { subjectsWithoutDue, tasksWithoutDue }
  }, [subjects, tasks, filters])

  const scrollToToday = () => {
    const container = scrollRef.current
    if (!container || !range) return
    const labelWidth = 252
    const timelineWidth = Math.max(0, container.scrollWidth - labelWidth)
    const x = labelWidth + (range.todayLeft / 100) * timelineWidth
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    container.scrollTo({ left: Math.max(0, x - container.clientWidth * 0.45), behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  if (rows.length === 0) {
    return (
      <div className="p-3 sm:p-4">
        <div className="rounded-xl border border-dashed border-line dark:border-line-dark">
          <EmptyState
            icon={SearchX}
            title={hasFilters ? 'No hay fechas de entrega ni tareas con fecha para estos filtros' : 'No hay fechas de entrega ni tareas con fecha'}
            description="Las materias con plan y fecha de entrega, y las tareas abiertas con fecha límite, aparecen aquí. Si solo hay fecha de entrega se muestra un hito."
            action={hasFilters ? (
              <button type="button" onClick={onClearFilters} className={cn('inline-flex h-10 items-center rounded-lg border border-line bg-surface px-3 text-xs font-bold text-ink hover:bg-surface2 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:bg-surface2-dark', FOCUS_RING)}>
                Limpiar filtros
              </button>
            ) : null}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="p-3 sm:p-4">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-[17px] font-bold tracking-tight text-ink dark:text-ink-dark">Cronograma de entregas</h2>
          <p className="mt-0.5 text-[11.5px] font-semibold text-ink/65 dark:text-ink-dark/80">
            {range.label} · {range.totalDays} días · la línea naranja marca hoy
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-ink/65 dark:text-ink-dark/80">
            Barras = brief → entrega. Si solo se conoce la entrega se muestra un hito; no se inventa una fecha de inicio.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-bold text-ink/70 dark:text-ink-dark/80">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-brand-500" aria-hidden="true" />Materia con brief</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rotate-45 rounded-[1px] bg-brand-500" aria-hidden="true" />Hito de entrega</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-emerald-500" aria-hidden="true" />Aprobada</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-red-500" aria-hidden="true" />Vencida</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rotate-45 rounded-[1px] bg-violet-500" aria-hidden="true" />Tarea (hito)</span>
          </div>
          <button
            type="button"
            onClick={scrollToToday}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-bold text-ink/75 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/85 dark:hover:bg-surface2-dark dark:hover:text-ink-dark sm:h-9"
          >
            <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
            Ir a hoy
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="uax-scrollbar mt-3 overflow-x-auto pb-1">
        <div className="min-w-[940px]">
          <div className="grid items-center gap-3 pb-2" style={{ gridTemplateColumns: `${LABEL_COL} minmax(0, 1fr)` }}>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-ink/65 dark:text-ink-dark/80">Materia / tarea</span>
            <div className="relative h-5" aria-hidden="true">
              {range.monthTicks.map((tick) => (
                <span
                  key={tick.key}
                  className={cn(
                    'absolute top-0 whitespace-nowrap text-[10px] font-bold uppercase tracking-wide text-ink/65 dark:text-ink-dark/80',
                    tick.left <= 1 ? 'translate-x-0' : tick.left >= 92 ? '-translate-x-full' : '-translate-x-1/2'
                  )}
                  style={{ left: `${tick.left}%` }}
                >
                  {tick.label}
                </span>
              ))}
              <span
                className="absolute top-0 whitespace-nowrap rounded-full bg-brand-100 px-1.5 py-px text-[9.5px] font-extrabold uppercase tracking-wide text-brand-800 dark:bg-brand-500/20 dark:text-brand-200"
                style={{ left: `${range.todayLeft}%`, transform: 'translateX(-50%)' }}
              >
                Hoy
              </span>
            </div>
          </div>

          <div className="space-y-1">
            {rows.map((row) => {
              const left = range.position(row.start)
              const right = range.position(row.end)
              const width = Math.max(1.2, right - left)
              const barTone = row.type === 'task'
                ? (row.overdue ? 'bg-red-500' : 'bg-violet-500')
                : (row.approved ? 'bg-emerald-500' : row.overdue ? 'bg-red-500' : 'bg-brand-500')
              const title = row.type === 'subject'
                ? (row.hasInterval
                  ? `${row.title} · brief ${shortDate(row.start)} → entrega ${shortDate(row.end)} · ${row.subtitle}`
                  : `${row.title} · hito de entrega ${shortDate(row.end)} (sin fecha de brief) · ${row.subtitle}`)
                : `${row.title} · ${row.subtitle}`
              const content = (
                <>
                  <span className="min-w-0 text-left">
                    <span className="flex items-center gap-1.5">
                      <span className={cn('block truncate text-[12.5px] font-bold text-ink dark:text-ink-dark', row.type === 'task' && 'font-semibold')}>{row.title}</span>
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 truncate text-[10.5px] font-semibold text-ink/65 dark:text-ink-dark/80">
                      {row.overdue && <span className="shrink-0 font-bold text-red-700 dark:text-red-300">Vencida</span>}
                      <span className="truncate">{row.subtitle}</span>
                    </span>
                  </span>
                  <span
                    className="relative h-9 rounded-lg border border-line/70 bg-canvas/35 dark:border-line-dark/70 dark:bg-canvas-dark/25"
                    title={title}
                  >
                    {range.monthTicks.map((tick) => (
                      tick.left > 0.05 && tick.left < 99.95 ? (
                        <span key={tick.key} className="pointer-events-none absolute inset-y-0 w-px bg-line/60 dark:bg-line-dark/50" style={{ left: `${tick.left}%` }} aria-hidden="true" />
                      ) : null
                    ))}
                    <span className="pointer-events-none absolute inset-y-0 w-px bg-brand-400/80" style={{ left: `${range.todayLeft}%` }} aria-hidden="true" />
                    {row.hasInterval ? (
                      <span
                        className={cn('absolute top-1/2 flex h-3.5 -translate-y-1/2 items-center justify-center rounded-full shadow-sm', barTone)}
                        style={{ left: `${left}%`, width: `${width}%` }}
                        aria-hidden="true"
                      >
                        {width >= 11 && (
                          <span className="truncate px-1.5 text-[9px] font-bold leading-none text-white">
                            {shortDate(row.end)}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span
                        className={cn('absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] shadow-sm ring-2 ring-surface dark:ring-surface-dark', barTone)}
                        style={{ left: `${right}%` }}
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </>
              )
              const rowClass = 'group grid w-full items-center gap-3 rounded-xl px-1 py-1 text-left transition-colors hover:bg-canvas/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-canvas-dark/25 dark:focus-visible:ring-brand-300'
              const style = { gridTemplateColumns: `${LABEL_COL} minmax(0, 1fr)` }
              if (row.type === 'subject') {
                return (
                  <button key={row.key} type="button" onClick={() => onOpenSubject(row.subject)} title={title} className={rowClass} style={style}>
                    {content}
                  </button>
                )
              }
              if (row.path) {
                return <Link key={row.key} to={row.path} title={title} className={rowClass} style={style}>{content}</Link>
              }
              return <div key={row.key} title={title} className={rowClass} style={style}>{content}</div>
            })}
          </div>
        </div>
      </div>

      {(notShown.subjectsWithoutDue > 0 || notShown.tasksWithoutDue > 0) && (
        <p className="mt-2 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">
          {notShown.subjectsWithoutDue > 0 && (
            <span>
              {notShown.subjectsWithoutDue} materia{notShown.subjectsWithoutDue === 1 ? '' : 's'} sin fecha de entrega o sin plan no aparece{notShown.subjectsWithoutDue === 1 ? '' : 'n'} en el cronograma.
            </span>
          )}
          {notShown.subjectsWithoutDue > 0 && notShown.tasksWithoutDue > 0 ? ' ' : ''}
          {notShown.tasksWithoutDue > 0 && (
            <span>
              {notShown.tasksWithoutDue} tarea{notShown.tasksWithoutDue === 1 ? '' : 's'} abierta{notShown.tasksWithoutDue === 1 ? '' : 's'} sin fecha tampoco aparece{notShown.tasksWithoutDue === 1 ? '' : 'n'}.
            </span>
          )}
        </p>
      )}
    </div>
  )
}
