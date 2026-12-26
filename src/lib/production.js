export const PRODUCTION_STATUSES = ['por_hacer', 'en_produccion', 'aprobado']
export const PRODUCTION_PRIORITIES = ['alta', 'media', 'baja']
export const PRODUCTION_STAGES = [
  'seguimiento_profesor',
  'revision_di',
  'produccion',
  'recursos',
  'postproduccion_dmm',
  'trabajo_plataforma',
]
export const PRODUCTION_AREAS = ['di', 'dg', 'multimedia', 'web', 'video', 'final_checklist']
export const PRODUCTION_TASK_AREAS = ['general', ...PRODUCTION_AREAS]
export const PRODUCTION_TASK_STATUSES = ['sin_iniciar', 'en_progreso', 'pendiente_revision', 'terminado']
export const PRODUCTION_TASK_TYPES = ['multimedia', 'grafico', 'texto', 'video', 'web', 'otro']
export const PRODUCTION_EFFORTS = ['baja', 'media', 'alta']

export const STATUS_LABELS = {
  por_hacer: 'Por hacer',
  en_produccion: 'En producción',
  aprobado: 'Aprobado',
}

export const PRIORITY_LABELS = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
}

export const STAGE_LABELS = {
  seguimiento_profesor: 'Seguimiento con profesor',
  revision_di: 'Revisión DI',
  produccion: 'Producción',
  recursos: 'Recursos',
  postproduccion_dmm: 'Postproducción DMM',
  trabajo_plataforma: 'Trabajo en plataforma',
}

export const AREA_LABELS = {
  di: 'Diseño instruccional',
  dg: 'Diseño gráfico',
  multimedia: 'Diseño multimedia',
  web: 'Diseño web / Canvas',
  video: 'Producción audiovisual',
  final_checklist: 'Checklist final',
}

export const TASK_AREA_LABELS = {
  general: 'General',
  ...AREA_LABELS,
}

export const TASK_STATUS_LABELS = {
  sin_iniciar: 'Sin iniciar',
  en_progreso: 'En progreso',
  pendiente_revision: 'Pendiente de revisión',
  terminado: 'Terminado',
}

export const TASK_TYPE_LABELS = {
  multimedia: 'Multimedia',
  grafico: 'Gráfico',
  texto: 'Texto',
  video: 'Video',
  web: 'Web',
  otro: 'Otro',
}

export const EFFORT_LABELS = {
  baja: 'Baja',
  media: 'Media',
  alta: 'Alta',
}

export const STATUS_TONES = {
  por_hacer: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200',
  en_produccion: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
  aprobado: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
}

export const PRIORITY_TONES = {
  alta: 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300',
  media: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
  baja: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300',
}

export const TASK_STATUS_TONES = {
  sin_iniciar: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200',
  en_progreso: 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300',
  pendiente_revision: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300',
  terminado: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
}

export const AREA_TONES = {
  di: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  dg: 'bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300',
  multimedia: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  web: 'bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  video: 'bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
  final_checklist: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  general: 'bg-slate-100 text-slate-700 dark:bg-slate-800/60 dark:text-slate-200',
}

export const ALERT_TONES = {
  high: 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300',
  medium: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
  low: 'border-slate-200 bg-slate-50 text-slate-600 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60',
}

export function formatDate(value, { short = false } = {}) {
  if (!value) return '—'
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('es-MX', short ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' })
}

export function todayIso() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isOverdue(dueDate, done = false) {
  return Boolean(dueDate && !done && dueDate < todayIso())
}

export function progressTone(percent) {
  const value = Number(percent) || 0
  if (value >= 70) return 'bg-emerald-500'
  if (value >= 40) return 'bg-amber-500'
  return 'bg-red-500'
}

export function averageStageProgress(stages) {
  if (!Array.isArray(stages) || stages.length === 0) return 0
  const byArea = new Map(stages.map((stage) => [stage.area_key, Number(stage.progress_percent) || 0]))
  const total = PRODUCTION_AREAS.reduce((sum, area) => sum + Math.max(0, Math.min(100, byArea.get(area) || 0)), 0)
  return Math.round(total / PRODUCTION_AREAS.length)
}
