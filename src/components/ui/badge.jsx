import { cn } from '../../lib/utils'

const variants = {
  default: 'bg-brand-100 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300',
  accent: 'bg-violet-100 text-violet-700 dark:bg-mauve/20 dark:text-mauve',
  outline: 'border border-line text-ink/70 dark:border-line-dark dark:text-ink-dark/70',
  success: 'bg-emerald-100 text-emerald-700 dark:bg-green/15 dark:text-green',
  warning: 'bg-amber-100 text-amber-700 dark:bg-yellow/15 dark:text-yellow',
  danger: 'bg-red-100 text-red-700 dark:bg-red/15 dark:text-red',
  surface: 'bg-surface2 text-ink/70 dark:bg-surface2-dark dark:text-ink-dark/70',
}

export default function Badge({ className, variant = 'default', ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold',
        variants[variant],
        className
      )}
      {...props}
    />
  )
}