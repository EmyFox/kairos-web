import { forwardRef } from 'react'
import { cn } from '../../lib/utils'

const Textarea = forwardRef(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink shadow-sm outline-none transition-colors placeholder:text-ink/40 focus:border-brand-400 focus:ring-2 focus:ring-brand-400/30 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark dark:placeholder:text-ink-dark/40',
        className
      )}
      {...props}
    />
  )
})
Textarea.displayName = 'Textarea'

export default Textarea
export { Textarea }