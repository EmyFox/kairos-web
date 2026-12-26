import { useEffect, useState } from 'react'

/**
 * Thin progress bar that fills as the user scrolls down the page.
 * Rendered at the top of the content area, 2px tall. Purely cosmetic.
 */
export default function ReadingProgress({ targetRef, resetKey }) {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const update = () => {
      const target = targetRef?.current
      const scrollTop = window.scrollY || document.documentElement.scrollTop
      const start = target ? target.getBoundingClientRect().top + scrollTop : 0
      const height = target ? target.scrollHeight : document.documentElement.scrollHeight
      const viewport = Math.max(240, window.innerHeight - 76)
      const readableDistance = Math.max(1, height - viewport)
      if (height <= viewport) {
        setProgress(0)
        return
      }
      setProgress(Math.min(100, Math.max(0, ((scrollTop + 76 - start) / readableDistance) * 100)))
    }

    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update, { passive: true })
    const observer = targetRef?.current && 'ResizeObserver' in window ? new ResizeObserver(update) : null
    if (targetRef?.current && observer) observer.observe(targetRef.current)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      observer?.disconnect()
    }
  }, [resetKey, targetRef])

  return (
    <div
      className="pointer-events-none sticky top-16 z-30 h-0.5 w-full overflow-hidden bg-line/30 dark:bg-line-dark/30"
      role="progressbar"
      aria-valuenow={Math.round(progress)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Progreso de lectura"
    >
      <div
        className="h-full bg-gradient-to-r from-brand-400 to-brand-600 transition-[width] duration-150 ease-out dark:from-brand-500 dark:to-brand-300"
        style={{ width: `${progress}%` }}
      />
    </div>
  )
}
