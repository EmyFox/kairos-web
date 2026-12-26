import { useMemo, useState } from 'react'
import { Check, Reply, Pencil, X } from 'lucide-react'
import { addComment } from '../api'
import { useCourse } from '../courseContext'
import MentionTextarea from './MentionTextarea'
import MentionText from './MentionText'
import Button from './ui/button'

export default function BlockConversation({ items, editor, courseId, canWrite, canModerate, onRefresh, onUpdate, onDelete, busy }) {
  const { onAnnotationCreated } = useCourse()
  const [reply, setReply] = useState(null)
  const [editing, setEditing] = useState(null)
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [showResolved, setShowResolved] = useState(false)
  const threads = useMemo(() => {
    const byId = new Map(items.map(item => [String(item.id), item]))
    const groups = new Map()
    for (const item of items) {
      let root = item
      const seen = new Set([String(root.id)])
      while (root.parent_id && byId.has(String(root.parent_id)) && !seen.has(String(root.parent_id))) {
        root = byId.get(String(root.parent_id))
        seen.add(String(root.id))
      }
      if (!groups.has(root.id)) groups.set(root.id, { root, replies: [] })
      if (item.id !== root.id) groups.get(root.id).replies.push(item)
    }
    return [...groups.values()].sort((a, b) => a.root.id - b.root.id).map(group => ({ ...group, replies: group.replies.sort((a, b) => a.id - b.id) }))
  }, [items])
  const submit = async () => {
    if (!text.trim() || saving || busy) return
    setSaving(true)
    setError('')
    try {
      if (editing) {
        await onUpdate(editing.id, { text: text.trim() })
      } else {
        await addComment({ resource_type: editor.resourceType, resource_id: String(editor.resourceId), course_id: Number(courseId), element_id: editor.elementId, anchor_kind: 'block', text: text.trim(), status: 'comentario', parent_id: reply?.id })
        await onAnnotationCreated?.()
        await onRefresh()
      }
      setText('')
      setReply(null)
      setEditing(null)
    } catch (err) { setError(err.message || 'No se pudo guardar. Tu texto sigue aquí.') }
    finally { setSaving(false) }
  }
  const changeStatus = async (item) => {
    setSaving(true)
    setError('')
    try { await onUpdate(item.id, { status: item.status === 'resuelto' ? 'comentario' : 'resuelto' }) }
    catch (err) { setError(err.message || 'No se pudo cambiar el estado.') }
    finally { setSaving(false) }
  }
  const startReply = root => { setReply(root); setEditing(null); setText(''); setError('') }
  const message = (item, root, isReply = false) => (
    <article key={item.id} className={`conversation-message ${isReply ? 'conversation-reply' : ''}`}>
      <span className="conversation-avatar" aria-hidden>{(item.author || '?').slice(0, 1).toUpperCase()}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><strong className="text-xs font-semibold">{item.author || 'Usuario'}</strong><time className="text-[10px] opacity-50" dateTime={item.created_at} title={item.created_at}>{new Date(item.created_at).toLocaleString('es-MX', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>{item.updated_at !== item.created_at && <span className="text-[10px] opacity-50">editado</span>}</div>
        <MentionText text={item.text} className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed" />
        <div className="conversation-actions">
          {canWrite && <button disabled={saving || busy} onClick={() => startReply(root)}><Reply size={12} />Responder</button>}
          {canModerate && <><button disabled={saving || busy} onClick={() => { setEditing(item); setReply(null); setText(item.text); setError('') }}><Pencil size={12} />Editar</button>{!isReply && <button disabled={saving || busy} onClick={() => changeStatus(item)}><Check size={12} />{item.status === 'resuelto' ? 'Reabrir' : 'Resolver'}</button>}<button disabled={saving || busy} onClick={() => onDelete(item)}>Eliminar</button></>}
        </div>
      </div>
    </article>
  )
  return <section className="block-conversation">
    {threads.some(({ root }) => root.status === 'resuelto') && <button className="mb-3 text-xs opacity-60 hover:opacity-100" onClick={() => setShowResolved(!showResolved)}>{showResolved ? 'Ocultar resueltos' : 'Ver conversaciones resueltas'}</button>}
    {threads.filter(({ root }) => showResolved || root.status !== 'resuelto').map(({ root, replies }) => <div key={root.id} className="conversation-thread">{message(root, root)}{replies.map(item => message(item, root, true))}</div>)}
    {!threads.length && <p className="py-6 text-center text-sm opacity-50">Inicia una conversación sobre este bloque.</p>}
    {canWrite && <form className="conversation-composer" onSubmit={event => { event.preventDefault(); submit() }}>
      {(reply || editing) && <div className="mb-2 flex items-center gap-2 text-xs opacity-70"><span className="min-w-0 flex-1 truncate">{editing ? 'Editar comentario' : `Responder a ${reply.author}`}</span><button type="button" disabled={saving} aria-label="Cancelar respuesta o edición" onClick={() => { setReply(null); setEditing(null); setText('') }}><X size={14} /></button></div>}
      <MentionTextarea aria-label={editing ? 'Editar comentario' : reply ? 'Tu respuesta' : 'Nuevo comentario'} rows={3} value={text} disabled={saving} onChange={event => setText(event.target.value)} onKeyDown={event => { if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); submit() } }} placeholder="Escribe un comentario… Usa @ para mencionar" />
      <div className="mt-2 flex items-center justify-between gap-2"><span className="text-[10px] opacity-45">Ctrl / ⌘ + Enter</span><Button size="sm" type="submit" disabled={saving || busy || !text.trim()}>{saving ? 'Guardando…' : editing ? 'Guardar' : reply ? 'Responder' : 'Comentar'}</Button></div>

    </form>}
    {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
  </section>
}
