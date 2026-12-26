import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ClipboardList,
  Download,
  Info,
  LoaderCircle,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react'
import {
  getChecklist,
  getChecklists,
  refreshChecklistEvidence,
  removeChecklist,
  updateChecklist,
  updateChecklistItem,
} from '../api'
import { useAuth } from '../auth'
import { useCourse } from '../courseContext'
import {
  CHECKLIST_STEPS,
  ESTADO_META,
  checklistCsv,
  downloadTextFile,
  formatDateTime,
  sanitizeFilename,
  todayIso,
} from '../lib/checklist'
import { cn } from '../lib/utils'
import Button from './ui/button'
import ChecklistEvidenceDialog from './ChecklistEvidenceDialog'
import ChecklistSheet from './ChecklistSheet'
import CreateChecklistDialog from './CreateChecklistDialog'

function Stat({ label, value, tone = 'neutral' }) {
  const tones = {
    neutral: 'text-ink dark:text-ink-dark',
    green: 'text-emerald-700 dark:text-green',
    amber: 'text-amber-700 dark:text-yellow',
    red: 'text-red-700 dark:text-red',
  }
  return (
    <div className="rounded-xl border border-line bg-canvas/40 px-3 py-2 dark:border-line-dark dark:bg-canvas-dark/25">
      <p className={cn('text-lg font-bold tabular-nums leading-none', tones[tone])}>{value}</p>
      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-ink/45 dark:text-ink-dark/45">{label}</p>
    </div>
  )
}

export default function ChecklistView() {
  const { courseId, displayName, course, modules } = useCourse()
  const { checklistId } = useParams()
  const navigate = useNavigate()
  const { can } = useAuth()
  const canManage = can('checklist.manage')

  const [data, setData] = useState(null)
  const [detail, setDetail] = useState(null)
  const [activeId, setActiveId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState(null)
  const [saveState, setSaveState] = useState('idle')
  const [createOpen, setCreateOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [evidenceCode, setEvidenceCode] = useState(null)
  const [evidenceBusy, setEvidenceBusy] = useState(false)
  const [evidenceError, setEvidenceError] = useState(null)

  const routeId = checklistId ? Number(checklistId) : null
  const courseName = displayName || course?.name || ''
  const existingKeys = useMemo(() => (data?.items || []).map((item) => item.module_key), [data])

  const refreshList = useCallback(
    async ({ quiet = false } = {}) => {
      if (!quiet) setLoading(true)
      try {
        const result = await getChecklists(Number(courseId))
        setData(result)
        setError(null)
        window.dispatchEvent(
          new CustomEvent('uax-checklists-changed', { detail: { courseId: Number(courseId) } })
        )
        return result
      } catch (loadError) {
        if (!quiet) setError(loadError?.message || 'No se pudo cargar el checklist de la materia.')
        return null
      } finally {
        if (!quiet) setLoading(false)
      }
    },
    [courseId]
  )

  useEffect(() => {
    refreshList()
  }, [refreshList])

  useEffect(() => {
    if (!data) return
    const ids = data.items.map((item) => item.id)
    const preferred = routeId && ids.includes(routeId) ? routeId : ids[0] ?? null
    if (preferred !== activeId) setActiveId(preferred)
    if (preferred && preferred !== routeId) {
      navigate(`/course/${courseId}/checklist/${preferred}`, { replace: true })
    }
  }, [data, routeId, activeId, navigate, courseId])

  useEffect(() => {
    if (!activeId) {
      setDetail(null)
      return undefined
    }
    let cancelled = false
    setDetail(null)
    setDetailLoading(true)
    setEvidenceError(null)
    getChecklist(activeId)
      .then((value) => {
        if (!cancelled) setDetail(value)
      })
      .catch((loadError) => {
        if (!cancelled) {
          setDetail(null)
          setError(loadError?.message || 'No se pudo cargar la checklist.')
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [activeId])

  const markSaved = () => {
    setSaveState('saved')
    window.setTimeout(() => {
      setSaveState((current) => (current === 'saved' ? 'idle' : current))
    }, 1600)
  }

  const patchItem = async (code, patch) => {
    if (!detail || !canManage) return
    const previous = detail
    setSaveState('saving')
    setDetail((current) =>
      current
        ? {
            ...current,
            items: current.items.map((item) =>
              item.code === code ? { ...item, ...patch } : item
            ),
          }
        : current
    )
    try {
      const updated = await updateChecklistItem(detail.id, code, patch)
      setDetail(updated)
      markSaved()
      refreshList({ quiet: true })
    } catch (saveError) {
      setDetail(previous)
      setSaveState('error')
      toast.error(saveError?.message || 'No se pudo guardar el criterio.')
    }
  }

  const handleStatusChange = (code, status) => {
    const item = detail?.items?.find((entry) => entry.code === code)
    const patch = { status }
    if (status !== 'pendiente' && item && !item.verified_on) patch.verified_on = todayIso()
    patchItem(code, patch)
  }

  const patchChecklist = async (patch) => {
    if (!detail || !canManage) return
    setSaveState('saving')
    try {
      const updated = await updateChecklist(detail.id, patch)
      setDetail(updated)
      markSaved()
      refreshList({ quiet: true })
    } catch (saveError) {
      setSaveState('error')
      toast.error(saveError?.message || 'No se pudo guardar la checklist.')
    }
  }

  const refreshEvidence = async () => {
    if (!detail) return
    setEvidenceBusy(true)
    setEvidenceError(null)
    try {
      const result = await refreshChecklistEvidence(detail.id)
      setDetail(result.checklist)
      toast.success('Evidencia de Canvas actualizada.')
      refreshList({ quiet: true })
    } catch (evidenceFailure) {
      const message = evidenceFailure?.message || 'No se pudo revisar Canvas.'
      setEvidenceError(message)
      toast.error(message)
    } finally {
      setEvidenceBusy(false)
    }
  }

  const applyEvidence = (code, verdict) => {
    handleStatusChange(code, verdict === 'cumple' ? 'cumple' : 'no_cumple')
    setEvidenceCode(null)
    toast.success('Estatus aplicado desde la evidencia.')
  }

  const handleCreated = (result) => {
    setData(result)
    const first = result.items?.[0]
    if (first) navigate(`/course/${courseId}/checklist/${first.id}`)
    if (result.skipped?.length) {
      toast.info(`${result.skipped.length} módulo${result.skipped.length === 1 ? '' : 's'} ya tenían checklist.`)
    }
    toast.success('Checklist creada.')
    window.dispatchEvent(
      new CustomEvent('uax-checklists-changed', { detail: { courseId: Number(courseId) } })
    )
  }

  const remove = async () => {
    if (!detail) return
    const confirmed = window.confirm(
      `¿Eliminar la checklist de “${detail.module_name}”? Se borrarán sus 9 criterios, observaciones y evidencia.`
    )
    if (!confirmed) return
    try {
      await removeChecklist(detail.id)
      toast.success('Checklist eliminada.')
      const result = await refreshList()
      const next = result?.items?.[0]
      if (next) navigate(`/course/${courseId}/checklist/${next.id}`, { replace: true })
      else {
        setDetail(null)
        navigate(`/course/${courseId}/checklist`, { replace: true })
      }
    } catch (removeError) {
      toast.error(removeError?.message || 'No se pudo eliminar la checklist.')
    }
  }

  const printSheet = () => {
    const cleanup = () => document.body.classList.remove('checklist-printing')
    window.addEventListener('afterprint', cleanup, { once: true })
    document.body.classList.add('checklist-printing')
    window.print()
    window.setTimeout(cleanup, 3000)
  }

  const exportCsv = () => {
    if (!detail) return
    const csv = checklistCsv(detail, courseName)
    const filename = `checklist-${sanitizeFilename(courseName)}-${sanitizeFilename(detail.module_name)}.csv`
    downloadTextFile(filename, csv)
  }

  const summary = data?.summary
  const saveLabel =
    saveState === 'saving'
      ? 'Guardando…'
      : saveState === 'saved'
        ? 'Guardado'
        : saveState === 'error'
          ? 'Error al guardar'
          : detail
            ? `Última edición: ${formatDateTime(detail.updated_at)}`
            : ''

  if (loading && !data) {
    return (
      <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 text-center">
        <LoaderCircle className="h-7 w-7 animate-spin text-brand-500 motion-reduce:animate-none" />
        <p className="text-sm font-semibold text-ink/55 dark:text-ink-dark/55">Cargando checklist…</p>
      </div>
    )
  }

  if (error && !data) {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700 dark:border-red/30 dark:bg-red/10 dark:text-red">
        <p className="font-bold">No se pudo cargar el checklist.</p>
        <p className="mt-1 text-sm">{error}</p>
        <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => refreshList()}>
          Reintentar
        </Button>
      </div>
    )
  }

  return (
    <div className="checklist-page space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand-700 dark:text-brand-300">
            Integración en plataforma
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink dark:text-ink-dark">
            Checklist de la materia
          </h1>
          <p className="mt-1 text-sm text-ink/55 dark:text-ink-dark/55">
            {courseName || 'Materia'} · Revisión de texto, tareas, rúbricas y medios
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button type="button" variant="ghost" size="sm" aria-expanded={helpOpen} onClick={() => setHelpOpen((value) => !value)}>
            <Info className="h-4 w-4" />
            Cómo usar
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={printSheet} disabled={!detail}>
            <Printer className="h-4 w-4" />
            Imprimir
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={exportCsv} disabled={!detail}>
            <Download className="h-4 w-4" />
            CSV
          </Button>
          {canManage && (
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Nuevo módulo
            </Button>
          )}
        </div>
      </header>

      {helpOpen && (
        <section className="rounded-2xl border border-brand-200 bg-brand-50/60 p-4 dark:border-brand-900 dark:bg-brand-900/10 print:hidden">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink dark:text-ink-dark">Cómo usar este checklist</h2>
            <button type="button" onClick={() => setHelpOpen(false)} className="rounded-md p-1 text-ink/45 hover:bg-surface2 dark:text-ink-dark/45 dark:hover:bg-surface2-dark" aria-label="Cerrar ayuda">
              <X className="h-4 w-4" />
            </button>
          </div>
          <ol className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {CHECKLIST_STEPS.map((step, index) => (
              <li key={index} className="flex gap-2 text-xs leading-relaxed text-ink/70 dark:text-ink-dark/70">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-500 text-[9px] font-bold text-white">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {summary && summary.modules > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm dark:border-line-dark dark:bg-surface-dark">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <div className="min-w-[11rem] flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wide text-ink/50 dark:text-ink-dark/50">Avance de la materia</p>
              <div className="mt-1 flex items-end gap-2">
                <span className="text-3xl font-bold tabular-nums tracking-tight text-ink dark:text-ink-dark">{Math.round(summary.avance || 0)}%</span>
                <span className="pb-1 text-xs font-semibold text-ink/45 dark:text-ink-dark/45">
                  {summary.total} criterios · {summary.aplicables} aplicables
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface2 dark:bg-surface2-dark">
                <div
                  className={cn(
                    'h-full rounded-full transition-[width] duration-300',
                    summary.avance >= 70 ? 'bg-emerald-500 dark:bg-green' : summary.avance >= 40 ? 'bg-amber-500 dark:bg-yellow' : 'bg-red-500 dark:bg-red'
                  )}
                  style={{ width: `${Math.max(0, Math.min(100, summary.avance || 0))}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Módulos" value={summary.modules} />
              <Stat label="Listos" value={summary.listos} tone="green" />
              <Stat label="En revisión" value={summary.en_revision} tone="amber" />
              <Stat label="Con observaciones" value={summary.con_observaciones} tone="red" />
            </div>
          </div>
        </section>
      )}

      {data && data.items.length > 0 && (
        <div role="tablist" aria-label="Módulos del checklist" className="flex gap-2 overflow-x-auto pb-1 print:hidden">
          {data.items.map((item, index) => {
            const estado = ESTADO_META[item.computed?.estado] || ESTADO_META.en_revision
            const active = item.id === activeId
            return (
              <Link
                key={item.id}
                to={`/course/${courseId}/checklist/${item.id}`}
                role="tab"
                aria-selected={active}
                className={cn(
                  'flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors',
                  active
                    ? 'border-brand-300 bg-brand-50 text-brand-800 shadow-sm dark:border-brand-800 dark:bg-brand-900/20 dark:text-brand-300'
                    : 'border-line bg-surface text-ink/70 hover:border-brand-200 hover:bg-brand-50/40 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/70 dark:hover:border-brand-900 dark:hover:bg-brand-900/10'
                )}
              >
                <span className="rounded-md bg-surface2 px-1.5 py-0.5 text-[9px] font-extrabold tabular-nums text-ink/60 dark:bg-surface2-dark dark:text-ink-dark/60">
                  M{index + 1}
                </span>
                <span className="max-w-[13rem] truncate">{item.module_name}</span>
                <span className={cn('h-2 w-2 rounded-full', estado.dot)} aria-hidden="true" />
                <span className="text-[10px] tabular-nums text-ink/45 dark:text-ink-dark/45">
                  {Math.round(item.computed?.avance || 0)}%
                </span>
              </Link>
            )
          })}
        </div>
      )}

      {!data || data.items.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center dark:border-line-dark dark:bg-surface-dark/60">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
            <ClipboardList className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-ink dark:text-ink-dark">Esta materia todavía no tiene checklist</h2>
          <p className="mx-auto mt-1 max-w-lg text-sm leading-relaxed text-ink/55 dark:text-ink-dark/55">
            Crea una checklist por cada módulo y revisa los 9 criterios del formato UAX: texto, tareas, rúbricas, videos, imágenes, enlaces y recursos.
          </p>
          {canManage ? (
            <Button type="button" className="mt-4" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Crear checklist
            </Button>
          ) : (
            <p className="mt-4 text-xs font-semibold text-ink/45 dark:text-ink-dark/45">
              Pide a un editor o administrador que cree la primera checklist.
            </p>
          )}
        </section>
      ) : (
        <>
          {detail && (
            <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
              <p className={cn('text-[11px] font-semibold', saveState === 'error' ? 'text-red-600 dark:text-red' : 'text-ink/45 dark:text-ink-dark/45')}>
                {saveState === 'saving' && <LoaderCircle className="mr-1 inline h-3 w-3 animate-spin motion-reduce:animate-none" />}
                {saveLabel}
                {detail.designer ? ` · ${detail.designer}` : ''}
              </p>
              <div className="flex items-center gap-2">
                {canManage && (
                  <Button type="button" variant="ghost" size="sm" onClick={remove} className="text-red-600 hover:bg-red-50 dark:text-red hover:bg-red/10">
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar
                  </Button>
                )}
              </div>
            </div>
          )}

          {detailLoading && !detail ? (
            <div className="flex min-h-[35vh] flex-col items-center justify-center gap-3">
              <LoaderCircle className="h-6 w-6 animate-spin text-brand-500 motion-reduce:animate-none" />
              <p className="text-sm font-semibold text-ink/50 dark:text-ink-dark/50">Cargando módulo…</p>
            </div>
          ) : (
            detail && (
              <ChecklistSheet
                checklist={detail}
                courseName={courseName}
                canManage={canManage}
                saving={saveState === 'saving'}
                onPatchChecklist={patchChecklist}
                onPatchItem={patchItem}
                onStatusChange={handleStatusChange}
                onOpenEvidence={(code) => setEvidenceCode(code)}
                onOpenEvidenceAll={refreshEvidence}
                evidenceBusy={evidenceBusy}
              />
            )
          )}
        </>
      )}

      {error && data && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red/30 dark:bg-red/10 dark:text-red">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {canManage && (
        <CreateChecklistDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          courseId={courseId}
          modules={modules}
          existingKeys={existingKeys}
          onCreated={handleCreated}
        />
      )}

      <ChecklistEvidenceDialog
        open={Boolean(evidenceCode)}
        onOpenChange={(next) => {
          if (!next) setEvidenceCode(null)
        }}
        checklist={detail}
        code={evidenceCode}
        onApply={applyEvidence}
        onRefresh={refreshEvidence}
        refreshing={evidenceBusy}
        error={evidenceError}
      />
    </div>
  )
}
