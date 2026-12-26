import { useEffect, useMemo, useState } from 'react'
import { ClipboardCheck, LoaderCircle, Sparkles } from 'lucide-react'
import {
  CHECKLIST_TITLE,
  ESTADO_META,
  VERDICT_META,
  formatDate,
} from '../lib/checklist'
import { cn } from '../lib/utils'
import ChecklistStatusSelect from './ChecklistStatusSelect'

const SHEET_FONT = "'Century Gothic', 'Trebuchet MS', 'Plus Jakarta Sans', ui-sans-serif, sans-serif"

function MetaField({ label, children, className }) {
  return (
    <div
      className={cn(
        'checklist-meta rounded-md border border-[#e5d9a8] bg-[#FFF2CC] px-3 py-2 dark:border-yellow/25 dark:bg-yellow/10',
        className
      )}
    >
      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#7a6420]/80 dark:text-yellow/70">
        {label}
      </p>
      <div className="mt-0.5 text-sm font-semibold text-[#3b3115] dark:text-ink-dark">{children}</div>
    </div>
  )
}

function EditableText({ value, onSave, disabled, placeholder, maxLength, label }) {
  const [draft, setDraft] = useState(value || '')
  useEffect(() => {
    setDraft(value || '')
  }, [value])
  if (disabled) return <span className="block truncate">{value || '—'}</span>
  return (
    <input
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        const next = draft.trim()
        if (next !== (value || '').trim()) onSave(next)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
      placeholder={placeholder}
      maxLength={maxLength}
      aria-label={label}
      className="w-full bg-transparent text-sm font-semibold text-[#3b3115] outline-none placeholder:text-[#7a6420]/50 dark:text-ink-dark dark:placeholder:text-ink-dark/40"
    />
  )
}

function DateField({ value, onSave, disabled, label }) {
  if (disabled) return <span className="block tabular-nums">{formatDate(value) || '—'}</span>
  return (
    <input
      type="date"
      value={value || ''}
      data-empty={!value}
      onChange={(event) => onSave(event.target.value || null)}
      aria-label={label}
      className="w-full bg-transparent text-sm font-semibold text-[#3b3115] outline-none dark:text-ink-dark [color-scheme:light] dark:[color-scheme:dark]"
    />
  )
}

function ObservationField({ value, onSave, disabled }) {
  const [draft, setDraft] = useState(value || '')
  useEffect(() => {
    setDraft(value || '')
  }, [value])
  if (disabled) {
    return (
      <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink/70 dark:text-ink-dark/70">
        {value || '—'}
      </p>
    )
  }
  return (
    <textarea
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if ((draft || '') !== (value || '')) onSave(draft || null)
      }}
      rows={2}
      maxLength={2000}
      placeholder="Qué falta o qué se corrigió (enlace, captura, recurso)"
      aria-label="Observaciones y evidencia"
      className="w-full resize-y rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs leading-relaxed text-ink outline-none transition-colors placeholder:text-ink/35 hover:border-line focus:border-brand-400 focus:bg-surface focus:ring-2 focus:ring-brand-400/20 dark:text-ink-dark dark:placeholder:text-ink-dark/35 dark:hover:border-line-dark dark:focus:bg-surface-dark"
    />
  )
}

function groupItems(items) {
  const groups = []
  for (const item of items || []) {
    const last = groups[groups.length - 1]
    if (last && last.section === item.section) last.items.push(item)
    else groups.push({ section: item.section, label: item.section_label, items: [item] })
  }
  return groups
}

export default function ChecklistSheet({
  checklist,
  courseName,
  canManage,
  saving,
  onPatchChecklist,
  onPatchItem,
  onStatusChange,
  onOpenEvidence,
  onOpenEvidenceAll,
  evidenceBusy,
}) {
  const groups = useMemo(() => groupItems(checklist?.items), [checklist])
  if (!checklist) return null

  const computed = checklist.computed || {}
  const estado = ESTADO_META[computed.estado] || ESTADO_META.en_revision
  const avance = Math.round(computed.avance ?? 0)
  const canvasModule = String(checklist.module_key || '').startsWith('canvas:')
  const partial = checklist.evidence?.partial

  return (
    <article
      className="checklist-sheet overflow-hidden rounded-2xl border border-line bg-white shadow-sm dark:border-line-dark dark:bg-surface-dark"
      style={{ fontFamily: SHEET_FONT }}
    >
      <header className="checklist-titlebar bg-[#F79646] px-4 py-3 text-center dark:bg-brand-600">
        <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-black/55 dark:text-white/70">
          Universidad Anáhuac · Diseñadores web
        </p>
        <h2 className="mt-0.5 text-base font-bold leading-tight text-[#1a1a1a] dark:text-white sm:text-lg">
          {CHECKLIST_TITLE}
        </h2>
      </header>

      <div className="grid gap-2 border-b border-[#BFBFBF] p-3 dark:border-line-dark sm:grid-cols-2 xl:grid-cols-3">
        <MetaField label="Materia">
          <span className="block truncate" title={courseName}>{courseName || '—'}</span>
        </MetaField>
        <MetaField label="Módulo">
          <EditableText
            value={checklist.module_name}
            onSave={(value) => onPatchChecklist({ module_name: value })}
            disabled={!canManage}
            maxLength={160}
            label="Nombre del módulo"
          />
        </MetaField>
        <MetaField label="Diseñador(a) web">
          <EditableText
            value={checklist.designer || ''}
            onSave={(value) => onPatchChecklist({ designer: value || null })}
            disabled={!canManage}
            maxLength={120}
            placeholder="Nombre de quien revisa"
            label="Diseñador(a) web"
          />
        </MetaField>
        <MetaField label="Fecha de revisión">
          <DateField
            value={checklist.review_date}
            onSave={(value) => onPatchChecklist({ review_date: value })}
            disabled={!canManage}
            label="Fecha de revisión"
          />
        </MetaField>
        <MetaField label="Avance (criterios que cumplen)">
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold tabular-nums leading-none">{avance}%</span>
            <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#e8d9a6] dark:bg-yellow/20" role="presentation">
              <div
                className="h-full rounded-full bg-[#4c9a5f] transition-[width] duration-300 dark:bg-green"
                style={{ width: `${Math.max(0, Math.min(100, avance))}%` }}
              />
            </div>
          </div>
        </MetaField>
        <MetaField label="Estado del módulo">
          <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold leading-tight', estado.chip)}>
            <span className={cn('h-1.5 w-1.5 rounded-full', estado.dot)} aria-hidden="true" />
            {computed.estado_label || estado.label}
          </span>
        </MetaField>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-2.5">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink/55 dark:text-ink-dark/55">
          Verificación
        </h3>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-ink/45 dark:text-ink-dark/45 print:hidden">
          {saving ? (
            <span className="inline-flex items-center gap-1"><LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />Guardando…</span>
          ) : (
            <span className="inline-flex items-center gap-1"><ClipboardCheck className="h-3.5 w-3.5" />Guardado automático</span>
          )}
          {canvasModule && (
            <button
              type="button"
              onClick={onOpenEvidenceAll}
              disabled={evidenceBusy}
              className="inline-flex items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[10px] font-bold text-brand-700 transition-colors hover:bg-brand-100 disabled:opacity-60 dark:border-brand-900 dark:bg-brand-900/20 dark:text-brand-300"
              title="Revisar tareas, rúbricas, imágenes y videos en Canvas"
            >
              {evidenceBusy ? <LoaderCircle className="h-3 w-3 animate-spin motion-reduce:animate-none" /> : <Sparkles className="h-3 w-3" />}
              {checklist.evidence ? 'Actualizar evidencia' : 'Revisar con Canvas'}
            </button>
          )}
        </div>
      </div>

      {partial && (
        <p className="mx-3 mt-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800 dark:border-yellow/30 dark:bg-yellow/10 dark:text-yellow print:hidden">
          Evidencia parcial: Canvas no respondió para todos los recursos. Vuelve a revisar más tarde.
        </p>
      )}

      <div className="overflow-x-auto p-3 print:overflow-visible print:p-0">
        <table className="checklist-table w-full min-w-[980px] border-collapse text-[11px] print:min-w-0">
          <colgroup>
            <col style={{ width: '5%' }} />
            <col style={{ width: '15%' }} />
            <col style={{ width: '34%' }} />
            <col style={{ width: '10%' }} />
            <col style={{ width: '26%' }} />
            <col style={{ width: '10%' }} />
          </colgroup>
          <thead>
            <tr className="checklist-table-head bg-[#D9D9D9] text-[10px] font-bold uppercase tracking-wide text-[#333] dark:bg-surface2-dark dark:text-ink-dark">
              <th scope="col" className="border border-[#BFBFBF] px-2 py-2 text-center dark:border-line-dark">#</th>
              <th scope="col" className="border border-[#BFBFBF] px-2 py-2 text-left dark:border-line-dark">Sección</th>
              <th scope="col" className="border border-[#BFBFBF] px-2 py-2 text-left dark:border-line-dark">Criterio de verificación</th>
              <th scope="col" className="border border-[#BFBFBF] px-2 py-2 text-center dark:border-line-dark">Estatus</th>
              <th scope="col" className="border border-[#BFBFBF] px-2 py-2 text-left dark:border-line-dark">Observaciones / evidencia</th>
              <th scope="col" className="border border-[#BFBFBF] px-2 py-2 text-center dark:border-line-dark">Fecha de verificación</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              group.items.map((item, index) => {
                const evidence = checklist.evidence?.criteria?.[item.code]
                const verdict = evidence ? VERDICT_META[evidence.verdict] || VERDICT_META.sin_datos : null
                return (
                  <tr key={item.code} className="align-top odd:bg-white even:bg-[#faf9f6] dark:odd:bg-surface-dark dark:even:bg-surface2-dark/30">
                    {index === 0 && (
                      <td
                        rowSpan={group.items.length}
                        className="border border-[#BFBFBF] px-2 py-2 text-center align-middle text-[10px] font-bold dark:border-line-dark"
                      >
                        {group.label}
                      </td>
                    )}
                    <td className="border border-[#BFBFBF] px-2 py-2 text-center font-bold tabular-nums dark:border-line-dark">
                      {item.code}
                    </td>
                    <td className="border border-[#BFBFBF] px-2 py-2 leading-relaxed dark:border-line-dark">
                      <p>{item.criterion}</p>
                      {evidence && (
                        <button
                          type="button"
                          onClick={() => onOpenEvidence(item.code)}
                          className={cn(
                            'mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold transition-opacity hover:opacity-80 print:hidden',
                            verdict.chip
                          )}
                          title={evidence.summary}
                        >
                          <Sparkles className="h-2.5 w-2.5" />
                          {verdict.label}
                        </button>
                      )}
                    </td>
                    <td className="border border-[#BFBFBF] px-2 py-2 dark:border-line-dark">
                      <ChecklistStatusSelect
                        value={item.status}
                        onChange={(status) => onStatusChange(item.code, status)}
                        disabled={!canManage}
                        label={`Estatus del criterio ${item.code}`}
                      />
                    </td>
                    <td className="border border-[#BFBFBF] px-1 py-1 dark:border-line-dark">
                      <ObservationField
                        value={item.observation}
                        onSave={(value) => onPatchItem(item.code, { observation: value })}
                        disabled={!canManage}
                      />
                    </td>
                    <td className="border border-[#BFBFBF] px-2 py-2 align-top dark:border-line-dark">
                      <DateField
                        value={item.verified_on}
                        onSave={(value) => onPatchItem(item.code, { verified_on: value })}
                        disabled={!canManage}
                        label={`Fecha de verificación del criterio ${item.code}`}
                      />
                    </td>
                  </tr>
                )
              })
            ))}
          </tbody>
        </table>
      </div>

      <p className="border-t border-[#BFBFBF] px-3 py-2 text-[10px] font-semibold text-ink/55 dark:border-line-dark dark:text-ink-dark/55">
        El módulo está “Listo para liberar” cuando todos los criterios están en Cumple o No aplica.
      </p>
    </article>
  )
}
