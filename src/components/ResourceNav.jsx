import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, ChevronRight as Sep } from 'lucide-react'
import { prefetchCanvas } from '../api'

/**
 * Renders contextual breadcrumbs and optional previous/next resource buttons.
 *
 * Props:
 *   breadcrumbs  – [{ label, to? }]
 *   prev / next  – { label, to } | null
 */
export default function ResourceNav({ breadcrumbs, prev, next, showBreadcrumbs = true, showPager = true }) {
  const hasBreadcrumbs = showBreadcrumbs && breadcrumbs && breadcrumbs.length > 0
  const hasNav = showPager && (prev || next)

  if (!hasBreadcrumbs && !hasNav) return null

  return (
    <div className="mb-5 flex flex-col gap-3">
      {/* Breadcrumbs */}
      {hasBreadcrumbs && (
        <nav
          aria-label="Ruta de navegación"
          className="flex flex-wrap items-center gap-1 text-sm"
        >
          {breadcrumbs.map((item, i) => {
            const isLast = i === breadcrumbs.length - 1
            return (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && (
                  <Sep className="h-3.5 w-3.5 text-ink/25 dark:text-ink-dark/25" />
                )}
                {isLast ? (
                  <span className="font-semibold text-ink dark:text-ink-dark">
                    {item.label}
                  </span>
                ) : item.to ? (
                  <Link
                    to={item.to}
                    className="text-ink/50 transition-colors hover:text-brand-600 dark:text-ink-dark/50 dark:hover:text-brand-400"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span className="text-ink/50 dark:text-ink-dark/50">
                    {item.label}
                  </span>
                )}
              </span>
            )
          })}
        </nav>
      )}

      {/* Previous / Next */}
      {hasNav && (
        <div className="flex items-center gap-2">
          {prev ? (
            <Link
              to={prev.to}
              onMouseEnter={() => { prefetchCanvas(prev.canvasPath); prefetchCanvas(prev.contentPath) }}
              onFocus={() => { prefetchCanvas(prev.canvasPath); prefetchCanvas(prev.contentPath) }}
              className="group flex min-w-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink/60 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:border-brand-800 dark:hover:bg-brand-900/20 dark:hover:text-brand-300"
              title={`Anterior: ${prev.label}`}
            >
              <ChevronLeft className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:-translate-x-0.5" />
              <span className="truncate">{prev.label}</span>
            </Link>
          ) : (
            <span />
          )}
          <span className="flex-1" />
          {next ? (
            <Link
              to={next.to}
              onMouseEnter={() => { prefetchCanvas(next.canvasPath); prefetchCanvas(next.contentPath) }}
              onFocus={() => { prefetchCanvas(next.canvasPath); prefetchCanvas(next.contentPath) }}
              className="group flex min-w-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink/60 transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60 dark:hover:border-brand-800 dark:hover:bg-brand-900/20 dark:hover:text-brand-300"
              title={`Siguiente: ${next.label}`}
            >
              <span className="truncate">{next.label}</span>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <span />
          )}
        </div>
      )}
    </div>
  )
}
