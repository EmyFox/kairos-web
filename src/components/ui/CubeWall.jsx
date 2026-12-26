import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useAnimDisabled } from '../../lib/motionPref'
import { useTheme } from '../../theme'

/**
 * Muro de cubos isométricos como cortina de carga (construcción + pausa +
 * destrucción, sin tocar la pieza original).
 * - Fase `cover`: el muro sube desde abajo hasta completarse y aguanta.
 * - Fase `drop`: colapsa y, al caer, el telón se vuelve transparente para
 *   revelar la página ya cargada detrás.
 * Con movimiento reducido muestra una imagen quieta. Solo anima el atributo
 * `transform` de cada cubo (más la opacidad del telón); la sombra es estática.
 */

const W = 1870
const H = 1007
const S = 136.6
const ROT = (-15 * Math.PI) / 180
const ANCHOR_X = 519.0
const ANCHOR_Y = 417.0
// Timeline de la pieza: 0-0.28 construcción, 0.28-0.48 pausa, 0.48-1 destrucción.
const BUILD_END = 0.28
const HOLD_END = 0.48
// Ritmos (progreso/segundo): subida visible ~1.1s, alcance rápido, caída ~1.4s.
const BUILD_RATE = 0.26
const CATCHUP_RATE = 0.9
const DROP_RATE = 0.38

// Por tema: naranja de marca en claro, púrpura del isotipo en oscuro.
// clara = izquierda, media = superior-derecha, oscura = inferior-derecha.
const PALETTES = {
  light: { medium: '#ff9e38', dark: '#c05e00', light: '#ffdca8' },
  dark: { medium: '#87789F', dark: '#66577B', light: '#C8BAD8' },
}

const NS = 'http://www.w3.org/2000/svg'
const BASE_ANGLES = [-90, -30, 30, 90, 150, 210]

function rotate(x, y) {
  const c = Math.cos(ROT)
  const s = Math.sin(ROT)
  return [x * c - y * s, x * s + y * c]
}

const VERTEX_OFFSETS = BASE_ANGLES.map((a) => {
  const rad = (a * Math.PI) / 180
  return rotate(S * Math.cos(rad), S * Math.sin(rad))
})

function centerFor(q, r) {
  let x = Math.sqrt(3) * S * (q + r / 2)
  let y = 1.5 * S * r
  ;[x, y] = rotate(x, y)
  return [ANCHOR_X + x, ANCHOR_Y + y]
}

function pointsStr(points) {
  return points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
}

/** Puntos centrales de todos los cubos del muro (misma malla de la pieza). */
export function wallGridPoints() {
  const points = []
  for (let r = -9; r <= 9; r++) {
    for (let q = -11; q <= 12; q++) {
      const [cx, cy] = centerFor(q, r)
      if (cx < -2 * S || cx > W + 2 * S || cy < -2 * S || cy > H + 2 * S) continue
      points.push({ cx, cy })
    }
  }
  return points
}

/** Tres caras de un cubo (superior-derecha, inferior-derecha, izquierda). */
export function paintCubeFaces(group, cx, cy, palette) {
  const v = VERTEX_OFFSETS.map(([dx, dy]) => [cx + dx, cy + dy])
  const c = [cx, cy]
  addPolygon(group, [c, v[0], v[1], v[2]], palette.medium)
  addPolygon(group, [c, v[2], v[3], v[4]], palette.dark)
  addPolygon(group, [c, v[4], v[5], v[0]], palette.light)
}

/**
 * Mosaico estático del muro completo (misma geometría de la pieza),
 * para fondos decorativos sin animación.
 */
export function getWallTiles() {
  const tiles = []
  for (let r = -9; r <= 9; r++) {
    for (let q = -11; q <= 12; q++) {
      const [cx, cy] = centerFor(q, r)
      if (cx < -2 * S || cx > W + 2 * S || cy < -2 * S || cy > H + 2 * S) continue
      const v = VERTEX_OFFSETS.map(([dx, dy]) => [cx + dx, cy + dy])
      const c = [cx, cy]
      tiles.push({
        top: pointsStr([c, v[0], v[1], v[2]]),
        right: pointsStr([c, v[2], v[3], v[4]]),
        left: pointsStr([c, v[4], v[5], v[0]]),
      })
    }
  }
  return tiles
}

function addPolygon(g, points, fill) {
  const p = document.createElementNS(NS, 'polygon')
  p.setAttribute('points', pointsStr(points))
  p.setAttribute('fill', fill)
  g.appendChild(p)
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v))
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3)
}

/**
 * Contenido centrado sobre el muro: eslogan opcional y mensaje, sin marca.
 * Presentacional; el `role="status"` vive en el contenedor padre.
 */
export function WallOverlay({ tagline = null, message }) {
  return (
    <div className="relative flex flex-col items-center px-6 text-center">
      {tagline && (
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700 dark:text-brand-300">{tagline}</p>
      )}
      <p className="mt-3 text-sm text-ink/60 dark:text-ink-dark/60">{message}</p>
    </div>
  )
}

export default function CubeWall({ className = '', label = 'Cargando, muro de cubos en movimiento', cover = false, bare = false, phase = 'cover', pace = 'normal', startAt = 0, onDone = null, onCoverReady = null }) {
  const reduced = useReducedMotion()
  const animOff = useAnimDisabled()
  const { theme } = useTheme()
  const palette = theme === 'dark' ? PALETTES.dark : PALETTES.light
  // Movimiento reducido del SO o apagador del perfil: imagen quieta.
  const still = reduced || animOff
  const svgRef = useRef(null)
  const bgRef = useRef(null)
  // Fase, ritmo y callbacks por ref: cambiarlos no reconstruye los cubos.
  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const paceRef = useRef(pace)
  paceRef.current = pace
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone
  const onCoverReadyRef = useRef(onCoverReady)
  onCoverReadyRef.current = onCoverReady

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return undefined

    const fgLayer = document.createElementNS(NS, 'g')
    const fallingLayer = document.createElementNS(NS, 'g')
    svg.appendChild(fgLayer)
    // Todo cubo desprendido pasa aquí para dibujarse POR DELANTE del muro.
    svg.appendChild(fallingLayer)

    const cells = []
    for (const { cx, cy } of wallGridPoints()) {
      const g = document.createElementNS(NS, 'g')
      paintCubeFaces(g, cx, cy, palette)
      g.style.filter = 'drop-shadow(0px 8px 8px rgba(0,0,0,.10))'
      fgLayer.appendChild(g)
      cells.push({ cx, cy, group: g, order: 0, duration: 0, drift: 0, rot: 0 })
    }

    // Orden de la pieza: arriba-izquierda primero, abajo-derecha al final.
    const scores = cells.map((cell) => (1 - cell.cy / H) * 0.62 + (cell.cx / W) * 0.38)
    const minScore = Math.min(...scores)
    const maxScore = Math.max(...scores)
    cells.forEach((cell, i) => {
      cell.order = (scores[i] - minScore) / (maxScore - minScore)
      cell.duration = 0.14 + ((i % 4) * 0.006)
      cell.rot = ((i % 5) - 2) * 1.0
      cell.drift = ((i % 3) - 1) * 5
    })

    const paintCell = (cell, dx, dy, angle, scale) => {
      cell.group.setAttribute(
        'transform',
        `translate(${dx.toFixed(2)} ${dy.toFixed(2)}) ` +
          `translate(${cell.cx.toFixed(2)} ${cell.cy.toFixed(2)}) ` +
          `rotate(${angle.toFixed(2)}) scale(${scale.toFixed(4)}) ` +
          `translate(${(-cell.cx).toFixed(2)} ${(-cell.cy).toFixed(2)})`,
      )
    }

    const resetCell = (cell) => {
      if (cell.group.parentNode !== fgLayer) fgLayer.appendChild(cell.group)
      cell.group.setAttribute('transform', '')
    }

    // Port fiel del timeline de la pieza (solo cambia el ritmo, vía `p`).
    const setProgress = (p) => {
      cells.forEach((cell) => {
        if (p < BUILD_END) {
          const bp = p / BUILD_END
          const start = (1 - cell.order) * 0.78
          const u = clamp((bp - start) / 0.22, 0, 1)
          if (cell.group.parentNode !== fgLayer) fgLayer.appendChild(cell.group)
          paintCell(cell, 0, ((H - cell.cy) + S * 2.8) * (1 - u), 0, 1)
          return
        }
        if (p < HOLD_END) {
          resetCell(cell)
          return
        }
        const dp = (p - HOLD_END) / (1 - HOLD_END)
        const start = cell.order * 0.75
        const u = clamp((dp - start) / cell.duration, 0, 1)
        if (u <= 0) {
          resetCell(cell)
          return
        }
        if (cell.group.parentNode !== fallingLayer) fallingLayer.appendChild(cell.group)
        paintCell(cell, cell.drift * u, ((H - cell.cy) + S * 3.1) * (u * u), cell.rot * u, 1 + 0.035 * u)
      })
    }

    // Telón opaco mientras el muro existe; se disuelve con la destrucción.
    const paintCurtain = (p) => {
      if (!bgRef.current) return
      const opacity = p <= HOLD_END ? 1 : 1 - easeOutCubic((p - HOLD_END) / (1 - HOLD_END))
      bgRef.current.setAttribute('opacity', opacity.toFixed(3))
    }

    let raf = 0
    let doneFired = false
    let coverFired = false
    const fireCoverReady = () => {
      if (coverFired) return
      coverFired = true
      onCoverReadyRef.current?.()
    }
    const cleanup = () => {
      cancelAnimationFrame(raf)
      // Solo las capas generadas (el rectángulo telón lo gestiona React).
      fgLayer.remove()
      fallingLayer.remove()
    }

    const initial = clamp(startAt, 0, 1)
    if (still) {
      // Imagen quieta: muro completo cubriendo, o todo revelado si ya terminó.
      const frame = phaseRef.current === 'drop' ? 1 : Math.max(initial, BUILD_END)
      setProgress(frame)
      paintCurtain(frame)
      fireCoverReady()
      return cleanup
    }

    let progress = initial
    let last = null
    setProgress(progress)
    paintCurtain(progress)
    const tick = (ts) => {
      if (last == null) last = ts
      const dt = Math.min((ts - last) / 1000, 0.1)
      last = ts
      // Ritmo rápido cuando el destino ya se vio: misma coreografía, ~1.9×.
      // Las compuertas (cover-ready, datos) no dependen del ritmo.
      const mult = paceRef.current === 'fast' ? 1.9 : 1
      let settled = false
      if (phaseRef.current === 'drop') {
        // Sin saltos: si aún no se armó, lo completa rápido y luego destruye.
        if (progress < HOLD_END) progress = Math.min(HOLD_END, progress + dt * CATCHUP_RATE * mult)
        else if (progress < 1) progress = Math.min(1, progress + dt * DROP_RATE * mult)
        else settled = true
        if (progress >= 1 && !doneFired) {
          doneFired = true
          onDoneRef.current?.()
        }
      } else if (progress < HOLD_END) {
        progress = Math.min(HOLD_END, progress + dt * BUILD_RATE * mult)
      } else {
        settled = true
      }
      if (!settled) {
        setProgress(progress)
        paintCurtain(progress)
        if (progress >= BUILD_END) fireCoverReady()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return cleanup
  }, [palette, still, startAt])

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio={cover ? 'xMidYMid slice' : 'xMidYMid meet'}
      role="img"
      aria-label={label}
      className={className}
    >
      {!bare && <rect ref={bgRef} x="0" y="0" width={W} height={H} className="cubewall-bg" opacity="1" />}
    </svg>
  )
}
