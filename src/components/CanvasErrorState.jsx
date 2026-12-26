import { AlertCircle, RefreshCw } from 'lucide-react'
import { CanvasMark } from './ServiceMarks'
import { cn } from '../lib/utils'

/** Estado de error amable para fallos de Canvas (red, token o contenido). */
export default function CanvasErrorState({ error, onRetry, canvasUrl, className, title, description }) {
  const code = error?.code
  const isAuth = code === 'canvas_auth'
  const isNotFound = code === 'canvas_not_found' || error?.status === 404
  const isConnection = !code || ['canvas_unavailable', 'network', 'timeout'].includes(code)
  const heading = title || (isAuth
    ? 'Canvas rechazó el acceso'
    : isNotFound
      ? 'Este recurso no está disponible en Canvas'
      : isConnection
        ? 'No pudimos conectar con Canvas'
        : 'No se pudo cargar el contenido')
  const detail = description || (isAuth
    ? 'La sesión institucional no es válida o el recurso requiere permisos adicionales. Revisa la configuración e inténtalo de nuevo.'
    : isNotFound
      ? 'Puede que se haya movido o eliminado. Puedes abrirlo directamente en Canvas para verificarlo.'
      : isConnection
        ? 'Puede ser un corte momentáneo de conexión. Revisa tu red e inténtalo de nuevo.'
        : (error?.message || 'Canvas no devolvió el contenido solicitado.'))

  return (
    <div
      role="alert"
      className={cn(
        'rounded-2xl border border-amber-200 bg-amber-50/60 p-5 text-left shadow-sm dark:border-amber-500/25 dark:bg-amber-500/[0.07] sm:p-6',
        className
      )}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" aria-hidden="true">
          <AlertCircle className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold text-ink dark:text-ink-dark">{heading}</p>
          <p className="mt-1 max-w-xl text-sm leading-relaxed text-ink/60 dark:text-ink-dark/60">{detail}</p>
          {(onRetry || canvasUrl) && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reintentar
                </button>
              )}
              {canvasUrl && (
                <a
                  href={canvasUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-canvas-red/25 bg-white/80 px-3.5 text-xs font-bold text-canvas-red-ink transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canvas-red/35 dark:border-canvas-rose/25 dark:bg-transparent dark:text-canvas-rose dark:hover:bg-white/5"
                >
                  <CanvasMark className="h-3.5 w-3.5" />
                  Abrir en Canvas
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
