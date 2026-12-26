import { CalendarClock, Pencil, UserRound } from 'lucide-react'

function formatDate(value) {
  if (!value) return 'Fecha no disponible'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
}

export default function AnnotationMeta({ item, compact = false, className = '' }) {
  const createdBy = item.author || 'Autor no disponible'
  const updatedBy = item.updated_by || createdBy
  const edited = Boolean(item.updated_at && item.created_at && item.updated_at !== item.created_at)

  return (
    <span className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-ink/45 dark:text-ink-dark/45 ${compact ? 'text-[10px]' : 'text-[11px]'} ${className}`}>
      <span className="inline-flex min-w-0 items-center gap-1 font-semibold text-ink/58 dark:text-ink-dark/58">
        <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">Creado por {createdBy}</span>
      </span>
      <time dateTime={item.created_at || undefined} className="inline-flex items-center gap-1">
        <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {formatDate(item.created_at)}
      </time>
      {edited && (
        <time dateTime={item.updated_at} className="inline-flex items-center gap-1">
          <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Editado por {updatedBy} · {formatDate(item.updated_at)}
        </time>
      )}
    </span>
  )
}
