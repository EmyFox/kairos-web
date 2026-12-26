import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  BadgeCheck,
  Check,
  ChevronRight,
  Crown,
  LoaderCircle,
  Mail,
  MapPin,
  Network,
  Pencil,
  Phone,
  Plus,
  Search,
  Server,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
  GitBranch,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  assignTeamRole,
  createTeamPerson,
  getCourseTeam,
  listUsers,
  removeTeamAssignment,
  updateTeamPerson,
} from '../api'
import { useAuth } from '../auth'
import { useCourse } from '../courseContext'
import { EASE_OUT } from '../lib/motion'
import { useAnimDisabled } from '../lib/motionPref'
import { cn } from '../lib/utils'
import Button from './ui/button'
import Input from './ui/input'
import Textarea from './ui/textarea'
import RoleIcon, { teamCategoryIcon } from './RoleIcon'

const VIEW_TO_PARAM = { tree: 'arbol', org: 'mapa', directory: 'directorio' }
const PARAM_TO_VIEW = { arbol: 'tree', mapa: 'org', organigrama: 'org', directorio: 'directory' }

const EMPTY_PERSON = {
  full_name: '',
  display_name: '',
  title: '',
  email: '',
  phone: '',
  location: '',
  bio: '',
  avatar_color: '#472E67',
  links: {},
}

function initials(name = '') {
  return name
    .replace(/^(Dra?\.|Mtro?\.|Lic\.)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

function useDialogBehavior(onClose) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])
}

function Avatar({ person, size = 'md' }) {
  const dimensions = size === 'lg' ? 'h-14 w-14 text-lg' : size === 'xs' ? 'h-6 w-6 rounded-lg text-[9px]' : size === 'sm' ? 'h-8 w-8 text-[11px]' : 'h-10 w-10 text-sm'
  return (
    <span
      className={cn('flex shrink-0 items-center justify-center rounded-2xl font-bold text-white shadow-sm', dimensions)}
      style={{ backgroundColor: person.avatar_color || '#472E67' }}
      aria-hidden="true"
    >
      {initials(person.full_name || person.display_name)}
    </span>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl border border-line bg-canvas/40 px-3 py-2 dark:border-line-dark dark:bg-canvas-dark/25">
      <p className="text-lg font-bold tabular-nums leading-none text-ink dark:text-ink-dark">{value}</p>
      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-ink/50 dark:text-ink-dark/55">{label}</p>
    </div>
  )
}

function ViewButton({ active, onClick, icon: Icon, label, shortLabel, animate }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'relative flex h-10 items-center gap-2 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors sm:h-8 sm:px-3',
        active ? 'text-white' : 'text-ink/60 hover:text-ink dark:text-ink-dark/60 dark:hover:text-ink-dark'
      )}
    >
      {active && (
        <motion.span
          layoutId="team-view-pill"
          aria-hidden="true"
          className="absolute inset-0 rounded-md bg-brand-500 shadow-sm"
          transition={animate ? { duration: 0.22, ease: EASE_OUT } : { duration: 0 }}
        />
      )}
      <span className="relative z-10 flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5" />
        <span className="sm:hidden">{shortLabel}</span>
        <span className="hidden sm:inline">{label}</span>
      </span>
    </button>
  )
}

function PersonPill({ person, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(person)}
      className="group flex w-full items-center gap-2 rounded-xl border border-line bg-surface2/45 px-2.5 py-2 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/60 dark:border-line-dark dark:bg-surface2-dark/35 dark:hover:border-brand-800 dark:hover:bg-brand-900/20"
    >
      <Avatar person={person} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-xs font-bold text-ink dark:text-ink-dark">{person.display_name || person.full_name}</span>
          {person.is_lead && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-300" aria-label="Responsable principal" />}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold text-ink/50 dark:text-ink-dark/55">
          <span className="truncate">{person.title || 'Sin puesto registrado'}</span>
          <span className="rounded-full bg-surface px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-ink/45 dark:bg-surface-dark dark:text-ink-dark/50">
            {person.scope === 'course' ? 'Materia' : 'Base'}
          </span>
        </span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-ink/25 transition-transform group-hover:translate-x-0.5 dark:text-ink-dark/25" />
    </button>
  )
}

function RoleCard({ role, onProfile, onAssign, canManage }) {
  return (
    <article className="rounded-2xl border border-line bg-surface p-4 shadow-sm transition-shadow hover:shadow-md dark:border-line-dark dark:bg-surface-dark">
      <div className="flex items-start gap-3">
        <RoleIcon role={role} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-bold leading-snug text-ink dark:text-ink-dark">{role.name}</h3>
            {canManage && (
              <button
                type="button"
                onClick={() => onAssign(role)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink/35 transition-colors hover:bg-brand-100 hover:text-brand-700 dark:text-ink-dark/35 dark:hover:bg-brand-900/30 dark:hover:text-brand-300"
                aria-label={`Asignar persona a ${role.name}`}
                title={`Asignar persona a ${role.name}`}
              >
                <Plus className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-ink/55 dark:text-ink-dark/60">{role.description}</p>
        </div>
      </div>
      <div className="mt-3 space-y-1.5">
        {role.people?.length ? (
          role.people.map((person) => (
            <PersonPill key={`${person.id}-${person.assignment_id}`} person={person} onOpen={onProfile} />
          ))
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2.5 dark:border-line-dark">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface2 text-ink/30 dark:bg-surface2-dark dark:text-ink-dark/30">
              <Plus className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-ink/55 dark:text-ink-dark/55">Sin responsable</p>
              <p className="text-[10px] font-semibold text-ink/45 dark:text-ink-dark/55">Puedes asignarlo cuando haga falta</p>
            </div>
          </div>
        )}
      </div>
    </article>
  )
}

function PersonCard({ person, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(person)}
      className="group rounded-2xl border border-line bg-surface p-4 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:border-line-dark dark:bg-surface-dark dark:hover:border-brand-800"
    >
      <div className="flex items-center gap-3">
        <Avatar person={person} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm font-bold leading-snug text-ink dark:text-ink-dark">{person.full_name}</p>
          <p className="mt-0.5 truncate text-[11px] font-semibold text-ink/55 dark:text-ink-dark/60">{person.title || 'Sin puesto registrado'}</p>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-brand-700 dark:text-brand-300">
            {person.role_count} rol{person.role_count === 1 ? '' : 'es'} en esta materia
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-ink/25 transition-transform group-hover:translate-x-0.5 dark:text-ink-dark/25" />
      </div>
      {person.roles?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {person.roles.slice(0, 5).map((role) => (
            <span
              key={role.role_id}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface2/50 px-2 py-0.5 text-[9px] font-bold text-ink/65 dark:border-line-dark dark:bg-surface2-dark/40 dark:text-ink-dark/75"
            >
              <RoleIcon role={{ color: role.color, icon: role.icon }} size="xs" />
              {role.role_name}
            </span>
          ))}
          {person.roles.length > 5 && <span className="text-[9px] font-bold text-ink/45 dark:text-ink-dark/55">+{person.roles.length - 5}</span>}
        </div>
      )}
    </button>
  )
}

function OrgPerson({ person, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(person)}
      className="group flex min-w-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-1.5 py-1 text-left transition-colors hover:border-brand-300 hover:bg-brand-50/60 dark:border-line-dark dark:bg-surface-dark dark:hover:border-brand-800 dark:hover:bg-brand-900/20"
    >
      <Avatar person={person} size="xs" />
      <span className="max-w-[140px] truncate text-[10px] font-bold text-ink dark:text-ink-dark">
        {person.display_name || person.full_name}
      </span>
      {person.is_lead && (
        <BadgeCheck className="h-3 w-3 shrink-0 text-brand-600 dark:text-brand-300" aria-label="Responsable principal" />
      )}
    </button>
  )
}

function OrgNode({ category, tone = 'area', onProfile, onAssign, canManage }) {
  const isRoot = tone === 'root'
  const isSupport = tone === 'support'
  const Icon = isRoot ? Crown : isSupport ? Server : teamCategoryIcon(category.name)
  return (
    <section
      className={cn(
        'relative rounded-2xl border p-3.5 shadow-sm sm:p-4',
        isRoot
          ? 'border-brand-200 bg-brand-50/50 dark:border-brand-800 dark:bg-brand-950/20'
          : isSupport
            ? 'border-dashed border-line bg-surface2/30 dark:border-line-dark dark:bg-surface2-dark/20'
            : 'border-line bg-surface dark:border-line-dark dark:bg-surface-dark'
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
              isRoot
                ? 'bg-brand-500 text-white'
                : isSupport
                  ? 'bg-surface2 text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60'
                  : 'bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink/45 dark:text-ink-dark/55">
              {isRoot ? 'Dirección' : isSupport ? 'Soporte transversal' : 'Área de trabajo'}
            </p>
            <h3 className="break-words text-sm font-bold leading-snug text-ink dark:text-ink-dark">{category.name}</h3>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[9px] font-bold text-ink/45 dark:border-line-dark dark:text-ink-dark/55">
          {category.roles.length} rol{category.roles.length === 1 ? '' : 'es'}
        </span>
      </header>
      <div className={cn('mt-3 gap-1.5', isRoot ? 'grid sm:grid-cols-3' : 'space-y-1.5')}>
        {category.roles.map((role) => (
          <div
            key={role.id}
            className="rounded-xl border border-line/80 bg-canvas/30 p-2 dark:border-line-dark/80 dark:bg-canvas-dark/20"
          >
            <div className="flex items-center gap-1.5">
              <RoleIcon role={role} size="xs" />
              <p className="min-w-0 flex-1 truncate text-[11px] font-bold text-ink/80 dark:text-ink-dark/80">{role.name}</p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => onAssign(role)}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink/35 transition-colors hover:bg-brand-100 hover:text-brand-700 dark:text-ink-dark/35 dark:hover:bg-brand-900/30 dark:hover:text-brand-300"
                  aria-label={`Asignar persona a ${role.name}`}
                  title={`Asignar persona a ${role.name}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {role.people?.length ? (
                role.people.map((person) => (
                  <OrgPerson key={`${person.id}-${person.assignment_id}`} person={person} onOpen={onProfile} />
                ))
              ) : (
                <span className="text-[10px] font-semibold text-ink/40 dark:text-ink-dark/50">Sin responsable</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

function OrgChart({ categories, onProfile, onAssign, canManage }) {
  const direction = categories.find((category) => category.key === 'direccion-y-coordinacion')
  const support = categories.find((category) => category.key === 'operacion')
  const areas = categories.filter(
    (category) => category.key !== 'direccion-y-coordinacion' && category.key !== 'operacion'
  )

  if (!direction && !support && areas.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm font-semibold text-ink/45 dark:border-line-dark dark:text-ink-dark/55">
        No hay roles que coincidan con la búsqueda.
      </p>
    )
  }

  return (
    <div className="rounded-2xl border border-line bg-surface2/20 p-3 dark:border-line-dark dark:bg-surface2-dark/10 sm:p-5">
      <div className="mb-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-300">
          Mapa de la célula
        </p>
        <p className="mt-1 text-[11px] font-semibold leading-relaxed text-ink/45 dark:text-ink-dark/55">
          Áreas de trabajo y responsables. Las líneas no representan jerarquía de mando.
        </p>
      </div>

      {direction && (
        <>
          <div className="mx-auto w-full max-w-3xl">
            <OrgNode category={direction} tone="root" onProfile={onProfile} onAssign={onAssign} canManage={canManage} />
          </div>
          {(areas.length > 0 || support) && (
            <div className="mx-auto h-6 w-px bg-line dark:bg-line-dark" aria-hidden="true" />
          )}
        </>
      )}

      {areas.length > 0 && (
        <div>
          {direction && (
            <div className="relative hidden h-8 lg:block" aria-hidden="true">
              <div className="absolute left-1/2 top-0 h-4 w-px bg-line dark:bg-line-dark" />
              <div
                className="absolute top-4 h-px bg-line dark:bg-line-dark"
                style={{ left: `${50 / areas.length}%`, right: `${50 / areas.length}%` }}
              />
              {areas.map((area, index) => (
                <div
                  key={area.key}
                  className="absolute top-4 h-4 w-px bg-line dark:bg-line-dark"
                  style={{ left: `${((index + 0.5) / areas.length) * 100}%` }}
                />
              ))}
            </div>
          )}
          <div className="grid items-start gap-3 md:grid-cols-2 lg:grid-cols-4">
            {areas.map((area) => (
              <OrgNode
                key={area.key}
                category={area}
                onProfile={onProfile}
                onAssign={onAssign}
                canManage={canManage}
              />
            ))}
          </div>
        </div>
      )}

      {support && (
        <>
          {(direction || areas.length > 0) && (
            <div className="mx-auto my-4 h-6 w-px bg-line dark:bg-line-dark" aria-hidden="true" />
          )}
          <div className="mx-auto w-full max-w-4xl">
            <OrgNode category={support} tone="support" onProfile={onProfile} onAssign={onAssign} canManage={canManage} />
          </div>
        </>
      )}
    </div>
  )
}

function ContactRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-surface2/35 px-3 py-2 dark:border-line-dark dark:bg-surface2-dark/25">
      <Icon className="h-3.5 w-3.5 shrink-0 text-ink/45 dark:text-ink-dark/50" />
      <span className="w-16 shrink-0 text-[10px] font-bold uppercase tracking-wide text-ink/45 dark:text-ink-dark/55">{label}</span>
      <span className="min-w-0 truncate text-xs font-semibold text-ink/70 dark:text-ink-dark/70">{value || 'Sin registrar'}</span>
    </div>
  )
}

function ProfileDialog({ person, canManage, accounts = [], people = [], canLinkAccounts = false, onClose, onSaved, onRemoved }) {
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(EMPTY_PERSON)
  const [saving, setSaving] = useState(false)
  useDialogBehavior(onClose)
  const linkedAccount = accounts.find((account) => Number(account.id) === Number(person.user_id))

  useEffect(() => {
    setEditing(false)
    setForm({
      full_name: person.full_name || '',
      display_name: person.display_name || '',
      title: person.title || '',
      email: person.email || '',
      phone: person.phone || '',
      location: person.location || '',
      bio: person.bio || '',
      avatar_color: person.avatar_color || '#472E67',
      links: person.links || {},
      user_id: person.user_id ? String(person.user_id) : '',
    })
  }, [person])

  const save = async () => {
    setSaving(true)
    try {
      await updateTeamPerson(person.id, {
        ...form,
        user_id: form.user_id ? Number(form.user_id) : null,
      })
      toast.success('Perfil actualizado.')
      setEditing(false)
      onSaved?.()
    } catch (error) {
      toast.error(error?.message || 'No se pudo actualizar el perfil.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`Perfil de ${person.full_name}`}>
      <button type="button" aria-label="Cerrar perfil" className="absolute inset-0 bg-ink/35 backdrop-blur-sm dark:bg-black/55" onClick={onClose} />
      <div className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-surface shadow-2xl dark:border-line-dark dark:bg-surface-dark">
        <div className="flex items-start justify-between gap-4 border-b border-line p-5 dark:border-line-dark">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar person={person} size="lg" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-700 dark:text-brand-300">Perfil de producción</p>
              <h2 className="mt-1 truncate text-xl font-bold text-ink dark:text-ink-dark">{person.full_name}</h2>
              <p className="mt-0.5 truncate text-xs font-semibold text-ink/50 dark:text-ink-dark/50">{person.title || 'Sin puesto registrado'}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-ink/40 transition-colors hover:bg-surface2 hover:text-ink dark:text-ink-dark/40 dark:hover:bg-surface2-dark dark:hover:text-ink-dark" aria-label="Cerrar">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          {editing ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="sm:col-span-2 text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">
                Nombre completo
                <input value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" />
              </label>
              <label className="text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">
                Nombre corto
                <input value={form.display_name} onChange={(event) => setForm({ ...form, display_name: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" />
              </label>
              <label className="text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">
                Puesto
                <input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" />
              </label>
              <label className="text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">
                Correo
                <input value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" />
              </label>
              <label className="text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">
                Teléfono
                <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" />
              </label>
              <label className="sm:col-span-2 text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">
                Ubicación
                <input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" />
              </label>
              <label className="sm:col-span-2 text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">
                Bio / notas
                <textarea value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} rows={3} className="mt-1 w-full rounded-xl border border-line bg-canvas/40 px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" />
              </label>
              {canLinkAccounts && (
                <label className="sm:col-span-2 text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">
                  Cuenta de Kairos
                  <select
                    value={form.user_id || ''}
                    onChange={(event) => setForm({ ...form, user_id: event.target.value })}
                    className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark"
                  >
                    <option value="">Sin cuenta vinculada</option>
                    {accounts.map((account) => {
                      const other = people.find((entry) => entry.id !== person.id && Number(entry.user_id) === Number(account.id))
                      return (
                        <option key={account.id} value={account.id} disabled={Boolean(other)}>
                          {account.username} · {account.role}{account.pending ? ' · sin contraseña' : ''}{!account.active ? ' · desactivada' : ''}{other ? ` · vinculada a ${other.full_name}` : ''}
                        </option>
                      )
                    })}
                  </select>
                  <span className="mt-1 block text-[10px] font-medium text-ink/40 dark:text-ink-dark/40">
                    Al vincular una cuenta, esa persona verá sus tareas y materias en “Mi trabajo”.
                  </span>
                </label>
              )}
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">Color</label>
                <input type="color" value={form.avatar_color} onChange={(event) => setForm({ ...form, avatar_color: event.target.value })} className="h-9 w-14 cursor-pointer rounded-lg border border-line bg-transparent p-1 dark:border-line-dark" />
              </div>
              <div className="flex items-end justify-end gap-2">
                <button type="button" onClick={() => setEditing(false)} className="h-9 rounded-xl border border-line px-3 text-xs font-bold text-ink/60 hover:bg-surface2 dark:border-line-dark dark:text-ink-dark/60 dark:hover:bg-surface2-dark">Cancelar</button>
                <button type="button" onClick={save} disabled={saving || !form.full_name.trim()} className="flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-3 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-40">
                  {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Guardar
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                <ContactRow icon={Mail} label="Correo" value={person.email} />
                <ContactRow icon={Phone} label="Teléfono" value={person.phone} />
                <ContactRow icon={MapPin} label="Ubicación" value={person.location} />
                <ContactRow
                  icon={ShieldCheck}
                  label="Cuenta"
                  value={person.user_id
                    ? linkedAccount
                      ? `${linkedAccount.username}${linkedAccount.pending ? ' · pendiente' : ''}${!linkedAccount.active ? ' · desactivada' : ''}`
                      : `Vinculada (ID ${person.user_id})`
                    : 'Sin vincular'}
                />
                <ContactRow icon={Network} label="Alcance" value={(() => {
                  const scopes = new Set((person.roles || []).map((role) => role.scope))
                  if (scopes.size === 0) return 'Sin roles en esta materia'
                  if (scopes.has('base') && scopes.has('course')) return 'Base + materia'
                  if (scopes.has('course')) return 'Esta materia'
                  return 'Equipo base'
                })()} />
              </div>
              {person.bio && <p className="rounded-xl border border-line bg-surface2/35 p-3 text-xs leading-relaxed text-ink/65 dark:border-line-dark dark:bg-surface2-dark/25 dark:text-ink-dark/65">{person.bio}</p>}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink/45 dark:text-ink-dark/55">Roles en esta materia</h3>
                  {canManage && (
                    <button type="button" onClick={() => setEditing(true)} className="flex shrink-0 items-center gap-1 text-[10px] font-bold text-brand-700 hover:underline dark:text-brand-300">
                      <Pencil className="h-3 w-3" /> Editar
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {person.roles?.length ? person.roles.map((role) => (
                    <div key={role.assignment_id || role.role_id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 dark:border-line-dark">
                      <RoleIcon role={{ color: role.color, icon: role.icon }} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-ink dark:text-ink-dark">{role.role_name}</p>
                        <p className="text-[10px] font-semibold text-ink/50 dark:text-ink-dark/55">{role.scope === 'course' ? 'Asignación de la materia' : 'Equipo base'}{role.is_lead ? ' · responsable' : ''}</p>
                      </div>
                      {canManage && role.assignment_id && (
                        <button
                          type="button"
                          onClick={() => {
                            if (role.scope !== 'course' && !window.confirm('Este rol pertenece al equipo base y se quitará en todas las materias. ¿Continuar?')) return
                            onRemoved?.(role.assignment_id)
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-ink/30 hover:bg-red-50 hover:text-red-600 dark:text-ink-dark/30 dark:hover:bg-red-900/20 dark:hover:text-red-300"
                          aria-label={role.scope === 'course' ? 'Quitar rol de la materia' : 'Quitar rol del equipo base'}
                          title={role.scope === 'course' ? 'Quitar de esta materia' : 'Quitar del equipo base'}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )) : <p className="rounded-xl border border-dashed border-line px-3 py-3 text-xs font-semibold text-ink/45 dark:border-line-dark dark:text-ink-dark/55">Sin roles asignados en esta materia.</p>}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function AssignmentDialog({ role, people, onClose, onAssigned }) {
  const available = people || []
  const [personId, setPersonId] = useState(() => {
    const free = available.find((person) => !person.roles?.some((item) => item.role_id === role.id))
    return String(free?.id || available[0]?.id || '')
  })
  const [isLead, setIsLead] = useState(false)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  useDialogBehavior(onClose)

  const submit = async () => {
    if (!personId) return
    setSaving(true)
    try {
      await onAssigned({
        person_id: Number(personId),
        role_id: role.id,
        is_lead: isLead,
        notes,
      })
    } catch (error) {
      toast.error(error?.message || 'No se pudo asignar el rol.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`Asignar ${role.name}`}>
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-ink/35 backdrop-blur-sm dark:bg-black/55" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-line bg-surface p-5 shadow-2xl dark:border-line-dark dark:bg-surface-dark">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <RoleIcon role={role} />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-brand-700 dark:text-brand-300">Asignar rol</p>
              <h3 className="mt-0.5 text-base font-bold text-ink dark:text-ink-dark">{role.name}</h3>
            </div>
          </div>
          <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-xl text-ink/40 hover:bg-surface2 dark:text-ink-dark/40 dark:hover:bg-surface2-dark" aria-label="Cerrar"><X className="h-4 w-4" /></button>
        </div>
        <label className="mt-4 block text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">
          Persona
          <select value={personId} onChange={(event) => setPersonId(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark">
            {available.map((person) => (
              <option key={person.id} value={person.id}>{person.full_name}{person.roles?.some((item) => item.role_id === role.id) ? ' (ya asignado)' : ''}</option>
            ))}
          </select>
        </label>
        <label className="mt-3 flex items-center gap-2 text-xs font-semibold text-ink/60 dark:text-ink-dark/60">
          <input type="checkbox" checked={isLead} onChange={(event) => setIsLead(event.target.checked)} className="h-4 w-4 rounded border-line text-brand-600" />
          Responsable principal del rol
        </label>
        <label className="mt-3 block text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">
          Nota (opcional)
          <input value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" placeholder="Ej. coordina la entrega" />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9 rounded-xl border border-line px-3 text-xs font-bold text-ink/60 hover:bg-surface2 dark:border-line-dark dark:text-ink-dark/60 dark:hover:bg-surface2-dark">Cancelar</button>
          <button type="button" onClick={submit} disabled={saving || !personId} className="flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-3 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-40">
            {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Asignar
          </button>
        </div>
      </div>
    </div>
  )
}

function NewPersonDialog({ onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY_PERSON)
  const [saving, setSaving] = useState(false)
  useDialogBehavior(onClose)
  const save = async () => {
    setSaving(true)
    try {
      await createTeamPerson(form)
      toast.success('Perfil creado.')
      onCreated?.()
    } catch (error) {
      toast.error(error?.message || 'No se pudo crear el perfil.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Nuevo perfil">
      <button type="button" aria-label="Cerrar" className="absolute inset-0 bg-ink/35 backdrop-blur-sm dark:bg-black/55" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-3xl border border-line bg-surface p-5 shadow-2xl dark:border-line-dark dark:bg-surface-dark">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-brand-700 dark:text-brand-300">Directorio</p>
            <h3 className="mt-1 text-lg font-bold text-ink dark:text-ink-dark">Nuevo perfil</h3>
          </div>
          <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-xl text-ink/40 hover:bg-surface2 dark:text-ink-dark/40 dark:hover:bg-surface2-dark" aria-label="Cerrar"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2 text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">Nombre completo<input value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" /></label>
          <label className="text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">Nombre corto<input value={form.display_name} onChange={(event) => setForm({ ...form, display_name: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" /></label>
          <label className="text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">Puesto<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" /></label>
          <label className="text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">Correo<input value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" /></label>
          <label className="text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">Ubicación<input value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} className="mt-1 h-10 w-full rounded-xl border border-line bg-canvas/40 px-3 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" /></label>
          <label className="sm:col-span-2 text-[11px] font-bold text-ink/50 dark:text-ink-dark/50">Bio / notas<textarea value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} rows={2} className="mt-1 w-full rounded-xl border border-line bg-canvas/40 px-3 py-2 text-sm font-semibold text-ink outline-none focus:border-brand-400 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark" /></label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9 rounded-xl border border-line px-3 text-xs font-bold text-ink/60 hover:bg-surface2 dark:border-line-dark dark:text-ink-dark/60 dark:hover:bg-surface2-dark">Cancelar</button>
          <button type="button" onClick={save} disabled={saving || !form.full_name.trim()} className="flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-3 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-40">{saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />} Crear perfil</button>
        </div>
      </div>
    </div>
  )
}

export default function CourseTeamView() {
  const { courseId } = useParams()
  const { displayName } = useCourse()
  const { can } = useAuth()
  const canManage = can('team.manage')
  const canLinkAccounts = can('user.manage')
  const reduced = useReducedMotion()
  const animOff = useAnimDisabled()
  const animate = !reduced && !animOff
  const [searchParams, setSearchParams] = useSearchParams()
  const view = PARAM_TO_VIEW[searchParams.get('vista')] || 'tree'
  const contentEntered = useRef(false)
  const [data, setData] = useState(null)
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [query, setQuery] = useState('')
  const [selectedPerson, setSelectedPerson] = useState(null)
  const [assignRole, setAssignRole] = useState(null)
  const [newPersonOpen, setNewPersonOpen] = useState(false)

  const changeView = useCallback((next) => {
    const params = new URLSearchParams(searchParams)
    params.set('vista', VIEW_TO_PARAM[next] || 'arbol')
    setSearchParams(params, { replace: true })
  }, [searchParams, setSearchParams])

  const load = useCallback(({ quiet = false } = {}) => {
    if (!quiet) setLoading(true)
    setError(null)
    Promise.all([
      getCourseTeam(Number(courseId)),
      canLinkAccounts ? listUsers().catch(() => []) : Promise.resolve([]),
    ])
      .then(([result, accountList]) => {
        setData(result)
        setAccounts(accountList || [])
        setSelectedPerson((current) => (current ? result.people.find((person) => person.id === current.id) || null : null))
      })
      .catch((err) => {
        const message = err?.message || 'No se pudo cargar el equipo.'
        setError(message)
        if (quiet) toast.error(message)
      })
      .finally(() => {
        if (!quiet) setLoading(false)
      })
  }, [canLinkAccounts, courseId])

  useEffect(() => {
    setData(null)
    setSelectedPerson(null)
    load()
  }, [load])

  const selectPerson = useCallback((person) => {
    const full = data?.people?.find((entry) => entry.id === person.id)
    setSelectedPerson(full || person)
  }, [data])

  const handleSaved = useCallback(() => {
    load({ quiet: true })
    window.dispatchEvent(new CustomEvent('uax-team-changed', { detail: { courseId: Number(courseId) } }))
  }, [courseId, load])

  const handleAssign = useCallback(async (payload) => {
    await assignTeamRole(Number(courseId), payload)
    toast.success('Rol asignado.')
    setAssignRole(null)
    handleSaved()
  }, [courseId, handleSaved])

  const handleRemove = useCallback(async (assignmentId) => {
    try {
      await removeTeamAssignment(assignmentId)
      toast.success('Rol retirado.')
      setSelectedPerson(null)
      handleSaved()
    } catch (error) {
      toast.error(error?.message || 'No se pudo retirar el rol.')
    }
  }, [handleSaved])

  const filteredPeople = useMemo(() => {
    if (!data) return []
    const needle = query.trim().toLocaleLowerCase('es')
    if (!needle) return data.people
    return data.people.filter((person) => {
      const haystack = [person.full_name, person.display_name, person.title, ...(person.roles || []).map((role) => role.role_name)].join(' ').toLocaleLowerCase('es')
      return haystack.includes(needle)
    })
  }, [data, query])

  const filteredCategories = useMemo(() => {
    if (!data) return []
    const needle = query.trim().toLocaleLowerCase('es')
    if (!needle) return data.categories
    return data.categories
      .map((category) => ({
        ...category,
        roles: category.roles.filter((role) => {
          const haystack = [role.name, role.description, ...(role.people || []).map((person) => person.full_name)].join(' ').toLocaleLowerCase('es')
          return haystack.includes(needle)
        }),
      }))
      .filter((category) => category.roles.length > 0)
  }, [data, query])

  if (loading) {
    return (
      <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 text-center">
        <LoaderCircle className="h-7 w-7 animate-spin text-brand-500 motion-reduce:animate-none" />
        <p className="text-sm font-semibold text-ink/55 dark:text-ink-dark/55">Cargando el equipo de producción…</p>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700 dark:border-red/30 dark:bg-red/10 dark:text-red">
        <p className="font-bold">No se pudo cargar el equipo.</p>
        <p className="mt-1 text-sm">{error}</p>
        <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => load()}>
          Reintentar
        </Button>
      </div>
    )
  }

  if (!data) return null

  const summary = data.summary
  return (
    <div className="team-page space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="team-enter text-[11px] font-bold uppercase tracking-[0.16em] text-brand-700 dark:text-brand-300" style={{ animationDelay: '0ms', animationDuration: '280ms' }}>
            Célula de producción
          </p>
          <h1 className="team-enter mt-1 text-2xl font-bold tracking-tight text-ink dark:text-ink-dark" style={{ animationDelay: '50ms', animationDuration: '340ms' }}>
            Equipo de la materia
          </h1>
          <p className="team-enter mt-1 text-sm text-ink/55 dark:text-ink-dark/55" style={{ animationDelay: '100ms', animationDuration: '300ms' }}>
            {displayName || data.course_name} · Personas, roles y responsabilidades
          </p>
        </div>
        {canManage && (
          <div className="team-enter" style={{ animationDelay: '120ms', animationDuration: '280ms' }}>
            <Button type="button" variant="outline" size="sm" onClick={() => setNewPersonOpen(true)}>
              <UserPlus className="h-4 w-4" />
              Nuevo perfil
            </Button>
          </div>
        )}
      </header>

      <section className="grid gap-2 sm:grid-cols-3" aria-label="Resumen del equipo">
        {[
          ['Personas', summary.people_count],
          ['Roles con responsable', summary.roles_filled],
          ['Áreas de trabajo', data.categories.length],
        ].map(([label, value], index) => (
          <div key={label} className="team-enter" style={{ animationDelay: `${160 + index * 40}ms`, animationDuration: '280ms' }}>
            <Stat label={label} value={value} />
          </div>
        ))}
      </section>

      <section className="team-enter flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface p-2 shadow-sm dark:border-line-dark dark:bg-surface-dark" style={{ animationDelay: '260ms', animationDuration: '280ms' }}>
        <div className="flex rounded-lg border border-line bg-surface p-0.5 dark:border-line-dark dark:bg-surface-dark">
          <ViewButton active={view === 'tree'} onClick={() => changeView('tree')} icon={Network} label="Árbol de roles" shortLabel="Árbol" animate={animate} />
          <ViewButton active={view === 'org'} onClick={() => changeView('org')} icon={GitBranch} label="Organigrama" shortLabel="Mapa" animate={animate} />
          <ViewButton active={view === 'directory'} onClick={() => changeView('directory')} icon={Users} label="Directorio" shortLabel="Directorio" animate={animate} />
        </div>
        <div className="relative min-w-[190px] max-w-xs flex-1 sm:flex-none">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink/40 dark:text-ink-dark/40" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar rol o persona"
            className="h-10 pl-8 text-xs sm:h-9"
            aria-label="Buscar rol o persona"
          />
        </div>
      </section>

      <div
        key={view}
        className="team-enter"
        style={{
          animationDelay: contentEntered.current ? '0ms' : '300ms',
          animationDuration: '220ms',
        }}
        onAnimationEnd={() => { contentEntered.current = true }}
      >
      {view === 'tree' ? (
        <div className="space-y-5">
          {filteredCategories.map((category) => (
            <section key={category.key}>
              <div className="mb-2 flex items-center justify-between gap-3 px-1">
                <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-ink/50 dark:text-ink-dark/55">{category.name}</h2>
                <span className="text-[10px] font-semibold text-ink/45 dark:text-ink-dark/55">{category.roles.length} roles</span>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                {category.roles.map((role) => (
                  <RoleCard key={role.id} role={role} onProfile={selectPerson} onAssign={setAssignRole} canManage={canManage} />
                ))}
              </div>
            </section>
          ))}
          {filteredCategories.length === 0 && <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm font-semibold text-ink/45 dark:border-line-dark dark:text-ink-dark/55">No hay roles que coincidan con la búsqueda.</p>}
        </div>
      ) : view === 'org' ? (
        <OrgChart
          categories={filteredCategories}
          onProfile={selectPerson}
          onAssign={setAssignRole}
          canManage={canManage}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredPeople.map((person) => <PersonCard key={person.id} person={person} onOpen={selectPerson} />)}
          {filteredPeople.length === 0 && <p className="rounded-2xl border border-dashed border-line p-8 text-center text-sm font-semibold text-ink/45 dark:border-line-dark dark:text-ink-dark/55 sm:col-span-2 xl:col-span-3">No hay personas que coincidan con la búsqueda.</p>}
        </div>
      )}
      </div>

      <div className="team-enter flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface2/35 px-4 py-3 text-[11px] font-semibold text-ink/50 dark:border-line-dark dark:bg-surface2-dark/25 dark:text-ink-dark/55" style={{ animationDelay: '400ms', animationDuration: '280ms' }}>
        <BadgeCheck className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" />
        El equipo base se comparte entre materias y cada materia puede sumar o ajustar responsables. Los administradores pueden vincular cuentas de Kairos desde el perfil.
      </div>

      {selectedPerson && <ProfileDialog person={selectedPerson} canManage={canManage} accounts={accounts} people={data.people} canLinkAccounts={canLinkAccounts} onClose={() => setSelectedPerson(null)} onSaved={handleSaved} onRemoved={handleRemove} />}
      {assignRole && <AssignmentDialog role={assignRole} people={data.people} onClose={() => setAssignRole(null)} onAssigned={handleAssign} />}
      {newPersonOpen && <NewPersonDialog onClose={() => setNewPersonOpen(false)} onCreated={() => { setNewPersonOpen(false); handleSaved() }} />}
    </div>
  )
}
