import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { RefreshCw, Search, UserMinus, X } from 'lucide-react'
import { getProgramCatalog, getTeamDirectory } from '../../api'
import { cn } from '../../lib/utils'
import TopBar from '../TopBar'
import { teamCategoryIcon } from '../RoleIcon'
import Button from '../ui/button'
import Input from '../ui/input'
import { normalizeText } from '../program/programUtils'
import { programPath } from './workspace'
import TeamPersonCard, { TEAM_FOCUS } from './TeamPersonCard'
import TeamProfileSheet from './TeamProfileSheet'

const panel = 'rounded-2xl border border-line bg-surface p-4 dark:border-line-dark dark:bg-surface-dark'
const alphabetic = new Intl.Collator('es', { sensitivity: 'base', numeric: true })
const areaKey = (category) => normalizeText(category).replace(/[^a-z0-9]+/g, '-')
const NO_AREA = '__none__'

// Ambos índices vienen filtrados por el servidor. Solo cruzamos IDs coincidentes;
// un puesto base (course_id=0) no equivale a una asignación en cada materia.
function buildDirectory([{ people, roles, assignments }, { programs }]) {
  const byRole = new Map(roles.map((role) => [role.id, role]))
  const byPerson = new Map(people.map(({ id, full_name, display_name, title, avatar_color, active = true }) => [
    id, {
      id, name: full_name || display_name, title, avatarColor: avatar_color, active: active !== false,
      terms: [full_name, display_name, title], roleIds: new Set(), leadRoleIds: new Set(), baseRoles: [],
      courses: new Map(), programs: [], leadCount: 0,
    },
  ]))
  for (const { person_id, role_id, course_id, is_lead } of assignments) {
    const person = byPerson.get(person_id)
    const role = byRole.get(role_id)
    if (!person || !role) continue
    if (!course_id) {
      person.baseRoles.push({ id: role_id, role, isLead: is_lead })
    } else {
      if (!person.courses.has(course_id)) person.courses.set(course_id, [])
      person.courses.get(course_id).push({ ...role, isLead: is_lead })
    }
    if (is_lead) {
      person.leadCount++
      person.leadRoleIds.add(role_id)
    }
    person.roleIds.add(role_id)
  }

  for (const person of byPerson.values()) {
    person.uniqueRoles = roles
      .filter((role) => person.roleIds.has(role.id))
      .map((role) => ({ ...role, isLead: person.leadRoleIds.has(role.id) }))
    const primaryRole = person.uniqueRoles.find((role) => role.isLead) || person.uniqueRoles[0]
    person.primaryAreaKey = primaryRole ? areaKey(primaryRole.category) : NO_AREA
    for (const role of person.uniqueRoles) person.terms.push(role.name, role.category)
    if (!person.active) person.terms.push('inactivo', 'inactiva', 'equipo inactivo')
    for (const { slug, name, groups } of programs) {
      const courses = []
      for (const { ciclo, materias } of groups) {
        for (const { canvas_id, codigo, nombre, category } of materias) {
          const assigned = person.courses.get(canvas_id)
          if (!assigned) continue
          const query = codigo && codigo !== 'POR ASIGNAR' ? codigo : nombre
          courses.push({
            courseId: canvas_id, nombre, codigo, ciclo, category,
            roles: assigned, to: programPath(slug, ciclo, query),
          })
          person.terms.push(name, ciclo, nombre, codigo, category)
        }
      }
      if (courses.length) person.programs.push({ slug, name, courses })
    }
    person.courseCount = person.courses.size
    person.searchText = normalizeText(person.terms.join(' '))
  }
  return {
    people: [...byPerson.values()].sort((a, b) => alphabetic.compare(a.name, b.name)),
    roles: roles.filter((role) => assignments.some((item) => item.role_id === role.id)),
    programs,
  }
}

function PersonGrid({ people, loading, onOpen }) {
  return (
    <ul aria-busy={loading} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {people.map((person) => (
        <li key={person.id} className="min-w-0">
          <TeamPersonCard person={person} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  )
}

function Filter({ label, value, onChange, options, placeholder }) {
  return (
    <label className="block min-w-0 text-xs font-bold">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} disabled={!options.length}
        className={cn('mt-1.5 block h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm font-semibold disabled:opacity-60 dark:border-line-dark dark:bg-surface-dark', TEAM_FOCUS)}>
        <option value="">{placeholder}</option>
        {options.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
  )
}

export default function TeamDirectory() {
  const [params, setParams] = useSearchParams()
  const [directory, setDirectory] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)
  const [selected, setSelected] = useState(null)
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    Promise.all([getTeamDirectory(), getProgramCatalog()])
      .then((data) => { if (active) setDirectory(buildDirectory(data)) })
      .catch((err) => { if (active) setError(err.message || 'No se pudo cargar el directorio.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])

  function change(key, value) {
    const next = new URLSearchParams(params)
    if (key === 'area') next.delete('rol')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const search = params.get('q') || ''
  const needle = normalizeText(search.trim())
  const area = params.get('area') || ''
  const role = params.get('rol') || ''
  const program = params.get('programa') || ''
  const { people = [], roles = [], programs = [] } = directory || {}
  const inactiveCount = people.filter((person) => !person.active).length
  const areas = [...new Set(roles.map((item) => item.category))].map((name) => ({ name, key: areaKey(name) }))
  const areaCount = areas.length
  if (people.some((person) => !person.uniqueRoles.length)) areas.push({ key: NO_AREA, name: 'Sin asignaciones' })
  const matchesRole = (item) => !area || areaKey(item.category) === area
  const visible = people.filter((person) => {
    if (needle && !person.searchText.includes(needle)) return false
    const assigned = program ? person.programs.find((group) => group.slug === program) : null
    if (program && !assigned) return false
    const options = assigned ? assigned.courses.flatMap((course) => course.roles) : person.uniqueRoles
    if (area === NO_AREA) return !options.length
    return (!area && !role) || options.some((item) => matchesRole(item) && (!role || item.key === role))
  })
  const hasFilters = Boolean(needle || area || role || program)
  const groups = areas
    .map((item) => ({
      ...item,
      people: visible.filter((person) => person.active && person.primaryAreaKey === item.key),
    }))
    .filter((group) => group.people.length)
  const inactivePeople = visible.filter((person) => !person.active)
  const refresh = () => setRevision((value) => value + 1)
  return (
    <div className="min-h-screen bg-canvas dark:bg-canvas-dark">
      <TopBar />
      <main id="main-content" className="mx-auto max-w-[1500px] space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-[28px] font-bold leading-tight tracking-tight sm:text-[32px]">Directorio del equipo</h1>
            <p className="mt-1 text-sm text-ink/70 dark:text-ink-dark">Consulta quién atiende cada área y materia.</p>
          </div>
          <Button variant="outline" className="h-11" onClick={refresh} disabled={loading}>
            <RefreshCw aria-hidden className={cn('h-4 w-4', loading && 'motion-safe:animate-spin')} />Actualizar
          </Button>
        </header>
        {error && <div role="alert" className={cn(panel, 'flex flex-wrap items-center justify-between gap-2 text-sm text-red-700 dark:text-red-200')}>
          <p>{error} {directory && 'Se muestran los últimos datos disponibles.'}</p>
          <Button variant="outline" onClick={refresh}>Reintentar</Button>
        </div>}
        {!directory && loading && <div role="status" className={cn(panel, 'h-48 motion-safe:animate-pulse')}>Cargando equipo…</div>}
        {directory && <>
          <form role="search" aria-label="Buscar y filtrar equipo" onSubmit={(event) => event.preventDefault()}
            className={cn(panel, 'grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]')}>
            <label className="block min-w-0 text-xs font-bold">Buscar
              <span className="relative mt-1.5 block">
                <Search aria-hidden className="absolute left-3 top-3.5 h-4 w-4" />
                <Input type="search" value={search} onChange={(event) => change('q', event.target.value)}
                  placeholder="Nombre, rol o materia" className="h-11 pl-10" />
              </span>
            </label>
            <Filter label="Área" placeholder="Todas las áreas" value={area} onChange={(value) => change('area', value)} options={areas} />
            <Filter label="Rol" placeholder="Todos los roles" value={role} onChange={(value) => change('rol', value)} options={roles.filter(matchesRole)} />
            <Filter label="Programa" placeholder="Todos los programas" value={program} onChange={(value) => change('programa', value)}
              options={programs.map(({ slug, name }) => ({ key: slug, name }))} />
          </form>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <p role="status">
              {visible.length !== people.length ? `${visible.length} de ${people.length} personas` : `${people.length} personas`}
              {inactiveCount > 0 && ` · ${inactiveCount} inactivo${inactiveCount === 1 ? '' : 's'}`} · {areaCount} áreas · {programs.length} programas
            </p>
            {params.size > 0 && <Button variant="ghost" onClick={() => setParams({}, { replace: true })}><X aria-hidden className="h-4 w-4" />Limpiar filtros</Button>}
          </div>
          {visible.length ? (
            hasFilters ? (
              <section aria-labelledby="team-results-heading">
                <header className="mb-3 flex items-center justify-between gap-2 px-1">
                  <h2 id="team-results-heading" className="font-display text-base font-bold tracking-tight text-ink dark:text-ink-dark">Resultados</h2>
                  <span className="text-[11px] font-semibold tabular-nums text-ink/45 dark:text-ink-dark/60">{visible.length} persona{visible.length === 1 ? '' : 's'}</span>
                </header>
                <PersonGrid people={visible} loading={loading} onOpen={setSelected} />
              </section>
            ) : (
              <div className="space-y-7">
                {groups.map((group) => {
                  const GroupIcon = teamCategoryIcon(group.name)
                  return (
                    <section key={group.key} aria-labelledby={`team-area-${group.key}`}>
                      <header className="mb-3 flex items-center justify-between gap-2 px-1">
                        <div className="flex min-w-0 items-center gap-2">
                          <GroupIcon aria-hidden="true" className="h-4 w-4 shrink-0 text-ink/40 dark:text-ink-dark/55" />
                          <h2 id={`team-area-${group.key}`} className="font-display text-base font-bold tracking-tight text-ink dark:text-ink-dark">{group.name}</h2>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold tabular-nums text-ink/45 dark:text-ink-dark/60">{group.people.length} persona{group.people.length === 1 ? '' : 's'}</span>
                      </header>
                      <PersonGrid people={group.people} loading={loading} onOpen={setSelected} />
                    </section>
                  )
                })}
                {inactivePeople.length > 0 && (
                  <section aria-labelledby="team-area-inactive" className={cn(groups.length && 'border-t border-line pt-6 dark:border-line-dark')}>
                    <header className="mb-3 flex items-center justify-between gap-2 px-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <UserMinus aria-hidden="true" className="h-4 w-4 shrink-0 text-ink/40 dark:text-ink-dark/55" />
                        <h2 id="team-area-inactive" className="font-display text-base font-bold tracking-tight text-ink dark:text-ink-dark">Equipo inactivo</h2>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold tabular-nums text-ink/45 dark:text-ink-dark/60">{inactivePeople.length} persona{inactivePeople.length === 1 ? '' : 's'}</span>
                    </header>
                    <PersonGrid people={inactivePeople} loading={loading} onOpen={setSelected} />
                  </section>
                )}
              </div>
            )
          ) : <p className={cn(panel, 'text-sm')}>{people.length ? 'Sin coincidencias para estos filtros.' : 'Todavía no hay perfiles en el equipo.'}</p>}
        </>}
      </main>
      <TeamProfileSheet person={people.find((person) => person.id === selected)} onClose={() => setSelected(null)} />
    </div>
  )
}
