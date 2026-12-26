import { useId } from 'react'
import { cn } from '../lib/utils'

/** Portada generada en CSS: patrón institucional sin texto, siempre legible. */
export default function GeneratedCourseCover({ className }) {
  const rawId = useId()
  const patternId = `kairos-cover-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <div className={cn('course-cover-kairos relative h-full w-full overflow-hidden', className)} aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full opacity-60" focusable="false">
        <defs>
          <pattern id={patternId} width="72" height="84" patternUnits="userSpaceOnUse">
            <path d="M36 1 71 21v42L36 83 1 63V21Z" fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
      <span className="course-cover-kairos-glow" aria-hidden="true" />
    </div>
  )
}
