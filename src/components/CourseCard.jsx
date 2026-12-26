import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, CalendarClock, EyeOff, FilePenLine, Hammer, MoreVertical, Users } from 'lucide-react'
import { toast } from 'sonner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { useAuth } from '../auth'
import { setCourseWorking } from '../api'
import { cn } from '../lib/utils'
import { statusMeta } from '../lib/statusMeta'
import { CurtainLink } from './ui/Curtain'
import CubeBite from './ui/CubeBite'
import { MODE_LABELS, percentColor } from './ProgressBadge'
import AcademicCategoryBadge from './AcademicCategoryBadge'
import CourseExternalActions from './CourseExternalActions'
import CourseCover from './CourseCover'
import WorkingBadge from './WorkingBadge'
import { presetCourseCoverLabel } from '../lib/courseCover'
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  STAGE_LABELS,
  STATUS_LABELS,
  STATUS_TONES,
  formatDate,
  isOverdue,
} from '../lib/production'

const PROGRESS_BARS = {
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
}

export default function CourseCard({
  course,
  code,
  displayName,
  cover,
  meta,
  category,
  hidden,
  summary,
  progress,
  production,
  canvasUrl,
  onEdit,
  onWorkingChange,
}) {
  const { can } = useAuth()
  const [showSummary, setShowSummary] = useState(false)
  const [working, setWorking] = useState(!!meta?.working)
  const [workingBusy, setWorkingBusy] = useState(false)
  const canEdit = can('course.meta.edit')
  useEffect(() => {
    setWorking(!!meta?.working)
  }, [meta?.working])
  const pending = summary?.pending_count || 0
  const items = (summary?.items || [])
    .filter((comment) => ['faltante', 'pendiente', 'en_trabajo', 'correccion'].includes(comment.status))
    .slice(0, 3)
  const byStatus = summary?.by_status || {}
  const visibleCode = code && code !== 'POR ASIGNAR' ? code : course.course_code
  const productionConfigured = Boolean(production?.plan_configured)
  // En el espacio DW el porcentaje visible es siempre el de Integración web
  // (course_progress); el promedio de áreas de producción vive en Producción.
  const percent = progress ? Math.round(progress.computed?.percent ?? progress.manual_percent ?? 0) : null
  const progressMode = progress?.mode ? MODE_LABELS[progress.mode] || progress.mode : null
  const progressBar = percent != null ? PROGRESS_BARS[percentColor(percent)] : null
  const productionStatus = production?.status || 'por_hacer'
  const productionOverdue = production?.due_date && productionStatus !== 'aprobado' ? isOverdue(production.due_date, false) : false

  const toggleWorking = async (event) => {
    event?.preventDefault?.()
    event?.stopPropagation?.()
    if (!canEdit || workingBusy) return
    const next = !working
    setWorking(next)
    setWorkingBusy(true)
    try {
      const saved = await setCourseWorking(course.id, next)
      setWorking(!!saved?.working)
      onWorkingChange?.(saved)
      toast.success(next ? 'Materia marcada en trabajo.' : 'Marca de trabajo retirada.')
    } catch (toggleError) {
      setWorking(!next)
      toast.error(toggleError?.message || 'No se pudo actualizar la marca de trabajo.')
    } finally {
      setWorkingBusy(false)
    }
  }

  return (
    <article className={cn("group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_2px_10px_rgba(53,38,20,0.07)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-1.5 hover:border-brand-200 hover:shadow-[0_16px_38px_rgba(53,38,20,0.16)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-line-dark dark:bg-surface-dark dark:hover:border-brand-800", working && "ring-1 ring-amber-300/50 dark:ring-yellow/30")}>
      <div className="relative h-24 overflow-hidden border-b border-line/70 bg-white dark:border-line-dark/70">
        <CurtainLink to={`/course/${course.id}`} className="block h-full" aria-label={`Abrir ${displayName} en Kairos`}>
          <CourseCover
            cover={cover}
            presetId={meta?.cover_preset}
            alt={cover?.url ? displayName : `${displayName}: portada ${presetCourseCoverLabel(meta?.cover_preset)}`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035]"
          />
        </CurtainLink>

        {canEdit && (
          <div className="absolute right-2 top-2 z-20">
            <WorkingBadge
              active={working}
              busy={workingBusy}
              onClick={toggleWorking}
              label={working ? 'Trabajando' : 'Poner en trabajo'}
              className={cn(
                'backdrop-blur',
                !working && 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100'
              )}
            />
          </div>
        )}

        {!canEdit && working && (
          <WorkingBadge active label="Trabajando" className="absolute right-2 top-2 z-20" />
        )}
      </div>

      <div className="flex flex-1 flex-col px-4 pb-3 pt-3">
        <div className="flex items-start justify-between gap-1.5">
          <CurtainLink to={`/course/${course.id}`} className="min-w-0 flex-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <h3 className="line-clamp-2 font-bold leading-snug text-ink transition-colors hover:text-brand-700 dark:text-ink-dark dark:hover:text-brand-300">
              {displayName}
            </h3>
          </CurtainLink>
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  aria-label={`Opciones de ${displayName}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink/40 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/40 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault()
                    event.stopPropagation()
                    onEdit()
                  }}
                >
                  <FilePenLine className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  Editar ficha
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => toggleWorking()}
                >
                  <Hammer className={cn('h-4 w-4', working ? 'text-amber-600 dark:text-yellow' : 'text-amber-500 dark:text-yellow')} />
                  {working ? 'Quitar marca de trabajo' : 'Marcar como trabajando'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {visibleCode && (
            <span className="rounded-md bg-surface2 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-ink/55 dark:bg-surface2-dark dark:text-ink-dark/55">
              {visibleCode}
            </span>
          )}
          <AcademicCategoryBadge category={category || meta?.category} />
          {hidden && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              <EyeOff className="h-3 w-3" /> Oculta
            </span>
          )}
          {course.workflow_state === 'unpublished' && (
            <span className="rounded-full bg-surface2 px-2 py-1 text-[11px] font-bold text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60">
              Sin publicar
            </span>
          )}
        </div>

        {production && (productionConfigured || Number(production.open_tasks || 0) > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
            {productionConfigured && (
              <span className={cn('rounded-full border px-2 py-0.5', STATUS_TONES[productionStatus] || STATUS_TONES.por_hacer)}>
                {STATUS_LABELS[productionStatus] || productionStatus}
              </span>
            )}
            {productionConfigured && (
              <span className={cn('rounded-full border px-2 py-0.5', PRIORITY_TONES[production.priority] || PRIORITY_TONES.media)}>
                {PRIORITY_LABELS[production.priority] || 'Media'}
              </span>
            )}
            {productionConfigured && production.stage && (
              <span className="rounded-full border border-line px-2 py-0.5 text-ink/55 dark:border-line-dark dark:text-ink-dark/55">
                {STAGE_LABELS[production.stage] || production.stage}
              </span>
            )}
            {production.due_date && (
              <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5', productionOverdue ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300' : 'border-line text-ink/55 dark:border-line-dark dark:text-ink-dark/55')}>
                <CalendarClock className="h-3 w-3" aria-hidden="true" />
                {formatDate(production.due_date, { short: true })}
              </span>
            )}
            {Number(production.overdue_tasks || 0) > 0 && (
              <span className="rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                {production.overdue_tasks} vencida{production.overdue_tasks === 1 ? '' : 's'}
              </span>
            )}
            {Number(production.open_tasks || 0) > 0 && Number(production.overdue_tasks || 0) === 0 && (
              <span className="rounded-full border border-line px-2 py-0.5 text-ink/55 dark:border-line-dark dark:text-ink-dark/55">
                {production.open_tasks} tarea{production.open_tasks === 1 ? '' : 's'}
              </span>
            )}
          </div>
        )}

        {(course.term?.name || course.total_students != null) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink/50 dark:text-ink-dark/50">
            {course.term?.name && <span>{course.term.name}</span>}
            {course.term?.name && course.total_students != null && <span aria-hidden className="text-ink/20 dark:text-ink-dark/20">•</span>}
            {course.total_students != null && (
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" />
                {course.total_students} estudiantes
              </span>
            )}
          </div>
        )}

        {(progress || pending > 0) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {percent != null && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm"
                title={`Avance de Integración web: ${percent}%${progressMode ? ` · ${progressMode}` : ''}`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-white/80" aria-hidden="true" />
                {percent}%
                <span className="font-semibold text-white/85">Integración web</span>
              </span>
            )}
            {pending > 0 && (
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setShowSummary((value) => !value)
                }}
                aria-expanded={showSummary}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                {pending} pendientes
              </button>
            )}
          </div>
        )}

        {percent != null && (
          <div
            className="mt-2"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label={`Integración web: ${percent}%`}
          >
            <div className="h-1 overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark">
              <div
                className={cn('h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none', progressBar)}
                style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
              />
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {showSummary && pending > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="mt-2.5 rounded-xl border border-line bg-canvas/70 p-2.5 dark:border-line-dark dark:bg-canvas-dark/55">
                <div className="flex flex-wrap gap-1.5">
                  {['faltante', 'pendiente', 'en_trabajo', 'correccion'].map((status) => {
                    const count = byStatus[status]
                    if (!count) return null
                    const statusInfo = statusMeta(status)
                    return (
                      <span key={status} className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/65">
                        <statusInfo.icon className="h-3 w-3" />
                        {statusInfo.label}: {count}
                      </span>
                    )
                  })}
                </div>
                {items.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {items.map((comment) => (
                      <p key={comment.id} className="truncate text-xs text-ink/60 dark:text-ink-dark/60">• {comment.text}</p>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div aria-hidden className="min-h-2.5 flex-1" />
        <div className="relative mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-2.5 dark:border-line-dark/70">
          <CurtainLink
            to={`/course/${course.id}`}
            className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-brand-600 transition-colors hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
          >
            <span className="truncate">Abrir materia</span>
            <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
          </CurtainLink>
          <CourseExternalActions canvasUrl={canvasUrl} notionUrl={meta?.notion_url} h5pUrl={meta?.h5p_url} className="ml-auto" />
        </div>
      </div>
      <CubeBite className="cubebite-fade pointer-events-none absolute -bottom-4 -right-4 h-28 w-28 opacity-35 transition-[transform,opacity] duration-300 group-hover:-translate-x-1.5 group-hover:-translate-y-1.5 group-hover:opacity-60 motion-reduce:transition-none dark:opacity-40 dark:group-hover:opacity-70" />
    </article>
  )
}
