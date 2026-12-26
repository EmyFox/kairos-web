import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Link } from 'react-router-dom'
import { ArrowUpRight, BadgeCheck, BookOpen, GraduationCap, UserMinus, X } from 'lucide-react'
import { cn } from '../../lib/utils'
import { TeamAvatar, TEAM_FOCUS } from './TeamPersonCard'
import RoleIcon from '../RoleIcon'

function SectionTitle({ id, children, count }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <h3 id={id} className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink/45 dark:text-ink-dark/45">
        {children}
      </h3>
      {count != null && (
        <span className="text-[11px] font-semibold tabular-nums text-ink/45 dark:text-ink-dark/45">{count}</span>
      )}
    </div>
  )
}

function LeadBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-bold text-brand-800 dark:bg-brand-500/15 dark:text-brand-200">
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
      Responsable
    </span>
  )
}

function RoleChip({ role }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-ink/75 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/80">
      <RoleIcon role={role} size="xs" />
      <span className="break-words">{role.name}</span>
      {role.isLead && (
        <>
          <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-brand-700 dark:text-brand-300" aria-label="Responsable" />
          <span className="text-[10.5px] font-bold text-brand-700 dark:text-brand-300">Responsable</span>
        </>
      )}
    </span>
  )
}

export default function TeamProfileSheet({ person, onClose }) {
  return (
    <DialogPrimitive.Root
      open={Boolean(person)}
      onOpenChange={(open) => {
        if (!open) onClose?.()
      }}
    >
      {person && (
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="uax-dialog-overlay fixed inset-0 z-50 bg-ink/35 backdrop-blur-[2px] dark:bg-black/60" />
          <DialogPrimitive.Content className="uax-panel-in fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col border-l border-line bg-surface shadow-2xl outline-none motion-reduce:animate-none dark:border-line-dark dark:bg-surface-dark sm:max-w-xl">
            <header className="relative flex items-start gap-3 border-b border-line px-5 py-4 dark:border-line-dark sm:px-6 sm:py-5">
              <span className={cn('shrink-0', person.active === false && 'opacity-75 grayscale')}>
                <TeamAvatar person={person} size="lg" />
              </span>
              <div className="min-w-0 flex-1 pr-9">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-brand-700 dark:text-brand-300">
                    Perfil del equipo
                  </p>
                  {person.active === false && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[10px] font-bold text-ink/55 dark:border-line-dark dark:text-ink-dark/65">
                      <UserMinus aria-hidden="true" className="h-3 w-3" />
                      Inactivo
                    </span>
                  )}
                </div>
                <DialogPrimitive.Title className="mt-0.5 break-words font-display text-[21px] font-bold leading-tight tracking-tight text-ink dark:text-ink-dark">
                  {person.name}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-1 break-words text-[12.5px] font-semibold leading-snug text-ink/55 dark:text-ink-dark/55">
                  {person.title || 'Sin puesto registrado'}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                aria-label="Cerrar perfil"
                className={cn(
                  'absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink/45 transition-colors hover:bg-surface2 hover:text-ink dark:text-ink-dark/45 dark:hover:bg-surface2-dark dark:hover:text-ink-dark',
                  TEAM_FOCUS
                )}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </DialogPrimitive.Close>
            </header>

            <div className="uax-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Resumen de asignaciones">
                {person.baseRoles.length > 0 && (
                  <span className="inline-flex items-center rounded-full border border-line bg-canvas/50 px-2.5 py-1 text-[11px] font-bold text-ink/65 dark:border-line-dark dark:bg-canvas-dark/25 dark:text-ink-dark/70">
                    Equipo base
                  </span>
                )}
                {person.courseCount > 0 && (
                  <span className="inline-flex items-center rounded-full border border-line bg-canvas/50 px-2.5 py-1 text-[11px] font-bold text-ink/65 dark:border-line-dark dark:bg-canvas-dark/25 dark:text-ink-dark/70">
                    {person.courseCount} materia{person.courseCount === 1 ? '' : 's'}
                  </span>
                )}
                {person.programs.length > 0 && (
                  <span className="inline-flex items-center rounded-full border border-line bg-canvas/50 px-2.5 py-1 text-[11px] font-bold text-ink/65 dark:border-line-dark dark:bg-canvas-dark/25 dark:text-ink-dark/70">
                    {person.programs.length} programa{person.programs.length === 1 ? '' : 's'}
                  </span>
                )}
                {person.leadCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-800 dark:bg-brand-500/15 dark:text-brand-200">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Responsable en {person.leadCount}
                  </span>
                )}
                {person.baseRoles.length === 0 && person.courseCount === 0 && (
                  <span className="inline-flex items-center rounded-full border border-dashed border-line px-2.5 py-1 text-[11px] font-bold text-ink/45 dark:border-line-dark dark:text-ink-dark/50">
                    Sin asignaciones visibles
                  </span>
                )}
              </div>

              {person.bio && (
                <section className="mt-5" aria-labelledby="team-profile-bio">
                  <SectionTitle id="team-profile-bio">Sobre su trabajo</SectionTitle>
                  <p className="mt-2 break-words rounded-2xl border border-line bg-canvas/45 p-4 text-[13px] leading-relaxed text-ink/75 dark:border-line-dark dark:bg-canvas-dark/25 dark:text-ink-dark/75">
                    {person.bio}
                  </p>
                </section>
              )}

              {person.baseRoles.length > 0 && (
                <section className="mt-6" aria-labelledby="team-profile-base">
                  <SectionTitle
                    id="team-profile-base"
                    count={`${person.baseRoles.length} rol${person.baseRoles.length === 1 ? '' : 'es'}`}
                  >
                    Equipo base
                  </SectionTitle>
                  <p className="mt-1 text-[11.5px] font-medium leading-relaxed text-ink/45 dark:text-ink-dark/50">
                    Roles transversales que acompañan a las materias.
                  </p>
                  <ul className="mt-3 grid gap-2">
                    {person.baseRoles.map((assignment) => (
                      <li
                        key={assignment.id}
                        className="flex items-start gap-2.5 rounded-xl border border-line bg-canvas/35 px-3 py-2.5 dark:border-line-dark dark:bg-canvas-dark/20"
                      >
                        <RoleIcon role={assignment.role} size="sm" className="mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-[13px] font-bold leading-snug text-ink dark:text-ink-dark">
                            {assignment.role.name}
                          </p>
                          <p className="mt-0.5 text-[11.5px] font-medium text-ink/50 dark:text-ink-dark/50">
                            {assignment.role.category}
                          </p>
                        </div>
                        {assignment.isLead && <LeadBadge />}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="mt-6" aria-labelledby="team-profile-assignments">
                <SectionTitle
                  id="team-profile-assignments"
                  count={person.courseCount > 0 ? `${person.courseCount} materia${person.courseCount === 1 ? '' : 's'}` : null}
                >
                  Asignaciones por programa
                </SectionTitle>

                {person.programs.length === 0 ? (
                  <div className="mt-3 rounded-2xl border border-dashed border-line px-4 py-5 dark:border-line-dark">
                    <div className="flex items-start gap-2.5">
                      <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-ink/35 dark:text-ink-dark/45" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-ink/70 dark:text-ink-dark/75">
                          {person.baseRoles.length ? 'Sin materias asignadas en tu alcance' : 'Sin asignaciones visibles'}
                        </p>
                        <p className="mt-0.5 text-[12px] font-medium leading-relaxed text-ink/50 dark:text-ink-dark/50">
                          {person.baseRoles.length
                            ? 'Su participación visible por ahora es en el equipo base.'
                            : 'Este perfil no tiene roles vigentes en las materias disponibles para tu cuenta.'}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 space-y-3">
                    {person.programs.map((group) => (
                      <div
                        key={group.slug}
                        className="overflow-hidden rounded-2xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas/45 px-2.5 py-1 dark:border-line-dark dark:bg-canvas-dark/25 sm:px-3">
                          <Link
                            to={`/programa/${encodeURIComponent(group.slug)}`}
                            aria-label={`Abrir programa ${group.name}`}
                            className={cn(
                              'inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg px-1.5 text-[13px] font-bold text-ink transition-colors hover:text-brand-700 dark:text-ink-dark dark:hover:text-brand-300',
                              TEAM_FOCUS
                            )}
                          >
                            <GraduationCap className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
                            <span className="truncate">{group.name}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink/35 dark:text-ink-dark/40" aria-hidden="true" />
                          </Link>
                          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-ink/45 dark:text-ink-dark/50">
                            {group.courses.length} materia{group.courses.length === 1 ? '' : 's'}
                          </span>
                        </div>

                        <ul className="divide-y divide-line dark:divide-line-dark">
                          {group.courses.map((course) => {
                            const meta = [course.ciclo, course.category, course.hidden ? 'Oculta' : '']
                              .filter(Boolean)
                              .join(' · ')
                            const code = course.codigo && course.codigo !== 'POR ASIGNAR' ? course.codigo : ''
                            return (
                              <li key={course.courseId} className="px-3 py-3 sm:px-4 sm:py-3.5">
                                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                                  <Link
                                    to={course.to}
                                    title={`Abrir ${course.nombre} en el programa`}
                                    className={cn(
                                      'inline-flex min-h-11 items-center rounded-lg text-left text-[13.5px] font-bold leading-snug text-ink transition-colors hover:text-brand-700 dark:text-ink-dark dark:hover:text-brand-300 sm:min-h-0',
                                      TEAM_FOCUS
                                    )}
                                  >
                                    <span className="break-words">{course.nombre}</span>
                                  </Link>
                                  {code && (
                                    <span className="mt-0.5 shrink-0 rounded-md border border-line px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink/50 dark:border-line-dark dark:text-ink-dark/50">
                                      {code}
                                    </span>
                                  )}
                                </div>
                                {meta && (
                                  <p className="mt-0.5 text-[11.5px] font-medium text-ink/50 dark:text-ink-dark/50">{meta}</p>
                                )}
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {course.roles.map((role) => (
                                    <RoleChip key={role.key} role={role} />
                                  ))}
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      )}
    </DialogPrimitive.Root>
  )
}
