import { ArrowRight, BadgeCheck, BookOpen, FolderKanban, Layers, UserMinus } from 'lucide-react'
import { cn } from '../../lib/utils'
import RoleIcon from '../RoleIcon'

export const TEAM_FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-surface dark:focus-visible:ring-brand-300 dark:focus-visible:ring-offset-surface-dark'

function initials(name = '') {
  const parts = String(name)
    .replace(/^(Dra?\.|Mtro?\.|Lic\.|Ing\.)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function safeColor(color) {
  const value = String(color || '').trim()
  if (/^#[0-9a-f]{6}$/i.test(value) || /^#[0-9a-f]{3}$/i.test(value)) return value
  return '#C05E00'
}

function readableInk(color) {
  const raw = safeColor(color).slice(1)
  const hex = raw.length === 3 ? raw.split('').map((char) => char + char).join('') : raw
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  if (![r, g, b].every(Number.isFinite)) return '#FFFFFF'
  return (r * 299 + g * 587 + b * 114) / 1000 > 165 ? '#241C14' : '#FFFFFF'
}

export function TeamAvatar({ person, size = 'md' }) {
  const background = safeColor(person.avatarColor)
  const dimensions = size === 'lg' ? 'h-14 w-14 rounded-2xl text-base' : 'h-11 w-11 rounded-xl text-[13px]'
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center font-extrabold leading-none shadow-sm ring-1 ring-black/5 dark:ring-white/10',
        dimensions
      )}
      style={{ backgroundColor: background, color: readableInk(background) }}
    >
      {initials(person.name)}
    </span>
  )
}

function affiliationLabel(person) {
  if (person.programs.length) return person.programs.map((program) => program.name).join(' · ')
  if (person.baseRoles.length) return 'Equipo base'
  return 'Sin asignaciones visibles'
}

function Metric({ label, value, icon: Icon, title }) {
  return (
    <div className="min-w-0 px-3 py-2.5">
      <dt title={title} className="truncate text-[10px] font-bold uppercase tracking-[0.07em] text-ink/45 dark:text-ink-dark/55">
        {label}
      </dt>
      <dd className="mt-1 flex items-center gap-1.5 text-base font-extrabold leading-none tabular-nums text-ink dark:text-ink-dark">
        <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-brand-600/80 dark:text-brand-300/80" />
        <span className={cn(!value && 'text-ink/35 dark:text-ink-dark/45')}>{value}</span>
      </dd>
    </div>
  )
}

export default function TeamPersonCard({ person, onOpen }) {
  const visibleRoles = person.uniqueRoles.slice(0, 4)
  const hiddenRoleCount = person.uniqueRoles.length - visibleRoles.length
  const inactive = person.active === false
  const affiliation = affiliationLabel(person)

  return (
    <article
      className={cn(
        'group flex h-full flex-col rounded-2xl border transition-colors',
        inactive
          ? 'border-line/70 bg-surface2/40 opacity-80 grayscale dark:border-line-dark/60 dark:bg-surface-dark/50'
          : 'border-line bg-surface hover:border-brand-200 dark:border-line-dark dark:bg-surface-dark dark:hover:border-brand-500/35'
      )}
    >
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <TeamAvatar person={person} size="lg" />
          <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-display text-[18px] font-bold leading-snug tracking-tight text-ink dark:text-ink-dark">
                {person.name}
              </h2>
              <p className="mt-0.5 break-words text-[12.5px] font-medium leading-snug text-ink/55 dark:text-ink-dark/65">
                {person.title || 'Sin puesto registrado'}
              </p>
            </div>
            {inactive && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2 py-1 text-[10px] font-bold leading-none text-ink/55 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/65">
                <UserMinus aria-hidden="true" className="h-3 w-3" />
                Inactivo
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Roles asignados">
          {visibleRoles.length ? (
            <>
              {visibleRoles.map((role) => (
                <span
                  key={role.key}
                  title={role.isLead ? `${role.name} · Responsable` : role.name}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-canvas/55 py-1 pl-1 pr-2 text-[11px] font-semibold text-ink/75 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark/80"
                >
                  <RoleIcon role={role} size="xs" />
                  <span className="max-w-[175px] truncate">{role.name}</span>
                  {role.isLead && (
                    <BadgeCheck aria-label="Responsable" className="h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-300" />
                  )}
                </span>
              ))}
              {hiddenRoleCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-line px-2 py-1 text-[11px] font-semibold text-ink/50 dark:border-line-dark dark:text-ink-dark/60">
                  +{hiddenRoleCount} rol{hiddenRoleCount === 1 ? '' : 'es'}
                </span>
              )}
            </>
          ) : (
            <span className="inline-flex items-center rounded-full border border-dashed border-line px-2 py-1 text-[11px] font-semibold text-ink/45 dark:border-line-dark dark:text-ink-dark/50">
              Sin rol asignado
            </span>
          )}
        </div>

        <p title={affiliation} className="mt-3.5 flex min-w-0 items-center gap-1.5 text-xs font-semibold text-ink/55 dark:text-ink-dark/65">
          <Layers aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink/35 dark:text-ink-dark/50" />
          <span className="truncate">{affiliation}</span>
        </p>

        <div className="mt-auto pt-4">
          <dl className="grid grid-cols-3 divide-x divide-line/80 overflow-hidden rounded-xl border border-line/80 bg-canvas/40 dark:divide-line-dark/70 dark:border-line-dark/70 dark:bg-canvas-dark/25">
            <Metric label="Materias" value={person.courseCount} icon={BookOpen} />
            <Metric label="Programas" value={person.programs.length} icon={FolderKanban} />
            <Metric label="Coordina" value={person.leadCount} icon={BadgeCheck} title="Funciones en las que figura como responsable" />
          </dl>
          <button
            type="button"
            onClick={() => onOpen(person.id)}
            aria-label={`Ver perfil y asignaciones de ${person.name}`}
            className={cn(
              'group/cta mt-3 inline-flex h-11 w-full items-center justify-between gap-3 rounded-xl border border-line bg-canvas/45 pl-3.5 pr-2 text-left text-xs font-bold text-ink/75 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 dark:border-line-dark dark:bg-canvas-dark/25 dark:text-ink-dark/80 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/10 dark:hover:text-brand-200',
              TEAM_FOCUS
            )}
          >
            <span>Ver perfil y asignaciones</span>
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-ink/45 transition-colors group-hover/cta:bg-brand-100 group-hover/cta:text-brand-700 dark:bg-canvas-dark/60 dark:text-ink-dark/55 dark:group-hover/cta:bg-brand-500/20 dark:group-hover/cta:text-brand-200"
            >
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover/cta:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none" />
            </span>
          </button>
        </div>
      </div>
    </article>
  )
}
