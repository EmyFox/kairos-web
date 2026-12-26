import { addDaysIso, normalizeText } from '../program/programUtils'

export function programPath(slug, cycle, query) {
  const params = new URLSearchParams()
  if (cycle) params.set('ciclo', cycle)
  if (query) params.set('q', query)
  return `/programa/${encodeURIComponent(slug)}${params.size ? `?${params}` : ''}`
}

export function selectPrograms(programs, { slug, cycle, search }) {
  const needle = normalizeText(search.trim())
  return programs.filter((program) => !slug || program.slug === slug).map((program) => {
    const lines = program.lines.filter((line) => !cycle || cycle === line.cycle).map((line) => ({
      ...line,
      subjects: line.subjects.filter((subject) => !needle ||
        normalizeText([program.name, line.cycle, subject.name, subject.code].join(' ')).includes(needle)),
    })).filter((line) => line.subjects.length || !needle)
    return { ...program, lines }
  }).filter((program) => program.lines.length || (!needle && !cycle))
}

// El avance indica solo materias con reporte. Un cero sí constituye un reporte.
export function summarize(subjects) {
  const reported = subjects.filter((subject) => subject.progress != null)
  const dates = subjects.filter((subject) => subject.status !== 'aprobado' && subject.due_date)
    .map((subject) => subject.due_date)
  return {
    count: subjects.length,
    reported: reported.length,
    average: reported.length ? Math.round(reported.reduce((sum, subject) => sum + subject.progress, 0) / reported.length) : null,
    active: subjects.filter((subject) => subject.status === 'en_produccion').length,
    approved: subjects.filter((subject) => subject.status === 'aprobado').length,
    open: subjects.reduce((sum, subject) => sum + subject.open_tasks, 0),
    due: dates.sort()[0],
  }
}

// Una sola fila por causa. En particular, no sumar la alerta agregada de tareas
// vencidas: el detalle ya incluye cada tarea, con dueño y vencimiento propios.
export function selectAttention(programs, tasks, today) {
  const subjects = new Map()
  const issues = []
  const soon = addDaysIso(today, 7)
  for (const program of programs) {
    for (const line of program.lines) {
      for (const subject of line.subjects) {
        if (subject.course_id == null || subjects.has(subject.course_id)) continue
        const context = {
          subject: subject.name,
          program: program.name,
          cycle: line.cycle,
          to: programPath(program.slug, line.cycle, subject.code || subject.name),
        }
        subjects.set(subject.course_id, context)
        const { due_date: due, status, alerts } = subject
        if (status !== 'aprobado' && due && due <= soon) {
          issues.push({ ...context, id: `delivery-${subject.course_id}`, title: 'Entrega de materia', due, rank: due < today ? 0 : 2 })
        }
        for (const alert of alerts) {
          if (!['missing_due_date', 'checklist_missing'].includes(alert.kind)) continue
          const checklist = alert.kind === 'checklist_missing'
          issues.push({
            ...context, id: `${alert.kind}-${subject.course_id}`, title: alert.text, rank: 3,
            to: checklist ? `/course/${subject.course_id}/checklist` : context.to,
          })
        }
      }
    }
  }
  const visibleTasks = tasks.filter((task) => subjects.has(task.course_id) && task.status !== 'terminado')
  for (const task of visibleTasks) {
    const due = task.due_date
    const review = task.status === 'pendiente_revision'
    if (!review && (!due || due > soon)) continue
    issues.push({
      ...subjects.get(task.course_id), id: `task-${task.id}`, title: task.title,
      owner: task.assignee_name, mine: task.mine, review, due,
      rank: due && due < today ? 0 : review ? 1 : 2,
      to: `/course/${task.course_id}/produccion`,
    })
  }
  issues.sort((a, b) => a.rank - b.rank || (a.due || '9999').localeCompare(b.due || '9999') || a.title.localeCompare(b.title, 'es'))
  return { issues, personal: visibleTasks.filter((task) => task.mine) }
}
