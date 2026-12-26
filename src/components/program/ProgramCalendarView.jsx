import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, SearchX } from 'lucide-react'
import { cn } from '../../lib/utils'
import { EmptyState, FOCUS_RING } from './programUi'
import {
  buildCalendarEvents,
  buildMonthGrid,
  monthLabel,
  shiftMonth,
  todayMonthKey,
  useIsMobile,
} from './programUtils'

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text
}

function longDayLabel(iso) {
  const date = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return capitalize(date.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }))
}

const CHIP_TONE = {
  delivery: 'bg-brand-50 text-brand-800 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-200 dark:hover:bg-brand-500/25',
  deliveryApproved: 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20',
  task: 'bg-violet-50 text-violet-700 hover:bg-violet-100 dark:bg-violet-500/15 dark:text-violet-300 dark:hover:bg-violet-500/25',
  overdue: 'bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25',
}

function eventTone(event) {
  if (event.overdue) return CHIP_TONE.overdue
  if (event.kind === 'task') return CHIP_TONE.task
  if (event.approved) return CHIP_TONE.deliveryApproved
  return CHIP_TONE.delivery
}

function EventChip({ event, onOpenSubject }) {
  const label = event.kind === 'delivery' ? event.title : `Tarea: ${event.title}`
  const className = cn(
    'block min-h-7 w-full truncate rounded-md px-1.5 py-1 text-left text-[10.5px] font-bold leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:min-h-0 sm:py-0.5 dark:focus-visible:ring-brand-300',
    eventTone(event)
  )
  if (event.kind === 'delivery') {
    return (
      <button type="button" onClick={() => onOpenSubject(event.subject)} title={`${event.title} · ${event.subtitle}`} className={className}>
        {label}
      </button>
    )
  }
  if (event.courseId != null) {
    return (
      <Link to={`/course/${event.courseId}/produccion`} title={`${event.title} · ${event.subtitle}`} className={className}>
        {label}
      </Link>
    )
  }
  return <span className={className} title={`${event.title} · ${event.subtitle}`}>{label}</span>
}

function EventRow({ event, onOpenSubject }) {
  const date = new Date(`${event.date}T00:00:00`)
  const kindLabel = event.kind === 'delivery' ? 'Entrega de materia' : 'Tarea'
  const inner = (
    <>
      <span className={cn(
        'flex h-11 w-12 shrink-0 flex-col items-center justify-center rounded-lg border text-center',
        event.overdue
          ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300'
          : event.kind === 'task'
            ? 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300'
            : 'border-line bg-surface text-ink dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark'
      )}>
        <span className="text-[15px] font-extrabold leading-none tabular-nums">{date.getDate()}</span>
        <span className="mt-0.5 text-[9px] font-bold uppercase leading-none tracking-wide">{date.toLocaleDateString('es-MX', { month: 'short' })}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn(
          'block text-[10px] font-extrabold uppercase tracking-[0.08em]',
          event.overdue ? 'text-red-700 dark:text-red-300' : event.kind === 'task' ? 'text-violet-700 dark:text-violet-300' : 'text-brand-700 dark:text-brand-300'
        )}>
          {kindLabel}{event.overdue ? ' · vencida' : ''}
        </span>
        <span className="mt-0.5 block truncate text-[13px] font-bold text-ink dark:text-ink-dark">{event.title}</span>
        <span className="mt-0.5 block truncate text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">{event.subtitle}</span>
      </span>
    </>
  )
  const className = cn(
    'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300',
    event.overdue
      ? 'border-red-200 bg-red-50/40 hover:border-red-300 dark:border-red-500/30 dark:bg-red-500/5 dark:hover:border-red-500/50'
      : 'border-line bg-surface hover:border-brand-300 dark:border-line-dark dark:bg-surface-dark dark:hover:border-brand-500/40'
  )
  if (event.kind === 'delivery') {
    return <button type="button" onClick={() => onOpenSubject(event.subject)} className={className}>{inner}</button>
  }
  if (event.courseId != null) {
    return <Link to={`/course/${event.courseId}/produccion`} className={className}>{inner}</Link>
  }
  return <div className={className}>{inner}</div>
}

export default function ProgramCalendarView({
  subjects,
  tasks,
  filters,
  mes,
  onMesChange,
  today,
  onOpenSubject,
  onClearFilters,
  hasFilters,
}) {
  const isMobile = useIsMobile()
  const [selectedDate, setSelectedDate] = useState(() => (mes === todayMonthKey() ? today : null))
  const [mobileMode, setMobileMode] = useState('agenda')
  const [showOverdue, setShowOverdue] = useState(false)

  useEffect(() => {
    setSelectedDate(mes === todayMonthKey() ? today : null)
  }, [mes, today])

  const events = useMemo(() => buildCalendarEvents(subjects, tasks, filters, today), [subjects, tasks, filters, today])
  const eventsByDate = useMemo(() => {
    const map = new Map()
    for (const event of events) {
      if (!map.has(event.date)) map.set(event.date, [])
      map.get(event.date).push(event)
    }
    return map
  }, [events])
  const overdueEvents = useMemo(() => events.filter((event) => event.overdue), [events])
  const upcomingEvents = useMemo(() => events.filter((event) => event.date >= today), [events, today])
  const upcomingGroups = useMemo(() => {
    const groups = []
    const map = new Map()
    for (const event of upcomingEvents) {
      const key = event.date.slice(0, 7)
      if (!map.has(key)) {
        const entry = { key, label: capitalize(monthLabel(key)), items: [] }
        map.set(key, entry)
        groups.push(entry)
      }
      map.get(key).items.push(event)
    }
    return groups
  }, [upcomingEvents])
  const grid = useMemo(() => buildMonthGrid(mes), [mes])
  const selectedEvents = selectedDate ? eventsByDate.get(selectedDate) || [] : []

  const goMonth = (nextMes) => {
    onMesChange(nextMes)
    setSelectedDate(nextMes === todayMonthKey() ? today : null)
  }

  const showGrid = !isMobile || mobileMode === 'mes'

  return (
    <div className="p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-[17px] font-bold capitalize tracking-tight text-ink dark:text-ink-dark">{grid.label}</h2>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => goMonth(shiftMonth(mes, -1))}
              aria-label="Mes anterior"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink/65 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/80 dark:hover:bg-surface2-dark dark:hover:text-ink-dark sm:h-9 sm:w-9"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => goMonth(todayMonthKey())}
              className="inline-flex h-11 items-center rounded-lg px-2.5 text-[11.5px] font-bold text-ink/70 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/80 dark:hover:bg-surface2-dark dark:hover:text-ink-dark sm:h-9"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={() => goMonth(shiftMonth(mes, 1))}
              aria-label="Mes siguiente"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink/65 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/80 dark:hover:bg-surface2-dark dark:hover:text-ink-dark sm:h-9 sm:w-9"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {overdueEvents.length > 0 && (
            <button
              type="button"
              onClick={() => setShowOverdue((value) => !value)}
              aria-expanded={showOverdue}
              aria-controls="calendar-overdue-list"
              className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-red-50 px-2.5 text-[11.5px] font-bold text-red-700 transition-colors hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20 dark:focus-visible:ring-brand-300 sm:h-9"
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {overdueEvents.length} vencida{overdueEvents.length === 1 ? '' : 's'}
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform motion-reduce:transition-none', showOverdue && 'rotate-180')} aria-hidden="true" />
            </button>
          )}
          {isMobile && (
            <div className="inline-flex rounded-lg border border-line bg-surface p-0.5 dark:border-line-dark dark:bg-surface-dark" role="group" aria-label="Modo de calendario">
              {[
                { id: 'agenda', label: 'Agenda' },
                { id: 'mes', label: 'Mes' },
              ].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={mobileMode === option.id}
                  onClick={() => setMobileMode(option.id)}
                  className={cn(
                    'h-10 rounded-md px-3 text-[11.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300',
                    mobileMode === option.id ? 'bg-surface2 text-ink dark:bg-surface2-dark dark:text-ink-dark' : 'text-ink/65 dark:text-ink-dark/80'
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {showOverdue && overdueEvents.length > 0 && (
        <div id="calendar-overdue-list" className="mt-3 space-y-2 rounded-xl border border-red-200 bg-red-50/30 p-2.5 dark:border-red-500/30 dark:bg-red-500/5">
          {overdueEvents.map((event) => (
            <EventRow key={event.id} event={event} onOpenSubject={onOpenSubject} />
          ))}
        </div>
      )}

      {events.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-line dark:border-line-dark">
          <EmptyState
            icon={SearchX}
            title={hasFilters ? 'No hay entregas ni tareas con fecha para estos filtros' : 'No hay entregas ni tareas con fecha'}
            description="Las materias con plan y fecha de entrega, y las tareas abiertas con fecha límite, aparecen aquí. Las materias sin plan no se consideran retrasos."
            action={hasFilters ? (
              <button type="button" onClick={onClearFilters} className={cn('inline-flex h-10 items-center rounded-lg border border-line bg-surface px-3 text-xs font-bold text-ink hover:bg-surface2 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:bg-surface2-dark', FOCUS_RING)}>
                Limpiar filtros
              </button>
            ) : null}
          />
        </div>
      ) : showGrid ? (
        <div className="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1fr)_284px]">
          <div className="overflow-hidden rounded-xl border border-line dark:border-line-dark">
            <div className="grid grid-cols-7 border-b border-line bg-canvas/40 dark:border-line-dark dark:bg-canvas-dark/25" aria-hidden="true">
              {WEEKDAYS.map((day) => (
                <div key={day} className="px-2 py-1.5 text-center text-[10px] font-extrabold uppercase tracking-[0.08em] text-ink/65 dark:text-ink-dark/80">
                  {day}
                </div>
              ))}
            </div>
            <div className="sr-only">Calendario de {grid.label}. Usa las fechas para revisar la agenda del día seleccionado.</div>
            {grid.weeks.map((week, weekIndex) => (
              <div key={`${mes}-w${weekIndex}`} className="grid grid-cols-7">
                {week.map((cell) => {
                  const dayEvents = eventsByDate.get(cell.iso) || []
                  const visibleEvents = dayEvents.slice(0, 2)
                  const hiddenCount = dayEvents.length - visibleEvents.length
                  const selected = selectedDate === cell.iso
                  return (
                    <div
                      key={cell.iso}
                      className={cn(
                        'min-h-[104px] border-r border-line/70 p-1.5 last:border-r-0 dark:border-line-dark/60',
                        weekIndex < grid.weeks.length - 1 && 'border-b',
                        !cell.inMonth && 'bg-canvas/25 dark:bg-canvas-dark/15',
                        selected && 'bg-brand-50/40 dark:bg-brand-500/10'
                      )}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedDate(cell.iso)}
                          aria-label={`Seleccionar día ${longDayLabel(cell.iso)}`}
                          aria-pressed={selected}
                          className={cn(
                            'inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1.5 text-[11.5px] font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:h-7 sm:min-w-7 dark:focus-visible:ring-brand-300',
                            cell.isToday
                              ? 'bg-brand-800 text-white hover:bg-brand-900 dark:bg-brand-800 dark:hover:bg-brand-700'
                              : selected
                                ? 'bg-surface text-ink shadow-sm ring-1 ring-brand-400 dark:bg-surface-dark dark:text-ink-dark dark:ring-brand-500/50'
                                : cell.inMonth
                                  ? 'text-ink/80 hover:bg-surface2 dark:text-ink-dark/85 dark:hover:bg-surface2-dark'
                                  : 'text-ink/55 hover:bg-surface2 dark:text-ink-dark/70 dark:hover:bg-surface2-dark'
                          )}
                        >
                          {cell.day}
                        </button>
                        {cell.isToday && <span className="hidden text-[9.5px] font-bold uppercase tracking-wide text-brand-700 dark:text-brand-300 sm:inline">Hoy</span>}
                      </div>
                      {dayEvents.length > 0 && (
                        <div className="mt-1 space-y-1">
                          {visibleEvents.map((event) => (
                            <EventChip key={event.id} event={event} onOpenSubject={onOpenSubject} />
                          ))}
                          {hiddenCount > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedDate(cell.iso)}
                              className="w-full rounded-md px-1.5 py-0.5 text-left text-[10px] font-bold text-ink/70 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/80 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
                            >
                              +{hiddenCount} más
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>

          <aside className="rounded-xl border border-line bg-canvas/30 p-3.5 dark:border-line-dark dark:bg-canvas-dark/20" aria-label="Agenda del día seleccionado">
            <h3 className="text-[13px] font-bold text-ink dark:text-ink-dark">
              {selectedDate ? longDayLabel(selectedDate) : 'Selecciona un día'}
            </h3>
            <p className="mt-0.5 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">
              {selectedDate ? (selectedEvents.length === 0 ? 'Sin entregas ni tareas' : `${selectedEvents.length} evento${selectedEvents.length === 1 ? '' : 's'}`) : 'Elige una fecha del calendario para ver su agenda.'}
            </p>
            {selectedDate && selectedEvents.length > 0 && (
              <div className="mt-3 space-y-2">
                {selectedEvents.map((event) => (
                  <EventRow key={event.id} event={event} onOpenSubject={onOpenSubject} />
                ))}
              </div>
            )}
            {selectedDate && selectedEvents.length === 0 && (
              <div className="mt-3 rounded-lg border border-dashed border-line px-3 py-6 text-center text-[11.5px] font-semibold text-ink/60 dark:border-line-dark dark:text-ink-dark/75">
                Día sin entregas ni tareas.
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          {overdueEvents.length > 0 && (
            <div>
              <h3 className="flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-red-700 dark:text-red-300">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Vencidas ({overdueEvents.length})
              </h3>
              <div className="mt-2 space-y-2">
                {overdueEvents.map((event) => (
                  <EventRow key={event.id} event={event} onOpenSubject={onOpenSubject} />
                ))}
              </div>
            </div>
          )}
          {upcomingGroups.length === 0 && overdueEvents.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-xs font-semibold text-ink/60 dark:border-line-dark dark:text-ink-dark/75">Sin eventos próximos.</p>
          ) : upcomingGroups.map((group) => (
            <div key={group.key}>
              <h3 className="text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-ink/65 dark:text-ink-dark/80">{group.label}</h3>
              <div className="mt-2 space-y-2">
                {group.items.map((event) => (
                  <EventRow key={event.id} event={event} onOpenSubject={onOpenSubject} />
                ))}
              </div>
            </div>
          ))}
          {upcomingGroups.length === 0 && overdueEvents.length > 0 && (
            <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-xs font-semibold text-ink/60 dark:border-line-dark dark:text-ink-dark/75">Sin eventos próximos.</p>
          )}
        </div>
      )}
    </div>
  )
}
