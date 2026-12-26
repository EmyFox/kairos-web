import { ArrowLeft, Download, ListChecks, Megaphone, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/utils'
import { useListReturn } from '../../App'
import { ICON_BTN, SECONDARY_BTN } from './programUi'
import { formatRelative } from './programUtils'

function plainSnippet(text) {
  return String(text || '').replace(/\s+/g, ' ').trim()
}

export default function ProgramHeader({ program, subjectCount, exportCount = 0, loading, updates, onOpenUpdates, onExport, onRefresh }) {
  const productionPath = useListReturn('/produccion')
  const latest = updates?.[0] || null
  const updatesCount = updates?.length || 0
  const canExport = typeof onExport === 'function' && exportCount > 0
  return (
    <div className="space-y-3">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <nav aria-label="Ubicación" className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold text-ink/65 dark:text-ink-dark/80">
            <Link
              to={productionPath}
              className="inline-flex items-center gap-1 rounded transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:text-brand-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Volver a producción
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-ink/75 dark:text-ink-dark/85">Programa</span>
          </nav>
          <h1 className="mt-1.5 font-display text-[26px] font-bold leading-tight tracking-tight text-ink dark:text-ink-dark sm:text-[30px]">
            {program?.name || 'Programa'}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-ink/65 dark:text-ink-dark/80">
            {program?.responsible && (
              <span>
                Responsable: <strong className="font-semibold text-ink/85 dark:text-ink-dark/90">{program.responsible}</strong>
              </span>
            )}
            {program?.responsible && <span aria-hidden="true" className="text-ink/35 dark:text-ink-dark/50">·</span>}
            <span>
              {subjectCount} materia{subjectCount === 1 ? '' : 's'} en el catálogo
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenUpdates}
            aria-label={`Abrir avisos del programa (${updatesCount})`}
            className={cn(SECONDARY_BTN, 'border-brand-200/80 bg-brand-50/60 text-brand-800 hover:border-brand-300 hover:bg-brand-50 dark:border-brand-500/25 dark:bg-brand-500/10 dark:text-brand-200 dark:hover:bg-brand-500/15')}
          >
            <Megaphone className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Avisos</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-100 px-1.5 text-[10.5px] font-extrabold tabular-nums text-brand-800 dark:bg-brand-500/25 dark:text-brand-100">
              {updatesCount}
            </span>
          </button>
          {typeof onExport === 'function' && (
            <button
              type="button"
              onClick={onExport}
              disabled={!canExport}
              aria-label={canExport ? `Exportar ${exportCount} materias visibles a CSV` : 'No hay materias visibles para exportar a CSV'}
              title="Exporta las materias visibles con los filtros actuales. Los valores se protegen contra fórmulas."
              className={SECONDARY_BTN}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Exportar CSV</span>
            </button>
          )}
          <Link to="/mi-trabajo" aria-label="Ir a Mi trabajo" className={SECONDARY_BTN}>
            <ListChecks className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Mi trabajo</span>
          </Link>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-busy={loading}
            aria-label="Actualizar datos del programa"
            title="Actualizar"
            className={cn(ICON_BTN, 'h-10 w-10 border border-line bg-surface dark:border-line-dark dark:bg-surface-dark sm:h-9 sm:w-9')}
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin motion-reduce:animate-none')} aria-hidden="true" />
          </button>
        </div>
      </header>

      {latest && (
        <button
          type="button"
          onClick={onOpenUpdates}
          className="group flex w-full items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2 text-left transition-colors hover:border-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-line-dark dark:bg-surface-dark dark:hover:border-brand-500/30"
        >
          <Megaphone className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
          <span className="shrink-0 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-ink/60 dark:text-ink-dark/75">Último aviso</span>
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink/80 dark:text-ink-dark/85">
            {latest.title ? <strong className="font-bold text-ink dark:text-ink-dark">{latest.title} — </strong> : null}
            {plainSnippet(latest.body)}
          </span>
          <span className="hidden shrink-0 text-[11px] font-semibold text-ink/60 dark:text-ink-dark/75 sm:inline">{formatRelative(latest.created_at)}</span>
          <span className="shrink-0 text-[11.5px] font-bold text-brand-700 group-hover:underline dark:text-brand-300">
            Ver todos{updatesCount > 1 ? ` (${updatesCount})` : ''}
          </span>
        </button>
      )}
    </div>
  )
}
