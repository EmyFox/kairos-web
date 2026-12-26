import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { LoaderCircle, X } from 'lucide-react'
import { cn } from '../../lib/utils'
import Button from '../ui/button'
import Input from '../ui/input'
import Textarea from '../ui/textarea'
import { AREA_COLUMN_HINTS, subjectStages } from './programUtils'

const PRESETS = [0, 25, 50, 75, 100]

function initialStage(subject, areaKey) {
  const stage = subjectStages(subject).find((item) => item.area_key === areaKey)
  return {
    captured: Boolean(stage?.captured),
    progress_percent: String(stage?.captured ? Number(stage.progress_percent) || 0 : 0),
    status_label: stage?.status_label || '',
    notes: stage?.notes || '',
  }
}

function clampPercent(value) {
  return Math.max(0, Math.min(100, Math.round(Number(value) || 0)))
}

function StageEditorFields({ subject, areaKey, initial, saving, error, onCancel, onSave }) {
  const [form, setForm] = useState(() => ({
    progress_percent: initial.progress_percent,
    status_label: initial.status_label,
    notes: initial.notes,
  }))
  const percent = clampPercent(form.progress_percent)
  const dirty = percent !== clampPercent(initial.progress_percent) ||
    form.status_label.trim() !== initial.status_label.trim() ||
    form.notes.trim() !== initial.notes.trim()
  const canSubmit = !saving && (dirty || !initial.captured)
  const label = AREA_COLUMN_HINTS[areaKey] || areaKey

  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const submit = (event) => {
    event.preventDefault()
    if (!canSubmit) return
    onSave({
      status_label: form.status_label.trim(),
      progress_percent: percent,
      notes: form.notes.trim(),
    })
  }

  return (
    <form onSubmit={submit} className="space-y-3.5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={`stage-percent-${subject.course_id}-${areaKey}`} className="text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
            Avance de {label}
          </label>
          <div className="relative w-[76px]">
            <Input
              id={`stage-percent-${subject.course_id}-${areaKey}`}
              data-autofocus
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={form.progress_percent}
              onChange={(event) => setField('progress_percent', event.target.value.replace(/[^\d]/g, '').slice(0, 3))}
              onFocus={(event) => event.target.select()}
              onBlur={() => setField('progress_percent', String(percent))}
              aria-label={`Porcentaje de ${label}`}
              className="h-9 w-full rounded-lg pr-7 text-right text-sm font-extrabold tabular-nums"
            />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-ink/40 dark:text-ink-dark/40" aria-hidden="true">%</span>
          </div>
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={percent}
            onChange={(event) => setField('progress_percent', event.target.value)}
            aria-label={`Ajustar porcentaje de ${label}`}
            className="h-2 min-w-0 flex-1 cursor-pointer accent-brand-600"
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setField('progress_percent', String(preset))}
              aria-pressed={percent === preset}
              className={cn(
                'h-7 min-w-11 rounded-md px-2 text-[11px] font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400',
                percent === preset
                  ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200'
                  : 'bg-surface2/70 text-ink/55 hover:bg-surface2 hover:text-ink dark:bg-surface2-dark/50 dark:text-ink-dark/55 dark:hover:bg-surface2-dark dark:hover:text-ink-dark'
              )}
            >
              {preset}%
            </button>
          ))}
        </div>
      </div>

      <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
        Estatus corto
        <Input
          value={form.status_label}
          onChange={(event) => setField('status_label', event.target.value)}
          maxLength={120}
          placeholder="Ej. Trabajando M2"
          className="mt-1 h-9 rounded-lg text-[13px]"
        />
      </label>

      <label className="block text-[11px] font-bold text-ink/55 dark:text-ink-dark/55">
        Nota del área <span className="font-semibold text-ink/35 dark:text-ink-dark/35">(opcional)</span>
        <Textarea
          value={form.notes}
          onChange={(event) => setField('notes', event.target.value)}
          rows={2}
          maxLength={1000}
          placeholder="Detalle breve para el equipo…"
          className="mt-1 min-h-[60px] rounded-lg text-[13px]"
        />
      </label>

      {error && (
        <p role="alert" className="rounded-lg bg-red-50 px-2.5 py-2 text-xs font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 pt-0.5">
        <Button type="button" variant="outline" size="sm" onClick={onCancel} disabled={saving} className="h-9 rounded-lg px-3 text-xs">
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={!canSubmit} className="h-9 rounded-lg px-3.5 text-xs">
          {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
          {saving ? 'Guardando…' : 'Guardar avance'}
        </Button>
      </div>
    </form>
  )
}

function EditorHeading({ subject, areaKey, onClose, titleId, sheet = false }) {
  const title = sheet ? (
    <DialogPrimitive.Title id={titleId} className="mt-1 block truncate text-[13px] font-bold text-ink dark:text-ink-dark" title={subject.nombre}>
      {subject.nombre}
    </DialogPrimitive.Title>
  ) : (
    <p id={titleId} className="mt-1 truncate text-[13px] font-bold text-ink dark:text-ink-dark" title={subject.nombre}>
      {subject.nombre}
    </p>
  )
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-brand-700 dark:text-brand-300">Editar avance</p>
        {title}
        <p className="mt-0.5 text-[11px] font-semibold text-ink/45 dark:text-ink-dark/45">{AREA_COLUMN_HINTS[areaKey] || areaKey}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar editor de avance"
        className="rounded-lg p-1.5 text-ink/40 transition-colors hover:bg-surface2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:text-ink-dark/40 dark:hover:bg-surface2-dark dark:hover:text-ink-dark"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}

export function StageEditorPopover({ subject, areaKey, anchor, saving, error, onClose, onSave }) {
  const initialRef = useRef(null)
  if (initialRef.current == null) initialRef.current = initialStage(subject, areaKey)
  const panelRef = useRef(null)
  const [pos, setPos] = useState(null)

  useLayoutEffect(() => {
    const panel = panelRef.current
    const rect = anchor?.getBoundingClientRect?.()
    if (!panel || !rect) return
    const width = panel.offsetWidth || 336
    const height = panel.offsetHeight || 380
    const margin = 8
    let left = rect.left + rect.width / 2 - width / 2
    left = Math.max(margin, Math.min(left, window.innerWidth - width - margin))
    let top = rect.bottom + 8
    if (top + height > window.innerHeight - margin) {
      const above = rect.top - height - 8
      top = above >= margin ? above : Math.max(margin, window.innerHeight - height - margin)
    }
    setPos({ left, top })
  }, [anchor])

  useEffect(() => {
    const previousFocus = anchor
    const panel = panelRef.current
    const focusTarget = panel?.querySelector('[data-autofocus]')
    focusTarget?.focus?.()
    focusTarget?.select?.()

    const handlePointer = (event) => {
      if (panelRef.current?.contains(event.target)) return
      if (anchor?.contains?.(event.target)) return
      onClose()
    }
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    const handleScroll = (event) => {
      if (panelRef.current?.contains(event.target)) return
      onClose()
    }
    const handleResize = () => onClose()
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    document.addEventListener('scroll', handleScroll, true)
    window.addEventListener('resize', handleResize)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
      document.removeEventListener('scroll', handleScroll, true)
      window.removeEventListener('resize', handleResize)
      if (previousFocus?.isConnected) previousFocus.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label={`Editar avance de ${AREA_COLUMN_HINTS[areaKey] || areaKey} de ${subject.nombre}`}
      className={cn(
        'uax-pop-in fixed z-[70] w-[336px] rounded-2xl border border-line bg-surface p-4 shadow-popover dark:border-line-dark dark:bg-surface-dark',
        !pos && 'invisible'
      )}
      style={pos ? { left: pos.left, top: pos.top } : undefined}
    >
      <EditorHeading subject={subject} areaKey={areaKey} onClose={onClose} titleId={`stage-editor-title-${subject.course_id}-${areaKey}`} />
      <div className="mt-3">
        <StageEditorFields
          subject={subject}
          areaKey={areaKey}
          initial={initialRef.current}
          saving={saving}
          error={error}
          onCancel={onClose}
          onSave={onSave}
        />
      </div>
    </div>,
    document.body
  )
}

export function StageEditorSheet({ subject, areaKey, saving, error, onClose, onSave }) {
  const initialRef = useRef(null)
  if (initialRef.current == null) initialRef.current = initialStage(subject, areaKey)
  return (
    <DialogPrimitive.Root open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="uax-dialog-overlay fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          aria-describedby={`stage-editor-desc-${subject.course_id}-${areaKey}`}
          className="uax-sheet-up fixed inset-x-0 bottom-0 z-50 max-h-[88dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl outline-none dark:border-line-dark dark:bg-surface-dark"
        >
          <EditorHeading sheet subject={subject} areaKey={areaKey} onClose={onClose} titleId={`stage-sheet-title-${subject.course_id}-${areaKey}`} />
          <DialogPrimitive.Description id={`stage-editor-desc-${subject.course_id}-${areaKey}`} className="sr-only">
            Captura el porcentaje, estatus y nota del área seleccionada.
          </DialogPrimitive.Description>
          <div className="mt-3">
            <StageEditorFields
              subject={subject}
              areaKey={areaKey}
              initial={initialRef.current}
              saving={saving}
              error={error}
              onCancel={onClose}
              onSave={onSave}
            />
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
