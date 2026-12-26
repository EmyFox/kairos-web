import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { BookOpen, ClipboardCheck, FileText, FolderOpen, ListChecks, Search, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { EASE_OUT } from '../lib/motion'

const ICONS = {
  course: BookOpen,
  module: FolderOpen,
  item: FileText,
  page: FileText,
  assignment: ClipboardCheck,
  pending: ListChecks,
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export default function CommandPalette({ open, onOpenChange, courses = [], resources = [], pendingItems = [], courseId, onOpenPending }) {
  const reduced = useReducedMotion()
  const navigate = useNavigate()
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const entries = useMemo(() => {
    const courseEntries = courses.map((course) => ({
      key: `course:${course.id}`,
      group: 'Materias',
      type: 'course',
      label: course.displayName || course.name || `Materia ${course.id}`,
      description: course.course_code || 'Materia',
      to: `/course/${course.id}`,
    }))
    const resourceEntries = resources.map((resource) => ({
      key: `${resource.type}:${resource.id}`,
      group: 'Contenido de la materia',
      type: resource.type,
      label: resource.label,
      description: resource.parentModule || ({ module: 'Módulo', page: 'Página', assignment: 'Tarea', item: 'Recurso' }[resource.type] || 'Recurso'),
      to: resource.to,
    }))
    const pendingEntries = pendingItems.map((item) => ({
      key: `pending:${item.id}`,
      group: 'Seguimiento',
      type: 'pending',
      label: item.text || `Pendiente ${item.id}`,
      description: `${item.status?.replace('_', ' ') || 'pendiente'} · ${item.resource_type || 'materia'}`,
      pending: item,
    }))
    return [...courseEntries, ...resourceEntries, ...pendingEntries]
  }, [courses, pendingItems, resources])

  const results = useMemo(() => {
    const needle = normalize(query.trim())
    const filtered = needle
      ? entries.filter((entry) => normalize(`${entry.label} ${entry.description}`).includes(needle))
      : entries
    return filtered.slice(0, 36)
  }, [entries, query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActiveIndex(0)
    window.requestAnimationFrame(() => inputRef.current?.focus())
  }, [open])

  useEffect(() => {
    setActiveIndex((current) => Math.min(current, Math.max(0, results.length - 1)))
  }, [results.length])

  const choose = (entry) => {
    if (!entry) return
    onOpenChange(false)
    if (entry.pending) {
      onOpenPending?.(entry.pending)
      return
    }
    if (entry.to) navigate(entry.to)
  }

  const grouped = useMemo(() => {
    const groups = []
    for (const entry of results) {
      let group = groups.find((item) => item.label === entry.group)
      if (!group) {
        group = { label: entry.group, items: [] }
        groups.push(group)
      }
      group.items.push(entry)
    }
    return groups
  }, [results])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-start justify-center bg-ink/25 px-3 pt-[12vh] backdrop-blur-sm dark:bg-black/45"
          initial={reduced ? undefined : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduced ? undefined : { opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.16 }}
          onMouseDown={(event) => { if (event.target === event.currentTarget) onOpenChange(false) }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Búsqueda rápida"
            initial={reduced ? undefined : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? undefined : { opacity: 0, y: -5, scale: 0.99 }}
            transition={{ duration: reduced ? 0 : 0.2, ease: EASE_OUT }}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-popover dark:border-line-dark dark:bg-surface-dark"
          >
            <div className="flex items-center gap-3 border-b border-line px-4 dark:border-line-dark">
              <Search className="h-5 w-5 shrink-0 text-ink/35 dark:text-ink-dark/35" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => { setQuery(event.target.value); setActiveIndex(0) }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((value) => Math.min(results.length - 1, value + 1)) }
                  else if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((value) => Math.max(0, value - 1)) }
                  else if (event.key === 'Enter') { event.preventDefault(); choose(results[activeIndex]) }
                  else if (event.key === 'Escape') { event.preventDefault(); onOpenChange(false) }
                }}
                className="h-14 min-w-0 flex-1 bg-transparent text-base font-semibold text-ink outline-none placeholder:text-ink/35 dark:text-ink-dark dark:placeholder:text-ink-dark/35"
                placeholder={courseId ? 'Buscar materia, módulo, página, tarea o pendiente…' : 'Buscar una materia…'}
                aria-label="Buscar"
                role="combobox"
                aria-expanded="true"
                aria-controls="command-results"
              />
              <span className="hidden rounded-md border border-line px-1.5 py-0.5 text-[10px] font-bold text-ink/35 dark:border-line-dark dark:text-ink-dark/35 sm:block">ESC</span>
              <button type="button" onClick={() => onOpenChange(false)} className="rounded-lg p-2 text-ink/45 hover:bg-surface2 hover:text-ink dark:text-ink-dark/45 dark:hover:bg-surface2-dark" aria-label="Cerrar búsqueda"><X className="h-4 w-4" /></button>
            </div>
            <div id="command-results" className="uax-scrollbar max-h-[58vh] overflow-y-auto p-2" role="listbox">
              {results.length === 0 && <p className="px-4 py-12 text-center text-sm text-ink/45 dark:text-ink-dark/45">No se encontraron resultados.</p>}
              {grouped.map((group) => (
                <section key={group.label} className="mb-2 last:mb-0">
                  <h3 className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink/40 dark:text-ink-dark/40">{group.label}</h3>
                  {group.items.map((entry) => {
                    const index = results.indexOf(entry)
                    const Icon = ICONS[entry.type] || FileText
                    const active = index === activeIndex
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => choose(entry)}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${active ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/12 dark:text-brand-200' : 'text-ink hover:bg-surface2 dark:text-ink-dark dark:hover:bg-surface2-dark'}`}
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-brand-500 text-white' : 'bg-surface2 text-ink/50 dark:bg-surface2-dark dark:text-ink-dark/50'}`}><Icon className="h-4 w-4" /></span>
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{entry.label}</span><span className="block truncate text-xs opacity-55">{entry.description}</span></span>
                        <span className="text-[10px] font-semibold opacity-35">Enter</span>
                      </button>
                    )
                  })}
                </section>
              ))}
            </div>
            <footer className="flex items-center gap-3 border-t border-line px-4 py-2 text-[10px] font-semibold text-ink/38 dark:border-line-dark dark:text-ink-dark/38"><span>↑ ↓ seleccionar</span><span>Enter abrir</span><span className="ml-auto">Ctrl/⌘ K</span></footer>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

