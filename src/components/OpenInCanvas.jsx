import { ArrowUpRight } from 'lucide-react'
import { CanvasMark } from './ServiceMarks'
import { cn } from '../lib/utils'

/** Acción contextual para abrir el recurso actual directamente en Canvas. */
export default function OpenInCanvas({ href, className, label = 'Abrir en Canvas' }) {
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${label} en una pestaña nueva`}
      className={cn(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-canvas-red/25 bg-canvas-red/[0.06] px-2.5 text-[11px] font-bold text-canvas-red-ink transition-colors hover:border-canvas-red/40 hover:bg-canvas-red/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-red/35 dark:border-canvas-rose/25 dark:bg-canvas-rose/10 dark:text-canvas-rose dark:hover:border-canvas-rose/45 dark:hover:bg-canvas-rose/15',
        className
      )}
    >
      <CanvasMark className="h-3.5 w-3.5" />
      {label}
      <ArrowUpRight className="h-3 w-3 opacity-55" aria-hidden="true" />
    </a>
  )
}
