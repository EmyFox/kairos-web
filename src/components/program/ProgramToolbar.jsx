import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ListFilter, Search, X } from 'lucide-react'
import { PRODUCTION_STATUSES } from '../../lib/production'
import { cn } from '../../lib/utils'
import Input from '../ui/input'
import { FOCUS_RING } from './programUi'
import {
  AREA_COLUMN_HINTS,
  RISK_LABELS,
  STATUS_META,
  hasActiveFilters,
  hasSubjectFilters,
  orderLabel,
  parseOrder,
  useIsMobile,
} from './programUtils'

const SELECT_CLASS = 'h-11 w-full rounded-lg border border-line bg-surface px-2.5 text-[13px] font-semibold text-ink/80 outline-none transition-colors focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/90 sm:h-9 sm:text-xs'
const CONTROL_BTN = 'inline-flex h-11 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-bold text-ink/75 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/85 dark:hover:bg-surface2-dark dark:hover:text-ink-dark sm:h-9 sm:px-2.5'

const ESTADO_OPTIONS = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'sin_configurar', label: 'Sin configurar' },
  ...PRODUCTION_STATUSES.map((status) => ({ value: status, label: STATUS_META[status]?.label || status })),
]

const BASE_SORT_OPTIONS = [
  { value: 'default', label: 'Orden del catálogo' },
  { value: 'area:general:desc', label: 'Avance: mayor a menor' },
  { value: 'area:general:asc', label: 'Avance: menor a mayor' },
  { value: 'entrega-asc', label: 'Entrega más próxima' },
  { value: 'nombre-asc', label: 'Nombre A–Z' },
]

function FilterChip({ children, onRemove, removeLabel }) {
  return (
    <span className="inline-flex items-center gap-0.5 rounded-full bg-surface2 py-0.5 pl-2 pr-1 text-[11px] font-semibold text-ink/80 dark:bg-surface2-dark dark:text-ink-dark/85">
      {children}
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        className="rounded-full p-1.5 text-ink/65 transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/75 dark:hover:bg-surface-dark dark:hover:text-ink-dark"
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </button>
    </span>
  )
}

export default function ProgramToolbar({
  views,
  view,
  q,
  onQueryChange,
  estado,
  onEstadoChange,
  ciclo,
  cicloOptions,
  onCicloChange,
  alertas,
  onAlertasChange,
  riesgo,
  onRiesgoChange,
  orden,
  onOrdenChange,
  onClearFilters,
  onClearScopeFilters,
  resultCount,
  totalCount,
}) {
  const isMobile = useIsMobile()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const triggerRef = useRef(null)
  const panelRef = useRef(null)
  const searchInputRef = useRef(null)
  const filters = { q, estado, ciclo, alertas, riesgo, orden }
  const focusTrigger = () => window.requestAnimationFrame(() => triggerRef.current?.focus())
  const focusSearch = () => window.requestAnimationFrame(() => searchInputRef.current?.focus())

  useEffect(() => {
    if (!filtersOpen) return undefined
    const panel = panelRef.current
    panel?.querySelector('select, input')?.focus?.()
    const handlePointer = (event) => {
      if (panelRef.current?.contains(event.target) || triggerRef.current?.contains(event.target)) return
      setFiltersOpen(false)
    }
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setFiltersOpen(false)
        focusTrigger()
        return
      }
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusables = [...panelRef.current.querySelectorAll('select, input, button:not([disabled])')]
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [filtersOpen])

  const closeAndRestoreFocus = () => {
    setFiltersOpen(false)
    focusTrigger()
  }

  const popoverFilterCount = [estado !== 'todos', ciclo !== 'todos', alertas, Boolean(riesgo)].filter(Boolean).length
  const active = hasActiveFilters(filters)
  const parsedOrder = parseOrder(orden)
  const sortOptions = [...BASE_SORT_OPTIONS]
  if (parsedOrder && parsedOrder.area !== 'general' && !sortOptions.some((option) => option.value === orden)) {
    sortOptions.push({
      value: orden,
      label: `${AREA_COLUMN_HINTS[parsedOrder.area] || parsedOrder.area}: ${parsedOrder.dir === 'asc' ? 'menor a mayor' : 'mayor a menor'}`,
    })
  }
  const cicloChoices = ciclo !== 'todos' && !cicloOptions.includes(ciclo) ? [ciclo, ...cicloOptions] : cicloOptions
  const chips = []
  if (q.trim()) {
    chips.push({ key: 'q', label: `Búsqueda: “${q.trim()}”`, remove: () => { onQueryChange(''); focusSearch() }, removeLabel: 'Quitar búsqueda' })
  }
  if (estado !== 'todos') {
    chips.push({ key: 'estado', label: `Estado: ${STATUS_META[estado]?.label || estado}`, remove: () => { onEstadoChange('todos'); focusTrigger() }, removeLabel: 'Quitar filtro de estado' })
  }
  if (ciclo !== 'todos') {
    chips.push({ key: 'ciclo', label: `Ciclo: ${ciclo}`, remove: () => { onCicloChange('todos'); focusTrigger() }, removeLabel: 'Quitar filtro de ciclo' })
  }
  if (alertas) {
    chips.push({ key: 'alertas', label: 'Solo con alertas', remove: () => { onAlertasChange(false); focusTrigger() }, removeLabel: 'Quitar filtro de alertas' })
  }
  if (riesgo) {
    chips.push({ key: 'riesgo', label: `Riesgo: ${RISK_LABELS[riesgo] || riesgo}`, remove: () => { onRiesgoChange(''); focusTrigger() }, removeLabel: 'Quitar filtro de riesgo' })
  }
  if (orden !== 'default') {
    chips.push({ key: 'orden', label: `Orden: ${orderLabel(orden)}`, remove: () => { onOrdenChange('default'); focusTrigger() }, removeLabel: 'Quitar orden' })
  }

  return (
    <div className="px-3 py-3 sm:px-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <nav aria-label="Vistas del programa" className="uax-scrollbar -mx-1 flex items-center gap-0.5 overflow-x-auto px-1">
          {views.map((item) => {
            const Icon = item.icon
            const selected = view === item.id
            return (
              <Link
                key={item.id}
                to={item.href}
                replace
                aria-current={selected ? 'page' : undefined}
                className={cn(
                  'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:h-9 sm:px-2.5',
                  selected
                    ? 'bg-brand-800 text-white shadow-sm hover:bg-brand-900 dark:bg-brand-800 dark:hover:bg-brand-700'
                    : 'text-ink/65 hover:bg-surface2 hover:text-ink dark:text-ink-dark/80 dark:hover:bg-surface2-dark dark:hover:text-ink-dark'
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[170px] flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink/55 dark:text-ink-dark/70" aria-hidden="true" />
            <Input
              ref={searchInputRef}
              value={q}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder="Buscar materia o código…"
              aria-label="Buscar materia o código"
              className="h-11 rounded-lg pl-8 pr-8 text-[13px] sm:h-9 sm:text-xs"
            />
            {q && (
              <button
                type="button"
                onClick={() => { onQueryChange(''); focusSearch() }}
                aria-label="Limpiar búsqueda"
                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink/60 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/75 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="relative">
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setFiltersOpen((value) => !value)}
              aria-expanded={filtersOpen}
              aria-haspopup="dialog"
              aria-controls="program-filters-panel"
              className={cn(CONTROL_BTN, (filtersOpen || popoverFilterCount > 0) && 'border-brand-400 text-ink dark:border-brand-500/50 dark:text-ink-dark')}
            >
              <ListFilter className="h-3.5 w-3.5" aria-hidden="true" />
              Filtros
              {popoverFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-extrabold tabular-nums text-white dark:bg-brand-500">{popoverFilterCount}</span>
              )}
            </button>

            {filtersOpen && (
              <>
                {isMobile && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={() => setFiltersOpen(false)}
                    className="fixed inset-0 z-40 bg-black/35"
                  />
                )}
                <div
                  ref={panelRef}
                  id="program-filters-panel"
                  role="dialog"
                  aria-modal={isMobile ? 'true' : undefined}
                  aria-label="Filtros del programa"
                  className={cn(
                    'z-50 rounded-2xl border border-line bg-surface p-4 shadow-popover uax-rise-in dark:border-line-dark dark:bg-surface-dark',
                    isMobile ? 'fixed inset-x-3 bottom-3' : 'absolute right-0 top-full mt-2 w-72'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-ink/60 dark:text-ink-dark/75">Filtros</p>
                    <button
                      type="button"
                      onClick={closeAndRestoreFocus}
                      aria-label="Cerrar filtros"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md text-ink/60 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-ink-dark/75 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-3 space-y-3">
                    <label className="block text-[11px] font-bold text-ink/65 dark:text-ink-dark/80">
                      Estado
                      <select value={estado} onChange={(event) => onEstadoChange(event.target.value)} className={cn(SELECT_CLASS, 'mt-1')}>
                        {ESTADO_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[11px] font-bold text-ink/65 dark:text-ink-dark/80">
                      Ciclo
                      <select value={ciclo} onChange={(event) => onCicloChange(event.target.value)} className={cn(SELECT_CLASS, 'mt-1')}>
                        <option value="todos">Todos los ciclos</option>
                        {cicloChoices.map((option) => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-canvas/50 px-2.5 py-2 text-xs font-semibold text-ink/80 dark:bg-canvas-dark/30 dark:text-ink-dark/85">
                      <input
                        type="checkbox"
                        checked={alertas}
                        onChange={(event) => onAlertasChange(event.target.checked)}
                        className="h-4 w-4 rounded border-line accent-brand-600"
                      />
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" aria-hidden="true" />
                      Solo con alertas
                    </label>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={popoverFilterCount === 0}
                      onClick={() => onClearScopeFilters()}
                      className={cn('inline-flex h-9 items-center rounded-lg px-2.5 text-xs font-bold text-brand-700 hover:bg-brand-50 disabled:pointer-events-none disabled:opacity-40 dark:text-brand-300 dark:hover:bg-brand-500/10', FOCUS_RING)}
                    >
                      Limpiar filtros
                    </button>
                    <button
                      type="button"
                      onClick={closeAndRestoreFocus}
                      className={cn('h-9 rounded-lg bg-brand-800 px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-900 dark:bg-brand-800 dark:hover:bg-brand-700', FOCUS_RING)}
                    >
                      Listo
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <select
            value={orden}
            onChange={(event) => onOrdenChange(event.target.value)}
            aria-label="Ordenar materias"
            className="h-11 max-w-[188px] rounded-lg border border-line bg-surface px-2 text-xs font-bold text-ink/75 outline-none transition-colors hover:bg-surface2 focus:border-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/85 dark:hover:bg-surface2-dark sm:h-9"
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>

          {active && (
            <button
              type="button"
              onClick={() => {
                onClearFilters()
                setFiltersOpen(false)
                focusSearch()
              }}
              className={cn('inline-flex h-11 items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/10 sm:h-9', FOCUS_RING)}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Limpiar
            </button>
          )}

          <span className="ml-auto text-[11.5px] font-semibold tabular-nums text-ink/65 dark:text-ink-dark/80" aria-live="polite">
            {resultCount} de {totalCount} materia{totalCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-2.5 dark:border-line-dark/60">
          {chips.map((chip) => (
            <FilterChip key={chip.key} onRemove={chip.remove} removeLabel={chip.removeLabel}>{chip.label}</FilterChip>
          ))}
          {hasSubjectFilters(filters) && (
            <span className="ml-1 text-[11px] font-semibold text-ink/65 dark:text-ink-dark/80 md:hidden">
              {resultCount} de {totalCount}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
