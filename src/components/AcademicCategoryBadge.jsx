import { GraduationCap } from 'lucide-react'
import { cn } from '../lib/utils'

export default function AcademicCategoryBadge({ category, inverted = false, className }) {
  if (!category) return null
  return (
    <span
      title={category}
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold',
        inverted
          ? 'bg-white/20 text-white backdrop-blur'
          : 'w-fit border border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-800 dark:bg-brand-500/10 dark:text-brand-300',
        className
      )}
    >
      <GraduationCap className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{category}</span>
    </span>
  )
}
