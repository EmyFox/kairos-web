import { Hammer } from 'lucide-react'
import { cn } from '../lib/utils'

/**
 * Marca de trabajo compartida por la ficha del catálogo y la portada de la
 * materia. Activa: ámbar con martillo animado; inactiva: acción o estado
 * "pendiente" según el contexto.
 */
export default function WorkingBadge({ active = false, label, onClick, busy = false, className }) {
  const text = label || (active ? 'Trabajando' : 'Pendiente')
  const interactive = typeof onClick === 'function'
  const content = (
    <>
      <Hammer className={cn('h-3 w-3 shrink-0', active && 'working-hammer')} aria-hidden="true" />
      <span className="uppercase tracking-wide">{text}</span>
      {active && <span className="working-shine" aria-hidden="true" />}
    </>
  )
  const classes = cn(
    'working-marker relative inline-flex h-7 items-center gap-1.5 overflow-hidden rounded-full border px-2 text-[10px] font-extrabold shadow-sm transition-[transform,background-color,border-color,box-shadow,opacity] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-70',
    active
      ? 'border-amber-300 bg-amber-300/95 text-amber-950 dark:border-yellow/50 dark:bg-yellow dark:text-[#3b3115]'
      : 'border-line bg-surface/90 text-ink/60 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800 dark:border-line-dark dark:bg-surface-dark/90 dark:text-ink-dark/60 dark:hover:border-yellow/40 dark:hover:bg-yellow/10 dark:hover:text-yellow',
    className
  )
  const ariaLabel = active ? 'Materia trabajando. Cambiar a pendiente' : 'Materia pendiente. Marcar como trabajando'

  if (interactive) {
    return (
      <button type="button" onClick={onClick} disabled={busy} aria-pressed={active} aria-label={ariaLabel} title={ariaLabel} data-active={active} className={classes}>
        {content}
      </button>
    )
  }

  return (
    <span aria-label={ariaLabel} title={ariaLabel} data-active={active} className={classes}>
      {content}
    </span>
  )
}
