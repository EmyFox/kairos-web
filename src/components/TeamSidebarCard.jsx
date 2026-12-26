import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { ChevronRight, Network } from 'lucide-react'
import { getTeamSummary } from '../api'
import { useAuth } from '../auth'
import { cn } from '../lib/utils'

export default function TeamSidebarCard({ courseId, collapsed = false, summary: providedSummary }) {
  const { can } = useAuth()
  const canManage = can('team.manage')
  const [ownSummary, setOwnSummary] = useState(null)
  const summary = providedSummary !== undefined ? providedSummary : ownSummary

  useEffect(() => {
    if (providedSummary !== undefined) return undefined
    let cancelled = false
    setOwnSummary(null)
    const load = () => {
      getTeamSummary(Number(courseId))
        .then((result) => {
          if (!cancelled) setOwnSummary(result)
        })
        .catch(() => {
          if (!cancelled) setOwnSummary(null)
        })
    }
    load()
    const onChange = (event) => {
      if (event.detail?.courseId && Number(event.detail.courseId) !== Number(courseId)) return
      load()
    }
    window.addEventListener('uax-team-changed', onChange)
    return () => {
      cancelled = true
      window.removeEventListener('uax-team-changed', onChange)
    }
  }, [courseId, providedSummary])

  const people = summary?.people_count || 0
  const roles = summary?.roles_filled || 0

  if (collapsed) {
    return (
      <NavLink
        to={`/course/${courseId}/equipo`}
        title={`Equipo: ${people} persona${people === 1 ? '' : 's'} · ${roles} rol${roles === 1 ? '' : 'es'} con responsable`}
        aria-label={`Equipo de producción: ${people} persona${people === 1 ? '' : 's'}, ${roles} rol${roles === 1 ? '' : 'es'} con responsable`}
        className={({ isActive }) =>
          cn(
            'mt-1 flex h-9 w-full items-center justify-center rounded-xl transition-colors',
            isActive
              ? 'bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300'
              : 'text-ink/55 hover:bg-surface2 hover:text-ink dark:text-ink-dark/55 dark:hover:bg-surface2-dark dark:hover:text-ink-dark'
          )
        }
      >
        <Network className="h-4 w-4" />
      </NavLink>
    )
  }

  return (
    <NavLink
      to={`/course/${courseId}/equipo`}
      aria-label={people ? `Equipo de producción: ${people} personas, ${roles} roles con responsable` : 'Equipo de producción sin personas asignadas'}
      className={({ isActive }) =>
        cn(
          'mt-2.5 block shrink-0 overflow-hidden rounded-2xl border bg-surface shadow-sm transition-colors dark:bg-surface-dark',
          isActive
            ? 'border-brand-300 ring-1 ring-brand-300/40 dark:border-brand-800 dark:ring-brand-800/40'
            : 'border-line hover:border-brand-200 dark:border-line-dark dark:hover:border-brand-900'
        )
      }
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
          <Network className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-brand-700 dark:text-brand-300">Equipo</p>
          <p className="truncate text-xs font-bold text-ink dark:text-ink-dark">
            {people ? `${people} persona${people === 1 ? '' : 's'} · ${roles} rol${roles === 1 ? '' : 'es'} cubierto${roles === 1 ? '' : 's'}` : 'Equipo de producción'}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-ink/30 dark:text-ink-dark/30" />
      </div>
      {people === 0 && (
        <p className="px-3 pb-2.5 text-[10px] leading-snug text-ink/50 dark:text-ink-dark/55">
          {canManage ? 'Asigna el primer rol del equipo.' : 'Aún no hay equipo definido.'}
        </p>
      )}
    </NavLink>
  )
}
