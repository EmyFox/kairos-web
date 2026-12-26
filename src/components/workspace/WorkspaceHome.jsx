import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight, CalendarClock, ChevronRight, CircleAlert, ClipboardCheck, Clock4,
  Info, ListChecks, Megaphone, RefreshCw, Search, Users, X,
} from 'lucide-react'
import { getWorkspaceOverview } from '../../api'
import { cn } from '../../lib/utils'
import { formatDate } from '../../lib/production'
import TopBar from '../TopBar'
import Button from '../ui/button'
import Input from '../ui/input'
import { programPath, selectAttention, selectPrograms } from './workspace'
import ProductionLines from './ProductionLines'

const card = 'min-w-0 rounded-2xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark'
const control = 'min-h-11 min-w-0 max-w-full rounded-xl border border-line bg-surface px-3 text-[13px] font-semibold dark:border-line-dark dark:bg-surface-dark sm:min-h-10'
const action = 'inline-flex items-center gap-1.5 rounded-lg py-2 text-[13px] font-bold text-brand-800 hover:underline dark:text-brand-200'

function Attention({ issues, today, hasReports, linked }) {
  const [onlyMine, setOnlyMine] = useState(false)
  const [more, setMore] = useState(false)
  const rows = onlyMine ? issues.filter((issue) => issue.mine) : issues
  return (
    <section className={cn(card, 'overflow-hidden')}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 dark:border-line-dark sm:px-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <CircleAlert aria-hidden className="h-5 w-5 text-brand-700 dark:text-brand-300" />
          Requiere atención
          <span className="rounded-lg bg-surface2 px-2 py-0.5 font-sans text-xs tabular-nums dark:bg-surface2-dark">{rows.length}</span>
        </h2>
        {linked && (
          <div role="group" aria-label="Asuntos para revisar" className="inline-flex rounded-lg bg-canvas p-1 dark:bg-canvas-dark">
            {['Todos', 'Mis tareas'].map((label, index) => (
              <button key={label} type="button" aria-pressed={onlyMine === !!index}
                onClick={() => { setOnlyMine(!!index); setMore(false) }}
                className={cn('rounded-md px-3 py-1.5 text-xs font-bold', onlyMine === !!index ? 'bg-surface shadow-sm dark:bg-surface2-dark' : 'text-ink/70 dark:text-ink-dim-dark')}>{label}</button>
            ))}
          </div>
        )}
      </header>
      {rows.length ? (
        <ul className="divide-y divide-line dark:divide-line-dark">
          {rows.slice(0, more ? rows.length : 5).map((row) => {
            const overdue = row.due && row.due < today
            const Icon = overdue ? Clock4 : row.review ? ClipboardCheck : row.due ? CalendarClock : Info
            return (
              <li key={row.id}>
                <Link to={row.to} className="flex items-center gap-3 px-4 py-3 hover:bg-canvas/60 focus-visible:outline-offset-[-3px] dark:hover:bg-canvas-dark/30 sm:px-5">
                  <span className={cn('hidden h-9 w-9 shrink-0 place-items-center rounded-xl sm:grid',
                    overdue ? 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-200'
                      : row.due ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200'
                        : 'bg-surface2 text-ink/70 dark:bg-surface2-dark dark:text-ink-dark')}>
                    <Icon aria-hidden className="h-[18px] w-[18px]" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
                    <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                      <p className="break-words text-sm font-bold">{row.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink/70 dark:text-ink-dim-dark">{row.program} · {row.subject}</p>
                    </div>
                    {row.owner && <span className="max-w-44 truncate text-xs font-semibold">{row.owner}</span>}
                    <div className={cn('text-xs font-bold sm:text-right', overdue ? 'text-red-700 dark:text-red-200' : 'text-ink/70 dark:text-ink-dark')}>
                      {row.review && <p>Por revisar</p>}
                      {row.due ? (row.due === today ? 'Vence hoy' : `${overdue ? 'Venció el' : 'Vence el'} ${formatDate(row.due, { short: true })}`) : !row.review && 'Seguimiento'}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink/50 dark:text-ink-dim-dark" aria-hidden />
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="px-5 py-7 text-sm leading-relaxed">
          <p className="font-bold">{onlyMine ? 'Sin tareas que requieran tu atención' : hasReports ? 'Sin alertas ni entregas próximas' : 'Aún no hay reportes de producción'}</p>
          <p className="mt-1 text-ink/70 dark:text-ink-dim-dark">{onlyMine || hasReports
            ? 'Aquí aparecen revisiones, vencimientos y entregas de los próximos siete días.'
            : 'Abre una línea para consultar sus materias y los avances disponibles.'}</p>
        </div>
      )}
      {rows.length > 5 && <button type="button" className={cn(action, 'mx-5 mb-1')} aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Mostrar menos' : `Ver los ${rows.length} asuntos`}</button>}
    </section>
  )
}

function Personal({ tasks, linked, today }) {
  const overdue = tasks.filter((task) => task.due_date && task.due_date < today).length
  return (
    <aside className={cn(card, 'relative isolate flex flex-col overflow-hidden p-5')}>
      <svg aria-hidden viewBox="0 0 150 132" className="pointer-events-none absolute -right-4 -top-4 -z-10 w-32 opacity-65 dark:opacity-30">
        {[[63, 0], [104, 24], [22, 24], [63, 48], [104, 72]].map(([x, y], index) => (
          <g key={x + '-' + y} transform={`translate(${x} ${y})`} opacity={index === 3 ? 1 : 0.24}>
            <path d="M0 12 20 0 40 12 20 24Z" fill="var(--color-brand-200)" />
            <path d="M0 12 20 24V47L0 35Z" fill="var(--color-brand-500)" />
            <path d="M40 12 20 24V47L40 35Z" fill="var(--color-brand-400)" />
          </g>
        ))}
      </svg>
      <h2 className="flex items-center gap-2 font-display text-lg font-bold"><ListChecks aria-hidden className="h-5 w-5 text-brand-700 dark:text-brand-300" />Para mí</h2>
      <div className="my-4 flex-1">
        {linked ? (
          <>
            <p className="text-sm font-semibold"><strong className="mr-2 font-display text-3xl tabular-nums">{tasks.length}</strong>{tasks.length === 1 ? 'tarea abierta' : 'tareas abiertas'}</p>
            <p className={cn('mt-1 text-[13px] font-medium', overdue ? 'text-red-700 dark:text-red-200' : 'text-ink/70 dark:text-ink-dim-dark')}>
              {overdue ? `${overdue} con fecha vencida` : tasks.length ? 'Sin vencimientos atrasados' : 'Sin tareas asignadas en esta selección.'}
            </p>
          </>
        ) : (
          <div className="max-w-[85%] text-[13px] leading-relaxed">
            <p className="font-bold">Perfil sin vincular</p>
            <p className="mt-1 text-ink/70 dark:text-ink-dim-dark">Pide a un administrador que vincule tu cuenta con tu perfil de equipo para ver tus tareas aquí.</p>
          </div>
        )}
      </div>
      <Link className={cn(action, 'justify-between border-t border-line pt-3 pb-0 dark:border-line-dark')} to={linked ? '/mi-trabajo' : '/equipo'}>
        {linked ? 'Abrir mi trabajo' : 'Consultar equipo'} <ArrowRight aria-hidden className="h-4 w-4" />
      </Link>
    </aside>
  )
}

function LatestUpdates({ programs }) {
  const updates = programs.flatMap((program) => program.updates.map((update) => ({ ...update, program })))
    .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 3)
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className={cn(card, 'p-5')}>
        <h2 className="flex items-center gap-2 font-display text-lg font-bold"><Megaphone aria-hidden className="h-5 w-5 text-brand-700 dark:text-brand-300" />Avisos de los programas</h2>
        {updates.length ? updates.map((update) => (
          <Link key={update.id} to={programPath(update.program.slug)} className="mt-3 block rounded-lg text-sm hover:underline">
            <p className="truncate font-semibold">{update.title || update.body}</p>
            <p className="mt-0.5 text-xs text-ink/70 dark:text-ink-dim-dark">{update.program.name} · {update.author} · {new Date(update.created_at).toLocaleDateString('es-MX')}</p>
          </Link>
        )) : <p className="mt-2 text-[13px] text-ink/70 dark:text-ink-dim-dark">Sin avisos publicados en esta selección.</p>}
      </section>
      <Link to="/equipo" className={cn(card, 'flex items-center justify-between gap-3 p-5 hover:border-brand-300 dark:hover:border-brand-400')}>
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold"><Users aria-hidden className="h-5 w-5 text-brand-700 dark:text-brand-300" />Equipo</h2>
          <p className="mt-2 text-[13px] text-ink/70 dark:text-ink-dim-dark">Busca personas, áreas y asignaciones.</p>
        </div>
        <ArrowRight aria-hidden className="h-4 w-4 shrink-0" />
      </Link>
    </div>
  )
}

export default function WorkspaceHome({ linesOnly = false }) {
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)
  const slug = params.get('linea') || ''
  const cycle = params.get('ciclo') || ''
  const search = linesOnly ? params.get('buscar') || '' : ''
  const filtered = !!(slug || cycle || search)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getWorkspaceOverview()
      .then((overview) => { if (active) setData(overview) })
      .catch((err) => { if (active) setError(err.message || 'No se pudo cargar el panel.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])

  const change = (key, value) => {
    const next = new URLSearchParams(params)
    if (key === 'linea') next.delete('ciclo')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  const programs = data?.programs || []
  const cycles = [...new Set(programs.filter((item) => !slug || item.slug === slug)
    .flatMap((item) => item.lines.map((line) => line.cycle)).filter(Boolean))]
  const visible = selectPrograms(programs, { slug, cycle, search })
  const { issues, personal } = data ? selectAttention(visible, data.tasks, data.today) : { issues: [], personal: [] }
  const hasReports = visible.some((program) => program.lines.some((line) =>
    line.subjects.some((subject) => subject.progress != null || subject.status !== 'sin_configurar' || subject.open_tasks)))
  const refresh = () => setRevision((value) => value + 1)

  return (
    <div className="min-h-screen bg-canvas dark:bg-canvas-dark">
      <TopBar />
      <main id="main-content" className="mx-auto max-w-[1500px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight sm:text-[32px]">{linesOnly ? 'Líneas de producción' : 'Panel de producción'}</h1>
            <p className="mt-1 text-[13px] font-medium text-ink/70 dark:text-ink-dim-dark">
              {linesOnly ? 'Abre un ciclo para consultar las materias o comparar sus avances.' : data && (
                <><span className="inline-block first-letter:uppercase">{new Date(`${data.today}T12:00:00`).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })}</span> · Actualizado a las {new Date(data.generated_at).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false })}</>
              )}
            </p>
          </div>
          <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">
            <select aria-label="Programa" className={cn(control, 'w-full sm:w-auto')} value={slug} onChange={(e) => change('linea', e.target.value)}>
              <option value="">Todos los programas</option>
              {programs.map((program) => <option key={program.slug} value={program.slug}>{program.name}</option>)}
            </select>
            <select aria-label="Ciclo" className={cn(control, 'flex-1 sm:flex-none')} value={cycle} onChange={(e) => change('ciclo', e.target.value)}>
              <option value="">Todos los ciclos</option>
              {cycles.map((item) => <option key={item}>{item}</option>)}
            </select>
            <Button type="button" variant="outline" size="icon" className="h-11 w-11 rounded-xl sm:h-10 sm:w-10" aria-label="Actualizar panel" title="Actualizar panel" disabled={loading} onClick={refresh}>
              <RefreshCw aria-hidden className={cn('h-4 w-4', loading && 'motion-safe:animate-spin')} />
            </Button>
          </div>
        </header>
        {linesOnly && (
          <div className="relative max-w-lg">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink/65 dark:text-ink-dim-dark" />
            <Input className="h-10 pl-9 pr-10" aria-label="Buscar programa, ciclo, materia o código" placeholder="Buscar programa, ciclo, materia o código…" value={search} onChange={(e) => change('buscar', e.target.value)} />
            {search && <button type="button" onClick={() => change('buscar', '')} aria-label="Borrar búsqueda" className="absolute right-0 top-0 grid h-10 w-10 place-items-center"><X className="h-4 w-4" /></button>}
          </div>
        )}
        {error && <div role="alert" className={cn(card, 'flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-red-700 dark:text-red-200')}>
          <p>{error} {data && 'Se muestran los últimos datos disponibles.'}</p>
          <Button variant="outline" onClick={refresh}>Reintentar</Button>
        </div>}
        {!data && loading && <div role="status" aria-label="Cargando producción" className="space-y-4 motion-safe:animate-pulse">
          <div className={cn(card, 'h-52')} /><div className={cn(card, 'h-60')} />
        </div>}
        {data && (visible.length ? (
          <>
            {!linesOnly && <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              <Attention issues={issues} today={data.today} linked={data.linked} hasReports={hasReports} />
              <Personal tasks={personal} linked={data.linked} today={data.today} />
            </div>}
            <ProductionLines programs={visible} today={data.today} cycle={cycle} linesOnly={linesOnly} search={search} allLinesPath={`/produccion${params.size ? `?${params}` : ''}`} />
            {!linesOnly && <LatestUpdates programs={visible} />}
          </>
        ) : (
          <div className={cn(card, 'p-8 text-center text-sm')} role="status">
            <p>{filtered ? 'No hay líneas que coincidan con la selección.' : 'No hay programas disponibles para esta cuenta.'}</p>
            {filtered && <Button variant="outline" className="mt-3" onClick={() => setParams({}, { replace: true })}>Limpiar filtros</Button>}
          </div>
        ))}
      </main>
    </div>
  )
}
