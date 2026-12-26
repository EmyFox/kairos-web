const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')
const { buildSync } = require('esbuild')

function sourceModule(entryPoint) {
  const { outputFiles } = buildSync({ entryPoints: [entryPoint], write: false, bundle: true, platform: 'node', format: 'cjs' })
  const module = { exports: {} }
  new Function('module', 'exports', 'require', outputFiles[0].text)(module, module.exports, require)
  return module.exports
}

const workspace = sourceModule('src/components/workspace/workspace.js')
const program = sourceModule('src/components/program/programUtils.js')
const lastSection = sourceModule('src/lib/lastSection.js')
const roleVisuals = sourceModule('src/components/RoleIcon.jsx')
const areas = ['di', 'dg', 'multimedia', 'web', 'video', 'final_checklist']
const today = '2026-12-15'

function production({ plan = false, captured = false, progress = 0, due = null, tasks = 0, overdue = 0 } = {}) {
  return {
    plan_configured: plan,
    progress_captured: captured,
    progress_percent: progress,
    due_date: due,
    open_tasks: tasks,
    overdue_tasks: overdue,
    stages: areas.map((area_key, index) => ({ area_key, captured: captured && index === 0, progress_percent: progress })),
  }
}

test('El panel conserva líneas sin materias, evita mezclar ciclos y distingue cero de ausencia', () => {
  const subjects = [
    { course_id: 1, code: 'A1', name: 'Diseño', progress: 0, status: 'sin_configurar', open_tasks: 0, alerts: [] },
    { course_id: 2, code: 'A2', name: 'Grabación', progress: 60, status: 'en_produccion', due_date: '2026-12-22', open_tasks: 0, alerts: [] },
    { course_id: null, code: 'A3', name: 'Sin vínculo', progress: null, status: 'sin_configurar', open_tasks: 0, alerts: [] },
  ]
  const programs = [
    { slug: 'a', name: 'A', lines: [{ cycle: 'Ciclo 1', subjects }] },
    { slug: 'b', name: 'B', lines: [{ cycle: 'Ciclo 1', subjects: [] }] },
    { slug: 'c', name: 'C', lines: [] },
  ]
  assert.deepEqual(workspace.summarize(subjects), { count: 3, reported: 2, average: 30, active: 1, approved: 0, open: 0, due: '2026-12-22' })
  assert.equal(workspace.summarize([subjects[2]]).average, null)
  const filtered = workspace.selectPrograms(programs, { slug: 'a', cycle: 'Ciclo 1', search: 'grabacion' })
  assert.equal(filtered[0].lines[0].subjects.length, 1)
  assert.equal(filtered[0].lines[0].subjects[0].course_id, 2)
  assert.equal(workspace.selectPrograms(programs, { slug: 'b', cycle: 'Ciclo 1', search: '' })[0].lines.length, 1)
  assert.equal(workspace.selectPrograms(programs, { slug: 'c', cycle: '', search: '' }).length, 1)
  assert.equal(workspace.selectPrograms(programs, { slug: 'b', cycle: 'Ciclo 1', search: 'imposible' }).length, 0)
  assert.equal(workspace.programPath('a', 'Ciclo 1', 'M & N'), '/programa/a?ciclo=Ciclo+1&q=M+%26+N')
})

test('Atención no duplica alertas agregadas y limita las tareas al alcance visible', () => {
  const programs = [{ slug: 'a', name: 'A', lines: [{ cycle: 'Ciclo 1', subjects: [
    { course_id: 1, code: 'A1', name: 'Diseño', progress: 0, status: 'sin_configurar', open_tasks: 1, alerts: [{ kind: 'overdue_tasks' }] },
    { course_id: 2, code: 'A2', name: 'Grabación', progress: 60, status: 'en_produccion', due_date: '2026-12-22', open_tasks: 1, alerts: [] },
  ] }] }]
  const tasks = [
    { id: 12, course_id: 1, title: 'Video', due_date: '2026-12-14', status: 'en_progreso', mine: true },
    { id: 13, course_id: 99, title: 'Fuera del alcance', due_date: '2026-12-01', status: 'en_progreso', mine: true },
    { id: 14, course_id: 2, title: 'Revisar', due_date: null, status: 'pendiente_revision', mine: false },
  ]
  const { issues, personal } = workspace.selectAttention(programs, tasks, today)
  assert.deepEqual(issues.map((issue) => issue.id), ['task-12', 'task-14', 'delivery-2'])
  assert.equal(personal.length, 1)
  assert.equal(workspace.selectAttention(programs, tasks.slice(0, 1), today).personal[0].mine, true)
})

test('Plan, capturas y riesgo permanecen independientes en las vistas del programa', () => {
  const subjects = [
    { course_id: 1, ciclo: 'Ciclo 1', nombre: 'Cero', codigo: 'A1', alerts: [], production: production({ captured: true }) },
    { course_id: 2, ciclo: 'Ciclo 1', nombre: 'Sin captura', codigo: 'A2', alerts: [], production: production() },
    { course_id: 3, ciclo: 'Ciclo 2', nombre: 'Sin plan con tarea vencida', codigo: 'A3', alerts: [], production: production({ tasks: 1, overdue: 1 }) },
  ]
  const stats = program.buildProgramStats(subjects)
  assert.equal(stats.progressCaptured, 1)
  assert.equal(stats.avgProgress, 0)
  assert.equal(stats.sinConfigurar, 3)
  assert.equal(stats.overdueTasks, 1)
  assert.deepEqual(program.filterSubjects(subjects, { riesgo: 'tareas_vencidas' }).map((subject) => subject.course_id), [3])
  assert.deepEqual(program.filterSubjects(subjects, { ciclo: 'Ciclo 2' }).map((subject) => subject.course_id), [3])
  assert.deepEqual(program.computeAreaAverages(subjects).general, { average: 0, captured: 1 })
  assert.equal(new Set(subjects.map(program.subjectKey)).size, 3)
})

test('Calendario conserva tres eventos del mismo día y los terminados quedan fuera', () => {
  const subjects = [{ course_id: 1, ciclo: 'Ciclo 1', nombre: 'A', codigo: 'A1', production: production({ plan: true, due: '2026-12-18' }) }]
  const tasks = [12, 13, 14].map((id) => ({ id, course_id: 1, title: `Tarea ${id}`, due_date: '2026-12-18', status: id === 14 ? 'terminado' : 'en_progreso' }))
  tasks.push({ id: 15, course_id: 1, title: 'Otro día', due_date: '2026-12-19', status: 'en_progreso' })
  const events = program.buildCalendarEvents(subjects, tasks, {}, today)
  assert.equal(events.filter((event) => event.date === '2026-12-18').length, 3)
  assert.equal(events.filter((event) => event.kind === 'task').length, 3)
  assert.equal(program.isValidMonthKey('2026-13'), false)
  assert.equal(program.shiftMonth('2026-12', 1), '2027-01')
})

test('La última sección se guarda por cuenta sin conservar materias ni programas', () => {
  const values = new Map()
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }
  assert.equal(lastSection.sectionForPath('/course/5289/assignment/1'), '/integracion')
  assert.equal(lastSection.sectionForPath('/programa/legaltech'), '/produccion')
  assert.equal(lastSection.sectionForPath('/equipo'), '/equipo')
  assert.equal(lastSection.sectionForPath('/mi-trabajo'), '/mi-trabajo')
  assert.equal(lastSection.sectionForPath('/users'), '/users')
  assert.equal(lastSection.sectionForPath('/activar/token'), null)
  lastSection.rememberLastSection('ana', '/course/5289', storage)
  assert.equal(lastSection.recallLastSection('ana', storage), '/integracion')
  assert.equal(lastSection.recallLastSection('luis', storage), null)
  lastSection.rememberLastSection('ana', '/', storage)
  assert.equal(lastSection.recallLastSection('ana', storage), '/')
  lastSection.rememberLastSection('ana', '/activar/token', storage)
  assert.equal(lastSection.recallLastSection('ana', storage), '/')
  storage.setItem('cv-last-section:ana', 'https://otro-sitio.example')
  assert.equal(lastSection.recallLastSection('ana', storage), null)
  const blocked = { getItem: () => { throw new Error('bloqueado') }, setItem: () => { throw new Error('bloqueado') } }
  assert.equal(lastSection.recallLastSection('ana', blocked), null)
  assert.doesNotThrow(() => lastSection.rememberLastSection('ana', '/equipo', blocked))
})

test('Todas las funciones del catálogo tienen ícono y las áreas tienen marcador', () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/team_catalog.json'), 'utf8'))
  assert.ok(catalog.roles.length >= 21)
  assert.deepEqual(catalog.roles.filter((role) => !roleVisuals.ROLE_ICONS[role.icon]).map((role) => role.icon), [])
  const categories = [...new Set(catalog.roles.map((role) => role.category))]
  assert.deepEqual(categories.filter((category) => !roleVisuals.teamCategoryIcon(category)), [])
  assert.notEqual(roleVisuals.teamCategoryIcon('Área desconocida'), undefined)
  assert.equal(roleVisuals.teamCategoryIcon('Producción audiovisual'), roleVisuals.teamCategoryIcon('produccion audiovisual'))
  assert.equal(roleVisuals.RoleIcon, roleVisuals.default)
})

test('El CSV conserva ceros, omite faltantes y neutraliza fórmulas', () => {
  const subject = { course_id: 1, ciclo: 'Ciclo 1', nombre: '  =SUM(A1)', codigo: '+2+2', alerts: [], production: production({ captured: true }) }
  const empty = { course_id: 2, ciclo: 'Ciclo 1', nombre: 'Sin captura', codigo: 'A2', alerts: [], production: production() }
  assert.equal(program.csvEscape('  +2+2'), "'  +2+2")
  assert.equal(program.csvEscape('\t@cmd'), "'\t@cmd")
  assert.equal(program.csvEscape('"A"'), '"""A"""')
  const csv = program.buildSubjectsCsv([subject, empty])
  assert.ok(csv.includes("'  =SUM(A1),'+2+2"))
  assert.ok(csv.includes('0%'))
  assert.ok(!csv.includes('null'))
})
