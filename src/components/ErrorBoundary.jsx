import { Component } from 'react'
import CanvasErrorState from './CanvasErrorState'

/** Evita que un error de render deje la vista en blanco. */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    // El detalle queda en la consola del navegador para diagnóstico local.
    console.error('Error de render en Kairos:', error, info?.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center px-4 py-10">
          <div className="w-full max-w-xl">
            <CanvasErrorState
              error={this.state.error}
              title="Algo salió mal al mostrar esta vista"
              description="Ocurrió un error inesperado en la interfaz. Puedes recargar la página o volver al inicio; tus comentarios y avances están guardados."
              onRetry={() => window.location.reload()}
            />
            <div className="mt-3 text-center">
              <a
                href="/"
                className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3.5 text-xs font-bold text-ink/65 transition-colors hover:bg-surface2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/65 dark:hover:bg-surface2-dark"
              >
                Volver al inicio
              </a>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
