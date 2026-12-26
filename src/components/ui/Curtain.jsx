import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import CubeWall from './CubeWall'
import CatalogCurtain from './CatalogCurtain'
import { EASE_OUT } from '../../lib/motion'
import { useAnimDisabled } from '../../lib/motionPref'
import { peekCanvasCache } from '../../api'
import { isCourseLoaded } from '../../lib/sessionReady'

/**
 * Cortina de navegación: al dar clic, el muro se construye SOBRE la página
 * actual (telón transparente, sin texto); justo al cerrarse cambia a la
 * página destino detrás y el muro se destruye revelándola.
 * El destino libera con `release()` cuando está listo (o temporizador).
 */

const CurtainContext = createContext({ active: false, go: () => {}, release: () => {} })

export const useCurtain = () => useContext(CurtainContext)

// Aviso al terminar una transición (p. ej. para girar el logo una vez).
export const TRANSITION_DONE_EVENT = 'uax:transition-done'

// Red de seguridad: nunca dejar el telón colgado si el destino no libera.
const HOLD_SAFETY_MS = 6000

export function CurtainProvider({ children }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const reduced = useReducedMotion()
  const animOff = useAnimDisabled()
  const noMotion = reduced || animOff
  const [curtain, setCurtain] = useState(null) // { phase: 'cover' | 'hold' | 'drop', key }
  const pendingTo = useRef(null)
  const autoTimer = useRef(0)

  const release = useCallback(() => {
    setCurtain((current) => (current && current.phase !== 'drop' ? { ...current, phase: 'drop' } : current))
  }, [])

  const go = useCallback((dest, { autoReleaseMs = 0 } = {}) => {
    if (noMotion || dest === pathname) {
      navigate(dest)
      return
    }
    // Catálogo: el muro ya está completo y se abre en iris. Navegamos de
    // inmediato para que el destino monte detrás del portal.
    if (dest === '/' || dest.split('?')[0] === '/integracion') {
      pendingTo.current = null
      window.clearTimeout(autoTimer.current)
      navigate(dest)
      setCurtain({ variant: 'catalog', key: Date.now() })
      return
    }
    // Ritmo adaptativo: si el destino ya se vio (o su encabezado sigue en
    // caché) la coreografía corre rápido; si es nuevo, a ritmo normal.
    // Solo cambia velocidad: las compuertas quedan intactas.
    const courseMatch = dest.match(/^\/course\/([^/]+)/)
    const fast = courseMatch
      ? isCourseLoaded(courseMatch[1]) || peekCanvasCache(`courses/${courseMatch[1]}`) !== undefined
      : false
    const effectiveAutoRelease = autoReleaseMs > 0 && fast ? Math.max(400, Math.round(autoReleaseMs / 2)) : autoReleaseMs
    pendingTo.current = { dest, autoReleaseMs: effectiveAutoRelease }
    setCurtain((current) => current || { phase: 'cover', pace: fast ? 'fast' : 'normal', key: Date.now() })
  }, [navigate, pathname, noMotion])

  const handleCoverReady = useCallback(() => {
    const pending = pendingTo.current
    if (!pending) return
    pendingTo.current = null
    navigate(pending.dest)
    setCurtain((current) => (current ? { ...current, phase: 'hold' } : current))
    if (pending.autoReleaseMs > 0) {
      window.clearTimeout(autoTimer.current)
      autoTimer.current = window.setTimeout(() => release(), pending.autoReleaseMs)
    }
  }, [navigate, release])

  const handleDone = useCallback(() => {
    try {
      window.dispatchEvent(new Event(TRANSITION_DONE_EVENT))
    } catch {
      /* sin DOM */
    }
    setCurtain(null)
  }, [])

  const handleCatalogDone = useCallback(() => {
    setCurtain(null)
  }, [])

  useEffect(() => {
    if (!curtain || curtain.phase !== 'hold') return undefined
    const safety = window.setTimeout(() => release(), HOLD_SAFETY_MS)
    return () => window.clearTimeout(safety)
  }, [curtain, release])

  useEffect(() => () => window.clearTimeout(autoTimer.current), [])

  return (
    <CurtainContext.Provider value={{ active: Boolean(curtain), go, release }}>
      {children}
      <AnimatePresence>
        {curtain && (
          curtain.variant === 'catalog' ? (
            <CatalogCurtain key={curtain.key} onDone={handleCatalogDone} />
          ) : (
            <motion.div
              key={curtain.key}
              aria-hidden="true"
              initial={false}
              exit={reduced ? undefined : { opacity: 0 }}
              transition={reduced ? { duration: 0 } : { duration: 0.3, ease: EASE_OUT }}
              className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
            >
              <CubeWall cover bare phase={curtain.phase} pace={curtain.pace} onCoverReady={handleCoverReady} onDone={handleDone} className="absolute inset-0 h-full w-full" />
            </motion.div>
          )
        )}
      </AnimatePresence>
    </CurtainContext.Provider>
  )
}

/**
 * Link que viaja con cortina. Respeta abrir-en-pestaña y modificadores
 * (van directo, sin cortina).
 */
export function CurtainLink({ to, autoReleaseMs = 0, onClick, ...rest }) {
  const { go } = useCurtain()
  return (
    <Link
      to={to}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        go(to, { autoReleaseMs })
      }}
      {...rest}
    />
  )
}
