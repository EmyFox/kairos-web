/**
 * Mordisco de cubos para la esquina inferior derecha de la ficha:
 * tres cubos isométricos (misma geometría pointy-top del muro y clases
 * `wallpat-*`, así hereda el tema), recortados por el borde de la ficha.
 * Estático y decorativo: sin JS en marcha.
 */

function hexFaces(cx, cy, s) {
  const verts = [-90, -30, 30, 90, 150, 210].map((deg) => {
    const rad = (deg * Math.PI) / 180
    return [cx + s * Math.cos(rad), cy + s * Math.sin(rad)]
  })
  const c = [cx, cy]
  const pts = (list) => list.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ')
  return {
    top: pts([c, verts[0], verts[1], verts[2]]),
    right: pts([c, verts[2], verts[3], verts[4]]),
    left: pts([c, verts[4], verts[5], verts[0]]),
  }
}

// De atrás hacia adelante: el grande muerde desde la esquina.
const CUBES = [hexFaces(105, 45, 26), hexFaces(55, 120, 45), hexFaces(150, 150, 85)]

export default function CubeBite({ className = '' }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" focusable="false" className={className}>
      {CUBES.map((cube, index) => (
        <g key={index}>
          <polygon points={cube.top} className="wallpat-top" />
          <polygon points={cube.right} className="wallpat-right" />
          <polygon points={cube.left} className="wallpat-left" />
        </g>
      ))}
    </svg>
  )
}
