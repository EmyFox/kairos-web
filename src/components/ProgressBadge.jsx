import { cn } from '../lib/utils'

export const MODE_LABELS = {
  construccion: 'Construcción',
  correccion: 'Corrección',
}

export function percentColor(percent) {
  if (percent >= 70) return 'emerald'
  if (percent >= 40) return 'amber'
  return 'red'
}

const colorClasses = {
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
}

export default function ProgressBadge({ progress, className, showMode = true }) {
  if (!progress) return null
  const percent = progress.computed?.percent ?? progress.manual_percent ?? 0
  const color = percentColor(percent)
  const modeLabel = MODE_LABELS[progress.mode] || progress.mode
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold text-white shadow-sm backdrop-blur',
        colorClasses[color],
        className
      )}
      title={`Avance: ${percent}% · ${modeLabel}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-white/80" aria-hidden="true" />
      <span>{percent}%</span>
      {showMode && <span className="font-semibold text-white/85">{modeLabel}</span>}
    </span>
  )
}
