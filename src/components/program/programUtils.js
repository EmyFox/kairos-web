import { useEffect, useState } from 'react'
import {
  AREA_LABELS,
  PRODUCTION_AREAS,
  PRODUCTION_STATUSES,
  STAGE_LABELS,
  STATUS_LABELS,
  PRIORITY_LABELS,
  formatDate,
  todayIso,
} from '../../lib/production'

export const AREA_SHORT_LABELS = {
  di: 'DI',
  dg: 'DG',
  multimedia: 'Multimedia',
  web: 'Web',
  video: 'Video',
  final_checklist: 'Final',
}

export const AREA_COLUMN_HINTS = {
  di: 'Diseño instruccional',
  dg: 'Diseño gráfico',
  multimedia: 'Diseño multimedia',
  web: 'Diseño web / Canvas',
  video: 'Producción audiovisual',
  final_checklist: 'Checklist final de producción',
}

export const STATUS_META = {
  sin_configurar: {
    label: 'Sin configurar',
    chip: 'border border-dashed border-line bg-transparent text-ink/65 dark:border-line-dark dark:text-ink-dark/80',
    dot: 'border border-ink/35 bg-transparent dark:border-ink-dark/50',
    bar: 'bg-slate-300 dark:bg-slate-600',
  },
  por_hacer: {
    label: 'Por hacer',
    chip: 'bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300',
    dot: 'bg-slate-400',
    bar: 'bg-slate-400 dark:bg-slate-500',
  },
  en_produccion: {
    label: 'En producción',
    chip: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    dot: 'bg-amber-500',
    bar: 'bg-amber-400',
  },
  aprobado: {
    label: 'Aprobado',
    chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    bar: 'bg-emerald-500',
  },
}

export const RISK_META = [
  { id: 'vencidas', label: (n) => (n === 1 ? '1 entrega vencida' : `${n} entregas vencidas`), tone: 'red' },
  { id: 'por_vencer', label: (n) => (n === 1 ? '1 por vencer (7 días)' : `${n} por vencer (7 días)`), tone: 'amber' },
  { id: 'sin_fecha', label: (n) => (n === 1 ? '1 en producción sin fecha' : `${n} en producción sin fecha`), tone: 'amber' },
  { id: 'tareas_vencidas', label: (n) => (n === 1 ? '1 tarea vencida' : `${n} tareas vencidas`), tone: 'red' },
]

export const RISK_LABELS = Object.fromEntries(
  RISK_META.map((risk) => [risk.id, risk.label(1).replace(/^1 /, '')])
)

export const VIEW_IDS = ['avances', 'tabla', 'tablero', 'calendario', 'cronograma']
export const VALID_RISKS = RISK_META.map((risk) => risk.id)

export function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es')
}

export function subjectPlanConfigured(subject) {
  return Boolean(subject?.production?.plan_configured)
}

export function subjectProgressCaptured(subject) {
  return Boolean(subject?.production?.progress_captured)
}

export function subjectStatus(subject) {
  if (!subjectPlanConfigured(subject)) return 'sin_configurar'
  const status = subject?.production?.status
  return PRODUCTION_STATUSES.includes(status) ? status : 'por_hacer'
}

export function subjectStage(subject, areaKey) {
  const stages = subject?.production?.stages
  if (!Array.isArray(stages)) return null
  return stages.find((stage) => stage.area_key === areaKey) || null
}

export function subjectStages(subject) {
  return PRODUCTION_AREAS.map((areaKey) => {
    const stage = subjectStage(subject, areaKey)
    return {
      area_key: areaKey,
      status_label: stage?.status_label || '',
      progress_percent: Number(stage?.progress_percent) || 0,
      notes: stage?.notes || '',
      captured: Boolean(stage?.captured),
      updated_at: stage?.updated_at || null,
    }
  })
}

export function countCapturedAreas(subject) {
  return subjectStages(subject).filter((stage) => stage.captured).length
}

// El general de materia lo calcula el servidor: round(suma de las 6 áreas / 6).
// Si ninguna área tiene captura, no hay avance que mostrar (null, nunca 0 inventado).
export function overallProgress(subject) {
  if (!subjectProgressCaptured(subject)) return null
  return Math.max(0, Math.min(100, Number(subject?.production?.progress_percent) || 0))
}

export function shortDate(value) {
  return formatDate(value, { short: true })
}

export function isoToUtc(iso) {
  const [year, month, day] = String(iso).split('-').map(Number)
  return Date.UTC(year, (month || 1) - 1, day || 1)
}

export function daysFromToday(iso, today = todayIso()) {
  return Math.round((isoToUtc(iso) - isoToUtc(today)) / 86400000)
}

export function addDaysIso(iso, days) {
  const [year, month, day] = String(iso).split('-').map(Number)
  const date = new Date(Date.UTC(year, (month || 1) - 1, (day || 1) + days))
  return date.toISOString().slice(0, 10)
}

export function dueMeta(dueDate, done = false, today = todayIso()) {
  if (!dueDate) return null
  const diff = daysFromToday(dueDate, today)
  if (done) {
    return { diff, label: shortDate(dueDate), hint: 'Entrega completada', overdue: false, soon: false }
  }
  if (diff < 0) {
    const days = Math.abs(diff)
    return { diff, label: shortDate(dueDate), hint: days === 1 ? 'Vencida hace 1 día' : `Vencida hace ${days} días`, overdue: true, soon: false }
  }
  if (diff === 0) return { diff, label: shortDate(dueDate), hint: 'Vence hoy', overdue: false, soon: true }
  if (diff === 1) return { diff, label: shortDate(dueDate), hint: 'Vence mañana', overdue: false, soon: true }
  if (diff <= 7) return { diff, label: shortDate(dueDate), hint: `Vence en ${diff} días`, overdue: false, soon: true }
  return { diff, label: shortDate(dueDate), hint: `En ${diff} días`, overdue: false, soon: false }
}

export function progressBarTone(value) {
  const percent = Number(value) || 0
  if (percent >= 100) return 'bg-emerald-500'
  if (percent > 0) return 'bg-brand-500'
  return 'bg-slate-300 dark:bg-slate-600'
}

export function alertSeverityRank(severity) {
  if (severity === 'high') return 0
  if (severity === 'medium') return 1
  return 2
}

export function sortedAlerts(subject) {
  return [...(subject?.alerts || [])].sort((a, b) => alertSeverityRank(a.severity) - alertSeverityRank(b.severity))
}

export function highMediumAlerts(subject) {
  return (subject?.alerts || []).filter((alert) => alert.severity === 'high' || alert.severity === 'medium')
}

export function buildProgramStats(subjects, today = todayIso()) {
  const stats = {
    total: subjects.length,
    sinConfigurar: 0,
    porHacer: 0,
    enProduccion: 0,
    aprobadas: 0,
    conAlertas: 0,
    progressCaptured: 0,
    overdueDeliveries: 0,
    dueSoon: 0,
    noDueDate: 0,
    overdueTasks: 0,
    avgProgress: null,
    riskEvaluated: false,
  }
  const progressValues = []
  for (const subject of subjects) {
    const status = subjectStatus(subject)
    const production = subject.production || {}
    if (status === 'sin_configurar') stats.sinConfigurar += 1
    if (status === 'por_hacer') stats.porHacer += 1
    if (status === 'en_produccion') stats.enProduccion += 1
    if (status === 'aprobado') stats.aprobadas += 1
    if (subjectProgressCaptured(subject)) {
      stats.progressCaptured += 1
      progressValues.push(Number(production.progress_percent) || 0)
    }
    if (highMediumAlerts(subject).length > 0) stats.conAlertas += 1
    if (subjectPlanConfigured(subject)) {
      if (production.status !== 'aprobado' && production.due_date) {
        const diff = daysFromToday(production.due_date, today)
        if (diff < 0) stats.overdueDeliveries += 1
        else if (diff <= 7) stats.dueSoon += 1
      }
      if (production.status === 'en_produccion' && !production.due_date) stats.noDueDate += 1
    }
    // Las tareas vencidas cuentan aunque la materia todavía no tenga plan configurado.
    const overdueTasks = Number(production.overdue_tasks) || 0
    const openTasks = Number(production.open_tasks) || 0
    stats.overdueTasks += overdueTasks
    if (subjectPlanConfigured(subject) || openTasks > 0 || overdueTasks > 0) stats.riskEvaluated = true
  }
  stats.avgProgress = progressValues.length
    ? Math.round(progressValues.reduce((sum, value) => sum + value, 0) / progressValues.length)
    : null
  return stats
}

export function computeAreaAverages(subjects) {
  const result = {}
  for (const areaKey of PRODUCTION_AREAS) {
    let sum = 0
    let captured = 0
    for (const subject of subjects) {
      const stage = subjectStages(subject).find((item) => item.area_key === areaKey)
      if (stage?.captured) {
        sum += Math.max(0, Math.min(100, Number(stage.progress_percent) || 0))
        captured += 1
      }
    }
    result[areaKey] = {
      average: captured ? Math.round(sum / captured) : null,
      captured,
    }
  }
  const generalValues = subjects
    .filter((subject) => subjectProgressCaptured(subject))
    .map((subject) => overallProgress(subject) ?? 0)
  result.general = {
    average: generalValues.length
      ? Math.round(generalValues.reduce((sum, value) => sum + value, 0) / generalValues.length)
      : null,
    captured: generalValues.length,
  }
  return result
}

export function hasSubjectFilters(filters) {
  return Boolean(
    String(filters?.q || '').trim() ||
    (filters?.estado && filters.estado !== 'todos') ||
    (filters?.ciclo && filters.ciclo !== 'todos') ||
    filters?.alertas ||
    filters?.riesgo
  )
}

export function hasActiveFilters(filters) {
  return hasSubjectFilters(filters) || (filters?.orden && filters.orden !== 'default')
}

export function matchesRisk(subject, risk, today = todayIso()) {
  if (!risk) return true
  const production = subject?.production || {}
  // Las tareas vencidas son una alerta propia y no dependen de que exista plan.
  if (risk === 'tareas_vencidas') return Number(production.overdue_tasks) > 0
  if (!subjectPlanConfigured(subject)) return false
  if (risk === 'vencidas') {
    return production.status !== 'aprobado' && Boolean(production.due_date) && production.due_date < today
  }
  if (risk === 'por_vencer') {
    if (production.status === 'aprobado' || !production.due_date) return false
    const diff = daysFromToday(production.due_date, today)
    return diff >= 0 && diff <= 7
  }
  if (risk === 'sin_fecha') {
    return production.status === 'en_produccion' && !production.due_date
  }
  return true
}

export function filterSubjects(subjects, filters, today = todayIso()) {
  const needle = normalizeText(String(filters?.q || '').trim())
  return subjects.filter((subject) => {
    const status = subjectStatus(subject)
    if (filters?.estado && filters.estado !== 'todos' && status !== filters.estado) return false
    if (filters?.ciclo && filters.ciclo !== 'todos' && subject.ciclo !== filters.ciclo) return false
    if (filters?.alertas && highMediumAlerts(subject).length === 0) return false
    if (filters?.riesgo && !matchesRisk(subject, filters.riesgo, today)) return false
    if (needle) {
      const haystack = normalizeText([subject.nombre, subject.nombre_catalogo, subject.codigo, subject.ciclo].join(' '))
      if (!haystack.includes(needle)) return false
    }
    return true
  })
}

export function parseOrder(orden) {
  const match = /^area:(di|dg|multimedia|web|video|final_checklist|general):(asc|desc)$/.exec(String(orden || ''))
  if (!match) return null
  return { area: match[1], dir: match[2] }
}

export function orderLabel(orden) {
  if (!orden || orden === 'default') return ''
  if (orden === 'nombre-asc') return 'Nombre A–Z'
  if (orden === 'entrega-asc') return 'Entrega más próxima'
  const parsed = parseOrder(orden)
  if (parsed) {
    const name = parsed.area === 'general' ? 'avance general' : AREA_COLUMN_HINTS[parsed.area] || parsed.area
    return `${name}: ${parsed.dir === 'asc' ? 'menor a mayor' : 'mayor a menor'}`
  }
  return ''
}

function sortMetric(subject, area) {
  if (area === 'general') return overallProgress(subject)
  const stage = subjectStages(subject).find((item) => item.area_key === area)
  if (!stage?.captured) return null
  return Math.max(0, Math.min(100, Number(stage.progress_percent) || 0))
}

export function sortSubjects(subjects, orden) {
  const list = [...subjects]
  const byName = (a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' })
  if (!orden || orden === 'default') return list
  if (orden === 'nombre-asc') return list.sort(byName)
  if (orden === 'entrega-asc') {
    return list.sort((a, b) => {
      const aDue = subjectPlanConfigured(a) ? a.production?.due_date || null : null
      const bDue = subjectPlanConfigured(b) ? b.production?.due_date || null : null
      if (aDue && bDue && aDue !== bDue) return aDue.localeCompare(bDue)
      if (aDue && !bDue) return -1
      if (!aDue && bDue) return 1
      return byName(a, b)
    })
  }
  const parsed = parseOrder(orden)
  if (!parsed) return list
  return list.sort((a, b) => {
    const av = sortMetric(a, parsed.area)
    const bv = sortMetric(b, parsed.area)
    if (av == null && bv == null) return byName(a, b)
    if (av == null) return 1
    if (bv == null) return -1
    if (av !== bv) return parsed.dir === 'asc' ? av - bv : bv - av
    return byName(a, b)
  })
}

export function groupByCiclo(subjects) {
  const map = new Map()
  for (const subject of subjects) {
    const key = subject.ciclo || 'Sin ciclo'
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(subject)
  }
  return [...map.entries()].map(([ciclo, items]) => ({ ciclo, subjects: items }))
}

export function subjectKey(subject) {
  return `${subject?.ciclo || 'sin-ciclo'}::${subject?.course_id ?? 'sin-canvas'}::${subject?.codigo || subject?.nombre || ''}`
}

export function subjectProductionPath(subject) {
  return subject?.course_id != null ? `/course/${subject.course_id}/produccion` : null
}

export function todayMonthKey() {
  const today = todayIso()
  return today.slice(0, 7)
}

export function isValidMonthKey(value) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(value || ''))
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12
}

export function shiftMonth(monthKey, delta) {
  const safeMonth = isValidMonthKey(monthKey) ? monthKey : todayMonthKey()
  const [year, month] = safeMonth.split('-').map(Number)
  const date = new Date(year, month - 1 + delta, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function monthLabel(monthKey, { long = true } = {}) {
  const safeMonth = isValidMonthKey(monthKey) ? monthKey : todayMonthKey()
  const [year, month] = safeMonth.split('-').map(Number)
  const date = new Date(year, month - 1, 1)
  return date.toLocaleDateString('es-MX', long ? { month: 'long', year: 'numeric' } : { month: 'short' })
}

export function buildMonthGrid(monthKey) {
  const safeMonth = isValidMonthKey(monthKey) ? monthKey : todayMonthKey()
  const [year, month] = safeMonth.split('-').map(Number)
  const first = new Date(year, month - 1, 1)
  const daysInMonth = new Date(year, month, 0).getDate()
  const startOffset = (first.getDay() + 6) % 7 // lunes primero
  const today = todayIso()
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7
  const cells = []
  for (let index = 0; index < totalCells; index += 1) {
    const date = new Date(year, month - 1, 1 - startOffset + index)
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    cells.push({
      iso,
      day: date.getDate(),
      inMonth: date.getMonth() === month - 1,
      isToday: iso === today,
      weekday: (date.getDay() + 6) % 7,
    })
  }
  const weeks = []
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7))
  return { weeks, label: monthLabel(safeMonth), year, month }
}

export function buildCalendarEvents(subjects, tasks, filters, today = todayIso()) {
  const visibleIds = new Set(subjects.map((subject) => subject.course_id).filter((id) => id != null))
  const filtered = hasSubjectFilters(filters)
  const byCourse = new Map()
  for (const subject of subjects) {
    if (subject.course_id != null) byCourse.set(subject.course_id, subject)
  }
  const events = []
  for (const subject of subjects) {
    if (!subjectPlanConfigured(subject)) continue
    const production = subject.production || {}
    const due = production.due_date
    if (!due) continue
    const approved = production.status === 'aprobado'
    events.push({
      id: `subject-${subject.course_id ?? subjectKey(subject)}`,
      date: due,
      kind: 'delivery',
      title: subject.nombre,
      subtitle: `${STATUS_LABELS[production.status] || 'Por hacer'} · ${subject.codigo || subject.ciclo || 'Materia'}`,
      courseId: subject.course_id,
      subject,
      approved,
      overdue: !approved && due < today,
    })
  }
  for (const task of tasks || []) {
    if (!task.due_date || task.status === 'terminado') continue
    if (filtered && (task.course_id == null || !visibleIds.has(task.course_id))) continue
    events.push({
      id: `task-${task.id}`,
      date: task.due_date,
      kind: 'task',
      title: task.title,
      subtitle: `${task.course_name || `Materia ${task.course_id}`}${task.assignee?.display_name ? ` · ${task.assignee.display_name}` : ''}`,
      courseId: task.course_id,
      task,
      subject: task.course_id != null ? byCourse.get(task.course_id) || null : null,
      approved: false,
      overdue: task.due_date < today,
    })
  }
  return events.sort((a, b) => String(a.date).localeCompare(String(b.date)) || (a.kind === b.kind ? String(a.title).localeCompare(String(b.title), 'es') : a.kind === 'delivery' ? -1 : 1))
}

export function formatRelative(iso) {
  if (!iso) return ''
  const then = new Date(iso).getTime()
  if (!Number.isFinite(then)) return ''
  const diff = Date.now() - then
  if (diff < 0) return 'ahora'
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'hace un momento'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'ayer'
  if (days < 30) return `hace ${days} días`
  const date = new Date(iso)
  return date.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined })
}

export function formatLongDateTime(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
}

// Neutraliza fórmulas al inicio de una celda (=, +, -, @, tab o CR) antes de escapar.
export function csvEscape(value) {
  let text = value == null ? '' : String(value)
  if (/^\s*[=+\-@]/.test(text) || /^[\t\r]/.test(text)) text = `'${text}`
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

export function buildSubjectsCsv(subjects) {
  const headers = [
    'Ciclo',
    'Materia',
    'Código',
    'Estado',
    'Prioridad',
    'Etapa',
    'Avance general',
    'Cobertura de áreas',
    ...PRODUCTION_AREAS.map((area) => AREA_COLUMN_HINTS[area] || AREA_LABELS[area] || area),
    'Entrega',
    'Tareas abiertas',
    'Tareas vencidas',
    'Pendientes activos',
    'Checklist de integración',
    'Alertas',
  ]
  const rows = subjects.map((subject) => {
    const production = subject.production || {}
    const configured = subjectPlanConfigured(subject)
    const stages = Object.fromEntries(subjectStages(subject).map((stage) => [stage.area_key, stage]))
    const overall = overallProgress(subject)
    const checklist = subject.checklist || {}
    const capturedCount = PRODUCTION_AREAS.filter((area) => stages[area]?.captured).length
    return [
      subject.ciclo || '',
      subject.nombre || '',
      subject.codigo || '',
      STATUS_META[subjectStatus(subject)]?.label || subjectStatus(subject),
      configured ? PRIORITY_LABELS[production.priority] || production.priority || '' : '',
      configured ? STAGE_LABELS[production.stage] || production.stage || '' : '',
      overall == null ? '' : `${overall}%`,
      `${capturedCount}/${PRODUCTION_AREAS.length}`,
      ...PRODUCTION_AREAS.map((area) => (stages[area]?.captured ? `${stages[area].progress_percent}%` : '')),
      configured ? production.due_date || '' : '',
      Number(production.open_tasks) || 0,
      Number(production.overdue_tasks) || 0,
      Number(subject.pending_count) || 0,
      checklist.modules > 0 ? `${checklist.listos}/${checklist.modules} (${Math.round(checklist.avance || 0)}%)` : '',
      sortedAlerts(subject).map((alert) => alert.text).join(' | '),
    ]
  })
  return [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n')
}

export function downloadCsv(filename, csvText) {
  const blob = new Blob([`\uFEFF${csvText}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia(query).matches
  })
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const media = window.matchMedia(query)
    const handler = (event) => setMatches(event.matches)
    setMatches(media.matches)
    if (media.addEventListener) media.addEventListener('change', handler)
    else media.addListener(handler)
    return () => {
      if (media.removeEventListener) media.removeEventListener('change', handler)
      else media.removeListener(handler)
    }
  }, [query])
  return matches
}

export function useIsMobile() {
  return useMediaQuery('(max-width: 767px)')
}
