import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { Users } from 'lucide-react'
import { cn } from '../lib/utils'
import AcademicCategoryBadge from './AcademicCategoryBadge'
import CourseCover from './CourseCover'
import CourseExternalActions from './CourseExternalActions'
import WorkingBadge from './WorkingBadge'
import { isGeneratedCover, presetCourseCoverLabel, coverSrcSet } from '../lib/courseCover'

const COVER_STATUS = {
  pending: {
    label: 'Pendiente',
    dot: 'bg-slate-400',
    className: 'bg-surface2 text-ink/65 dark:bg-surface2-dark dark:text-ink-dark/65',
  },
  development: {
    label: 'En desarrollo',
    dot: 'bg-blue-500',
    className: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300',
  },
  checklist: {
    label: 'Checklist final',
    dot: 'bg-amber-500',
    className: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  },
  complete: {
    label: 'Completo',
    dot: 'bg-emerald-500',
    className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
}

export default function HeroBanner({ course, displayName, category, notionUrl, h5pUrl, coverUrl, coverPreset, canvasUrl, working = false, canManageWorking = false, onToggleWorking, workingBusy = false, titleAs = 'h1' }) {
  const TitleTag = titleAs
  const reduced = useReducedMotion()
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], ['0%', reduced ? '0%' : '8%'])
  const scale = useTransform(scrollYProgress, [0, 1], [1, reduced ? 1 : 1.02])
  const status = coverUrl || coverPreset === 'pending' ? null : COVER_STATUS[coverPreset] || null
  const cover = coverUrl ? { url: coverUrl } : null
  const generated = isGeneratedCover(cover, coverPreset)
  const coverAlt = generated
    ? `${displayName}: portada institucional Kairos`
    : coverUrl
      ? displayName
      : `${displayName}: portada ${presetCourseCoverLabel(coverPreset)}`

  return (
    <section
      ref={ref}
      aria-label="Portada de la materia"
      className="overflow-hidden rounded-2xl border border-line bg-surface shadow-sm dark:border-line-dark dark:bg-surface-dark"
    >
      <div className="relative h-24 overflow-hidden bg-[#101828] sm:h-44">
        <motion.div style={{ y, scale }} className="absolute inset-0 will-change-transform">
          {coverUrl ? (
            <>
              <div
                className="absolute inset-0 scale-110 bg-cover bg-center opacity-80 blur-2xl"
                style={{ backgroundImage: `url("${coverUrl.replace(/"/g, '%22')}")` }}
                aria-hidden="true"
              />
              <img
                src={coverUrl}
                srcSet={coverSrcSet(coverUrl)}
                sizes={coverSrcSet(coverUrl) ? '(min-width: 1024px) 900px, 100vw' : undefined}
                alt={coverAlt}
                fetchPriority="high"
                decoding="async"
                className="relative mx-auto h-full w-full max-w-[900px] object-cover"
                style={{
                  maskImage: 'linear-gradient(to right, transparent 0%, black 9%, black 91%, transparent 100%)',
                  WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 9%, black 91%, transparent 100%)',
                }}
              />
            </>
          ) : (
            <CourseCover
              cover={cover}
              presetId={coverPreset}
              alt={coverAlt}
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
          )}
        </motion.div>
      </div>

      <div className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              {course.course_code && (
                <span className="rounded-full bg-surface2 px-2.5 py-0.5 text-[11px] font-semibold text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60">
                  {course.course_code}
                </span>
              )}
              {course.term?.name && (
                <span className="rounded-full bg-surface2 px-2.5 py-0.5 text-[11px] font-semibold text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60">
                  {course.term.name}
                </span>
              )}
              <AcademicCategoryBadge category={category} />
              {course.total_students != null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface2 px-2.5 py-0.5 text-[11px] font-semibold text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60">
                  <Users className="h-3 w-3" aria-hidden="true" />
                  {course.total_students}
                </span>
              )}
            </div>
            <TitleTag className="mt-2 font-display text-xl font-bold leading-tight tracking-tight text-ink dark:text-ink-dark sm:text-2xl">
              {displayName}
            </TitleTag>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
            {(canManageWorking || working) && (
              <WorkingBadge
                active={working}
                busy={workingBusy}
                onClick={canManageWorking ? onToggleWorking : undefined}
                label={working ? 'Trabajando' : 'Pendiente'}
              />
            )}
            {status && (
              <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold', status.className)}>
                <span className={cn('h-1.5 w-1.5 rounded-full', status.dot)} aria-hidden="true" />
                {status.label}
              </span>
            )}
            <CourseExternalActions canvasUrl={canvasUrl} notionUrl={notionUrl} h5pUrl={h5pUrl} />
          </div>
        </div>
      </div>
    </section>
  )
}
