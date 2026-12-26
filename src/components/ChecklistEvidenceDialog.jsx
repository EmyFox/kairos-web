import { ExternalLink, RefreshCw, Sparkles } from 'lucide-react'
import { VERDICT_META, formatDateTime } from '../lib/checklist'
import { cn } from '../lib/utils'
import Button from './ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog'

const COUNT_LABELS = {
  module_items: 'ítems',
  pages: 'páginas',
  assignments: 'tareas',
  assignments_with_rubric: 'con rúbrica',
  videos: 'videos',
  images: 'imágenes',
  links: 'enlaces',
  files: 'archivos',
}

export default function ChecklistEvidenceDialog({
  open,
  onOpenChange,
  checklist,
  code,
  onApply,
  onRefresh,
  refreshing,
  error,
}) {
  const criterion = checklist?.evidence?.criteria?.[code] || null
  const verdict = criterion ? VERDICT_META[criterion.verdict] || VERDICT_META.sin_datos : null
  const counts = checklist?.evidence?.counts || {}
  const canvasModule = String(checklist?.module_key || '').startsWith('canvas:')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl overflow-hidden p-0">
        <div className="flex max-h-[min(88vh,760px)] flex-col">
          <header className="flex shrink-0 items-start gap-3 border-b border-line px-5 py-4 pr-14 dark:border-line-dark">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
              <Sparkles className="h-5 w-5" />
            </span>
            <DialogHeader className="min-w-0 flex-1">
              <DialogTitle>Evidencia de Canvas</DialogTitle>
              <DialogDescription>
                Criterio {code || '—'} · {checklist?.module_name || 'Módulo'}
              </DialogDescription>
            </DialogHeader>
          </header>

          <div className="uax-scrollbar min-h-0 flex-1 overflow-y-auto p-5">
            {error && (
              <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700 dark:border-red/30 dark:bg-red/10 dark:text-red">
                {error}
              </div>
            )}

            {!canvasModule && (
              <div className="rounded-xl border border-dashed border-line bg-canvas/50 p-4 text-sm text-ink/65 dark:border-line-dark dark:bg-canvas-dark/30 dark:text-ink-dark/65">
                Esta checklist es de un módulo manual. La evidencia automática solo está disponible para módulos creados desde Canvas.
              </div>
            )}

            {canvasModule && !criterion && (
              <div className="rounded-xl border border-dashed border-line bg-canvas/50 p-5 text-center dark:border-line-dark dark:bg-canvas-dark/30">
                <p className="text-sm font-bold text-ink dark:text-ink-dark">Aún no hay evidencia de este módulo.</p>
                <p className="mt-1 text-xs text-ink/55 dark:text-ink-dark/55">
                  Kairos puede contar tareas, rúbricas, imágenes, videos y enlaces del módulo directamente en Canvas.
                </p>
                <Button type="button" className="mt-3" size="sm" onClick={onRefresh} disabled={refreshing}>
                  <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin motion-reduce:animate-none')} />
                  {refreshing ? 'Revisando Canvas…' : 'Revisar con Canvas'}
                </Button>
              </div>
            )}

            {criterion && (
              <div className="space-y-4">
                <div>
                  <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold', verdict.chip)}>
                    <Sparkles className="h-3.5 w-3.5" />
                    {verdict.label}
                  </span>
                  <p className="mt-2 text-sm leading-relaxed text-ink dark:text-ink-dark">{criterion.summary}</p>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {Object.entries(counts).map(([key, value]) => (
                    <div key={key} className="rounded-lg border border-line bg-canvas/40 px-2.5 py-1.5 dark:border-line-dark dark:bg-canvas-dark/25">
                      <p className="text-base font-bold tabular-nums text-ink dark:text-ink-dark">{value}</p>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink/45 dark:text-ink-dark/45">{COUNT_LABELS[key] || key}</p>
                    </div>
                  ))}
                </div>

                {criterion.details?.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-ink/50 dark:text-ink-dark/50">
                      Detalle ({criterion.details.length})
                    </p>
                    <ul className="space-y-1 rounded-xl border border-line p-2 dark:border-line-dark">
                      {criterion.details.map((detail, index) => (
                        <li key={`${detail.label}-${index}`} className="flex items-start gap-2 rounded-lg px-2 py-1 text-xs text-ink/75 hover:bg-surface2/50 dark:text-ink-dark/75 dark:hover:bg-surface2-dark/40">
                          <span className="min-w-0 flex-1 break-words">{detail.label || detail.url || '—'}</span>
                          {detail.url && (
                            <a
                              href={detail.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 font-bold text-brand-700 hover:underline dark:text-brand-300"
                            >
                              Abrir <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {checklist?.evidence?.partial && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-yellow/30 dark:bg-yellow/10 dark:text-yellow">
                    <p className="font-bold">Evidencia parcial</p>
                    <p className="mt-0.5">Canvas no respondió para todos los recursos. Vuelve a intentarlo más tarde.</p>
                    {checklist.evidence.errors?.length > 0 && (
                      <ul className="mt-1.5 list-disc pl-4">
                        {checklist.evidence.errors.map((error, index) => (
                          <li key={index}>{error.resource}: {error.message}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-ink/45 dark:text-ink-dark/45">
                  Última revisión: {formatDateTime(checklist?.evidence_checked_at) || '—'}. Kairos nunca cambia el estatus sin tu confirmación.
                </p>
              </div>
            )}
          </div>

          <DialogFooter className="shrink-0 border-t border-line px-5 py-3 dark:border-line-dark">
            {criterion && (criterion.verdict === 'cumple' || criterion.verdict === 'no_cumple') && (
              <Button
                type="button"
                size="sm"
                variant={criterion.verdict === 'cumple' ? 'default' : 'danger'}
                onClick={() => onApply(code, criterion.verdict)}
              >
                Aplicar {criterion.verdict === 'cumple' ? 'Cumple' : 'No cumple'}
              </Button>
            )}
            {canvasModule && (
              <Button type="button" size="sm" variant="outline" onClick={onRefresh} disabled={refreshing}>
                <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin motion-reduce:animate-none')} />
                {refreshing ? 'Revisando…' : 'Actualizar evidencia'}
              </Button>
            )}
            <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
