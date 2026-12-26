import { cn } from '../lib/utils'
import { CanvasMark, H5PMark, NotionMark } from './ServiceMarks'

function ServiceLink({ href, label, serviceName, tone, inverted, children }) {
  if (!href) return null
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-bold shadow-sm transition-[background-color,border-color,transform] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
        inverted
          ? 'border-white/35 bg-white/90 text-slate-900 backdrop-blur hover:bg-white'
          : 'border-line bg-surface text-ink/70 hover:border-brand-200 hover:bg-surface2 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/75 dark:hover:border-brand-800 dark:hover:bg-surface2-dark',
        tone === 'canvas' && !inverted && 'text-[#d6402f] dark:text-[#ff7a68]',
        tone === 'h5p' && !inverted && 'text-[#2571b1] dark:text-[#6fb0e0]'
      )}
    >
      {children}
      <span>{serviceName}</span>
    </a>
  )
}

export default function CourseExternalActions({ canvasUrl, notionUrl, h5pUrl, inverted = false, className }) {
  if (!canvasUrl && !notionUrl && !h5pUrl) return null
  return (
    <div className={cn('flex items-center gap-1.5', className)} aria-label="Enlaces externos de la materia">
      <ServiceLink href={canvasUrl} label="Abrir esta materia en Canvas" serviceName="Canvas" tone="canvas" inverted={inverted}>
        <CanvasMark />
      </ServiceLink>
      <ServiceLink href={notionUrl} label="Abrir la ficha de esta materia en Notion" serviceName="Notion" tone="notion" inverted={inverted}>
        <NotionMark />
      </ServiceLink>
      <ServiceLink href={h5pUrl} label="Abrir la carpeta H5P de esta materia" serviceName="H5P" tone="h5p" inverted={inverted}>
        <H5PMark />
      </ServiceLink>
    </div>
  )
}
