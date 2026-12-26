export const EASE_OUT = [0.16, 1, 0.3, 1]
export const EASE_IN_OUT = [0.65, 0, 0.35, 1]

export const MOTION = {
  fast: { duration: 0.16, ease: EASE_OUT },
  normal: { duration: 0.28, ease: EASE_OUT },
  page: { duration: 0.32, ease: EASE_OUT },
  spring: { type: 'spring', stiffness: 300, damping: 26, mass: 0.8 },
}

export const fadeUp = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0 },
}

export const reducedTransition = (reduced, transition = MOTION.normal) =>
  reduced ? { duration: 0 } : transition
