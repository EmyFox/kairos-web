import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, ClipboardPlus, ListChecks, MessageSquare, Plus, X } from 'lucide-react'
import { statusMeta } from '../lib/statusMeta'
import { EASE_OUT } from '../lib/motion'

const INITIAL_STATUSES = ['faltante', 'pendiente', 'en_trabajo']

export default function FloatingActions({ pendingCount, trackingOpen = false, mode, presetStatus, onToggleMode, onPickStatus, onOpenDrawer }) {
  const reduced = useReducedMotion()
  const lastScroll = useRef(typeof window !== 'undefined' ? window.scrollY : 0)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [dimmed, setDimmed] = useState(false)
  const [hovering, setHovering] = useState(false)
  const restoreTimer = useRef(null)

  useEffect(() => {
    const onScroll = () => {
      const current = window.scrollY
      const last = lastScroll.current
      if (mobileOpen || mode) {
        setDimmed(false)
      } else if (current < 80) {
        setDimmed(false)
      } else if (current > last + 2) {
        // Bajando: no desaparecer — solo encoger + transparentar.
        // Se restaura al pasar el cursor o 1s después de dejar de bajar.
        setDimmed(true)
        if (restoreTimer.current) window.clearTimeout(restoreTimer.current)
        restoreTimer.current = window.setTimeout(() => setDimmed(false), 1000)
      } else if (current < last - 2) {
        // Subiendo: restaurar de inmediato.
        if (restoreTimer.current) window.clearTimeout(restoreTimer.current)
        setDimmed(false)
      }
      lastScroll.current = current
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (restoreTimer.current) window.clearTimeout(restoreTimer.current)
    }
  }, [mobileOpen, mode])

  const soft = dimmed && !hovering && !mobileOpen && !mode

  return (
    <div
      data-fab
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onFocusCapture={() => setHovering(true)}
      onBlurCapture={() => setHovering(false)}
      className={`uax-rise-in fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-3xl transition-all duration-300 ${soft ? 'scale-[0.96] opacity-50' : 'scale-100 opacity-100'}`}
    >
      {mode && (
        <div className="mb-2 rounded-2xl border border-line bg-surface p-3 shadow-popover dark:border-line-dark dark:bg-surface-dark">
          <div className="flex items-start gap-3">
            <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white ${mode === 'anotar' ? 'bg-brand-500' : 'bg-blue-500'}`}>
              {mode === 'anotar' ? <ClipboardPlus className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink dark:text-ink-dark">
                {mode === 'anotar' ? 'Crear pendiente en un bloque' : 'Comentar un bloque'}
              </p>
              <p className="text-xs text-ink/55 dark:text-ink-dark/55">Ahora selecciona directamente el texto, imagen o sección que quieres revisar.</p>
            </div>
            <button type="button" onClick={() => onToggleMode(mode)} aria-label="Cancelar modo de anotación" className="rounded-lg p-1.5 text-ink/45 hover:bg-surface2 hover:text-ink dark:text-ink-dark/45 dark:hover:bg-surface2-dark dark:hover:text-ink-dark">
              <X className="h-4 w-4" />
            </button>
          </div>
          {mode === 'anotar' && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3 dark:border-line-dark">
              <span className="mr-1 self-center text-xs font-semibold text-ink/45 dark:text-ink-dark/45">Estado inicial:</span>
              {INITIAL_STATUSES.map((status) => {
                const meta = statusMeta(status)
                const StatusIcon = meta.icon
                return (
                  <button key={status} type="button" onClick={() => onPickStatus(status)} className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${presetStatus === status ? meta.activeClass : 'border border-line bg-surface text-ink/60 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60'}`}>
                    <StatusIcon className="h-3.5 w-3.5" />{presetStatus === status && <Check className="h-3 w-3" />}{meta.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      <nav aria-label="Herramientas de revisión" className="hidden grid-cols-3 gap-1.5 rounded-2xl border border-line bg-surface/95 p-1.5 shadow-fab backdrop-blur-md dark:border-line-dark dark:bg-surface-dark/95 sm:grid">
        <button
          type="button"
          onClick={() => onToggleMode('anotar')}
          aria-pressed={mode === 'anotar'}
          className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-xs font-bold transition sm:text-sm ${mode === 'anotar' ? 'bg-brand-500 text-white shadow-sm' : 'text-ink/70 hover:bg-brand-50 hover:text-brand-700 dark:text-ink-dark/70 dark:hover:bg-brand-900/20 dark:hover:text-brand-300'}`}
        >
          <ClipboardPlus className="h-4 w-4 shrink-0" /><span>Pendiente</span>
        </button>
        <button
          type="button"
          onClick={() => onToggleMode('comentar')}
          aria-pressed={mode === 'comentar'}
          className={`flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-xs font-bold transition sm:text-sm ${mode === 'comentar' ? 'bg-blue-500 text-white shadow-sm' : 'text-ink/70 hover:bg-blue-50 hover:text-blue-700 dark:text-ink-dark/70 dark:hover:bg-blue-950/25 dark:hover:text-blue-300'}`}
        >
          <MessageSquare className="h-4 w-4 shrink-0" /><span>Comentario</span>
        </button>

          <button type="button" onClick={onOpenDrawer} aria-pressed={trackingOpen} className={`relative flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 text-xs font-bold transition sm:text-sm ${trackingOpen ? 'bg-violet-600 text-white shadow-sm' : 'text-ink/70 hover:bg-surface2 hover:text-ink dark:text-ink-dark/70 dark:hover:bg-surface2-dark dark:hover:text-ink-dark'}`}>
          <ListChecks className="h-4 w-4 shrink-0" /><span>Seguimiento</span>
          {pendingCount > 0 && <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{pendingCount > 99 ? '99+' : pendingCount}</span>}
        </button>
      </nav>
      <div className="flex flex-col items-end sm:hidden">
        <AnimatePresence>
          {mobileOpen && !mode && (
            <motion.nav aria-label="Herramientas de revisión" initial={reduced ? undefined : { opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduced ? undefined : { opacity: 0, y: 6, scale: 0.98 }} transition={{ duration: reduced ? 0 : 0.2, ease: EASE_OUT }} className="mb-2 grid w-full grid-cols-3 gap-1.5 rounded-2xl border border-line bg-surface/97 p-2 shadow-popover backdrop-blur-xl dark:border-line-dark dark:bg-surface-dark/97">
              <button type="button" onClick={() => { setMobileOpen(false); onToggleMode('anotar') }} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl bg-brand-50 px-2 text-xs font-bold text-brand-700 dark:bg-brand-500/12 dark:text-brand-300"><ClipboardPlus className="h-5 w-5" />Pendiente</button>
              <button type="button" onClick={() => { setMobileOpen(false); onToggleMode('comentar') }} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl bg-blue-50 px-2 text-xs font-bold text-blue-700 dark:bg-blue-500/12 dark:text-blue-300"><MessageSquare className="h-5 w-5" />Comentario</button>
              <button type="button" onClick={() => { setMobileOpen(false); onOpenDrawer() }} className="relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl bg-violet-50 px-2 text-xs font-bold text-violet-700 dark:bg-violet-500/12 dark:text-violet-300"><ListChecks className="h-5 w-5" />Seguimiento{pendingCount > 0 && <span className="absolute right-1.5 top-1.5 rounded-full bg-red-500 px-1.5 py-0.5 text-[9px] text-white">{pendingCount > 99 ? '99+' : pendingCount}</span>}</button>
            </motion.nav>
          )}
        </AnimatePresence>
        {!mode && <button type="button" onClick={() => setMobileOpen((value) => !value)} aria-expanded={mobileOpen} className={`flex h-14 w-14 items-center justify-center rounded-full text-white shadow-fab transition-colors ${mobileOpen ? 'bg-ink dark:bg-ink-dark dark:text-ink' : 'bg-brand-500'}`} aria-label={mobileOpen ? 'Cerrar herramientas' : 'Abrir herramientas de revisión'}>{mobileOpen ? <X className="h-6 w-6" /> : <Plus className="h-6 w-6" />}</button>}
      </div>
    </div>
  )
}
