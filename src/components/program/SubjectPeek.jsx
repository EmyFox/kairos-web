import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowUpRight, CalendarClock, CheckCircle2, ListChecks, MessageSquare, StickyNote } from 'lucide-react'
import { AREA_LABELS, PRODUCTION_AREAS, STAGE_LABELS, formatDate } from '../../lib/production'
import { cn } from '../../lib/utils'
import Button from '../ui/button'
import ProgramSheet from './ProgramSheet'
import { AlertPill, DetailStat, PriorityLabel, ProgressBar, StatusPill } from './programUi'
import {
  countCapturedAreas,
  dueMeta,
  overallProgress,
  sortedAlerts,
  subjectPlanConfigured,
  subjectProductionPath,
  subjectStages,
  subjectStatus,
} from './programUtils'

function AreaRow({ areaKey, stage }) {
  const percent = stage.captured ? Math.max(0, Math.min(100, Number(stage.progress_percent) || 0)) : null
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-bold text-ink/85 dark:text-ink-dark/90">
          <span className="truncate">{AREA_LABELS[areaKey] || areaKey}</span>
          {stage.captured && stage.notes && <StickyNote className="h-3 w-3 shrink-0 text-ink/55 dark:text-ink-dark/70" aria-label="Tiene nota" />}
        </span>
        <span className={cn('shrink-0 text-[12.5px] font-extrabold tabular-nums', percent == null ? 'text-ink/60 dark:text-ink-dark/75' : percent >= 100 ? 'text-emerald-700 dark:text-emerald-300' : 'text-ink dark:text-ink-dark')}>
          {percent == null ? '—' : `${percent}%`}
        </span>
      </div>
      {percent == null ? (
        <p className="mt-1 text-[11px] font-semibold text-ink/60 dark:text-ink-dark/75">Sin capturar</p>
      ) : (
        <>
          <ProgressBar value={percent} className="mt-1.5" />
          {(stage.status_label || stage.notes) && (
            <div className="mt-1.5 space-y-1 text-[11.5px] leading-snug text-ink/70 dark:text-ink-dark/80">
              {stage.status_label && <p className="font-bold text-ink/80 dark:text-ink-dark/85">{stage.status_label}</p>}
              {stage.notes && <p className="whitespace-pre-wrap break-words">{stage.notes}</p>}
            </div>
          )}
        </>
      )}
    </li>
  )
}

export default function SubjectPeek({ subject, onClose }) {
  if (!subject) return null
  const production = subject.production || {}
  const configured = subjectPlanConfigured(subject)
  const overall = overallProgress(subject)
  const coverage = countCapturedAreas(subject)
  const stages = subjectStages(subject)
  const alerts = sortedAlerts(subject)
  const checklist = subject.checklist || { modules: 0, listos: 0, avance: 0 }
  const due = configured && production.due_date ? dueMeta(production.due_date, production.status === 'aprobado') : null
  const overdue = Boolean(due?.overdue)
  const productionPath = subjectProductionPath(subject)
  const openTasks = Number(production.open_tasks) || 0
  const overdueTasks = Number(production.overdue_tasks) || 0
  const pendingCount = Number(subject.pending_count) || 0

  const footer = productionPath ? (
    <Button asChild className="w-full bg-brand-800 text-white hover:bg-brand-900 dark:bg-brand-800 dark:hover:bg-brand-700">
      <Link to={productionPath} aria-label={`Abrir producción de ${subject.nombre}`}>
        Abrir producción
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </Button>
  ) : (
    <p className="text-center text-[11.5px] font-semibold text-ink/65 dark:text-ink-dark/80">
      Esta materia no está vinculada a Canvas; aún no tiene vista de producción.
    </p>
  )

  return (
    <ProgramSheet
      open={Boolean(subject)}
      onOpenChange={(open) => { if (!open) onClose() }}
      title={subject.nombre}
      description={`${subject.codigo || 'Sin código'} · ${subject.ciclo || 'Sin ciclo'}`}
      footer={footer}
      widthClass="sm:max-w-[440px]"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <StatusPill status={subjectStatus(subject)} />
          <div className="text-right">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-ink/60 dark:text-ink-dark/75">Avance general</p>
            <p className={cn('text-xl font-extrabold leading-tight tabular-nums', overall == null ? 'text-ink/60 dark:text-ink-dark/75' : 'text-ink dark:text-ink-dark')}>
              {overall == null ? '—' : `${overall}%`}
            </p>
            <p className="text-[10.5px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80">
              Cobertura {coverage}/6 áreas
            </p>
          </div>
        </div>

        {configured ? (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-line bg-canvas/35 p-3.5 dark:border-line-dark dark:bg-canvas-dark/25">
            <DetailStat label="Entrega">
              {production.due_date ? (
                <span className={cn(overdue && 'text-red-700 dark:text-red-300')}>
                  {formatDate(production.due_date)}
                  {due?.hint && <span className="block text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80">{due.hint}</span>}
                </span>
              ) : 'Sin fecha'}
            </DetailStat>
            <DetailStat label="Brief">{production.brief_date ? formatDate(production.brief_date) : 'Sin fecha'}</DetailStat>
            <DetailStat label="Prioridad"><PriorityLabel priority={production.priority} /></DetailStat>
            <DetailStat label="Etapa">{STAGE_LABELS[production.stage] || 'Sin etapa'}</DetailStat>
          </dl>
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-canvas/35 px-3.5 py-3 dark:border-line-dark dark:bg-canvas-dark/25">
            <p className="text-[12px] font-bold text-ink/85 dark:text-ink-dark/90">Sin plan de producción configurado</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink/65 dark:text-ink-dark/80">
              El estado, la prioridad y las fechas se definen en la vista de producción de la materia. Los avances por área aparecerán aquí cuando el equipo los capture.
            </p>
          </div>
        )}

        <section aria-label="Avance por área">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-ink/60 dark:text-ink-dark/75">Avance por área</h3>
            <span className="text-[11px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80">Cobertura {coverage}/6</span>
          </div>
          <ul className="mt-2.5 divide-y divide-line rounded-xl border border-line px-3.5 py-2 dark:divide-line-dark dark:border-line-dark">
            {PRODUCTION_AREAS.map((areaKey) => (
              <AreaRow key={areaKey} areaKey={areaKey} stage={stages.find((stage) => stage.area_key === areaKey)} />
            ))}
          </ul>
          <p className="mt-2 text-[11px] leading-relaxed text-ink/65 dark:text-ink-dark/80">
            General = redondeo(suma de las 6 áreas / 6) calculado por el servidor; las áreas sin capturar se muestran «—» y aportan 0. «Final» es el checklist final de producción.
          </p>
        </section>

        {alerts.length > 0 && (
          <section aria-label="Alertas de la materia">
            <h3 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-ink/60 dark:text-ink-dark/75">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Alertas
            </h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {alerts.map((alert, index) => (
                <AlertPill key={`${alert.kind}-${index}`} alert={alert} />
              ))}
            </div>
          </section>
        )}

        <section aria-label="Indicadores de la materia">
          <h3 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-ink/60 dark:text-ink-dark/75">Seguimiento</h3>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-line bg-canvas/30 p-2.5 dark:border-line-dark dark:bg-canvas-dark/20">
              <span className="flex items-center gap-1 text-[10.5px] font-bold text-ink/65 dark:text-ink-dark/80">
                <ListChecks className="h-3 w-3" aria-hidden="true" />
                Tareas
              </span>
              <p className="mt-1 text-base font-extrabold tabular-nums text-ink dark:text-ink-dark">{openTasks}</p>
              <p className={cn('text-[10.5px] font-semibold', overdueTasks > 0 ? 'text-red-700 dark:text-red-300' : 'text-ink/60 dark:text-ink-dark/75')}>
                {openTasks === 0 ? 'Sin abiertas' : overdueTasks > 0 ? `${overdueTasks} vencida${overdueTasks === 1 ? '' : 's'}` : 'abiertas'}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-canvas/30 p-2.5 dark:border-line-dark dark:bg-canvas-dark/20">
              <span className="flex items-center gap-1 text-[10.5px] font-bold text-ink/65 dark:text-ink-dark/80">
                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                Pendientes
              </span>
              <p className={cn('mt-1 text-base font-extrabold tabular-nums', pendingCount > 0 ? 'text-ink dark:text-ink-dark' : 'text-ink/65 dark:text-ink-dark/80')}>{pendingCount}</p>
              <p className="text-[10.5px] font-semibold text-ink/60 dark:text-ink-dark/75">activos</p>
            </div>
            <div className="rounded-xl border border-line bg-canvas/30 p-2.5 dark:border-line-dark dark:bg-canvas-dark/20">
              <span className="flex items-center gap-1 text-[10.5px] font-bold text-ink/65 dark:text-ink-dark/80">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Checklist
              </span>
              <p className="mt-1 text-base font-extrabold tabular-nums text-ink dark:text-ink-dark">
                {checklist.modules > 0 ? `${Math.round(checklist.avance || 0)}%` : '—'}
              </p>
              <p className="text-[10.5px] font-semibold text-ink/60 dark:text-ink-dark/75">
                {checklist.modules > 0 ? `${checklist.listos}/${checklist.modules} módulos` : 'sin iniciar'}
              </p>
            </div>
          </div>
          <p className="mt-1.5 text-[10.5px] font-medium text-ink/60 dark:text-ink-dark/75">Checklist = checklist de integración de Canvas; es independiente del área «Final» de producción.</p>
        </section>

        {configured && production.notes && (
          <section aria-label="Notas del plan">
            <h3 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-ink/60 dark:text-ink-dark/75">
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              Notas del plan
            </h3>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-[12px] leading-relaxed text-ink/75 dark:text-ink-dark/85">{production.notes}</p>
          </section>
        )}
      </div>
    </ProgramSheet>
  )
}
