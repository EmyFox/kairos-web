import { useEffect, useRef } from 'react'
import { GripVertical } from 'lucide-react'
import { cn } from '../lib/utils'

const HOLD_DELAY = 650
const ORGANIZE_HOLD_DELAY = 180
const MOVE_TOLERANCE = 10

export default function LongPressCourseCard({
  children,
  courseId,
  ciclo,
  enabled,
  organizeMode,
  dragging,
  dropPosition,
  onDragStart,
  onDragMove,
  onDragEnd,
}) {
  const timerRef = useRef(null)
  const pointerRef = useRef(null)
  const startRef = useRef(null)
  const activeRef = useRef(false)
  const suppressClickRef = useRef(false)
  const nodeRef = useRef(null)

  const clearTimer = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = null
  }

  const reset = () => {
    clearTimer()
    pointerRef.current = null
    startRef.current = null
    activeRef.current = false
  }

  useEffect(() => () => clearTimer(), [])

  const handlePointerDown = (event) => {
    if (!enabled || event.button !== 0) return
    if (event.target.closest('button, input, textarea, select, [role="menuitem"]')) return
    pointerRef.current = event.pointerId
    startRef.current = { x: event.clientX, y: event.clientY }
    const node = event.currentTarget
    timerRef.current = window.setTimeout(() => {
      activeRef.current = true
      suppressClickRef.current = true
      try {
        node.setPointerCapture(event.pointerId)
      } catch {
        // Algunos navegadores móviles capturan el puntero automáticamente.
      }
      if (navigator.vibrate) navigator.vibrate(25)
      onDragStart?.({ x: event.clientX, y: event.clientY })
    }, organizeMode ? ORGANIZE_HOLD_DELAY : HOLD_DELAY)
  }

  const handlePointerMove = (event) => {
    if (event.pointerId !== pointerRef.current || !startRef.current) return
    const distance = Math.hypot(
      event.clientX - startRef.current.x,
      event.clientY - startRef.current.y
    )
    if (!activeRef.current && distance > MOVE_TOLERANCE) {
      clearTimer()
      return
    }
    if (!activeRef.current) return
    event.preventDefault()
    onDragMove?.({ x: event.clientX, y: event.clientY })
  }

  const finish = (event, cancelled = false) => {
    if (event.pointerId !== pointerRef.current) return
    clearTimer()
    if (activeRef.current) {
      event.preventDefault()
      onDragEnd?.({ x: event.clientX, y: event.clientY, cancelled })
      window.setTimeout(() => {
        suppressClickRef.current = false
      }, 0)
    }
    reset()
  }

  return (
    <div
      ref={nodeRef}
      data-course-drop={courseId}
      data-drop-cycle={ciclo}
      className={cn(
        'relative rounded-2xl outline-none transition-[box-shadow,opacity,transform] duration-200',
        enabled && 'select-none',
        dragging && 'z-20 scale-[1.025] opacity-55 shadow-2xl ring-2 ring-brand-500',
        dropPosition === 'before' && 'ring-2 ring-brand-400 ring-offset-4 ring-offset-canvas dark:ring-offset-canvas-dark',
        dropPosition === 'after' && 'shadow-[0_8px_0_-4px_rgb(99_102_241)]'
      )}
      style={{ touchAction: organizeMode ? 'none' : 'pan-y' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finish(event)}
      onPointerCancel={(event) => finish(event, true)}
      onContextMenu={(event) => {
        if (enabled) event.preventDefault()
      }}
      onClickCapture={(event) => {
        if (!suppressClickRef.current) return
        event.preventDefault()
        event.stopPropagation()
      }}
    >
      {children}
      {enabled && organizeMode && (
        <span className="pointer-events-none absolute left-1/2 top-2 z-30 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-bold text-white shadow-lg backdrop-blur">
          <GripVertical className="h-3.5 w-3.5" />
          Mantén y arrastra
        </span>
      )}
    </div>
  )
}
