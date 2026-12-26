import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils'

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogClose = DialogPrimitive.Close

function DialogContent({ className, children, ...props }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="uax-dialog-overlay fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
      <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4 sm:p-6">
        <DialogPrimitive.Content
          className={cn(
            'uax-dialog-content pointer-events-auto relative my-auto w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-2xl dark:border-line-dark dark:bg-surface-dark',
            className
          )}
          {...props}
        >
          {children}
          <DialogPrimitive.Close aria-label="Cerrar ventana" title="Cerrar" className="absolute right-4 top-4 rounded-md p-1 text-ink/50 transition-colors hover:bg-surface2 hover:text-ink dark:text-ink-dark/50 dark:hover:bg-surface2-dark dark:hover:text-ink-dark">
            <X className="h-4 w-4" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </div>
    </DialogPrimitive.Portal>
  )
}

function DialogHeader({ className, ...props }) {
  return <div className={cn('flex flex-col space-y-1.5 text-left', className)} {...props} />
}

function DialogTitle({ className, ...props }) {
  return (
    <DialogPrimitive.Title
      className={cn('text-lg font-bold text-ink dark:text-ink-dark', className)}
      {...props}
    />
  )
}

function DialogDescription({ className, ...props }) {
  return <DialogPrimitive.Description className={cn('text-sm text-ink/60 dark:text-ink-dark/60', className)} {...props} />
}

function DialogFooter({ className, ...props }) {
  return <div className={cn('mt-5 flex justify-end gap-2', className)} {...props} />
}

export { Dialog, DialogTrigger, DialogClose, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter }
