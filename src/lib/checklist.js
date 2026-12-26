export const CHECKLIST_TITLE =
  'Checklist de integración en plataforma – Materias UAX (diseñadores web)'

export const CHECKLIST_STATUSES = ['pendiente', 'cumple', 'no_cumple', 'no_aplica']

export const STATUS_META = {
  pendiente: {
    label: 'Pendiente',
    cell:
      'border-[#e8d27a] bg-[#FFEB9C] text-[#7a5a00] dark:border-yellow/30 dark:bg-yellow/15 dark:text-yellow',
    dot: 'bg-[#d4a72c] dark:bg-yellow',
  },
  cumple: {
    label: 'Cumple',
    cell:
      'border-[#a9d8b8] bg-[#C6EFCE] text-[#1e6b34] dark:border-green/30 dark:bg-green/15 dark:text-green',
    dot: 'bg-emerald-500 dark:bg-green',
  },
  no_cumple: {
    label: 'No cumple',
    cell:
      'border-[#f0a9b4] bg-[#FFC7CE] text-[#9c1c2b] dark:border-red/30 dark:bg-red/15 dark:text-red',
    dot: 'bg-red-500 dark:bg-red',
  },
  no_aplica: {
    label: 'No aplica',
    cell:
      'border-[#d6d6d6] bg-[#EDEDED] text-[#555] dark:border-line-dark dark:bg-surface2-dark dark:text-ink-dark/70',
    dot: 'bg-[#9a9a9a] dark:bg-line-dark',
  },
}

export const ESTADO_META = {
  con_observaciones: {
    label: 'Con observaciones – corregir antes de liberar',
    chip:
      'border-red-200 bg-red-100 text-red-700 dark:border-red/30 dark:bg-red/15 dark:text-red',
    dot: 'bg-red-500 dark:bg-red',
  },
  en_revision: {
    label: 'En revisión',
    chip:
      'border-amber-200 bg-amber-100 text-amber-800 dark:border-yellow/30 dark:bg-yellow/15 dark:text-yellow',
    dot: 'bg-amber-400 dark:bg-yellow',
  },
  listo: {
    label: 'Listo para liberar',
    chip:
      'border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-green/30 dark:bg-green/15 dark:text-green',
    dot: 'bg-emerald-500 dark:bg-green',
  },
}

export const VERDICT_META = {
  cumple: {
    label: 'Canvas: cumple',
    chip: 'bg-emerald-100 text-emerald-800 dark:bg-green/15 dark:text-green',
  },
  no_cumple: {
    label: 'Canvas: no cumple',
    chip: 'bg-red-100 text-red-700 dark:bg-red/15 dark:text-red',
  },
  revisar: {
    label: 'Canvas: revisar',
    chip: 'bg-amber-100 text-amber-800 dark:bg-yellow/15 dark:text-yellow',
  },
  sin_datos: {
    label: 'Canvas: sin datos',
    chip: 'bg-surface2 text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60',
  },
}

export const CHECKLIST_STEPS = [
  'Crea una checklist por módulo o genera todas desde los módulos de Canvas.',
  'Llena los campos amarillos: materia, módulo, diseñador(a) y fecha de revisión.',
  'Revisa cada criterio en la plataforma y marca su estatus: Cumple, No cumple, No aplica o Pendiente.',
  'Si marcas “No cumple”, describe en Observaciones qué falta o qué se corrigió (enlace, captura, nombre del recurso).',
  'Revisa la sección 1 (texto) antes que la 2 (medios): el criterio 2.5 confirma que la sección 1 sigue cumpliéndose después de integrar medios.',
  'El módulo está “Listo para liberar” cuando todos los criterios están en Cumple o No aplica.',
]

export function todayIso() {
  const date = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function formatDate(value) {
  if (!value) return ''
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value))
  if (!match) return String(value)
  return `${match[3]}/${match[2]}/${match[1]}`
}

export function formatDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })
}

export function sanitizeFilename(value) {
  return String(value || 'checklist')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'checklist'
}

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`

export function checklistCsv(checklist, courseName) {
  if (!checklist) return ''
  const rows = []
  rows.push([csvCell('Materia:'), csvCell(courseName || '')])
  rows.push([csvCell('Módulo:'), csvCell(checklist.module_name || '')])
  rows.push([csvCell('Diseñador(a) web:'), csvCell(checklist.designer || '')])
  rows.push([csvCell('Fecha de revisión:'), csvCell(formatDate(checklist.review_date))])
  rows.push([
    csvCell('Avance (criterios que cumplen):'),
    csvCell(`${Math.round(checklist.computed?.avance ?? 0)}%`),
  ])
  rows.push([
    csvCell('Estado del módulo:'),
    csvCell(checklist.computed?.estado_label || ''),
  ])
  rows.push([])
  rows.push(
    [
      '#',
      'Sección',
      'Criterio de verificación',
      'Estatus',
      'Observaciones / evidencia',
      'Fecha de verificación',
    ].map(csvCell)
  )
  for (const item of checklist.items || []) {
    rows.push(
      [
        item.code,
        item.section_label,
        item.criterion,
        STATUS_META[item.status]?.label || item.status,
        item.observation || '',
        formatDate(item.verified_on),
      ].map(csvCell)
    )
  }
  return `\uFEFF${rows.map((row) => row.join(';')).join('\r\n')}\r\n`
}

export function downloadTextFile(filename, content, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
