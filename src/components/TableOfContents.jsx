import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, ListTree, Minus } from 'lucide-react'
import { EASE_OUT } from '../lib/motion'
import { expandCollapsiblesTo, flashHighlight, nextFrames } from '../lib/reveal'
import { useTocChrome } from '../tocChrome'
import CourseRailSummary from './CourseRailSummary'

export default function TableOfContents({ rootRef, contentKey, compact = false }) {
  const reduced = useReducedMotion()
  const tocChrome = useTocChrome()
  const rail = tocChrome?.rail || null
  const [headings, setHeadings] = useState([])
  const [activeId, setActiveId] = useState('')
  const [open, setOpen] = useState(false)
  const [localMinimized, setLocalMinimized] = useState(true)
  const minimized = tocChrome ? tocChrome.minimized : localMinimized
  const setMinimized = tocChrome ? tocChrome.setMinimized : setLocalMinimized
  const manualLockRef = useRef(0)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const nodes = [...root.querySelectorAll('h1,h2,h3,h4')].filter((node) => (node.textContent || '').trim())
    const next = nodes.map((node, index) => {
      const id = `toc-${index}`
      node.dataset.tocId = id
      node.style.scrollMarginTop = '88px'
      return { id, label: node.textContent.trim(), level: Number(node.tagName.slice(1)), node }
    })
    setHeadings(next)
    setActiveId(next[0]?.id || '')
    setOpen(false)

    if (!next.length || !('IntersectionObserver' in window)) return undefined
    const visible = new Map()
    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < manualLockRef.current) return
        for (const entry of entries) {
          const id = entry.target.dataset.tocId
          if (!id) continue
          visible.set(id, entry.isIntersecting ? entry.boundingClientRect.top : null)
        }
        const candidates = next
          .filter((item) => visible.get(item.id) != null)
          .sort((a, b) => visible.get(a.id) - visible.get(b.id))
        if (candidates[0]) {
          setActiveId(candidates[0].id)
        } else {
          const above = [...next].reverse().find((item) => item.node.getBoundingClientRect().top < 90)
          if (above) setActiveId(above.id)
        }
      },
      { rootMargin: '-88px 0px -42% 0px', threshold: [0, 1] },
    )
    next.forEach((item) => observer.observe(item.node))
    return () => observer.disconnect()
  }, [contentKey, rootRef])

  // Esc minimiza el HUD flotante (sin pelear con inputs)
  useEffect(() => {
    if (compact || minimized) return undefined
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      const t = event.target
      const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      if (typing) return
      setMinimized(true)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [compact, minimized])

  const activeIndex = useMemo(() => headings.findIndex((h) => h.id === activeId), [headings, activeId])
  const activeItem = activeIndex >= 0 ? headings[activeIndex] : null
  // Profundidad relativa al primer nivel presente: la jerarquía se comunica con
  // tamaño/peso/sangría (sección → subsección → detalle), nunca con códigos H1/H2.
  const minLevel = useMemo(() => headings.reduce((m, h) => Math.min(m, h.level), 4), [headings])
  const hasToc = headings.length >= 2

  const jump = (item) => {
    const node = item.node
    if (!node?.isConnected) return
    const behavior = reduced ? 'auto' : 'smooth'
    // Bloquea al observer justo después del clic: evita que el heading
    // vecino se apropie del activo mientras termina el scroll suave.
    manualLockRef.current = Date.now() + 1100
    setActiveId(item.id)
    if (compact) setOpen(false)
    const opened = expandCollapsiblesTo(node, rootRef.current)
    const go = () => {
      if (!node.isConnected) return
      // scroll con offset fijo (header 64px + 22px respiración) en lugar
      // de 'center': cae justo en la zona visible del observer (-88px / -42%),
      // por eso ya no se queda en el anterior/siguiente.
      const top = node.getBoundingClientRect().top + window.scrollY - 96
      window.scrollTo({ top, behavior })
      flashHighlight(node)
      // refuerzo por si el <details> aún está midiendo altura
      window.setTimeout(() => {
        if (!node.isConnected) return
        const t2 = node.getBoundingClientRect().top + window.scrollY - 96
        if (Math.abs(t2 - window.scrollY) > 4) window.scrollTo({ top: t2, behavior: reduced ? 'auto' : 'smooth' })
      }, 220)
    }
    if (opened > 0) nextFrames(2).then(go)
    else go()
  }

  /* ---------- Móvil / preview no-desktop: índice inline compacto ---------- */
  if (compact) {
    if (!hasToc) return null
    return (
      <div
        data-toc-compact-root
        className="mb-4 overflow-hidden rounded-2xl border border-line bg-surface shadow-sm dark:border-line-dark dark:bg-surface-dark"
      >
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="toc-compact-nav"
          className="flex w-full items-center gap-2.5 px-3.5 py-3 text-left transition-colors hover:bg-surface2/60 dark:hover:bg-surface2-dark/60"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <ListTree className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold text-ink dark:text-ink-dark">En esta página</span>
            <span className="block truncate text-[11px] font-medium text-ink/45 dark:text-ink-dark/45">
              {activeItem ? activeItem.label : `${headings.length} secciones`}
            </span>
          </span>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink/40 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/40">
            <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
          </span>
        </button>
        {open && (
          <nav id="toc-compact-nav" aria-label="Tabla de contenido" className="max-h-[50vh] overflow-y-auto border-t border-line bg-canvas/40 p-2 dark:border-line-dark dark:bg-canvas-dark/40">
            {headings.map((item, i) => {
              const isActive = activeId === item.id
              const depth = item.level - minLevel
              const textClass = depth === 0 ? 'text-[13px] font-bold' : depth === 1 ? 'text-xs font-semibold' : 'text-[11px] font-medium'
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jump(item)}
                  title={item.label}
                  aria-current={isActive ? 'location' : undefined}
                  className={`flex w-full items-center gap-2 rounded-xl px-2 text-left leading-snug transition-colors ${textClass} ${i > 0 && depth === 0 ? 'mt-1' : ''} ${
                    isActive
                      ? 'bg-surface2 py-2 text-ink dark:bg-surface2-dark dark:text-ink-dark'
                      : 'py-1.5 text-ink/65 hover:bg-surface hover:text-ink dark:text-ink-dark/65 dark:hover:bg-surface-dark dark:hover:text-ink-dark'
                  }`}
                  style={{ paddingLeft: `${10 + depth * 12}px` }}
                >
                  {depth > 0 && (
                    <span className={`h-1 w-1 shrink-0 rounded-full ${isActive ? 'bg-white' : 'bg-ink/30 dark:bg-ink-dark/30'}`} aria-hidden />
                  )}
                  <span className="min-w-0 flex-1 break-words whitespace-normal leading-snug">{item.label}</span>
                </button>
              )
            })}
          </nav>
        )}
      </div>
    )
  }

  /* ---------- Escritorio: HUD flotante minimalista (portal → fixed) ---------- */
  // fixed + portal: superpone sin apretar la vista previa y sigue al scroll
  // siempre, sin depender del alto del contenido ni de transforms ancestros.
  if (!hasToc && !rail) return null
  const hud = (
    <div data-page-outline className="pointer-events-none fixed right-3 top-[4.75rem] z-30 hidden w-[232px] xl:block 2xl:right-5" aria-label="En esta página">
      <div className={rail
        ? 'uax-scrollbar pointer-events-auto flex max-h-[calc(100vh-5.75rem)] flex-col gap-2.5 overflow-y-auto overscroll-contain pr-0.5'
        : 'flex flex-col gap-2.5'}
      >
      {hasToc && (
      <AnimatePresence initial={false} mode="wait">
        {minimized ? (
          <motion.button
            key="toc-pill"
            type="button"
            onClick={() => setMinimized(false)}
            title={activeItem ? `Índice: ${activeItem.label}` : 'Mostrar índice de la página'}
            aria-label="Mostrar índice de la página"
            initial={reduced ? undefined : { opacity: 0, scale: 0.9, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, scale: 0.94, y: -4 }}
            transition={reduced ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }}
            className="pointer-events-auto group relative ml-auto flex h-11 w-11 items-center justify-center rounded-full border border-line/60 bg-surface/90 text-ink/55 shadow-sm backdrop-blur-xl transition-colors hover:bg-surface hover:text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-line-dark/60 dark:bg-surface-dark/90 dark:text-ink-dark/55 dark:hover:bg-surface-dark dark:hover:text-brand-300"
          >
            <ListTree className="h-4 w-4" aria-hidden="true" />
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[9px] font-bold tabular-nums text-white shadow-sm">
              {headings.length}
            </span>
          </motion.button>
        ) : (
          <motion.aside
            key="toc-panel"
            initial={reduced ? undefined : { opacity: 0, scale: 0.96, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, scale: 0.97, y: -4 }}
            transition={reduced ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }}
            className={`pointer-events-auto flex flex-col overflow-hidden rounded-xl border border-line/40 bg-surface/95 shadow-sm backdrop-blur-xl transition hover:bg-surface dark:border-line-dark/60 dark:bg-surface-dark/90 dark:hover:bg-surface-dark ${rail ? 'max-h-[calc(100vh-28rem)]' : 'max-h-[calc(100vh-11rem)]'}`}
          >
            <div className="flex shrink-0 items-center gap-2 px-3 pt-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                <ListTree className="h-3.5 w-3.5" />
              </span>
              <p className="min-w-0 flex-1 whitespace-nowrap text-[11px] font-medium tracking-normal text-ink dark:text-ink-dark">
                En esta página
              </p>
              <span className="shrink-0 rounded-full bg-surface2 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-ink/50 dark:bg-surface2-dark dark:text-ink-dark/55">
                {Math.max(0, activeIndex) + 1}/{headings.length}
              </span>
              <button
                type="button"
                onClick={() => setMinimized(true)}
                title="Minimizar índice (Esc)"
                aria-label="Minimizar índice"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-ink/40 transition hover:bg-surface2 hover:text-ink dark:text-ink-dark/40 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mx-3 mt-2 h-1 shrink-0 overflow-hidden rounded-full bg-line/50 dark:bg-line-dark/50" aria-hidden>
              <div
                className="h-full rounded-full bg-ink/30 dark:bg-ink-dark/30"
                style={{ width: `${headings.length ? ((Math.max(0, activeIndex) + 1) / headings.length) * 100 : 0}%` }}
              />
            </div>
            <nav aria-label="Tabla de contenido" className="uax-scrollbar min-h-0 flex-1 overflow-y-auto px-2 py-2">
              <div className="space-y-px">
                {headings.map((item, i) => {
                  const isActive = activeId === item.id
                  const depth = item.level - minLevel
                  const textClass = depth === 0 ? 'text-xs font-medium' : 'text-xs font-normal'
                  const toneClass = isActive
                    ? 'bg-surface2 text-ink dark:bg-surface2-dark dark:text-ink-dark'
                    : depth === 0
                      ? 'text-ink/85 hover:bg-surface2/70 hover:text-ink dark:text-ink-dark/85 dark:hover:bg-surface2-dark/70 dark:hover:text-ink-dark'
                      : depth === 1
                        ? 'text-ink/60 hover:bg-surface2/70 hover:text-ink dark:text-ink-dark/60 dark:hover:bg-surface2-dark/70 dark:hover:text-ink-dark'
                        : 'text-ink/50 hover:bg-surface2/70 hover:text-ink dark:text-ink-dark/50 dark:hover:bg-surface2-dark/70 dark:hover:text-ink-dark'
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => jump(item)}
                      title={item.label}
                      aria-current={isActive ? 'location' : undefined}
                      className={`group flex w-full items-start gap-1.5 rounded-lg py-[6px] pr-2 text-left leading-snug transition-colors ${textClass} ${toneClass} ${i > 0 && depth === 0 ? 'mt-1.5' : ''}`}
                      style={{ paddingLeft: `${6 + depth * 10}px` }}
                    >
                      <span className="flex w-2 shrink-0 justify-center pt-[5px]" aria-hidden>
                        {depth === 0 ? (
                          <span className={`h-3.5 w-1 rounded-full transition-colors ${isActive ? 'bg-brand-500 dark:bg-brand-400' : 'bg-transparent'}`} />
                        ) : (
                          <span className={`rounded-full transition-all ${isActive ? 'h-1.5 w-1.5 bg-brand-500 dark:bg-brand-400' : 'h-1 w-1 bg-ink/25 dark:bg-ink-dark/25'}`} />
                        )}
                      </span>
                      <span className={`min-w-0 flex-1 break-words whitespace-normal ${isActive ? '' : 'line-clamp-3'}`}>{item.label}</span>
                    </button>
                  )
                })}
              </div>
            </nav>
          </motion.aside>
        )}
      </AnimatePresence>
      )}
      {rail && <CourseRailSummary {...rail} />}
      </div>
    </div>
  )

  if (typeof document === 'undefined') return null
  return createPortal(hud, document.body)
}
