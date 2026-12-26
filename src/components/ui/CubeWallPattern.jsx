import { useMemo } from 'react'
import { getWallTiles } from './CubeWall'

/**
 * Patrón decorativo del muro completo, quieto y tenue: para fondos,
 * sin animación ni JavaScript en marcha. Los tonos salen de `.wallpat-*`
 * (claros) y `.dark .wallpat-*` (oscuros).
 */
export default function CubeWallPattern({ className = '' }) {
  const tiles = useMemo(getWallTiles, [])
  return (
    <svg viewBox="0 0 1870 1007" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" className={className}>
      {tiles.map((tile, index) => (
        <g key={index}>
          <polygon points={tile.top} className="wallpat-top" />
          <polygon points={tile.right} className="wallpat-right" />
          <polygon points={tile.left} className="wallpat-left" />
        </g>
      ))}
    </svg>
  )
}
