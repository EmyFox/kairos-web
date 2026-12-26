import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useAnimDisabled } from '../../lib/motionPref'
import { useTheme } from '../../theme'
import { paintCubeFaces, wallGridPoints } from './CubeWall'

/**
 * Muro ambiental con barrido de luz: el muro completo y quieto, con una onda
 * diagonal que apenas levanta e ilumina los cubos a su paso (~7.8s por ciclo).
 * Paleta por tema: arena cálida en claro, púrpura del isotipo en oscuro.
 * Decorativo (aria-hidden en uso); con movimiento reducido o apagador,
 * muro quieto sin rAF.
 */

const NS = 'http://www.w3.org/2000/svg'
const W = 1870
const H = 1007
const PERIOD_SECONDS = 7.8

const PALETTES = {
  light: { medium: '#e2a866', dark: '#cf9457', light: '#f9e7c8' },
  dark: { medium: '#87789F', dark: '#66577B', light: '#C8BAD8' },
}

export default function LightSweep({ className = '' }) {
  const reduced = useReducedMotion()
  const animOff = useAnimDisabled()
  const { theme } = useTheme()
  const still = reduced || animOff
  const svgRef = useRef(null)

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return undefined
    const palette = theme === 'dark' ? PALETTES.dark : PALETTES.light
    const root = document.createElementNS(NS, 'g')
    svg.appendChild(root)
    const cells = wallGridPoints().map(({ cx, cy }) => {
      const g = document.createElementNS(NS, 'g')
      paintCubeFaces(g, cx, cy, palette)
      root.appendChild(g)
      return { g, cx, cy, last: -1 }
    })

    let raf = 0
    const cleanup = () => {
      cancelAnimationFrame(raf)
      root.remove()
    }
    if (still) return cleanup

    const tick = (now) => {
      const phase = ((now / 1000) % PERIOD_SECONDS) / PERIOD_SECONDS
      const sweep = phase * 1.45 - 0.22
      for (const cell of cells) {
        const pos = (cell.cx / W) * 0.68 + (cell.cy / H) * 0.32
        const dist = Math.abs(pos - sweep)
        const raw = Math.max(0, 1 - dist / 0.11)
        const e = raw * raw * (3 - 2 * raw)
        if (Math.abs(e - cell.last) < 0.004) continue
        cell.last = e
        const sc = 1 + 0.012 * e
        const dy = -1.8 * e
        cell.g.setAttribute(
          'transform',
          `translate(0 ${dy.toFixed(2)}) translate(${cell.cx} ${cell.cy}) scale(${sc.toFixed(4)}) translate(${-cell.cx} ${-cell.cy})`,
        )
        cell.g.style.filter = `brightness(${(1 + e * 0.12).toFixed(3)})`
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return cleanup
  }, [still, theme])

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
      className={className}
    />
  )
}
