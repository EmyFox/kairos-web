import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, ClipboardList, Plus, Trash2 } from 'lucide-react'
import { createChecklists } from '../api'
import { todayIso } from '../lib/checklist'
import { cn } from '../lib/utils'
import Button from './ui/button'
import Input from './ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog'

export default function CreateChecklistDialog({
  open,
  onOpenChange,
  courseId,
  modules,
  existingKeys,
  onCreated,
}) {
  const [selected, setSelected] = useState(() => new Set())
  const [manualModules, setManualModules] = useState([])
  const [manualName, setManualName] = useState('')
  const [designer, setDesigner] = useState('')
  const [reviewDate, setReviewDate] = useState(todayIso())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const wasOpen = useRef(false)

  const canvasModules = useMemo(
    () =>
      (modules || []).map((module, index) => ({
        key: `canvas:${module.id}`,
        name: module.name || `Módulo ${index + 1}`,
        count: Array.isArray(module.items) ? module.items.length : null,
      })),
    [modules]
  )
  const existing = useMemo(() => new Set(existingKeys || []), [existingKeys])

  useEffect(() => {
    if (open && !wasOpen.current) {
      setSelected(new Set(canvasModules.filter((module) => !existing.has(module.key)).map((module) => module.key)))
      setManualModules([])
      setManualName('')
      setDesigner('')
      setReviewDate(todayIso())
      setError(null)
      setBusy(false)
    }
    wasOpen.current = open
  }, [open, canvasModules, existing])

  const toggle = (key) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const addManual = () => {
    const name = manualName.trim()
    if (!name) return
    const key = `manual:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    setManualModules((current) => [...current, { key, name }])
    setSelected((current) => new Set(current).add(key))
    setManualName('')
  }

  const removeManual = (key) => {
    setManualModules((current) => current.filter((module) => module.key !== key))
    setSelected((current) => {
      const next = new Set(current)
      next.delete(key)
      return next
    })
  }

  const totalSelected = selected.size

  const submit = async (event) => {
    event.preventDefault()
    if (!totalSelected || busy) return
    const payloadModules = []
    for (const module of canvasModules) {
      if (selected.has(module.key)) payloadModules.push({ module_key: module.key, module_name: module.name })
    }
    for (const module of manualModules) {
      if (selected.has(module.key)) payloadModules.push({ module_key: module.key, module_name: module.name })
    }
    setBusy(true)
    setError(null)
    try {
      const result = await createChecklists({
        course_id: Number(courseId),
        modules: payloadModules,
        designer: designer.trim() || null,
        review_date: reviewDate || null,
      })
      onCreated(result)
      onOpenChange(false)
    } catch (submitError) {
      setError(submitError?.message || 'No se pudo crear la checklist.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl overflow-hidden p-0">
        <form onSubmit={submit} className="flex max-h-[min(88vh,780px)] flex-col">
          <header className="flex shrink-0 items-start gap-3 border-b border-line px-5 py-4 pr-14 dark:border-line-dark">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
              <ClipboardList className="h-5 w-5" />
            </span>
            <DialogHeader className="min-w-0 flex-1">
              <DialogTitle>Nuevo checklist de módulo</DialogTitle>
              <DialogDescription>
                Elige los módulos de Canvas o agrega uno manual. Cada checklist incluye los 9 criterios del formato UAX.
              </DialogDescription>
            </DialogHeader>
          </header>

          <div className="uax-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wide text-ink/55 dark:text-ink-dark/55">Módulos de Canvas</h3>
                <span className="text-[11px] font-semibold text-ink/40 dark:text-ink-dark/40">{totalSelected} seleccionado{totalSelected === 1 ? '' : 's'}</span>
              </div>
              {canvasModules.length === 0 && (
                <p className="rounded-xl border border-dashed border-line bg-canvas/40 p-3 text-xs text-ink/55 dark:border-line-dark dark:bg-canvas-dark/25 dark:text-ink-dark/55">
                  No se detectaron módulos en Canvas. Puedes agregar uno manual abajo.
                </p>
              )}
              <ul className="space-y-1.5">
                {canvasModules.map((module) => {
                  const already = existing.has(module.key)
                  const checked = selected.has(module.key)
                  return (
                    <li key={module.key}>
                      <label
                        className={cn(
                          'flex items-center gap-3 rounded-xl border px-3 py-2 transition-colors',
                          already
                            ? 'cursor-not-allowed border-line bg-surface2/40 opacity-70 dark:border-line-dark dark:bg-surface2-dark/30'
                            : 'cursor-pointer border-line bg-surface hover:border-brand-300 hover:bg-brand-50/40 dark:border-line-dark dark:bg-surface-dark dark:hover:border-brand-800 dark:hover:bg-brand-900/10',
                          checked && !already && 'border-brand-300 bg-brand-50/60 dark:border-brand-800 dark:bg-brand-900/15'
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={already || checked}
                          disabled={already}
                          onChange={() => toggle(module.key)}
                          className="h-4 w-4 accent-brand-500"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink dark:text-ink-dark">{module.name}</span>
                          <span className="block text-[11px] text-ink/45 dark:text-ink-dark/45">
                            {module.count == null ? 'Módulo de Canvas' : `${module.count} recurso${module.count === 1 ? '' : 's'}`}
                          </span>
                        </span>
                        {already && <span className="shrink-0 rounded-full bg-surface2 px-2 py-0.5 text-[10px] font-bold text-ink/55 dark:bg-surface2-dark dark:text-ink-dark/55">Ya existe</span>}
                        {!already && checked && <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" />}
                      </label>
                    </li>
                  )
                })}
              </ul>
            </section>

            <section>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-ink/55 dark:text-ink-dark/55">Módulo manual</h3>
              <div className="flex gap-2">
                <Input
                  value={manualName}
                  onChange={(event) => setManualName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      addManual()
                    }
                  }}
                  maxLength={160}
                  placeholder="Ej. Cierre de la materia"
                  aria-label="Nombre del módulo manual"
                />
                <Button type="button" variant="outline" onClick={addManual} disabled={!manualName.trim()}>
                  <Plus className="h-4 w-4" />
                  Agregar
                </Button>
              </div>
              {manualModules.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {manualModules.map((module) => (
                    <li key={module.key} className="flex items-center gap-2 rounded-lg border border-line bg-canvas/40 px-3 py-1.5 text-sm dark:border-line-dark dark:bg-canvas-dark/25">
                      <span className="min-w-0 flex-1 truncate">{module.name}</span>
                      <button type="button" onClick={() => removeManual(module.key)} className="rounded p-1 text-red-500 hover:bg-red-50 dark:text-red hover:bg-red/10" aria-label={`Quitar ${module.name}`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="checklist-designer" className="mb-1.5 block text-xs font-bold text-ink dark:text-ink-dark">Diseñador(a) web</label>
                <Input
                  id="checklist-designer"
                  value={designer}
                  onChange={(event) => setDesigner(event.target.value)}
                  maxLength={120}
                  placeholder="Nombre de quien revisa"
                />
              </div>
              <div>
                <label htmlFor="checklist-review-date" className="mb-1.5 block text-xs font-bold text-ink dark:text-ink-dark">Fecha de revisión</label>
                <Input
                  id="checklist-review-date"
                  type="date"
                  value={reviewDate}
                  onChange={(event) => setReviewDate(event.target.value)}
                />
              </div>
            </section>

            {error && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700 dark:border-red/30 dark:bg-red/10 dark:text-red">
                {error}
              </div>
            )}
          </div>

          <DialogFooter className="shrink-0 border-t border-line px-5 py-3 dark:border-line-dark">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={!totalSelected || busy}>
              {busy ? 'Creando…' : `Crear ${totalSelected || ''} checklist${totalSelected === 1 ? '' : 's'}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
