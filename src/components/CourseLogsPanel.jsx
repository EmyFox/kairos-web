import { useCallback, useEffect, useState } from 'react'
import { CalendarClock, History, Plus, Trash2, TrendingUp, UserRound, Wrench } from 'lucide-react'
import { addCourseLog, getCourseLogs, removeCourseLog } from '../api'
import { useAuth } from '../auth'
import Button from './ui/button'
import Input from './ui/input'
import Textarea from './ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'

export default function CourseLogsPanel({ courseId, open, onOpenChange }) {
  const { can } = useAuth()
  const canManage = can('course.log.manage')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [method, setMethod] = useState('')

  const load = useCallback(async () => {
    if (!open) return
    setLoading(true)
    try {
      setItems(await getCourseLogs(courseId))
      setError(null)
    } catch (loadError) {
      setError(loadError?.message || 'No se pudo cargar la bitácora de avances.')
    } finally {
      setLoading(false)
    }
  }, [courseId, open])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (open) return
    setShowForm(false)
    setError(null)
  }, [open])

  const submit = async (event) => {
    event.preventDefault()
    if (!title.trim() || busy) return
    setBusy(true)
    setError(null)
    try {
      await addCourseLog({ course_id: Number(courseId), title: title.trim(), details: details.trim() || null, method: method.trim() || null })
      setTitle('')
      setDetails('')
      setMethod('')
      setShowForm(false)
      await load()
    } catch (saveError) {
      setError(saveError?.message || 'No se pudo registrar el avance.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id) => {
    if (!window.confirm('¿Borrar este avance de la bitácora?')) return
    setBusy(true)
    setError(null)
    try {
      await removeCourseLog(id)
      await load()
    } catch (removeError) {
      setError(removeError?.message || 'No se pudo borrar el avance.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl overflow-hidden p-0">
        <div className="flex max-h-[min(88vh,780px)] flex-col">
          <div aria-hidden className="h-1 shrink-0 bg-gradient-to-r from-violet-500 via-brand-500 to-amber-400" />
          <header className="flex shrink-0 items-center gap-3 border-b border-line px-4 py-4 pr-14 dark:border-line-dark sm:px-6 sm:pr-16">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-700 shadow-sm dark:bg-mauve/15 dark:text-mauve"><TrendingUp className="h-6 w-6" /></span>
            <DialogHeader className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><DialogTitle>Avances de la materia</DialogTitle><span className="rounded-full bg-violet-100 px-2.5 py-1 text-[11px] font-bold text-violet-700 dark:bg-mauve/15 dark:text-mauve">{items.length} registro{items.length === 1 ? '' : 's'}</span></div>
              <DialogDescription>Consulta qué cambió, cómo se realizó y cuándo se reportó.</DialogDescription>
            </DialogHeader>
            {canManage && <Button type="button" size="sm" variant={showForm ? 'ghost' : 'accent'} onClick={() => setShowForm((value) => !value)}><Plus className="h-4 w-4" />{showForm ? 'Cancelar' : 'Nuevo avance'}</Button>}
          </header>

          {showForm && canManage && <form onSubmit={submit} className="uax-scrollbar grid shrink-0 gap-3 overflow-y-auto border-b border-line bg-canvas/55 p-4 dark:border-line-dark dark:bg-canvas-dark/25 md:grid-cols-2 sm:p-5">
            <div className="md:col-span-2"><label htmlFor="log-title" className="mb-1.5 block text-xs font-bold text-ink dark:text-ink-dark">Avance realizado</label><Input id="log-title" autoFocus maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ej. Se corrigió la navegación de módulos" /></div>
            <div><label htmlFor="log-details" className="mb-1.5 block text-xs font-bold text-ink dark:text-ink-dark">Qué cambió</label><Textarea id="log-details" rows={3} maxLength={4000} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Describe el resultado o lo que quedó listo…" /></div>
            <div><label htmlFor="log-method" className="mb-1.5 block text-xs font-bold text-ink dark:text-ink-dark">Cómo se realizó</label><Textarea id="log-method" rows={3} maxLength={1000} value={method} onChange={(event) => setMethod(event.target.value)} placeholder="Implementación, revisión y pruebas realizadas…" /></div>
            <div className="flex justify-end md:col-span-2"><Button type="submit" disabled={!title.trim() || busy}>{busy ? 'Guardando…' : 'Guardar avance'}</Button></div>
          </form>}

          {error && <div role="alert" className="mx-4 mt-4 shrink-0 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}

          <div className="uax-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {loading && <div className="py-12 text-center"><TrendingUp className="mx-auto h-8 w-8 animate-pulse text-violet-400 motion-reduce:animate-none" /><p className="mt-3 text-sm font-semibold text-ink/45 dark:text-ink-dark/45">Cargando avances…</p></div>}
            {!loading && items.length === 0 && <div className="rounded-3xl border border-dashed border-line bg-canvas/35 px-6 py-12 text-center dark:border-line-dark dark:bg-canvas-dark/20"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-600 dark:bg-mauve/15 dark:text-mauve"><History className="h-7 w-7" /></span><p className="mt-4 text-sm font-bold text-ink/55 dark:text-ink-dark/55">Todavía no hay avances registrados.</p><p className="mt-1 text-xs text-ink/38 dark:text-ink-dark/38">Los reportes aparecerán aquí en orden cronológico.</p></div>}
            {!loading && <div className="relative space-y-4 before:absolute before:bottom-5 before:left-4 before:top-5 before:w-px before:bg-gradient-to-b before:from-violet-300 before:to-brand-200 dark:before:from-violet-800 dark:before:to-brand-900">
              {items.map((item, index) => <article key={item.id} className="relative ml-12 rounded-2xl border border-line bg-canvas/35 p-4 transition hover:border-violet-200 hover:shadow-sm dark:border-line-dark dark:bg-canvas-dark/20 dark:hover:border-violet-800 sm:p-5">
                <span className="absolute -left-12 top-4 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-surface bg-violet-500 text-white shadow-sm dark:border-surface-dark"><TrendingUp className="h-4 w-4" /><span className="sr-only">Avance {items.length - index}</span></span>
                <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-ink dark:text-ink-dark">{item.title}</h3><div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink/42 dark:text-ink-dark/42"><span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" />{new Date(item.created_at).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</span><span className="inline-flex items-center gap-1"><UserRound className="h-3.5 w-3.5" />{item.author}</span></div></div>{canManage && <button type="button" disabled={busy} onClick={() => remove(item.id)} className="rounded-lg p-2 text-red-500 transition hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/30" aria-label={`Borrar avance: ${item.title}`}><Trash2 className="h-4 w-4" /></button>}</div>
                {item.details && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink/72 dark:text-ink-dark/72">{item.details}</p>}
                {item.method && <div className="mt-3 flex items-start gap-2 rounded-xl bg-violet-50/75 p-3 text-xs leading-relaxed text-violet-900/70 dark:bg-mauve/10 dark:text-mauve/80"><Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-500 dark:text-mauve" /><span><strong>Cómo:</strong> {item.method}</span></div>}
              </article>)}
            </div>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
