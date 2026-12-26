import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, Clock, ListChecks, RefreshCw, UserRound } from 'lucide-react'
import { getMyWork, updateProductionTask } from '../api'
import { useAuth } from '../auth'
import { useListReturn } from '../App'
import TopBar from './TopBar'
import RoleIcon from './RoleIcon'
import { cn } from '../lib/utils'
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  PRODUCTION_TASK_STATUSES,
  TASK_AREA_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  TASK_TYPE_LABELS,
  AREA_TONES,
  formatDate,
  isOverdue,
  todayIso,
} from '../lib/production'

function statusSummary(tasks) {
  const today = todayIso()
  const soonDate = new Date()
  soonDate.setDate(soonDate.getDate() + 7)
  const soon = `${soonDate.getFullYear()}-${String(soonDate.getMonth() + 1).padStart(2, '0')}-${String(soonDate.getDate()).padStart(2, '0')}`
  const open = tasks.filter((task) => task.status !== 'terminado')
  return {
    total: tasks.length,
    open: open.length,
    done: tasks.length - open.length,
    overdue: open.filter((task) => task.due_date && task.due_date < today).length,
    due_soon: open.filter((task) => task.due_date && task.due_date >= today && task.due_date <= soon).length,
  }
}

function StatCard({ icon: Icon, label, value, tone = 'brand', detail }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700 dark:bg-brand-950/35 dark:text-brand-300',
    red: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300',
    amber: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  }
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm dark:border-line-dark dark:bg-surface-dark">
      <div className="flex items-center gap-3">
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tones[tone])}><Icon className="h-5 w-5" /></span>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink/45 dark:text-ink-dark/45">{label}</p>
          <p className="text-2xl font-extrabold leading-tight tabular-nums text-ink dark:text-ink-dark">{value}</p>
        </div>
      </div>
      {detail && <p className="mt-2 text-[11px] font-semibold text-ink/45 dark:text-ink-dark/45">{detail}</p>}
    </div>
  )
}

export default function MyWorkView() {
  const { can } = useAuth()
  const homePath = useListReturn('/')
  const canManage = can('course.production.manage')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [busyTask, setBusyTask] = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    getMyWork()
      .then(setData)
      .catch((loadError) => setError(loadError?.message || 'No se pudo cargar tu trabajo.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const tasks = data?.tasks || []
  const summary = useMemo(() => ({ ...(data?.summary || {}), ...statusSummary(tasks) }), [data?.summary, tasks])

  const changeStatus = async (task, status) => {
    if (busyTask) return
    setBusyTask(task.id)
    try {
      const updated = await updateProductionTask(task.id, { status })
      setData((current) => {
        if (!current) return current
        const nextTasks = current.tasks.map((item) => (item.id === updated.id ? updated : item))
        return { ...current, tasks: nextTasks }
      })
      window.dispatchEvent(new CustomEvent('uax-production-changed', { detail: { courseId: task.course_id } }))
    } catch (updateError) {
      toast.error(updateError?.message || 'No se pudo actualizar la tarea.')
    } finally {
      setBusyTask(null)
    }
  }

  const person = data?.person
  const courses = data?.courses || []
  const baseRoles = data?.base_roles || []

  return (
    <div className="min-h-screen bg-canvas dark:bg-canvas-dark">
      <TopBar />
      <main id="main-content" className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <Link to={homePath} className="inline-flex items-center gap-1.5 text-xs font-bold text-ink/50 hover:text-brand-600 dark:text-ink-dark/50 dark:hover:text-brand-300">
              <ArrowLeft className="h-3.5 w-3.5" />Inicio
            </Link>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink dark:text-ink-dark">Mi trabajo</h1>
            <p className="mt-1 text-sm text-ink/55 dark:text-ink-dark/55">Tus materias, roles y tareas asignadas en un solo lugar.</p>
          </div>
          <button type="button" onClick={load} disabled={loading} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-bold text-ink/60 transition-colors hover:bg-surface2 hover:text-ink disabled:opacity-50 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:bg-surface2-dark">
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin motion-reduce:animate-none')} />Actualizar
          </button>
        </div>

        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}

        {loading && !data ? (
          <div className="space-y-4">
            <div className="h-24 rounded-2xl border border-line bg-surface motion-safe:animate-pulse dark:border-line-dark dark:bg-surface-dark" />
            <div className="grid gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((index) => <div key={index} className="h-24 rounded-2xl border border-line bg-surface motion-safe:animate-pulse dark:border-line-dark dark:bg-surface-dark" />)}
            </div>
          </div>
        ) : data && !person ? (
          <section className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center dark:border-line-dark dark:bg-surface-dark">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface2 text-ink/40 dark:bg-surface2-dark dark:text-ink-dark/40"><UserRound className="h-6 w-6" /></span>
            <h2 className="mt-3 text-lg font-bold text-ink dark:text-ink-dark">Tu cuenta todavía no está vinculada a un perfil del equipo</h2>
            <p className="mx-auto mt-1 max-w-lg text-sm leading-relaxed text-ink/50 dark:text-ink-dark/50">Cuando un administrador vincule tu cuenta con tu perfil en Equipo, aquí verás tus materias, roles y tareas asignadas.</p>
          </section>
        ) : data && person ? (
          <>
            <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold text-white" style={{ backgroundColor: person.avatar_color || '#472E67' }}>
                {String(person.display_name || person.full_name || '?').slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-brand-700 dark:text-brand-300">Perfil vinculado</p>
                <h2 className="truncate text-lg font-bold text-ink dark:text-ink-dark">{person.full_name}</h2>
                <p className="text-xs font-semibold text-ink/50 dark:text-ink-dark/50">{person.title || person.display_name}</p>
              </div>
              {baseRoles.length > 0 && (
                <div className="flex max-w-full flex-wrap gap-1.5">
                  {baseRoles.map((role) => (
                    <span key={role.role_key} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas/50 px-2 py-1 text-[10px] font-bold text-ink/65 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark/70">
                      <RoleIcon role={role} size="xs" />
                      Base: {role.role_name}{role.is_lead ? ' · responsable' : ''}
                    </span>
                  ))}
                </div>
              )}
            </section>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard icon={ListChecks} label="Tareas abiertas" value={summary.open || 0} detail={`${summary.total || 0} en total`} />
              <StatCard icon={Clock} label="Vencidas" value={summary.overdue || 0} tone={summary.overdue > 0 ? 'red' : 'emerald'} detail={summary.overdue > 0 ? 'Requieren atención' : 'Sin atrasos'} />
              <StatCard icon={CalendarClock} label="Próximos 7 días" value={summary.due_soon || 0} tone="amber" detail="Fechas cercanas" />
              <StatCard icon={CheckCircle2} label="Terminadas" value={summary.done || 0} tone="emerald" detail={`${courses.length} materia${courses.length === 1 ? '' : 's'} con rol`} />
            </div>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.85fr)]">
              <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-5" aria-label="Mis tareas">
                <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-ink/55 dark:text-ink-dark/55">Mis tareas</h2>
                {tasks.length === 0 ? (
                  <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm font-semibold text-ink/45 dark:border-line-dark dark:text-ink-dark/45">No tienes tareas asignadas por ahora.</p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {tasks.map((task) => {
                      const done = task.status === 'terminado'
                      const overdue = isOverdue(task.due_date, done)
                      return (
                        <article key={task.id} className={cn('rounded-xl border p-3', overdue ? 'border-red-200 bg-red-50/40 dark:border-red-500/30 dark:bg-red-500/5' : 'border-line bg-canvas/35 dark:border-line-dark dark:bg-canvas-dark/20')}>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <h3 className={cn('text-sm font-bold text-ink dark:text-ink-dark', done && 'line-through opacity-60')}>{task.title}</h3>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                <Link to={`/course/${task.course_id}/produccion`} className="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
                                  {task.course_name || `Materia ${task.course_id}`}
                                </Link>
                                <span className={cn('rounded-full px-2 py-0.5 uppercase', AREA_TONES[task.area_key] || AREA_TONES.general)}>{TASK_AREA_LABELS[task.area_key] || task.area_key}</span>
                                <span className="rounded-full border border-line px-2 py-0.5 text-ink/55 dark:border-line-dark dark:text-ink-dark/55">{TASK_TYPE_LABELS[task.task_type] || task.task_type}</span>
                                <span className={cn('rounded-full border px-2 py-0.5', PRIORITY_TONES[task.priority])}>{PRIORITY_LABELS[task.priority] || task.priority}</span>
                                {task.due_date && <span className={cn('inline-flex items-center gap-1', overdue ? 'text-red-600 dark:text-red-300' : 'text-ink/55 dark:text-ink-dark/55')}><CalendarClock className="h-3 w-3" />{formatDate(task.due_date, { short: true })}</span>}
                              </div>
                            </div>
                            {canManage ? (
                              <select
                                value={task.status}
                                disabled={busyTask === task.id}
                                onChange={(event) => changeStatus(task, event.target.value)}
                                aria-label={`Estado de ${task.title}`}
                                className={cn('h-8 rounded-lg border px-2 text-[11px] font-bold outline-none focus:border-brand-400 disabled:opacity-50', TASK_STATUS_TONES[task.status] || TASK_STATUS_TONES.sin_iniciar)}
                              >
                                {PRODUCTION_TASK_STATUSES.map((status) => <option key={status} value={status}>{TASK_STATUS_LABELS[status]}</option>)}
                              </select>
                            ) : (
                              <span className={cn('rounded-full border px-2 py-1 text-[10px] font-bold', TASK_STATUS_TONES[task.status] || TASK_STATUS_TONES.sin_iniciar)}>{TASK_STATUS_LABELS[task.status] || task.status}</span>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-5" aria-label="Mis materias y roles">
                <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-ink/55 dark:text-ink-dark/55">Mis materias y roles</h2>
                {courses.length === 0 ? (
                  <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-xs font-semibold text-ink/45 dark:border-line-dark dark:text-ink-dark/45">No tienes asignaciones específicas en materias.</p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {courses.map((course) => (
                      <article key={course.course_id} className="rounded-xl border border-line bg-canvas/35 p-3 dark:border-line-dark dark:bg-canvas-dark/20">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wide text-ink/40 dark:text-ink-dark/40">{course.program_name || course.ciclo || 'Materia'}</p>
                            <h3 className="mt-0.5 text-sm font-bold leading-snug text-ink dark:text-ink-dark">{course.nombre}</h3>
                          </div>
                          <Link to={`/course/${course.course_id}/produccion`} aria-label={`Abrir producción de ${course.nombre}`} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-ink/45 hover:bg-surface2 hover:text-ink dark:border-line-dark dark:text-ink-dark/45 dark:hover:bg-surface2-dark dark:hover:text-ink-dark">
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(course.roles || []).map((role) => (
                            <span key={`${course.course_id}-${role.role_key}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-1 text-[10px] font-bold text-ink/65 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/70">
                              <RoleIcon role={role} size="xs" />
                              {role.role_name}{role.is_lead ? ' · responsable' : ''}
                            </span>
                          ))}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        ) : null}
      </main>
    </div>
  )
}
