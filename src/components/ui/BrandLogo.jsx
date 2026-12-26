import { useEffect, useLayoutEffect, useRef } from 'react'
import { cn } from '../../lib/utils'
import { createLogo, FACE_COUNT } from './brandGeometry'
import './BrandLogo.css'

/**
 * Isotipo Kairos: prisma K ↔ cubo original.
 * Conserva size, hoverAnimated, tone, spinToken y className del componente anterior.
 * Props nuevas opcionales: label (nombre accesible), onClick (callback del padre),
 * initialShape ('k' por defecto o 'cube'; solo se lee al montar).
 * El motor manipula exclusivamente los nodos internos del logo mediante su ref.
 * No requiere librerías nuevas ni cambia el layout de LoginScreen o TopBar.
 */
export default function BrandLogo({ size = 96, hoverAnimated = true, tone = 'auto', spinToken = 0, className, label, onClick, initialShape = 'k' }) {
  const root = useRef(null)
  const engine = useRef(null)
  const shape = useRef(initialShape === 'cube' ? 1 : 0)
  // Construir la geometría antes de pintar; destruir RAF y listeners al desmontar.
  useLayoutEffect(() => {
    const instance = createLogo(root.current, size, shape.current)
    engine.current = instance
    return () => { shape.current = instance.shape; instance.destroy(); engine.current = null }
  }, [size])
  // Conservar el disparo programático de la animación por cambio de token.
  useEffect(() => { if (spinToken > 0) engine.current?.toggle() }, [spinToken])
  // Sin label es decorativo; el padre debe aportar el nombre accesible si corresponde.
  return (
    <span ref={root}
      className={cn('inline-flex shrink-0 select-none kairos-prism', tone !== 'auto' && `tone-${tone}`, className)}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      onPointerEnter={hoverAnimated ? () => engine.current?.toggle() : undefined}
      onClick={onClick}
    >
      <span className="kairos-prism__camera">
        <span className="kairos-prism__rotor">
          {Array.from({length: FACE_COUNT}, (_, i) => <span key={i} className={cn('kairos-prism__face', i >= 2 && 'kairos-prism__edge')} />)}
        </span>
      </span>
    </span>
  )
}

