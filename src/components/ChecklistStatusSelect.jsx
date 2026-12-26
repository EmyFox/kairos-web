import { ChevronDown } from 'lucide-react'
import { CHECKLIST_STATUSES, STATUS_META } from '../lib/checklist'
import { cn } from '../lib/utils'

export default function ChecklistStatusSelect({ value, onChange, disabled, label }) {
  const meta = STATUS_META[value] || STATUS_META.pendiente
  return (
    <div className="relative">
      <select
        value={value || 'pendiente'}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        data-status={value || 'pendiente'}
        aria-label={label || 'Estatus del criterio'}
        className={cn(
          'h-8 w-full cursor-pointer appearance-none rounded-md border px-2 pr-7 text-[11px] font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-60',
          meta.cell
        )}
      >
        {CHECKLIST_STATUSES.map((status) => (
          <option
            key={status}
            value={status}
            className="bg-surface text-ink dark:bg-surface-dark dark:text-ink-dark"
          >
            {STATUS_META[status].label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-60"
      />
    </div>
  )
}
