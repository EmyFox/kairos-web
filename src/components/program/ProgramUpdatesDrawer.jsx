import { useEffect, useState } from 'react'
import { LoaderCircle, Megaphone, Send, Trash2 } from 'lucide-react'
import { cn } from '../../lib/utils'
import Button from '../ui/button'
import Input from '../ui/input'
import Textarea from '../ui/textarea'
import ProgramSheet from './ProgramSheet'
import { EmptyState, FOCUS_RING } from './programUi'
import { formatLongDateTime, formatRelative } from './programUtils'

export default function ProgramUpdatesDrawer({ open, onOpenChange, updates, canManage, onCreate, onDelete }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState(null)
  const [confirmingId, setConfirmingId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [listError, setListError] = useState(null)
  const count = updates?.length || 0

  useEffect(() => {
    if (!open) {
      setPublishError(null)
      setConfirmingId(null)
      setListError(null)
    }
  }, [open])

  const publish = async (event) => {
    event.preventDefault()
    if (publishing || !body.trim()) return
    setPublishing(true)
    setPublishError(null)
    try {
      await onCreate({ title: title.trim(), body: body.trim() })
      setTitle('')
      setBody('')
    } catch (error) {
      setPublishError(error?.message || 'No se pudo publicar el aviso.')
    } finally {
      setPublishing(false)
    }
  }

  const remove = async (update) => {
    if (deletingId) return
    setDeletingId(update.id)
    setListError(null)
    try {
      await onDelete(update)
      setConfirmingId(null)
    } catch (error) {
      setListError(error?.message || 'No se pudo eliminar el aviso.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <ProgramSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Avisos del programa"
      description={count === 1 ? '1 publicación' : `${count} publicaciones`}
      widthClass="sm:max-w-[440px]"
    >
      <div className="space-y-4">
        {canManage ? (
          <form onSubmit={publish} className="rounded-xl border border-line bg-canvas/35 p-3 dark:border-line-dark dark:bg-canvas-dark/25">
            <label className="block text-[11px] font-bold text-ink/65 dark:text-ink-dark/80">
              Título del nuevo aviso <span className="font-semibold text-ink/55 dark:text-ink-dark/70">(opcional)</span>
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={160}
                placeholder="Título (opcional)"
                className="mt-1.5 h-10 rounded-lg text-[13px] sm:h-9"
              />
            </label>
            <Textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Escribe un aviso breve para el equipo…"
              aria-label="Texto del aviso"
              className="mt-2 min-h-[84px] rounded-lg text-[13px]"
            />
            {publishError && <p role="alert" className="mt-2 text-xs font-semibold text-red-700 dark:text-red-300">{publishError}</p>}
            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold tabular-nums text-ink/60 dark:text-ink-dark/75">{body.length}/2000</span>
              <Button type="submit" size="sm" disabled={publishing || !body.trim()} className="h-9 rounded-lg bg-brand-800 px-3 text-xs text-white hover:bg-brand-900 dark:bg-brand-800 dark:hover:bg-brand-700">
                {publishing ? <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Send className="h-3.5 w-3.5" aria-hidden="true" />}
                {publishing ? 'Publicando…' : 'Publicar aviso'}
              </Button>
            </div>
          </form>
        ) : (
          <p className="rounded-xl border border-line bg-canvas/35 px-3 py-2.5 text-[11.5px] font-semibold text-ink/65 dark:border-line-dark dark:bg-canvas-dark/25 dark:text-ink-dark/80">
            Solo lectura: tu cuenta puede consultar los avisos, pero no publicarlos ni eliminarlos.
          </p>
        )}

        {listError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-300">{listError}</p>
        )}

        {count === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="Sin avisos por ahora"
            description={canManage ? 'Publica el primero para que el equipo lo vea al entrar al programa.' : 'Cuando el equipo publique avisos aparecerán aquí.'}
            className="rounded-xl border border-dashed border-line py-10 dark:border-line-dark"
          />
        ) : (
          <div className="space-y-2.5">
            {updates.map((update) => {
              const edited = update.updated_at && update.updated_at !== update.created_at
              return (
                <article key={update.id} className="rounded-xl border border-line bg-canvas/30 p-3.5 dark:border-line-dark dark:bg-canvas-dark/20">
                  {update.title && <h3 className="text-[13.5px] font-bold leading-snug text-ink dark:text-ink-dark">{update.title}</h3>}
                  <p className="mt-1 whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-ink/80 dark:text-ink-dark/85">{update.body}</p>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold text-ink/60 dark:text-ink-dark/75" title={formatLongDateTime(update.updated_at || update.created_at)}>
                      <span className="font-bold text-ink/75 dark:text-ink-dark/85">{update.author}</span> · {formatRelative(update.created_at)}
                      {edited ? ' · editado' : ''}
                    </p>
                    {canManage && confirmingId !== update.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingId(update.id)
                          setListError(null)
                        }}
                        aria-label={`Eliminar aviso${update.title ? `: ${update.title}` : ''}`}
                        className={cn('inline-flex min-h-9 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-ink/65 transition-colors hover:bg-red-50 hover:text-red-700 dark:text-ink-dark/80 dark:hover:bg-red-500/10 dark:hover:text-red-300', FOCUS_RING)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Eliminar
                      </button>
                    )}
                  </div>
                  {canManage && confirmingId === update.id && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-50 px-2.5 py-2 dark:bg-red-500/10">
                      <span className="text-[11.5px] font-bold text-red-700 dark:text-red-300">¿Eliminar este aviso?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmingId(null)}
                          disabled={deletingId === update.id}
                          className={cn('min-h-9 rounded-md px-2.5 py-1 text-[11px] font-bold text-ink/75 hover:bg-surface dark:text-ink-dark/85 dark:hover:bg-surface-dark', FOCUS_RING)}
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(update)}
                          disabled={deletingId === update.id}
                          className={cn('inline-flex min-h-9 items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-700 disabled:opacity-50', FOCUS_RING)}
                        >
                          {deletingId === update.id && <LoaderCircle className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                          Sí, eliminar
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </div>
    </ProgramSheet>
  )
}
