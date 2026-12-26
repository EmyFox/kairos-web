import { useSyncExternalStore } from 'react'

/**
 * Preferencia de animaciones del usuario (`cv-anim-off` en localStorage).
 * - Añade/quita `.cv-no-anim` en <html> (mata transiciones y animaciones CSS).
 * - Combinada con `MotionConfig reducedMotion="always"` apaga Framer Motion.
 * - Los motores propios (p. ej. CubeWall) la leen como quieto forzado.
 */

const KEY = 'cv-anim-off'
const listeners = new Set()

let disabled = false
try {
  disabled = window.localStorage.getItem(KEY) === '1'
} catch {
  disabled = false
}

const apply = () => {
  try {
    window.document.documentElement.classList.toggle('cv-no-anim', disabled)
  } catch {
    /* sin DOM */
  }
}

export const isAnimDisabled = () => disabled

export const setAnimDisabled = (value) => {
  disabled = Boolean(value)
  try {
    window.localStorage.setItem(KEY, disabled ? '1' : '0')
  } catch {
    /* sin almacenamiento */
  }
  apply()
  listeners.forEach((listener) => listener())
}

const subscribeAnim = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useAnimDisabled = () => useSyncExternalStore(subscribeAnim, isAnimDisabled, isAnimDisabled)

// Estado inicial antes del primer pintado.
apply()
