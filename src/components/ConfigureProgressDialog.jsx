import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { BookOpen, Gauge, Layers, Search, Settings2 } from 'lucide-react'
import { saveProgress, saveProgressItems } from '../api'
import Button from './ui/button'
import Input from './ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { MODE_LABELS } from './ProgressBadge'
import { statusMeta } from '../lib/statusMeta'
import { cn } from '../lib/utils'

const DEDUCT_STATUSES = ['faltante', 'pendiente', 'en_trabajo', 'correccion']
const GROUP_LABELS = { page: 'Páginas', assignment: 'Tareas' }

function buildItems(resources, existing) {
  const weights = {}
  for (const it of existing || []) {
    weights[`${it.resource_type}:${it.resource_id}`] = it.weight
  }
  return (resources || []).map((resource) => {
    const key = `${resource.resource_type}:${resource.resource_id}`
    return {
      resource_type: resource.resource_type,
      resource_id: resource.resource_id,
      kind: resource.kind || resource.resource_type,
      label: resource.label || resource.resource_id,
      included: key in weights,
      weight: key in weights ? String(weights[key]) : '',
    }
  })
}

export default function ConfigureProgressDialog({ open, onOpenChange, courseId, resources = [], progress, summary, onSaved }) {
  const [mode, setMode] = useState('construccion')
  const [manualPercent, setManualPercent] = useState('')
  const [basePercent, setBasePercent] = useState('100')
  const [deductions, setDeductions] = useState({ faltante: '5', pendiente: '3', en_trabajo: '2', correccion: '2' })
  const [items, setItems] = useState([])
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState(null)

  useEffect(() => {
    if (!open) return
    setMode(progress?.mode || 'construccion')
    setManualPercent(String(progress?.manual_percent ?? 0))
    setBasePercent(String(progress?.base_percent ?? 100))
    const current = progress?.deductions || {}
    setDeductions({
      faltante: String(current.faltante ?? 5),
      pendiente: String(current.pendiente ?? 3),
      en_trabajo: String(current.en_trabajo ?? 2),
      correccion: String(current.correccion ?? 2),
    })
    setItems(buildItems(resources, progress?.items))
    setQuery('')
    setFormError(null)
  }, [open, progress, resources])

  const selected = useMemo(() => items.filter((item) => item.included), [items])
  const totalWeight = useMemo(
    () => Math.round(selected.reduce((acc, item) => acc + (Number(item.weight) || 0), 0) * 100) / 100,
    [selected]
  )

  const preview = useMemo(() => {
    if (mode !== 'correccion') return null
    const counts = summary?.by_status || {}
    let remaining = Number(basePercent) || 0
    const lines = []
    for (const status of DEDUCT_STATUSES) {
      const count = counts[status] || 0
      const deduct = Number(deductions[status]) || 0
      if (count > 0 && deduct > 0) {
        lines.push({ status, count, subtrahend: Math.round(count * deduct * 10) / 10 })
        remaining -= count * deduct
      }
    }
    return { percent: Math.round(Math.max(0, Math.min(100, remaining)) * 10) / 10, lines }
  }, [mode, basePercent, deductions, summary])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (item) => !q || item.label.toLowerCase().includes(q) || item.resource_id.toLowerCase().includes(q)
    const group = (kind) => items.filter((item) => item.kind === kind && match(item))
    return {
      pages: group('page'),
      assignments: group('assignment'),
    }
  }, [items, query])

  const setItem = (key, patch) => {
    setItems((current) => current.map((item) => (item.resource_type === key.resource_type && item.resource_id === key.resource_id ? { ...item, ...patch } : item)))
  }

  const validate = () => {
    if (mode === 'correccion') {
      const values = [basePercent, ...DEDUCT_STATUSES.map((status) => deductions[status])]
      if (values.some((value) => value === '' || value == null || Number.isNaN(Number(value)) || Number(value) < 0 || Number(value) > 100)) {
        return 'La base y los descuentos deben ser números entre 0 y 100.'
      }
      return null
    }
    if (manualPercent === '' || Number.isNaN(Number(manualPercent)) || Number(manualPercent) < 0 || Number(manualPercent) > 100) {
      return 'El porcentaje estimado debe estar entre 0 y 100.'
    }
    if (selected.some((item) => item.weight === '' || Number.isNaN(Number(item.weight)) || Number(item.weight) < 0 || Number(item.weight) > 100)) {
      return 'Revisa los pesos: deben ser números entre 0 y 100.'
    }
    if (totalWeight > 100) {
      return 'La suma de los pesos no puede exceder 100%.'
    }
    return null
  }

  const save = async () => {
    if (busy) return
    const error = validate()
    if (error) {
      setFormError(error)
      return
    }
    setBusy(true)
    setFormError(null)
    try {
      if (mode === 'construccion') {
        await saveProgress(courseId, { mode, manual_percent: Number(manualPercent) })
        await saveProgressItems(
          courseId,
          selected.map((item) => ({ resource_type: item.resource_type, resource_id: item.resource_id, weight: Number(item.weight) }))
        )
      } else {
        await saveProgress(courseId, {
          mode,
          base_percent: Number(basePercent),
          deductions: {
            faltante: Number(deductions.faltante),
            pendiente: Number(deductions.pendiente),
            en_trabajo: Number(deductions.en_trabajo),
            correccion: Number(deductions.correccion),
          },
        })
      }
      toast.success('Avance actualizado')
      onSaved?.()
      onOpenChange(false)
    } catch (err) {
      setFormError(err?.message || 'No se pudo guardar el avance.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Configurar avance de la materia</DialogTitle>
          <DialogDescription>
            Elige cómo se calcula el porcentaje que se muestra en la ficha y dentro de la materia.
          </DialogDescription>
        </DialogHeader>

        <div className="flex rounded-xl border border-line bg-surface p-0.5 dark:border-line-dark dark:bg-surface-dark">
          {Object.entries(MODE_LABELS).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => { setMode(value); setFormError(null) }}
              aria-pressed={mode === value}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors',
                mode === value ? 'bg-brand-500 text-white shadow-sm' : 'text-ink/60 hover:text-ink dark:text-ink-dark/60 dark:hover:text-ink-dark'
              )}
            >
              <Gauge className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        <div className="uax-scrollbar max-h-[min(56vh,520px)] space-y-4 overflow-y-auto pr-1">
          {mode === 'construccion' && (
            <>
              <div className="rounded-xl border border-line bg-canvas p-4 dark:border-line-dark dark:bg-canvas-dark">
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink/60 dark:text-ink-dark/60">
                  Porcentaje estimado
                </label>
                <div className="flex items-center gap-2">
                  <Input type="number" min={0} max={100} step={0.5} value={manualPercent} onChange={(event) => { setManualPercent(event.target.value); setFormError(null) }} aria-label="Porcentaje estimado de avance" />
                  <span className="text-sm font-bold text-ink/60 dark:text-ink-dark/60">%</span>
                </div>
                <p className="mt-2 text-xs text-ink/50 dark:text-ink-dark/50">
                  Escribe cuánto estimas que está construida la materia. El porcentaje mostrado será este valor.
                </p>
              </div>

              <div className="rounded-xl border border-line bg-canvas p-4 dark:border-line-dark dark:bg-canvas-dark">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-ink/60 dark:text-ink-dark/60">
                      Composición del 100%
                    </label>
                    <p className="text-xs text-ink/50 dark:text-ink-dark/50">
                      Marca las páginas y tareas que forman la materia y asigna cuánto vale cada una.
                    </p>
                  </div>
                  <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums', totalWeight === 100 ? 'bg-emerald-100 text-emerald-700 dark:bg-green/15 dark:text-green' : totalWeight > 100 ? 'bg-red-100 text-red-700 dark:bg-red/15 dark:text-red' : 'bg-surface2 text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60')}>
                    {totalWeight} / 100%
                  </span>
                </div>
                <div className="relative mb-3">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40 dark:text-ink-dark/40" />
                  <Input name="buscar-recurso" className="pl-9" placeholder="Buscar página o tarea…" value={query} onChange={(event) => setQuery(event.target.value)} />
                </div>
                {(['page', 'assignment']).map((kind) => {
                  const list = kind === 'page' ? filtered.pages : filtered.assignments
                  if (list.length === 0) return null
                  const GroupIcon = kind === 'page' ? BookOpen : Layers
                  return (
                    <div key={kind} className="mt-3">
                      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink/45 dark:text-ink-dark/45">
                        <GroupIcon className="h-3.5 w-3.5" />
                        {GROUP_LABELS[kind]}
                        <span className="ml-auto rounded-full bg-surface2 px-1.5 py-px text-[10px] dark:bg-surface2-dark">{list.length}</span>
                      </p>
                      <ul className="space-y-1.5">
                        {list.map((item) => (
                          <li key={`${item.resource_type}:${item.resource_id}`} className="flex items-center gap-2.5 rounded-lg border border-line bg-surface px-2.5 py-2 dark:border-line-dark dark:bg-surface-dark">
                            <input
                              type="checkbox"
                              id={`progress-item-${item.resource_type}-${item.resource_id}`}
                              checked={item.included}
                              onChange={(event) => setItem(item, { included: event.target.checked })}
                              className="h-4 w-4 shrink-0 accent-brand-600"
                            />
                            <label htmlFor={`progress-item-${item.resource_type}-${item.resource_id}`} className="min-w-0 flex-1 cursor-pointer truncate text-sm text-ink dark:text-ink-dark" title={item.label}>
                              {item.label}
                            </label>
                            <div className="flex shrink-0 items-center gap-1">
                              <Input
                                type="number"
                                min={0}
                                max={100}
                                step={0.5}
                                value={item.weight}
                                disabled={!item.included}
                                onChange={(event) => setItem(item, { weight: event.target.value })}
                                aria-label={`Peso de ${item.label}`}
                                className="h-8 w-20 px-2 text-right disabled:opacity-40"
                              />
                              <span className="text-xs font-bold text-ink/45 dark:text-ink-dark/45">%</span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )
                })}
                {resources.length === 0 && (
                  <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-ink/40 dark:border-line-dark dark:text-ink-dark/40">
                    No se encontraron páginas ni tareas en esta materia.
                  </p>
                )}
              </div>
            </>
          )}

          {mode === 'correccion' && (
            <>
              <div className="rounded-xl border border-line bg-canvas p-4 dark:border-line-dark dark:bg-canvas-dark">
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink/60 dark:text-ink-dark/60">
                  Base del avance
                </label>
                <div className="flex items-center gap-2">
                  <Input type="number" min={0} max={100} step={0.5} value={basePercent} onChange={(event) => { setBasePercent(event.target.value); setFormError(null) }} aria-label="Base del avance" />
                  <span className="text-sm font-bold text-ink/60 dark:text-ink-dark/60">%</span>
                </div>
                <p className="mt-2 text-xs text-ink/50 dark:text-ink-dark/50">
                  Normalmente 100%: cada pendiente activo resta su valor configurado.
                </p>
              </div>

              <div className="rounded-xl border border-line bg-canvas p-4 dark:border-line-dark dark:bg-canvas-dark">
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-ink/60 dark:text-ink-dark/60">Descuento por pendiente</p>
                <div className="space-y-2">
                  {DEDUCT_STATUSES.map((status) => {
                    const meta = statusMeta(status)
                    const Icon = meta.icon
                    return (
                      <div key={status} className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink/60 dark:text-ink-dark/60">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <label htmlFor={`deduct-${status}`} className="min-w-0 flex-1 text-sm font-semibold text-ink dark:text-ink-dark">
                          {meta.label}
                        </label>
                        <div className="flex shrink-0 items-center gap-1">
                          <Input id={`deduct-${status}`} type="number" min={0} max={100} step={0.5} value={deductions[status]} onChange={(event) => setDeductions((current) => ({ ...current, [status]: event.target.value }))} className="h-8 w-20 px-2 text-right" />
                          <span className="text-xs font-bold text-ink/45 dark:text-ink-dark/45">% c/u</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {preview && (
                <div className="rounded-xl border border-brand-200 bg-brand-50/60 p-4 dark:border-brand-800 dark:bg-brand-950/25">
                  <p className="text-xs font-bold uppercase tracking-wide text-brand-700 dark:text-brand-300">Vista previa</p>
                  <div className="mt-1 flex items-end gap-2">
                    <span className="text-3xl font-bold tabular-nums text-ink dark:text-ink-dark">{preview.percent}%</span>
                    <span className="pb-1 text-xs text-ink/50 dark:text-ink-dark/50">de avance</span>
                  </div>
                  {preview.lines.length > 0 ? (
                    <ul className="mt-2 space-y-1">
                      {preview.lines.map((line) => (
                        <li key={line.status} className="flex items-center gap-2 text-xs text-ink/70 dark:text-ink-dark/70">
                          <span className="min-w-0 flex-1 truncate">{line.count} {statusMeta(line.status).label.toLowerCase()}{line.count === 1 ? '' : 's'}</span>
                          <span className="font-bold tabular-nums text-red-600 dark:text-red">−{line.subtrahend}%</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-ink/50 dark:text-ink-dark/50">Sin pendientes activos: el avance se mantiene en {preview.percent}%.</p>
                  )}
                </div>
              )}
            </>
          )}

          {formError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              {formError}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="button" onClick={save} disabled={busy}>
            <Settings2 className="h-4 w-4" />
            {busy ? 'Guardando…' : 'Guardar avance'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
