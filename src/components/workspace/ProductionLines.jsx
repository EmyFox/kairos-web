import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, ChevronDown, Layers, Rows3 } from 'lucide-react'
import { formatDate, STATUS_LABELS } from '../../lib/production'
import { cn } from '../../lib/utils'
import { programPath, summarize } from './workspace'

function Coverage({ stats }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <div aria-hidden className="h-1.5 w-20 overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark xl:w-24">
          <div style={{ width: `${stats.average || 0}%` }} className={cn('h-full rounded-full', stats.average === 100 ? 'bg-emerald-500' : 'bg-brand-500')} />
        </div>
        <span className="text-sm font-bold tabular-nums">{stats.average == null ? '—' : `${stats.average}%`}</span>
      </div>
      <p className="mt-1 text-xs text-ink/65 dark:text-ink-dim-dark">
        {stats.reported ? `${stats.reported} de ${stats.count} con reporte` : 'Sin reportes'}
      </p>
    </div>
  )
}

function Delivery({ date, today }) {
  const overdue = date && date < today
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[13px] font-semibold', overdue && 'text-red-700 dark:text-red-300')}>
      {date && <CalendarClock className="h-4 w-4" aria-hidden />}
      {date ? `${overdue ? 'Venció el ' : ''}${formatDate(date, { short: true })}` : 'Sin definir'}
    </span>
  )
}

function ProgramGlyph({ slug }) {
  return (
    <span aria-hidden className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl',
      slug === 'legaltech' ? 'bg-violet-100 text-violet-800 dark:bg-mauve/15 dark:text-mauve' : 'bg-brand-100 text-brand-800 dark:bg-peach/15 dark:text-peach')}>
      <Layers className="h-5 w-5" />
    </span>
  )
}

const columns = 'lg:grid lg:grid-cols-[minmax(230px,2fr)_minmax(145px,1fr)_100px_100px_minmax(135px,1fr)_122px] lg:items-center lg:gap-4'

function Line({ program, line, today, showSubjects, cycle, search = '' }) {
  const [expanded, setExpanded] = useState(false)
  const subjects = line ? line.subjects : program.lines.flatMap((item) => item.subjects)
  const stats = summarize(subjects)
  const title = line ? line.cycle || 'Sin ciclo' : program.name
  const targetCycle = line?.cycle || cycle
  const open = expanded || showSubjects
  const label = `${stats.count} materia${stats.count === 1 ? '' : 's'}`
  const caption = line ? `${label} · ${stats.open === 1 ? '1 tarea abierta' : `${stats.open} tareas abiertas`}` : `${label} · ${cycle || (program.lines.length === 1 ? '1 ciclo' : `${program.lines.length} ciclos`)}`
  const titleContent = (
    <>
      {!line && <ProgramGlyph slug={program.slug} />}
      <span className="min-w-0">
        <span className="block text-[15px] font-bold leading-snug">{title}</span>
        <span className="mt-1 block text-xs font-medium text-ink/65 dark:text-ink-dim-dark">{caption}</span>
      </span>
    </>
  )
  return (
    <div className="group/line">
      <div className={cn(columns, 'px-4 py-4 hover:bg-canvas/50 dark:hover:bg-canvas-dark/30 sm:px-5')}>
        {line && !showSubjects && stats.count > 0 ? (
          <button type="button" aria-expanded={open} onClick={() => setExpanded(!expanded)} className="flex w-full items-center gap-2 rounded-lg text-left hover:text-brand-800 dark:hover:text-brand-300">
            <ChevronDown className={cn('h-4 w-4 shrink-0', !open && '-rotate-90')} aria-hidden />
            {titleContent}
          </button>
        ) : (
          <Link to={programPath(program.slug, targetCycle, search)} className="flex min-w-0 items-center gap-3 rounded-lg hover:text-brand-800 dark:hover:text-brand-300">
            {titleContent}
          </Link>
        )}
        <div className="mt-4 grid grid-cols-2 items-center gap-x-3 gap-y-4 lg:contents">
          <Coverage stats={stats} />
          <span className="text-sm font-semibold tabular-nums"><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-amber-500" />{stats.active}<span className="text-xs lg:hidden"> en curso</span></span>
          <span className="text-sm font-semibold tabular-nums"><span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-500" />{stats.approved}<span className="text-xs lg:hidden"> aprobadas</span></span>
          <div><span className="block text-xs text-ink/65 dark:text-ink-dim-dark lg:hidden">Entrega</span><Delivery date={stats.due} today={today} /></div>
          <Link to={programPath(program.slug, targetCycle, search)} aria-label={`Ver avances de ${program.name}${targetCycle ? ` · ${targetCycle}` : ''}`}
            className="col-span-2 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-line px-2 text-[13px] font-bold text-brand-800 hover:border-brand-300 hover:bg-brand-50 dark:border-line-dark dark:text-brand-200 dark:hover:bg-brand-500/10 lg:col-span-1 lg:min-h-9">
            Ver avances <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </div>
      {line && open && stats.count > 0 && (
        <ul className="divide-y divide-line bg-canvas/40 px-4 dark:divide-line-dark dark:bg-canvas-dark/30 sm:px-8">
          {subjects.map((subject) => (
            <li key={`${subject.course_id}-${subject.code}-${subject.name}`}>
              <Link to={programPath(program.slug, targetCycle, subject.code || subject.name)}
                className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 py-2 text-[13px] hover:text-brand-800 dark:hover:text-brand-300">
                <span className="w-full font-semibold sm:w-auto sm:flex-1">{subject.name}</span>
                <span className="text-xs text-ink/70 dark:text-ink-dim-dark">{subject.course_id == null ? 'Sin vincular a Canvas' : STATUS_LABELS[subject.status] || 'Sin plan'}</span>
                <span className="ml-auto text-right font-bold tabular-nums sm:w-24">{subject.progress == null ? 'Sin reporte' : `${subject.progress}%`}</span>
                <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Head({ detail }) {
  return (
    <div className={cn(columns, 'hidden border-y border-line bg-canvas/50 px-5 py-2.5 text-xs font-semibold text-ink/70 dark:border-line-dark dark:bg-canvas-dark/40 dark:text-ink-dark')}>
      <span>{detail ? 'Ciclo' : 'Programa'}</span><span>Avance promedio</span><span>En curso</span><span>Aprobadas</span><span>Próxima entrega</span>
    </div>
  )
}

export default function ProductionLines({ programs, today, cycle, linesOnly, search, allLinesPath }) {
  if (linesOnly) return (
    <div className="space-y-5">
      {programs.map((program) => (
        <section key={program.slug} className="overflow-hidden rounded-2xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark">
          <header className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-5">
            <ProgramGlyph slug={program.slug} />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold">{program.name}</h2>
              {program.responsible && <p className="text-xs text-ink/70 dark:text-ink-dim-dark">Responsable: {program.responsible}</p>}
            </div>
            <Link to={programPath(program.slug, cycle, search)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg py-2 text-[13px] font-bold text-brand-800 hover:underline dark:text-brand-200">
              Abrir programa <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </header>
          {program.lines.length ? (
            <>
              <Head detail />
              <div className="divide-y divide-line dark:divide-line-dark">
                {program.lines.map((line) => <Line key={line.cycle} program={program} line={line} today={today} showSubjects={!!search.trim()} search={search} />)}
              </div>
            </>
          ) : <p className="p-5 text-sm">Sin materias visibles en este programa.</p>}
        </section>
      ))}
    </div>
  )
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark">
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold"><Rows3 className="h-5 w-5 text-brand-700 dark:text-brand-300" aria-hidden />Líneas de producción</h2>
        <Link to={allLinesPath} className="inline-flex items-center gap-1.5 rounded-lg py-1 text-[13px] font-bold text-brand-800 hover:underline dark:text-brand-200">
          Ver por ciclo <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </header>
      <Head />
      <div className="divide-y divide-line dark:divide-line-dark">
        {programs.map((program) => <Line key={program.slug} program={program} today={today} cycle={cycle} />)}
      </div>
    </section>
  )
}
