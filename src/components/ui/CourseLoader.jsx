import { motion, useReducedMotion } from 'framer-motion'
import CubeWall, { WallOverlay } from './CubeWall'
import { EASE_OUT } from '../../lib/motion'
import { useAnimDisabled } from '../../lib/motionPref'

export default function CourseLoader({ message = 'Preparando la materia…', phase = 'cover', startAt = 0, onCoverReady = null }) {
  const reduced = useReducedMotion()
  const animOff = useAnimDisabled()
  const showText = reduced || animOff
  // Sin animaciones no hay muro: solo el mensaje, sin tapar nada.
  if (animOff) {
    return (
      <section role="status" aria-label="Cargando materia" className="flex min-h-[62vh] items-center justify-center rounded-3xl px-4">
        <p className="text-center text-sm text-ink/55 dark:text-ink-dark/55">{message}</p>
      </section>
    )
  }
  return (
    <motion.section
      role="status"
      aria-label="Cargando materia"
      initial={false}
      exit={reduced ? undefined : { opacity: 0 }}
      transition={reduced ? { duration: 0 } : { duration: 0.35, ease: EASE_OUT }}
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
    >
      <CubeWall cover phase={phase} startAt={startAt} onCoverReady={onCoverReady} className="absolute inset-0 h-full w-full" />
      {showText && <WallOverlay message={message} />}
    </motion.section>
  )
}
