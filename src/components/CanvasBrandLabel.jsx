import canvasMark from '../assets/canvas-mark.svg'
import { cn } from '../lib/utils'

/** Etiqueta de marca para el contenido y los recursos de Canvas. */
export default function CanvasBrandLabel({ className }) {
  return (
    <span className={cn(
      'inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-3 text-xs font-bold leading-none text-ink shadow-sm dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark',
      className
    )}>
      <img src={canvasMark} alt="" aria-hidden="true" className="h-4 w-4 shrink-0" width="16" height="16" />
      <span>Canvas <span className="font-semibold text-ink/60 dark:text-ink-dark/75">by Instructure</span></span>
    </span>
  )
}
