import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils'

export default function ProgramSheet({ open, onOpenChange, title, description, children, footer, widthClass = 'sm:max-w-md' }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="uax-dialog-overlay fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] dark:bg-black/60" />
        <DialogPrimitive.Content
          className={cn(
            'uax-panel-in fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col border-l border-line bg-surface shadow-2xl outline-none dark:border-line-dark dark:bg-surface-dark',
            widthClass
          )}
        >
          <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 dark:border-line-dark">
            <div className="min-w-0">
              <DialogPrimitive.Title className="font-display text-[19px] font-bold leading-snug tracking-tight text-ink dark:text-ink-dark">
                {title}
              </DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-0.5 text-xs font-semibold text-ink/65 dark:text-ink-dark/80">
                  {description}
                </DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">{typeof title === 'string' ? title : 'Panel'}</DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label="Cerrar panel"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink/65 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/80 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </header>
          <div className="uax-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && (
            <footer className="border-t border-line bg-surface px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] dark:border-line-dark dark:bg-surface-dark">
              {footer}
            </footer>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
