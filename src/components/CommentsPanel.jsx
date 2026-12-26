import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, ExternalLink, MessageSquarePlus, Pencil, Reply, Trash2, Wand2 } from 'lucide-react'
import { addComment, getComments, removeComment, updateComment } from '../api'
import { useAuth } from '../auth'
import { useCourse } from '../courseContext'
import { TRACKING_STATUSES, statusMeta } from '../lib/statusMeta'
import { STATUS_LABEL, suggestStatus } from '../lib/suggestStatus'
import { EASE_OUT } from '../lib/motion'
import Badge from './ui/badge'
import Button from './ui/button'
import Input from './ui/input'
import Textarea from './ui/textarea'
import AnnotationMeta from './AnnotationMeta'
import MentionText from './MentionText'
import MentionTextarea from './MentionTextarea'
import { toast } from 'sonner'

export default function CommentsPanel({ resourceType, resourceId, courseId, onCreated }) {
  const { can } = useAuth()
  const { commentFocus } = useCourse()
  const reduced = useReducedMotion()
  const canWrite = can('comment.write')
  const canModerate = can('comment.moderate')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [collapsed, setCollapsed] = useState(true)
  const [kind, setKind] = useState('comentario')
  const [text, setText] = useState('')
  const [status, setStatus] = useState('pendiente')
  const [notionUrl, setNotionUrl] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editingText, setEditingText] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [replyText, setReplyText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [highlightId, setHighlightId] = useState(null)
  const listRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setItems(await getComments(resourceType, resourceId, courseId))
      setError(null)
    } catch (loadError) {
      setError(loadError?.message || 'No se pudieron cargar las anotaciones.')
    } finally {
      setLoading(false)
    }
  }, [resourceType, resourceId, courseId])

  useEffect(() => { load() }, [load])

  // Si llegan desde Seguimiento a un comentario general, abre el panel para poder revelarlo.
  useEffect(() => {
    if (commentFocus?.id) setCollapsed(false)
  }, [commentFocus])

  useEffect(() => {
    if (!commentFocus?.id) return undefined
    let cancelled = false
    const reveal = () => {
      if (cancelled) return
      const node = listRef.current?.querySelector(`[data-comment-id="${commentFocus.id}"]`)
      if (!node) return false
      node.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setHighlightId(commentFocus.id)
      window.setTimeout(() => { if (!cancelled) setHighlightId((current) => (current === commentFocus.id ? null : current)) }, 2600)
      return true
    }
    if (!reveal()) {
      const retry = window.setInterval(() => { if (reveal()) window.clearInterval(retry) }, 250)
      const stop = window.setTimeout(() => window.clearInterval(retry), 6000)
      return () => { cancelled = true; window.clearInterval(retry); window.clearTimeout(stop) }
    }
    return () => { cancelled = true }
  }, [commentFocus])

  const generalItems = useMemo(() => {
    const roots = items.filter((item) => !item.element_id && item.anchor_x == null && !item.parent_id)
    const byId = new Map(items.map((item) => [String(item.id), item]))
    // Toda respuesta cuelga de su raíz (aunque responda a otra respuesta).
    const rootOf = (item) => {
      let current = item
      const seen = new Set([String(current.id)])
      while (current.parent_id && byId.has(String(current.parent_id)) && !seen.has(String(current.parent_id))) {
        seen.add(String(current.parent_id))
        current = byId.get(String(current.parent_id))
      }
      return current
    }
    const childrenByRoot = new Map()
    for (const item of items) {
      if (!item.parent_id) continue
      const root = rootOf(item)
      if (String(root.id) === String(item.id)) continue
      const key = String(root.id)
      if (!childrenByRoot.has(key)) childrenByRoot.set(key, [])
      childrenByRoot.get(key).push(item)
    }
    return roots.map((root) => ({ ...root, _children: childrenByRoot.get(String(root.id)) || [] }))
  }, [items])
  const suggestion = useMemo(() => suggestStatus(text), [text])
  const showSuggestion =
    text.trim().length > 3 &&
    suggestion &&
    (kind === 'comentario' ? suggestion.status !== 'comentario' : suggestion.status !== status)
  const applySuggestion = () => {
    if (!suggestion) return
    if (suggestion.status === 'comentario') setKind('comentario')
    else {
      setKind('pendiente')
      if (TRACKING_STATUSES.includes(suggestion.status)) setStatus(suggestion.status)
    }
  }
  const inlineCount = items.length - items.filter((item) => item.parent_id).length - generalItems.length

  const runMutation = async (operation) => {
    if (busy) return false
    setBusy(true)
    setError(null)
    try {
      await operation()
      await load()
      onCreated?.()
      return true
    } catch (mutationError) {
      setError(mutationError?.message || 'No se pudo completar la operación.')
      return false
    } finally {
      setBusy(false)
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!text.trim()) return
    const saved = await runMutation(() => addComment({
      resource_type: resourceType,
      resource_id: resourceId,
      text: text.trim(),
      status: kind === 'comentario' ? 'comentario' : status,
      course_id: courseId ? Number(courseId) : undefined,
      notion_url: kind === 'pendiente' ? notionUrl.trim() || undefined : undefined,
      anchor_kind: 'resource',
    }))
    if (saved) {
      setText('')
      setNotionUrl('')
      const typeLabel = { page: 'la página', assignment: 'la tarea', module: 'el módulo', module_item: 'el recurso' }[resourceType] || 'el recurso'
      toast.success(kind === 'comentario' ? `Comentario creado en ${typeLabel}` : `Pendiente creado en ${typeLabel}`, { description: kind === 'pendiente' ? statusMeta(status).label : undefined })
    }
  }

  const saveEdit = async (item) => {
    if (!editingText.trim()) return
    const saved = await runMutation(() => updateComment(item.id, { text: editingText.trim() }))
    if (saved) { setEditingId(null); toast.success('Anotación actualizada') }
  }

  const remove = async (item) => {
    if (!window.confirm('¿Eliminar esta anotación? Podrás deshacerlo desde el aviso.')) return
    const removed = await runMutation(() => removeComment(item.id))
    if (removed) toast.success('Anotación eliminada', { action: { label: 'Deshacer', onClick: async () => { try { await addComment({ resource_type: item.resource_type, resource_id: String(item.resource_id), course_id: item.course_id == null ? undefined : Number(item.course_id), element_id: item.element_id || undefined, text: item.text, status: item.status, notion_url: item.notion_url || undefined, anchor_x: item.anchor_x ?? undefined, anchor_y: item.anchor_y ?? undefined, anchor_kind: item.anchor_kind || 'resource', parent_id: item.parent_id ?? undefined }); await load(); onCreated?.(); toast.success('Anotación restaurada') } catch (restoreError) { toast.error('No se pudo restaurar la anotación.', { description: restoreError?.message }) } } } })
  }

  const changeStatus = async (item, nextStatus) => {
    if (item.status === nextStatus) return
    const saved = await runMutation(() => updateComment(item.id, { status: nextStatus }))
    if (saved) toast.success(`Estado actualizado: ${statusMeta(nextStatus).label}`)
  }

  const submitReply = async (event, target) => {
    event.preventDefault()
    if (!replyText.trim() || !target) return
    const saved = await runMutation(() => addComment({
      resource_type: resourceType,
      resource_id: resourceId,
      text: replyText.trim(),
      status: 'comentario',
      course_id: courseId ? Number(courseId) : undefined,
      anchor_kind: 'resource',
      parent_id: target.id,
    }))
    if (saved) {
      setReplyText('')
      setReplyTo(null)
      toast.success(`Respuesta publicada para ${target.author || 'el comentario'}`)
    }
  }

  const replyForm = (target) => (
    <form onSubmit={(event) => submitReply(event, target)} className="mt-3 rounded-xl border border-line bg-surface p-3 dark:border-line-dark dark:bg-surface-dark">
      <p className="text-xs font-bold text-ink/60 dark:text-ink-dark/60">
        Responder a {target.author || 'este comentario'}
      </p>
      <MentionTextarea rows={2} className="mt-2" value={replyText} onChange={(event) => setReplyText(event.target.value)} placeholder="Escribe tu respuesta… (usa @ para mencionar)" />
      <div className="mt-2 flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => { setReplyTo(null); setReplyText('') }}>Cancelar</Button>
        <Button type="submit" size="sm" disabled={busy || !replyText.trim()}><Reply className="h-3.5 w-3.5" />{busy ? 'Publicando…' : 'Responder'}</Button>
      </div>
    </form>
  )

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-line bg-surface dark:border-line-dark dark:bg-surface-dark" aria-labelledby="resource-comments-title">
      <header className="border-b border-line px-5 py-4 dark:border-line-dark">
        <h2 id="resource-comments-title" className="text-lg font-bold text-ink dark:text-ink-dark">
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-expanded={!collapsed}
            aria-controls="resource-comments-body"
            className="flex w-full items-center gap-2 rounded-lg text-left transition-colors duration-200 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:text-brand-300"
          >
            Conversación general
            {generalItems.length > 0 && <Badge variant="surface">{generalItems.length}</Badge>}
            <ChevronDown aria-hidden="true" className={`ml-auto h-4 w-4 shrink-0 text-ink/45 transition-transform duration-200 motion-reduce:transition-none dark:text-ink-dark/45 ${collapsed ? '' : 'rotate-180'}`} />
          </button>
        </h2>
        {!collapsed && (
          <>
            <p className="mt-1 text-sm text-ink/55 dark:text-ink-dark/55">Observaciones sobre el recurso completo. Para señalar una parte exacta, usa “Comentario” o “Pendiente” en la barra inferior.</p>
            {inlineCount > 0 && <p className="mt-2 text-xs font-semibold text-brand-700 dark:text-brand-300">Además hay {inlineCount} anotación{inlineCount === 1 ? '' : 'es'} directamente sobre el contenido.</p>}
          </>
        )}
      </header>

      {!collapsed && (
        <motion.div
          id="resource-comments-body"
          initial={reduced ? undefined : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={reduced ? { duration: 0 } : { duration: 0.2, ease: EASE_OUT }}
        >
      <div className="p-5">
        {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}

        <div className="space-y-3" ref={listRef}>
          {loading && <div className="rounded-xl bg-surface2 p-4 text-sm text-ink/45 dark:bg-surface2-dark dark:text-ink-dark/45">Cargando conversación…</div>}
          {!loading && generalItems.length === 0 && <div className="rounded-xl border border-dashed border-line p-4 text-sm text-ink/45 dark:border-line-dark dark:text-ink-dark/45">Aún no hay comentarios generales.</div>}
          {generalItems.map((item) => {
            const meta = statusMeta(item.status)
            const StatusIcon = meta.icon
            const isEditing = editingId === item.id
            const highlighted = highlightId === item.id
            return (<Fragment key={item.id}>
              <article data-comment-id={item.id} className={`rounded-xl border bg-canvas p-4 transition-shadow duration-300 dark:bg-canvas-dark ${highlighted ? 'border-brand-400 ring-2 ring-brand-300/70 dark:border-brand-500 dark:ring-brand-500/50' : 'border-line dark:border-line-dark'}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={meta.variant}><StatusIcon className="h-3.5 w-3.5" />{meta.label}</Badge>
                </div>
                <AnnotationMeta item={item} className="mt-2" />
                {isEditing ? (
                  <div className="mt-3">
                    <Textarea rows={3} value={editingText} onChange={(event) => setEditingText(event.target.value)} />
                    <div className="mt-2 flex justify-end gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setEditingId(null)}>Cancelar</Button>
                      <Button type="button" size="sm" disabled={busy || !editingText.trim()} onClick={() => saveEdit(item)}>Guardar cambios</Button>
                    </div>
                  </div>
                ) : (
                  <MentionText text={item.text} className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink dark:text-ink-dark" />
                )}
                {item.notion_url && <a href={item.notion_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:underline dark:text-violet-300"><ExternalLink className="h-3.5 w-3.5" />Abrir referencia</a>}
                {canModerate && !isEditing && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {item.status !== 'comentario' && TRACKING_STATUSES.map((value) => {
                      const optionMeta = statusMeta(value)
                      const OptionIcon = optionMeta.icon
                      return <button key={value} type="button" disabled={busy} onClick={() => changeStatus(item, value)} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${item.status === value ? optionMeta.activeClass : 'bg-surface2 text-ink/60 hover:text-ink dark:bg-surface2-dark dark:text-ink-dark/60'}`}><OptionIcon className="h-3 w-3" />{optionMeta.label}</button>
                    })}
                    <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => { setEditingId(item.id); setEditingText(item.text) }}><Pencil className="h-3.5 w-3.5" />Editar</Button>
                    <Button type="button" variant="ghost" size="sm" className="text-red-600 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/30" onClick={() => remove(item)}><Trash2 className="h-3.5 w-3.5" />Eliminar</Button>
                  </div>
                )}
                {canWrite && !isEditing && (
                  <div className="mt-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => { setReplyTo(item); setReplyText('') }}><Reply className="h-3.5 w-3.5" />Responder</Button>
                  </div>
                )}
                {replyTo?.id === item.id && replyForm(item)}
              </article>
            {item._children.length > 0 && (
              <div className="ml-5 space-y-2 border-l-2 border-line/60 pl-4 dark:border-line-dark/60" aria-label={`Partes de ${meta.label}`}>
                {item._children.map((child) => {
                  const childMeta = statusMeta(child.status)
                  const ChildIcon = childMeta.icon
                  return (
                    <article key={child.id} data-comment-id={child.id} className="rounded-xl border border-dashed border-line bg-canvas p-3 dark:border-line-dark dark:bg-canvas-dark">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={childMeta.variant}><ChildIcon className="h-3.5 w-3.5" />{childMeta.label}</Badge>
                        <span className="text-[11px] text-ink/40 dark:text-ink-dark/40">{child.status === 'comentario' ? 'Respuesta' : 'Parte'}</span>
                      </div>
                      <AnnotationMeta item={child} compact className="mt-2" />
                      <MentionText text={child.text} className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink dark:text-ink-dark" />
                      {canWrite && (
                        <div className="mt-2">
                          <Button type="button" variant="ghost" size="sm" onClick={() => { setReplyTo(child); setReplyText('') }}><Reply className="h-3.5 w-3.5" />Responder</Button>
                        </div>
                      )}
                      {replyTo?.id === child.id && replyForm(child)}
                      {canModerate && child.status !== 'comentario' && (
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          {TRACKING_STATUSES.map((value) => {
                            const optionMeta = statusMeta(value)
                            const OptionIcon = optionMeta.icon
                            return <button key={value} type="button" disabled={busy} onClick={() => changeStatus(child, value)} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${child.status === value ? optionMeta.activeClass : 'bg-surface2 text-ink/60 hover:text-ink dark:bg-surface2-dark dark:text-ink-dark/60'}`}><OptionIcon className="h-3 w-3" />{optionMeta.label}</button>
                          })}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
            </Fragment>)
          })}
        </div>

        {canWrite && (
          <form onSubmit={submit} className="mt-5 rounded-2xl border border-line bg-surface2/45 p-4 dark:border-line-dark dark:bg-surface2-dark/35">
            <h3 className="text-sm font-bold text-ink dark:text-ink-dark">Agregar a la conversación</h3>
            <div className="mt-3 grid max-w-sm grid-cols-2 gap-2 rounded-xl bg-surface p-1 dark:bg-canvas-dark">
              <button type="button" onClick={() => setKind('comentario')} className={`rounded-lg px-3 py-2 text-sm font-semibold ${kind === 'comentario' ? 'bg-blue-500 text-white shadow-sm' : 'text-ink/55 dark:text-ink-dark/55'}`}>Comentario</button>
              <button type="button" onClick={() => setKind('pendiente')} className={`rounded-lg px-3 py-2 text-sm font-semibold ${kind === 'pendiente' ? 'bg-brand-500 text-white shadow-sm' : 'text-ink/55 dark:text-ink-dark/55'}`}>Pendiente</button>
            </div>
            {kind === 'pendiente' && <div className="mt-3 flex flex-wrap gap-1.5">{TRACKING_STATUSES.slice(0, 3).map((value) => {
              const optionMeta = statusMeta(value)
              const OptionIcon = optionMeta.icon
              return <button key={value} type="button" onClick={() => setStatus(value)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${status === value ? optionMeta.activeClass : 'border border-line bg-surface text-ink/60 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60'}`}><OptionIcon className="h-3.5 w-3.5" />{optionMeta.label}</button>
            })}</div>}
            {showSuggestion && (
              <button
                type="button"
                onClick={applySuggestion}
                title="Aplicar estado sugerido"
                className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-brand-300 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-800 transition hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-900/30 dark:text-brand-200 dark:hover:bg-brand-900/50"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Sugerencia: {STATUS_LABEL[suggestion.status]} ({suggestion.reason})
              </button>
            )}
            <MentionTextarea rows={3} className="mt-3" value={text} onChange={(event) => setText(event.target.value)} placeholder={kind === 'comentario' ? 'Escribe tu comentario… (usa @ para mencionar)' : 'Describe qué falta y el siguiente paso… (usa @ para mencionar)'} />
            {kind === 'pendiente' && <Input className="mt-2" type="url" value={notionUrl} onChange={(event) => setNotionUrl(event.target.value)} placeholder="Enlace de referencia (opcional)" />}
            <div className="mt-3 flex justify-end"><Button type="submit" disabled={busy || !text.trim()}><MessageSquarePlus className="h-4 w-4" />{busy ? 'Guardando…' : kind === 'comentario' ? 'Publicar comentario' : 'Crear pendiente'}</Button></div>
          </form>
        )}
      </div>
        </motion.div>
      )}
    </section>
  )
}
