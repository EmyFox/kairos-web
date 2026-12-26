import { Fragment, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Info, Lock, SearchX, StickyNote } from 'lucide-react'
import { PRODUCTION_AREAS } from '../../lib/production'
import { cn } from '../../lib/utils'
import { AlertList, EmptyState, FOCUS_RING, ProgressBar } from './programUi'
import {
  AREA_COLUMN_HINTS,
  AREA_SHORT_LABELS,
  countCapturedAreas,
  highMediumAlerts,
  overallProgress,
  parseOrder,
  progressBarTone,
  subjectKey,
  subjectPlanConfigured,
  subjectProgressCaptured,
  subjectStages,
} from './programUtils'

function SortGlyph({ active, dir, className }) {
  if (!active) {
    return <ArrowUpDown className={cn('h-3 w-3 opacity-0 transition-opacity group-hover:opacity-60 group-focus-visible:opacity-100', className)} aria-hidden="true" />
  }
  return dir === 'asc'
    ? <ArrowUp className={cn('h-3 w-3 text-brand-600 dark:text-brand-300', className)} aria-hidden="true" />
    : <ArrowDown className={cn('h-3 w-3 text-brand-600 dark:text-brand-300', className)} aria-hidden="true" />
}

function cycleAverage(subjects) {
  const values = subjects.map((subject) => overallProgress(subject)).filter((value) => value != null)
  if (values.length === 0) return null
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
}

function EmptyLabel({ text }) {
  return (
    <span className="text-[12px] font-semibold text-ink/60 dark:text-ink-dark/75" title={text}>
      <span aria-hidden="true">—</span>
      <span className="sr-only">{text}</span>
    </span>
  )
}

function MatrixCell({ subject, areaKey }) {
  const stage = subjectStages(subject).find((item) => item.area_key === areaKey)
  const label = AREA_COLUMN_HINTS[areaKey]
  if (!stage?.captured) {
    return (
      <td className="max-w-[136px] border-b border-line/70 px-3 py-2.5 align-middle dark:border-line-dark/70" title="Sin capturar">
        <EmptyLabel text="Sin capturar" />
      </td>
    )
  }
  const percent = Math.max(0, Math.min(100, Number(stage.progress_percent) || 0))
  const complete = percent >= 100
  const statusText = stage.status_label || 'Sin estatus'
  return (
    <td className="max-w-[136px] border-b border-line/70 px-3 py-2.5 align-middle dark:border-line-dark/70">
      <span className="flex w-full min-w-0 flex-col">
        <span className="flex w-full min-w-0 items-center gap-1.5">
          <span className="h-1.5 w-8 shrink-0 overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark" aria-hidden="true">
            <span className={cn('block h-full w-full origin-left rounded-full', progressBarTone(percent))} style={{ transform: `scaleX(${percent / 100})` }} />
          </span>
          <span className={cn('text-[12.5px] font-extrabold tabular-nums', complete ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink dark:text-ink-dark')}>
            {percent}%
          </span>
          {stage.notes && (
            <span className="ml-auto shrink-0 text-ink/60 dark:text-ink-dark/75" title={`Nota: ${stage.notes}`}>
              <StickyNote className="h-3 w-3" aria-hidden="true" />
              <span className="sr-only">Nota: {stage.notes}</span>
            </span>
          )}
        </span>
        <span className="mt-1 block w-full truncate text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80" title={statusText}>
          {statusText}
        </span>
      </span>
      <span className="sr-only">{label}.</span>
    </td>
  )
}

function MobileStageCell({ subject, areaKey }) {
  const stage = subjectStages(subject).find((item) => item.area_key === areaKey)
  const percent = stage?.captured ? Math.max(0, Math.min(100, Number(stage.progress_percent) || 0)) : null
  const complete = percent != null && percent >= 100
  return (
    <div className="min-w-0 rounded-lg p-1.5">
      <span className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-ink/65 dark:text-ink-dark/80">{AREA_SHORT_LABELS[areaKey]}</span>
        {percent == null ? (
          <EmptyLabel text="Sin capturar" />
        ) : (
          <span className={cn('text-[12px] font-extrabold tabular-nums', complete ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink dark:text-ink-dark')}>
            {percent}%
          </span>
        )}
      </span>
      {percent != null ? (
        <>
          <ProgressBar value={percent} className="mt-1.5" heightClass="h-1.5" />
          {stage.status_label && (
            <span className="mt-1 block truncate text-[10.5px] font-semibold text-ink/65 dark:text-ink-dark/80" title={stage.status_label}>
              {stage.status_label}
            </span>
          )}
          {stage.notes && (
            <span className="mt-1 flex items-start gap-1 text-[10.5px] font-medium leading-snug text-ink/65 dark:text-ink-dark/80">
              <StickyNote className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="line-clamp-2 break-words" title={stage.notes}>{stage.notes}</span>
            </span>
          )}
        </>
      ) : (
        <span className="mt-1.5 block h-1.5 rounded-full bg-surface2/80 dark:bg-surface2-dark/60" aria-hidden="true" />
      )}
    </div>
  )
}

export default function ProgressMatrixView({
  groups,
  areaAverages,
  onOpenSubject,
  onSortArea,
  orden,
  onClearFilters,
  hasFilters,
  totalSubjects,
  catalogCount = totalSubjects,
}) {
  const [collapsed, setCollapsed] = useState(() => new Set())
  const order = parseOrder(orden)

  const toggleGroup = (ciclo) => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(ciclo)) next.delete(ciclo)
      else next.add(ciclo)
      return next
    })
  }

  if (groups.length === 0) {
    const noCatalog = catalogCount === 0
    return (
      <EmptyState
        icon={SearchX}
        title={noCatalog ? 'Este programa aún no tiene materias en el catálogo' : 'No hay materias con estos filtros'}
        description={noCatalog
          ? 'Cuando el catálogo del programa tenga materias aparecerán aquí para consultar su avance.'
          : 'Ajusta la búsqueda o limpia los filtros para volver a ver el avance de todas las materias.'}
        action={!noCatalog && hasFilters ? (
          <button type="button" onClick={onClearFilters} className={cn('inline-flex h-10 items-center rounded-lg border border-line bg-surface px-3 text-xs font-bold text-ink hover:bg-surface2 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:hover:bg-surface2-dark', FOCUS_RING)}>
            Limpiar filtros
          </button>
        ) : null}
      />
    )
  }

  const nothingCaptured = groups.every((group) => group.subjects.every((subject) => !subjectProgressCaptured(subject)))
  const generalCoverage = areaAverages?.general?.captured || 0

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 pt-3 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80 sm:px-4 sm:pt-4">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Modo consulta: solo lectura, sin edición de avances.
        </span>
        <span className="tabular-nums">
          Cobertura general: {generalCoverage}/{totalSubjects} materia{totalSubjects === 1 ? '' : 's'} con avance capturado
        </span>
      </div>

      {nothingCaptured && (
        <div className="mx-3 mt-3 flex items-start gap-2.5 rounded-xl border border-dashed border-line bg-canvas/40 px-3.5 py-3 text-[12px] leading-relaxed text-ink/70 dark:border-line-dark dark:bg-canvas-dark/25 dark:text-ink-dark/80 sm:mx-4">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
          <p>
            <strong className="font-bold text-ink dark:text-ink-dark">Aún no hay avances capturados.</strong>{' '}
            Cuando el equipo capture avances por área aparecerán aquí. Las celdas sin captura se muestran «—», no como 0 %.
          </p>
        </div>
      )}

      {/* Tabla de avances (escritorio) */}
      <div className="uax-scrollbar mt-3 hidden max-h-[calc(100dvh-11rem)] overflow-auto [scroll-padding-top:3.25rem] md:block">
        <table className="w-full min-w-[1080px] border-separate border-spacing-0 text-left">
          <caption className="sr-only">
            Avances por área de {totalSubjects} materias. Solo consulta. El avance general de cada materia es el promedio redondeado de sus seis áreas; las áreas sin capturar se muestran con guion y aportan cero.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-40 w-[272px] min-w-[240px] border-b border-r border-line bg-surface px-4 py-2.5 text-left text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-ink/65 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/80">
                Materia
              </th>
              {PRODUCTION_AREAS.map((areaKey) => {
                const active = order?.area === areaKey
                return (
                  <th
                    key={areaKey}
                    scope="col"
                    aria-sort={active ? (order.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="sticky top-0 z-30 w-[120px] border-b border-line bg-surface px-1 py-2 align-bottom dark:border-line-dark dark:bg-surface-dark"
                  >
                    <button
                      type="button"
                      onClick={() => onSortArea(areaKey)}
                      title={`${AREA_COLUMN_HINTS[areaKey]} · ordenar por avance`}
                      className="group flex min-h-9 w-full items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-left text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-ink/65 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/80 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
                    >
                      <span className="truncate">{AREA_SHORT_LABELS[areaKey]}</span>
                      <span className="sr-only">: ordenar por {AREA_COLUMN_HINTS[areaKey]}</span>
                      <SortGlyph active={active} dir={active ? order.dir : 'desc'} />
                    </button>
                  </th>
                )
              })}
              <th
                scope="col"
                aria-sort={order?.area === 'general' ? (order.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                className="sticky top-0 z-30 w-[124px] border-b border-line bg-surface px-1 py-2 align-bottom dark:border-line-dark dark:bg-surface-dark"
              >
                <button
                  type="button"
                  onClick={() => onSortArea('general')}
                  title="Avance general (promedio de las 6 áreas; sin capturas se muestra —) · ordenar"
                  className="group flex min-h-9 w-full items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-left text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-ink/65 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/80 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
                >
                  <span>General</span>
                  <SortGlyph active={order?.area === 'general'} dir={order?.area === 'general' ? order.dir : 'desc'} />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => {
              const isCollapsed = collapsed.has(group.ciclo)
              const avg = cycleAverage(group.subjects)
              const capturedInCycle = group.subjects.filter((subject) => subjectProgressCaptured(subject)).length
              return (
                <Fragment key={group.ciclo}>
                  <tr>
                    <th colSpan={PRODUCTION_AREAS.length + 2} scope="colgroup" className="border-b border-line bg-canvas px-4 py-1.5 text-left font-normal dark:border-line-dark dark:bg-canvas-dark">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <button
                          type="button"
                          onClick={() => toggleGroup(group.ciclo)}
                          aria-expanded={!isCollapsed}
                          className={cn('inline-flex min-h-8 items-center gap-1.5 rounded-md py-1 text-[11.5px] font-extrabold text-ink/80 transition-colors hover:text-ink dark:text-ink-dark/85 dark:hover:text-ink-dark', FOCUS_RING)}
                        >
                          <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-150 motion-reduce:transition-none', isCollapsed && '-rotate-90')} aria-hidden="true" />
                          {group.ciclo}
                          <span className="font-semibold text-ink/65 dark:text-ink-dark/80">
                            · {group.subjects.length} materia{group.subjects.length === 1 ? '' : 's'} · {capturedInCycle} con reporte de área
                          </span>
                        </button>
                        <span className="text-[11px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80">
                          Promedio del ciclo: <strong className="font-extrabold text-ink/85 dark:text-ink-dark/90">{avg == null ? '—' : `${avg}%`}</strong>
                        </span>
                      </div>
                    </th>
                  </tr>
                  {!isCollapsed && group.subjects.map((subject) => {
                    const overall = overallProgress(subject)
                    const coverage = countCapturedAreas(subject)
                    const alerts = highMediumAlerts(subject)
                    const hasHigh = alerts.some((alert) => alert.severity === 'high')
                    return (
                      <tr key={subjectKey(subject)} className="group/row">
                        <th
                          scope="row"
                          className="sticky left-0 z-10 max-w-[300px] border-b border-r border-line/70 bg-surface px-4 py-2.5 text-left align-middle font-normal transition-colors group-hover/row:bg-canvas dark:border-line-dark/70 dark:bg-surface-dark dark:group-hover/row:bg-canvas-dark"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenSubject(subject)}
                            className="group/name block w-full max-w-[280px] rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300"
                            aria-label={`Ver resumen de ${subject.nombre}`}
                          >
                            <span className="flex items-center gap-1.5">
                              <span className="truncate text-[13px] font-bold leading-snug text-ink transition-colors group-hover/name:text-brand-700 group-hover/name:underline dark:text-ink-dark dark:group-hover/name:text-brand-300">
                                {subject.nombre}
                              </span>
                              {alerts.length > 0 && (
                                <span
                                  className={cn('h-1.5 w-1.5 shrink-0 rounded-full', hasHigh ? 'bg-red-500' : 'bg-amber-500')}
                                  title={alerts.map((alert) => alert.text).join(' · ')}
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">
                              <span>{subject.codigo || 'Sin código'}</span>
                              {subject.course_id == null && (
                                <span className="rounded border border-dashed border-line px-1 py-px text-[9.5px] font-bold uppercase tracking-wide text-ink/65 dark:border-line-dark dark:text-ink-dark/80">
                                  Sin vincular a Canvas
                                </span>
                              )}
                              {!subjectPlanConfigured(subject) && (
                                <span className="rounded border border-dashed border-line px-1 py-px text-[9.5px] font-bold uppercase tracking-wide text-ink/65 dark:border-line-dark dark:text-ink-dark/80">
                                  Sin plan
                                </span>
                              )}
                            </span>
                            {alerts.length > 0 && <span className="sr-only">Alertas: {alerts.map((alert) => alert.text).join('; ')}.</span>}
                          </button>
                        </th>
                        {PRODUCTION_AREAS.map((areaKey) => (
                          <MatrixCell key={areaKey} subject={subject} areaKey={areaKey} />
                        ))}
                        <td className="border-b border-line/70 px-3 py-2.5 align-middle dark:border-line-dark/70">
                          {overall == null ? (
                            <span className="flex flex-col">
                              <EmptyLabel text="Sin avance capturado" />
                              <span className="mt-0.5 text-[10.5px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80">{coverage}/6 áreas</span>
                            </span>
                          ) : (
                            <span className="flex flex-col gap-1">
                              <span className="flex items-center gap-2">
                                <span className={cn('w-9 text-[12.5px] font-extrabold tabular-nums', overall >= 100 ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink dark:text-ink-dark')}>
                                  {overall}%
                                </span>
                                <ProgressBar value={overall} className="w-8" heightClass="h-1.5" />
                              </span>
                              <span className="text-[10.5px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80">{coverage}/6 áreas</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </Fragment>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="sticky left-0 z-10 border-r border-t-2 border-line bg-canvas px-4 py-3 text-left align-top dark:border-line-dark dark:bg-canvas-dark">
                <span className="block text-[12px] font-extrabold text-ink dark:text-ink-dark">Promedio de la vista</span>
                <span className="mt-0.5 block text-[10.5px] font-semibold text-ink/65 dark:text-ink-dark/80">Solo celdas capturadas · incluye 0 %</span>
              </th>
              {PRODUCTION_AREAS.map((areaKey) => {
                const entry = areaAverages?.[areaKey]
                return (
                  <td key={areaKey} className="border-t-2 border-line bg-canvas px-3 py-3 align-top dark:border-line-dark dark:bg-canvas-dark">
                    {entry?.average == null ? (
                      <EmptyLabel text="Sin celdas capturadas" />
                    ) : (
                      <span className="text-[13px] font-extrabold tabular-nums text-ink dark:text-ink-dark">{entry.average}%</span>
                    )}
                  </td>
                )
              })}
              <td className="border-t-2 border-line bg-canvas px-3 py-3 align-top dark:border-line-dark dark:bg-canvas-dark">
                {areaAverages?.general?.average == null ? (
                  <EmptyLabel text="Sin materias con avance capturado" />
                ) : (
                  <span className="text-[13px] font-extrabold tabular-nums text-ink dark:text-ink-dark">{areaAverages.general.average}%</span>
                )}
              </td>
            </tr>
            <tr>
              <th scope="row" className="sticky left-0 z-10 border-r border-t border-line/70 bg-canvas px-4 py-2.5 text-left align-top dark:border-line-dark/60 dark:bg-canvas-dark">
                <span className="block text-[11px] font-extrabold text-ink/80 dark:text-ink-dark/85">Cobertura</span>
                <span className="mt-0.5 block text-[10.5px] font-semibold text-ink/65 dark:text-ink-dark/80">Celdas o materias con captura / total</span>
              </th>
              {PRODUCTION_AREAS.map((areaKey) => (
                <td key={areaKey} className="border-t border-line/70 bg-canvas px-3 py-2.5 align-top text-[12px] font-bold tabular-nums text-ink/75 dark:border-line-dark/60 dark:bg-canvas-dark dark:text-ink-dark/85">
                  {areaAverages?.[areaKey]?.captured || 0}/{totalSubjects}
                </td>
              ))}
              <td className="border-t border-line/70 bg-canvas px-3 py-2.5 align-top text-[12px] font-bold tabular-nums text-ink/75 dark:border-line-dark/60 dark:bg-canvas-dark dark:text-ink-dark/85">
                {generalCoverage}/{totalSubjects}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Tarjetas de avances (móvil) */}
      <div className="mt-3 md:hidden">
        {groups.map((group) => {
          const isCollapsed = collapsed.has(group.ciclo)
          const capturedInCycle = group.subjects.filter((subject) => subjectProgressCaptured(subject)).length
          return (
            <div key={group.ciclo}>
              <button
                type="button"
                onClick={() => toggleGroup(group.ciclo)}
                aria-expanded={!isCollapsed}
                className="flex min-h-11 w-full items-center gap-1.5 border-y border-line bg-canvas/50 px-4 py-2 text-left text-[11.5px] font-extrabold text-ink/80 first:border-t-0 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark/85"
              >
                <ChevronDown className={cn('h-3.5 w-3.5 transition-transform motion-reduce:transition-none', isCollapsed && '-rotate-90')} aria-hidden="true" />
                {group.ciclo}
                <span className="font-semibold text-ink/65 dark:text-ink-dark/80">· {group.subjects.length} · {capturedInCycle} con reporte</span>
              </button>
              {!isCollapsed && group.subjects.map((subject) => {
                const overall = overallProgress(subject)
                const coverage = countCapturedAreas(subject)
                const alerts = subject.alerts || []
                return (
                  <article key={subjectKey(subject)} className="border-b border-line/80 px-4 py-3 last:border-b-0 dark:border-line-dark/70">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenSubject(subject)}
                        className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300"
                      >
                        <span className="block text-[13.5px] font-bold leading-snug text-ink dark:text-ink-dark">{subject.nombre}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">
                          <span>{subject.codigo || 'Sin código'}</span>
                          {subject.course_id == null && <span>· Sin vincular a Canvas</span>}
                          {!subjectPlanConfigured(subject) && <span>· Sin plan</span>}
                        </span>
                      </button>
                      <span className="shrink-0 text-right">
                        <span className={cn('block text-sm font-extrabold tabular-nums', overall == null ? 'text-ink/60 dark:text-ink-dark/75' : overall >= 100 ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink dark:text-ink-dark')}>
                          {overall == null ? '—' : `${overall}%`}
                        </span>
                        <span className="block text-[10px] font-bold uppercase tracking-wide text-ink/60 dark:text-ink-dark/75">General</span>
                        <span className="block text-[10.5px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80">{coverage}/6 áreas</span>
                      </span>
                    </div>
                    {alerts.length > 0 && <AlertList alerts={alerts} max={2} className="mt-2" />}
                    <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1">
                      {PRODUCTION_AREAS.map((areaKey) => (
                        <MobileStageCell key={areaKey} subject={subject} areaKey={areaKey} />
                      ))}
                    </div>
                  </article>
                )
              })}
            </div>
          )
        })}
        <div className="border-t-2 border-line bg-canvas/40 px-4 py-3 dark:border-line-dark dark:bg-canvas-dark/25">
          <p className="text-[11.5px] font-extrabold text-ink dark:text-ink-dark">Promedio de la vista · solo celdas capturadas (incluye 0 %)</p>
          <div className="mt-2 grid grid-cols-3 gap-x-3 gap-y-3">
            {PRODUCTION_AREAS.map((areaKey) => {
              const entry = areaAverages?.[areaKey]
              return (
                <div key={areaKey}>
                  <p className="text-[10.5px] font-bold text-ink/65 dark:text-ink-dark/80">{AREA_SHORT_LABELS[areaKey]}</p>
                  <p className="text-[13px] font-extrabold tabular-nums text-ink dark:text-ink-dark">
                    {entry?.average == null ? '—' : `${entry.average}%`}
                  </p>
                  <p className="text-[10px] font-semibold tabular-nums text-ink/60 dark:text-ink-dark/75">Cobertura {entry?.captured || 0}/{totalSubjects}</p>
                </div>
              )
            })}
            <div>
              <p className="text-[10.5px] font-bold text-ink/65 dark:text-ink-dark/80">General</p>
              <p className="text-[13px] font-extrabold tabular-nums text-ink dark:text-ink-dark">
                {areaAverages?.general?.average == null ? '—' : `${areaAverages.general.average}%`}
              </p>
              <p className="text-[10px] font-semibold tabular-nums text-ink/60 dark:text-ink-dark/75">Cobertura {generalCoverage}/{totalSubjects}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-line/70 px-4 py-3 text-[11px] leading-relaxed text-ink/65 dark:border-line-dark/60 dark:text-ink-dark/80">
        <p>
          <strong className="font-bold text-ink/80 dark:text-ink-dark/90">General de materia</strong> = redondeo(suma de las 6 áreas / 6) calculado por el servidor; si ninguna área tiene captura se muestra «—».
          Las áreas sin capturar se muestran «—» y aportan 0 al cálculo. «Final» es el checklist final de producción, no el checklist de integración.
          El promedio por área usa solo celdas capturadas (incluye 0 % explícito) y el general de la vista promedia solo materias con avance capturado.
        </p>
      </div>
    </div>
  )
}
