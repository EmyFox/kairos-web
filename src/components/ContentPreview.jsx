import { useEffect, useRef } from 'react'
import { motion, useAnimationControls, useReducedMotion } from 'framer-motion'
import { useCourse } from '../courseContext'
import { activeDeviceFor } from '../device'
import { EASE_OUT } from '../lib/motion'
import { cn } from '../lib/utils'

export default function ContentPreview({ children, className }) {
  const { device } = useCourse()
  const reduced = useReducedMotion()
  const controls = useAnimationControls()
  const active = activeDeviceFor(device)
  const skipPulse = useRef(true)

  // Al alternar de dispositivo, el contenido "aterriza" con un asentamiento breve.
  // Sólo se animan transform y opacity; el cambio de ancho es instantáneo.
  useEffect(() => {
    if (skipPulse.current) {
      skipPulse.current = false
      return
    }
    if (reduced) return
    controls.set({ opacity: 0.55, scale: 0.985 })
    controls.start({ opacity: 1, scale: 1, transition: { duration: 0.24, ease: EASE_OUT } })
  }, [active.width, controls, reduced])

  return (
    <motion.div
      animate={controls}
      className={cn(
        'w-full',
        active.width && `${active.width} mx-auto`,
        device !== 'desktop' && 'preview-compact',
        className
      )}
    >
      {children}
    </motion.div>
  )
}
