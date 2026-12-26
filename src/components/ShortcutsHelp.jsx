import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { HelpCircle, X } from 'lucide-react'
import { EASE_OUT } from '../lib/motion'

const SHORTCUTS = [
  ['Ctrl/⌘ K', 'Búsqueda rápida'],
  ['Ctrl/⌘ \\', 'Mostrar u ocultar navegación'],
  ['Ctrl/⌘ Shift P', 'Abrir Seguimiento'],
  ['Ctrl/⌘ Shift N', 'Crear pendiente'],
  ['← / →', 'Recurso anterior o siguiente'],
  ['Esc', 'Cerrar o cancelar'],
]

export default function ShortcutsHelp() {
  const [open, setOpen] = useState(false)
  const reduced = useReducedMotion()
  return (
    <div className="fixed bottom-24 left-3 z-30 sm:bottom-5 sm:left-5">
      <AnimatePresence>
        {open && (
          <motion.section initial={reduced ? undefined : { opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduced ? undefined : { opacity: 0, y: 6, scale: 0.98 }} transition={{ duration: reduced ? 0 : 0.2, ease: EASE_OUT }} className="mb-2 w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-line bg-surface/95 p-4 shadow-popover backdrop-blur-xl dark:border-line-dark dark:bg-surface-dark/95">
            <div className="flex items-center justify-between"><h2 className="text-sm font-bold text-ink dark:text-ink-dark">Atajos de teclado</h2><button type="button" onClick={() => setOpen(false)} className="rounded-lg p-1.5 text-ink/45 hover:bg-surface2 dark:text-ink-dark/45 dark:hover:bg-surface2-dark" aria-label="Cerrar atajos"><X className="h-4 w-4" /></button></div>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-xs">{SHORTCUTS.map(([key, label]) => <div key={key} className="contents"><dt><kbd className="rounded-md border border-line bg-surface2 px-1.5 py-0.5 font-bold text-ink/65 dark:border-line-dark dark:bg-surface2-dark dark:text-ink-dark/65">{key}</kbd></dt><dd className="text-ink/58 dark:text-ink-dark/58">{label}</dd></div>)}</dl>
          </motion.section>
        )}
      </AnimatePresence>
      <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface/92 text-ink/50 shadow-lg backdrop-blur hover:border-brand-300 hover:text-brand-700 dark:border-line-dark dark:bg-surface-dark/92 dark:text-ink-dark/50 dark:hover:text-brand-300" aria-label="Mostrar atajos de teclado" title="Atajos de teclado"><HelpCircle className="h-5 w-5" /></button>
    </div>
  )
}

