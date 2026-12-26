import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

export default function Breadcrumbs({ items }) {
  if (!items || !items.length) return null
  return (
    <nav className="flex flex-wrap items-center gap-1 text-sm text-ink/50 dark:text-ink-dark/50">
      {items.map((it, i) => {
        const last = i === items.length - 1
        const body = last ? (
          <span className="font-semibold text-ink dark:text-ink-dark">{it.label}</span>
        ) : it.to ? (
          <Link to={it.to} className="transition-colors hover:text-brand-600 dark:hover:text-brand-400">
            {it.label}
          </Link>
        ) : (
          <span>{it.label}</span>
        )
        return (
          <span key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5" />}
            {body}
          </span>
        )
      })}
    </nav>
  )
}