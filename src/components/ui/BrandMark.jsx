import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../lib/utils'
import { MOTION } from '../../lib/motion'
import { APP_NAME } from '../../brand'

const sizes = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-4xl',
  xl: 'text-5xl',
}

export default function BrandMark({ size = 'md', animated = false, className }) {
  const reduced = useReducedMotion()

  return (
    <motion.span
      initial={animated && !reduced ? { opacity: 0, scale: 0.88, y: 6 } : undefined}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      whileHover={!reduced ? { scale: 1.035, y: -1 } : undefined}
      transition={reduced ? { duration: 0 } : MOTION.spring}
      className={cn(
        'relative inline-flex shrink-0 select-none font-display font-bold leading-none tracking-tight text-ink dark:text-ink-dark',
        sizes[size],
        className
      )}
      aria-hidden="true"
    >
      {APP_NAME}
    </motion.span>
  )
}