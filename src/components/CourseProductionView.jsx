import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  AlertTriangle,
  CalendarClock,
  History,
  Link2,
  LoaderCircle,
  Pencil,
  Plus,
  Save,
  Trash2,
  UserRound,
} from 'lucide-react'
import {
  createProductionTask,
  deleteProductionTask,
  getChecklistsSummary,
  getCourseProduction,
  getCourseProductionTasks,
  getTeamCatalog,
  saveCourseProduction,
  saveProductionStages,
  updateProductionTask,
} from '../api'
import { useAuth } from '../auth'
import { useCourse } from '../courseContext'
import Button from './ui/button'
import Input from './ui/input'
import Textarea from './ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import CourseLogsPanel from './CourseLogsPanel'
import { cn } from '../lib/utils'
import {
  AREA_LABELS,
  AREA_TONES,
  EFFORT_LABELS,
  PRIORITY_LABELS,
  PRIORITY_TONES,
  PRODUCTION_AREAS,
  PRODUCTION_EFFORTS,
  PRODUCTION_PRIORITIES,
  PRODUCTION_STAGES,
  PRODUCTION_STATUSES,
  PRODUCTION_TASK_AREAS,
  PRODUCTION_TASK_STATUSES,
  PRODUCTION_TASK_TYPES,
  STAGE_LABELS,
  STATUS_LABELS,
  STATUS_TONES,
  TASK_AREA_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  TASK_TYPE_LABELS,
  averageStageProgress,
  formatDate,
  isOverdue,
  progressTone,
} from '../lib/production'

const fieldClass = 'h-10 w-full rounded-xl border border-line bg-canvas/45 px-3 text-sm font-semibold text-ink outline-none transition-colors focus:border-brand-400 disabled:cursor-not-allowed disabled:opacity-65 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark'
const textareaClass = 'w-full rounded-xl border border-line bg-canvas/45 px-3 py-2 text-sm font-medium text-ink outline-none transition-colors focus:border-brand-400 disabled:cursor-not-allowed disabled:opacity-65 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark'

const EMPTY_TASK = {
  title: '',
  description: '',
  area_key: 'general',
  assignee_person_id: '',
  status: 'sin_iniciar',
  priority: 'media',
  task_type: 'otro',
  due_date: '',
  effort: '',
  resource: '',
}

function formFromProduction(data) {
  return {
    status: data?.status || 'por_hacer',
    priority: data?.priority || 'media',
    stage: data?.stage || 'seguimiento_profesor',
    due_date: data?.due_date || '',
    brief_date: data?.brief_date || '',
    approval_date: data?.approval_date || '',
    module_ref: data?.module_ref || '',
    deliverable_type: data?.deliverable_type || '',
    source_url: data?.source_url || '',
    inputs: data?.inputs || '',
    notes: data?.notes || '',
  }
}

function taskResourcePath(courseId, task) {
  if (!task?.resource_type || !task?.resource_id) return null
  if (task.resource_type === 'page') return `/course/${courseId}/page/${task.resource_id}`
  if (task.resource_type === 'assignment') return `/course/${courseId}/assignment/${task.resource_id}`
  if (task.resource_type === 'module') return `/course/${courseId}/module/${task.resource_id}`
  return null
}

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || '?'
}

function OwnerChip({ owner }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-bold text-ink/70 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/70" title={owner.full_name}>
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[7px] font-extrabold text-white" style={{ backgroundColor: owner.avatar_color || '#472E67' }} aria-hidden="true">
        {initials(owner.display_name || owner.full_name)}
      </span>
      <span className="truncate">{owner.display_name || owner.full_name}</span>
    </span>
  )
}

function TaskDialog({ open, mode, form, setForm, people, resourceOptions, busy, error, onClose, onSubmit }) {
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === 'edit' ? 'Editar tarea' : 'Nueva tarea'}</DialogTitle>
          <DialogDescription>Asigna un entregable a una persona del equipo y, si aplica, vincúlalo a un recurso de Canvas.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}
          <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
            Título
            <Input autoFocus value={form.title} onChange={(event) => set('title', event.target.value)} maxLength={200} placeholder="Ej. Ajustar infografía del Módulo 2" className={`${fieldClass} mt-1`} />
          </label>
          <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
            Descripción
            <Textarea value={form.description} onChange={(event) => set('description', event.target.value)} rows={2} maxLength={2000} placeholder="Detalle breve de la tarea" className={`${textareaClass} mt-1`} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
              Área
              <select value={form.area_key} onChange={(event) => set('area_key', event.target.value)} className={`${fieldClass} mt-1`}>
                {PRODUCTION_TASK_AREAS.map((area) => <option key={area} value={area}>{TASK_AREA_LABELS[area] || area}</option>)}
              </select>
            </label>
            <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
              Responsable
              <select value={form.assignee_person_id} onChange={(event) => set('assignee_person_id', event.target.value)} className={`${fieldClass} mt-1`}>
                <option value="">Sin asignar</option>
                {people.map((person) => <option key={person.id} value={person.id}>{person.full_name}</option>)}
              </select>
            </label>
            <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
              Estado
              <select value={form.status} onChange={(event) => set('status', event.target.value)} className={`${fieldClass} mt-1`}>
                {PRODUCTION_TASK_STATUSES.map((status) => <option key={status} value={status}>{TASK_STATUS_LABELS[status]}</option>)}
              </select>
            </label>
            <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
              Prioridad
              <select value={form.priority} onChange={(event) => set('priority', event.target.value)} className={`${fieldClass} mt-1`}>
                {PRODUCTION_PRIORITIES.map((priority) => <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>)}
              </select>
            </label>
            <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
              Tipo
              <select value={form.task_type} onChange={(event) => set('task_type', event.target.value)} className={`${fieldClass} mt-1`}>
                {PRODUCTION_TASK_TYPES.map((type) => <option key={type} value={type}>{TASK_TYPE_LABELS[type]}</option>)}
              </select>
            </label>
            <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
              Fecha límite
              <Input type="date" value={form.due_date} onChange={(event) => set('due_date', event.target.value)} className={`${fieldClass} mt-1`} />
            </label>
            <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
              Esfuerzo
              <select value={form.effort} onChange={(event) => set('effort', event.target.value)} className={`${fieldClass} mt-1`}>
                <option value="">Sin definir</option>
                {PRODUCTION_EFFORTS.map((effort) => <option key={effort} value={effort}>{EFFORT_LABELS[effort]}</option>)}
              </select>
            </label>
            <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55 sm:col-span-2">
              Recurso de Canvas
              <select value={form.resource} onChange={(event) => set('resource', event.target.value)} className={`${fieldClass} mt-1`}>
                {resourceOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={busy || !form.title.trim()}>{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{mode === 'edit' ? 'Guardar tarea' : 'Crear tarea'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function stageDrafts(production) {
  return (production?.stages || []).map((stage) => ({
    ...stage,
    progress_percent: stage.captured ? stage.progress_percent : '',
  }))
}

export default function CourseProductionView({ readOnly = false }) {
  const { courseId, displayName, pages = [], assignments = [], modules = [], summary: commentSummary } = useCourse()
  const { can } = useAuth()
  const canManage = !readOnly && can('course.production.manage')
  const [data, setData] = useState(null)
  const [form, setForm] = useState(formFromProduction(null))
  const [stages, setStages] = useState([])
  const [tasks, setTasks] = useState([])
  const [people, setPeople] = useState([])
  const [checklist, setChecklist] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [logsOpen, setLogsOpen] = useState(false)
  const [taskEditor, setTaskEditor] = useState(null)
  const [taskForm, setTaskForm] = useState(EMPTY_TASK)
  const [taskBusy, setTaskBusy] = useState(false)
  const [taskError, setTaskError] = useState(null)
  const [taskDeleteBusy, setTaskDeleteBusy] = useState(null)

  const dispatchChanged = useCallback(() => {
    window.dispatchEvent(new CustomEvent('uax-production-changed', { detail: { courseId: Number(courseId) } }))
  }, [courseId])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [production, taskData, teamData, checklistData] = await Promise.all([
        getCourseProduction(courseId),
        getCourseProductionTasks(courseId),
        getTeamCatalog(),
        getChecklistsSummary([Number(courseId)]).catch(() => ({ items: [] })),
      ])
      setData(production)
      setForm(formFromProduction(production))
      setStages(stageDrafts(production))
      setTasks(taskData.items || [])
      setPeople(teamData.people || [])
      const checklistItem = checklistData?.items?.find((entry) => Number(entry.course_id) === Number(courseId))
      setChecklist(checklistItem?.summary || null)
    } catch (loadError) {
      setError(loadError?.message || 'No se pudo cargar la producción de la materia.')
    } finally {
      setLoading(false)
    }
  }, [courseId])

  useEffect(() => {
    load()
  }, [load])

  const liveProgress = useMemo(() => averageStageProgress(stages), [stages])
  const openTasks = tasks.filter((task) => task.status !== 'terminado')
  const overdueTasks = openTasks.filter((task) => isOverdue(task.due_date))
  const resourceOptions = useMemo(() => [
    { value: '', label: 'Sin vínculo' },
    ...(pages || []).map((page) => ({ value: `page::${page.url}`, label: `Página · ${page.title || page.url}` })),
    ...(assignments || []).map((assignment) => ({ value: `assignment::${assignment.id}`, label: `Tarea · ${assignment.name || assignment.id}` })),
    ...(modules || []).map((module) => ({ value: `module::${module.id}`, label: `Módulo · ${module.name || module.id}` })),
  ], [assignments, modules, pages])

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const updateStage = (areaKey, patch) => {
    setStages((current) => current.map((stage) => (stage.area_key === areaKey ? { ...stage, ...patch } : stage)))
  }

  const stageValues = (stage) => ({
    status_label: stage?.status_label || '',
    progress_percent: Number(stage?.progress_percent) || 0,
    notes: stage?.notes || '',
  })

  const saveProduction = async () => {
    if (!canManage || saving) return
    setSaving(true)
    setError(null)
    let planSaved = false
    try {
      // El borrador vacío no equivale a una captura explícita de cero.
      const baseline = new Map(stageDrafts(data).map((stage) => [stage.area_key, stage]))
      const changedStages = stages
        .filter((stage) => {
          const previous = baseline.get(stage.area_key)
          if (!previous) return true
          return stage.status_label !== previous.status_label
            || stage.progress_percent !== previous.progress_percent
            || stage.notes !== previous.notes
        })
        .map((stage) => {
          const percent = stage.progress_percent
          if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
            throw new Error(`${AREA_LABELS[stage.area_key]}: indica un porcentaje entero de 0 a 100 para guardar el reporte.`)
          }
          return { area_key: stage.area_key, ...stageValues(stage) }
        })
      const payload = {
        status: form.status,
        priority: form.priority,
        stage: form.stage,
        due_date: form.due_date || null,
        brief_date: form.brief_date || null,
        approval_date: form.approval_date || null,
        module_ref: form.module_ref,
        deliverable_type: form.deliverable_type,
        source_url: form.source_url,
        inputs: form.inputs,
        notes: form.notes,
      }
      let saved = await saveCourseProduction(courseId, payload)
      planSaved = true
      if (changedStages.length > 0) {
        saved = await saveProductionStages(courseId, changedStages)
      }
      setData(saved)
      setForm(formFromProduction(saved))
      setStages(stageDrafts(saved))
      dispatchChanged()
      toast.success('Producción guardada.')
    } catch (saveError) {
      if (planSaved) dispatchChanged()
      const message = (planSaved ? 'Se guardó el plan, pero no se confirmaron los avances. ' : '') + (saveError?.message || 'No se pudo guardar la producción.')
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const openCreateTask = () => {
    setTaskError(null)
    setTaskForm(EMPTY_TASK)
    setTaskEditor({ mode: 'create' })
  }

  const openEditTask = (task) => {
    setTaskError(null)
    setTaskForm({
      title: task.title || '',
      description: task.description || '',
      area_key: task.area_key || 'general',
      assignee_person_id: task.assignee_person_id ? String(task.assignee_person_id) : '',
      status: task.status || 'sin_iniciar',
      priority: task.priority || 'media',
      task_type: task.task_type || 'otro',
      due_date: task.due_date || '',
      effort: task.effort || '',
      resource: task.resource_type && task.resource_id ? `${task.resource_type}::${task.resource_id}` : '',
    })
    setTaskEditor({ mode: 'edit', taskId: task.id })
  }

  const submitTask = async (event) => {
    event.preventDefault()
    if (taskBusy) return
    const [resourceType, ...resourceRest] = taskForm.resource ? taskForm.resource.split('::') : []
    const resourceId = resourceRest.join('::')
    const payload = {
      title: taskForm.title.trim(),
      description: taskForm.description.trim(),
      area_key: taskForm.area_key,
      assignee_person_id: taskForm.assignee_person_id ? Number(taskForm.assignee_person_id) : null,
      status: taskForm.status,
      priority: taskForm.priority,
      task_type: taskForm.task_type,
      due_date: taskForm.due_date || null,
      effort: taskForm.effort || null,
      resource_type: resourceType || null,
      resource_id: resourceType ? resourceId : null,
    }
    setTaskBusy(true)
    setTaskError(null)
    try {
      if (taskEditor?.mode === 'edit') {
        const updated = await updateProductionTask(taskEditor.taskId, payload)
        setTasks((current) => current.map((task) => (task.id === updated.id ? updated : task)))
        toast.success('Tarea actualizada.')
      } else {
        const created = await createProductionTask(courseId, payload)
        setTasks((current) => [created, ...current])
        toast.success('Tarea creada.')
      }
      setTaskEditor(null)
      dispatchChanged()
    } catch (saveError) {
      setTaskError(saveError?.message || 'No se pudo guardar la tarea.')
    } finally {
      setTaskBusy(false)
    }
  }

  const changeTaskStatus = async (task, status) => {
    try {
      const updated = await updateProductionTask(task.id, { status })
      setTasks((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      dispatchChanged()
    } catch (updateError) {
      toast.error(updateError?.message || 'No se pudo actualizar la tarea.')
    }
  }

  const removeTask = async (task) => {
    if (taskDeleteBusy) return
    setTaskDeleteBusy(task.id)
    try {
      await deleteProductionTask(task.id)
      setTasks((current) => current.filter((item) => item.id !== task.id))
      dispatchChanged()
      toast.success('Tarea eliminada.')
    } catch (deleteError) {
      toast.error(deleteError?.message || 'No se pudo eliminar la tarea.')
    } finally {
      setTaskDeleteBusy(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Cargando producción de la materia">
        <div className="h-40 rounded-2xl border border-line bg-surface motion-safe:animate-pulse dark:border-line-dark dark:bg-surface-dark" />
        <div className="h-80 rounded-2xl border border-line bg-surface motion-safe:animate-pulse dark:border-line-dark dark:bg-surface-dark" />
      </div>
    )
  }

  if (error && !data) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
        <p>{error}</p>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={load}>Reintentar</Button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-brand-700 dark:text-brand-300">Célula de producción</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink dark:text-ink-dark">Producción de la materia</h1>
          <p className="mt-1 text-sm text-ink/55 dark:text-ink-dark/55">{displayName} · estado, áreas, fechas y tareas</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && <Button type="button" variant="outline" size="sm" onClick={() => setLogsOpen(true)}><History className="h-4 w-4" />Bitácora</Button>}
          {canManage && (
            <Button type="button" size="sm" onClick={saveProduction} disabled={saving}>
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar cambios
            </Button>
          )}
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}
      {!canManage && !readOnly && (
        <div className="rounded-xl border border-line bg-surface2/50 px-3 py-2 text-xs font-semibold text-ink/55 dark:border-line-dark dark:bg-surface2-dark/30 dark:text-ink-dark/55">
          Tu cuenta puede consultar la producción en modo lectura.
        </div>
      )}

      <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-5" aria-label="Estado general de producción">
        <div className="flex flex-wrap items-center gap-2">
          {!data?.plan_configured ? <span className="text-sm font-bold">Sin plan de producción</span> : <>
          <span className={cn('rounded-full border px-2.5 py-1 text-[11px] font-bold', STATUS_TONES[form.status])}>{STATUS_LABELS[form.status] || form.status}</span>
          <span className={cn('rounded-full border px-2.5 py-1 text-[11px] font-bold', PRIORITY_TONES[form.priority])}>Prioridad {PRIORITY_LABELS[form.priority] || form.priority}</span>
          <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-bold text-ink/65 dark:border-line-dark dark:text-ink-dark/65">{STAGE_LABELS[form.stage] || form.stage}</span>
          {form.due_date && (
            <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold', isOverdue(form.due_date, form.status === 'aprobado') ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300' : 'border-line text-ink/65 dark:border-line-dark dark:text-ink-dark/65')}>
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              Entrega {formatDate(form.due_date)}
            </span>
          )}
          </>}
          {openTasks.length > 0 && (
            <span className={cn('rounded-full border px-2.5 py-1 text-[11px] font-bold', overdueTasks.length > 0 ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300' : 'border-line text-ink/65 dark:border-line-dark dark:text-ink-dark/65')}>
              {openTasks.length} tarea{openTasks.length === 1 ? '' : 's'} abierta{openTasks.length === 1 ? '' : 's'}{overdueTasks.length > 0 ? ` · ${overdueTasks.length} vencida${overdueTasks.length === 1 ? '' : 's'}` : ''}
            </span>
          )}
          <span className="ml-auto text-sm font-extrabold tabular-nums text-ink dark:text-ink-dark">{stages.some((stage) => stage.progress_percent !== '') ? `${liveProgress}%` : 'Sin reporte'}</span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark">
          <div className={cn('h-full rounded-full transition-[width] duration-300', progressTone(liveProgress))} style={{ width: `${Math.max(0, Math.min(100, liveProgress))}%` }} />
        </div>
        <p className="mt-1.5 text-xs font-semibold text-ink/70 dark:text-ink-dark">Promedio de las 6 áreas. Las áreas sin reporte aportan cero al cálculo.</p>
      </section>

      {(canManage || data?.plan_configured) && <fieldset disabled={saving} className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-5" aria-label="Plan de producción">
        <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-ink/55 dark:text-ink-dark/55">Plan de producción</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
            Estado
            <select value={form.status} onChange={(event) => setField('status', event.target.value)} disabled={!canManage} className={`${fieldClass} mt-1`}>
              {PRODUCTION_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
            </select>
          </label>
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
            Prioridad
            <select value={form.priority} onChange={(event) => setField('priority', event.target.value)} disabled={!canManage} className={`${fieldClass} mt-1`}>
              {PRODUCTION_PRIORITIES.map((priority) => <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>)}
            </select>
          </label>
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55 sm:col-span-2">
            Etapa
            <select value={form.stage} onChange={(event) => setField('stage', event.target.value)} disabled={!canManage} className={`${fieldClass} mt-1`}>
              {PRODUCTION_STAGES.map((stage) => <option key={stage} value={stage}>{STAGE_LABELS[stage]}</option>)}
            </select>
          </label>
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
            Fecha de entrega
            <Input type="date" value={form.due_date} onChange={(event) => setField('due_date', event.target.value)} disabled={!canManage} className={`${fieldClass} mt-1`} />
          </label>
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
            Fecha de brief
            <Input type="date" value={form.brief_date} onChange={(event) => setField('brief_date', event.target.value)} disabled={!canManage} className={`${fieldClass} mt-1`} />
          </label>
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
            Fecha de aprobación
            <Input type="date" value={form.approval_date} onChange={(event) => setField('approval_date', event.target.value)} disabled={!canManage} className={`${fieldClass} mt-1`} />
          </label>
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
            Módulo
            <Input value={form.module_ref} onChange={(event) => setField('module_ref', event.target.value)} maxLength={40} disabled={!canManage} placeholder="Ej. M3" className={`${fieldClass} mt-1`} />
          </label>
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
            Tipo de entregable
            <Input value={form.deliverable_type} onChange={(event) => setField('deliverable_type', event.target.value)} maxLength={100} disabled={!canManage} placeholder="Ej. Multimedia" className={`${fieldClass} mt-1`} />
          </label>
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55 sm:col-span-2">
            Enlace de referencia
            <Input value={form.source_url} onChange={(event) => setField('source_url', event.target.value)} disabled={!canManage} placeholder="https://…" className={`${fieldClass} mt-1`} />
          </label>
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55 sm:col-span-2 lg:col-span-1">
            Insumos
            <Textarea value={form.inputs} onChange={(event) => setField('inputs', event.target.value)} rows={2} maxLength={4000} disabled={!canManage} placeholder="Guiones, briefs o enlaces" className={`${textareaClass} mt-1 min-h-[64px]`} />
          </label>
          <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55 sm:col-span-2 lg:col-span-3">
            Notas
            <Textarea value={form.notes} onChange={(event) => setField('notes', event.target.value)} rows={2} maxLength={4000} disabled={!canManage} placeholder="Notas operativas de la materia" className={`${textareaClass} mt-1 min-h-[64px]`} />
          </label>
        </div>
      </fieldset>}

      <fieldset disabled={saving} className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-5" aria-label="Avance por área">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-ink/55 dark:text-ink-dark/55">Avance por área</h2>
            <p className="mt-1 text-xs text-ink/45 dark:text-ink-dark/45">Responsables tomados automáticamente del equipo de la materia.</p>
          </div>
        </div>
        <div className="mt-4 space-y-3">
          {PRODUCTION_AREAS.map((areaKey) => {
            const stage = stages.find((item) => item.area_key === areaKey) || { area_key: areaKey, status_label: '', progress_percent: 0, notes: '', owners: [] }
            const owners = stage.owners || []
            return (
              <div key={areaKey} className="rounded-2xl border border-line bg-canvas/35 p-3 dark:border-line-dark dark:bg-canvas-dark/20">
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-start">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide', AREA_TONES[areaKey])}>{AREA_LABELS[areaKey]}</span>
                      <span className="text-sm font-extrabold tabular-nums text-ink dark:text-ink-dark">{stage.progress_percent === '' ? 'Sin reporte' : `${stage.progress_percent}%`}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {owners.length > 0 ? owners.map((owner) => <OwnerChip key={`${areaKey}-${owner.id}`} owner={owner} />) : <span className="text-[11px] font-semibold text-ink/40 dark:text-ink-dark/40">Sin responsable asignado en el equipo</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={Number(stage.progress_percent) || 0}
                        disabled={!canManage}
                        onChange={(event) => updateStage(areaKey, { progress_percent: Number(event.target.value) })}
                        aria-label={`Avance de ${AREA_LABELS[areaKey]}`}
                        className="h-2 min-w-0 flex-1 accent-brand-500 disabled:opacity-60"
                      />
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={stage.progress_percent}
                        placeholder="—"
                        disabled={!canManage || saving}
                        onChange={(event) => updateStage(areaKey, { progress_percent: event.target.value === '' ? '' : Number(event.target.value) })}
                        className="h-8 w-16 px-2 py-1 text-center text-xs font-bold"
                        aria-label={`Porcentaje de ${AREA_LABELS[areaKey]}`}
                      />
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                    <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
                      Estatus del área
                      <Input
                        value={stage.status_label || ''}
                        disabled={!canManage}
                        onChange={(event) => updateStage(areaKey, { status_label: event.target.value })}
                        maxLength={120}
                        placeholder="Ej. Trabajando M2"
                        className={`${fieldClass} mt-1`}
                      />
                    </label>
                    <label className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
                      Nota del área
                      <Input
                        value={stage.notes || ''}
                        disabled={!canManage}
                        onChange={(event) => updateStage(areaKey, { notes: event.target.value })}
                        maxLength={1000}
                        placeholder="Opcional"
                        className={`${fieldClass} mt-1`}
                      />
                    </label>
                    {areaKey === 'final_checklist' && (
                      <div className="rounded-xl border border-dashed border-line bg-surface/60 px-2.5 py-2 text-[10px] font-semibold leading-relaxed text-ink/55 dark:border-line-dark dark:bg-surface-dark/40 dark:text-ink-dark/55 lg:col-span-1 sm:col-span-2">
                        <span className="font-bold text-ink/70 dark:text-ink-dark/70">Sugerencia: </span>
                        checklist {checklist?.modules ? `${checklist.listos}/${checklist.modules} módulos · ${Math.round(checklist.avance)}%` : 'sin iniciar'} · {commentSummary?.pending_count || 0} pendiente{commentSummary?.pending_count === 1 ? '' : 's'} activo{commentSummary?.pending_count === 1 ? '' : 's'}.
                        {canManage && checklist?.modules > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              updateStage('final_checklist', { progress_percent: Math.round(checklist.avance) })
                              toast.info('Sugerencia aplicada al checklist final; recuerda guardar cambios.')
                            }}
                            className="ml-1.5 inline-flex items-center rounded-md border border-brand-200 bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300"
                          >
                            Usar % de checklist
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        {canManage && (
          <div className="mt-4 flex justify-end">
            <Button type="button" onClick={saveProduction} disabled={saving}>
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar cambios
            </Button>
          </div>
        )}
      </fieldset>

      <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm dark:border-line-dark dark:bg-surface-dark sm:p-5" aria-label="Tareas y entregables">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-ink/55 dark:text-ink-dark/55">Tareas y entregables</h2>
            <p className="mt-1 text-xs text-ink/45 dark:text-ink-dark/45">{tasks.length} tarea{tasks.length === 1 ? '' : 's'} registrada{tasks.length === 1 ? '' : 's'} en esta materia</p>
          </div>
          {canManage && (
            <Button type="button" size="sm" onClick={openCreateTask}><Plus className="h-4 w-4" />Nueva tarea</Button>
          )}
        </div>
        {tasks.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line px-4 py-8 text-center dark:border-line-dark">
            <p className="text-sm font-bold text-ink/55 dark:text-ink-dark/55">Todavía no hay tareas para esta materia.</p>
            <p className="mt-1 text-xs text-ink/40 dark:text-ink-dark/40">{canManage ? 'Crea la primera tarea y asígnala a una persona del equipo.' : 'Cuando el equipo registre entregables aparecerán aquí.'}</p>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {tasks.map((task) => {
              const done = task.status === 'terminado'
              const overdue = isOverdue(task.due_date, done)
              const resourcePath = taskResourcePath(courseId, task)
              return (
                <article key={task.id} className={cn('rounded-2xl border p-3 transition-colors sm:p-4', overdue ? 'border-red-200 bg-red-50/40 dark:border-red-500/30 dark:bg-red-500/5' : 'border-line bg-canvas/35 dark:border-line-dark dark:bg-canvas-dark/20')}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className={cn('text-sm font-bold text-ink dark:text-ink-dark', done && 'line-through opacity-60')}>{task.title}</h3>
                        {overdue && <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-500/15 dark:text-red-300"><AlertTriangle className="h-3 w-3" />Vencida</span>}
                      </div>
                      {task.description && <p className="mt-1 text-xs leading-relaxed text-ink/55 dark:text-ink-dark/55">{task.description}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                        <span className={cn('rounded-full px-2 py-0.5 uppercase tracking-wide', AREA_TONES[task.area_key] || AREA_TONES.general)}>{TASK_AREA_LABELS[task.area_key] || task.area_key}</span>
                        <span className="rounded-full border border-line px-2 py-0.5 text-ink/60 dark:border-line-dark dark:text-ink-dark/60">{TASK_TYPE_LABELS[task.task_type] || task.task_type}</span>
                        <span className={cn('rounded-full border px-2 py-0.5', PRIORITY_TONES[task.priority])}>Prioridad {PRIORITY_LABELS[task.priority] || task.priority}</span>
                        {task.effort && <span className="rounded-full border border-line px-2 py-0.5 text-ink/55 dark:border-line-dark dark:text-ink-dark/55">Esfuerzo {EFFORT_LABELS[task.effort] || task.effort}</span>}
                        {task.assignee && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-ink/65 dark:border-line-dark dark:text-ink-dark/65">
                            <UserRound className="h-3 w-3" aria-hidden="true" />{task.assignee.display_name || task.assignee.full_name}
                          </span>
                        )}
                        {task.due_date && (
                          <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5', overdue ? 'border-red-200 text-red-700 dark:border-red-500/30 dark:text-red-300' : 'border-line text-ink/60 dark:border-line-dark dark:text-ink-dark/60')}>
                            <CalendarClock className="h-3 w-3" aria-hidden="true" />{formatDate(task.due_date, { short: true })}
                          </span>
                        )}
                        {resourcePath && (
                          <Link to={resourcePath} className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-brand-700 hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300">
                            <Link2 className="h-3 w-3" aria-hidden="true" />Abrir recurso
                          </Link>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                      {canManage ? (
                        <select
                          value={task.status}
                          onChange={(event) => changeTaskStatus(task, event.target.value)}
                          aria-label={`Estado de ${task.title}`}
                          className={cn('h-8 rounded-lg border px-2 text-[11px] font-bold outline-none focus:border-brand-400', TASK_STATUS_TONES[task.status] || TASK_STATUS_TONES.sin_iniciar)}
                        >
                          {PRODUCTION_TASK_STATUSES.map((status) => <option key={status} value={status}>{TASK_STATUS_LABELS[status]}</option>)}
                        </select>
                      ) : (
                        <span className={cn('rounded-full border px-2 py-1 text-[10px] font-bold', TASK_STATUS_TONES[task.status] || TASK_STATUS_TONES.sin_iniciar)}>{TASK_STATUS_LABELS[task.status] || task.status}</span>
                      )}
                      {canManage && (
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => openEditTask(task)} aria-label={`Editar tarea: ${task.title}`} title="Editar tarea" className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink/50 hover:bg-surface2 hover:text-ink dark:border-line-dark dark:text-ink-dark/50 dark:hover:bg-surface2-dark">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => removeTask(task)} disabled={taskDeleteBusy === task.id} aria-label={`Eliminar tarea: ${task.title}`} title="Eliminar tarea" className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink/40 hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-40 dark:border-line-dark dark:text-ink-dark/40 dark:hover:border-red-900 dark:hover:bg-red-950/30 dark:hover:text-red-300">
                            {taskDeleteBusy === task.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <CourseLogsPanel courseId={courseId} open={logsOpen} onOpenChange={setLogsOpen} />
      <TaskDialog
        open={Boolean(taskEditor)}
        mode={taskEditor?.mode || 'create'}
        form={taskForm}
        setForm={setTaskForm}
        people={people}
        resourceOptions={resourceOptions}
        busy={taskBusy}
        error={taskError}
        onClose={() => !taskBusy && setTaskEditor(null)}
        onSubmit={submitTask}
      />
    </div>
  )
}
