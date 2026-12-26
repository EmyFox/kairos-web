import { useEffect, useRef } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import CubeWall from './CubeWall'
import { useAnimDisabled } from '../../lib/motionPref'

const initialMask = 'radial-gradient(circle at 50% 46%, transparent 0vmax, black 1px)'

/**
 * Entrada a "Materias en producción": el muro de cubos ya está completo y se
 * abre desde el centro como un portal (máscara radial) en ~0.5 s. Mantiene la
 * pieza del muro, pero sustituye la construcción + caída por un iris rápido.
 */
export default function CatalogCurtain({ onDone }) {
  const reduced = useReducedMotion()
  const animOff = useAnimDisabled()
  const layerRef = useRef(null)

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return undefined
    if (reduced || animOff) {
      onDone()
      return undefined
    }

    const paint = (radius) => {
      const mask = `radial-gradient(circle at 50% 46%, transparent ${radius}vmax, black calc(${radius}vmax + 1px))`
      layer.style.maskImage = mask
      layer.style.webkitMaskImage = mask
    }

    const duration = 460
    let raf = 0
    let started = 0
    // Red de seguridad: si la pestaña queda oculta y rAF se pausa, el portal
    // no debe quedarse encima del catálogo.
    const safety = window.setTimeout(() => onDone(), 900)
    const tick = (now) => {
      if (!started) started = now + 40
      const t = Math.max(0, Math.min(1, (now - started) / duration))
      const eased = 1 - Math.pow(1 - t, 3)
      paint(eased * 88)
      if (t < 1) raf = requestAnimationFrame(tick)
      else onDone()
    }
    paint(0)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(safety)
    }
  }, [animOff, onDone, reduced])

  return (
    <motion.div
      ref={layerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
      style={{ maskImage: initialMask, WebkitMaskImage: initialMask }}
    >
      <motion.div
        className="absolute inset-0"
        initial={{ scale: 1 }}
        animate={{ scale: 1.05 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      >
        <CubeWall cover startAt={0.48} className="absolute inset-0 h-full w-full" />
      </motion.div>
    </motion.div>
  )
}
