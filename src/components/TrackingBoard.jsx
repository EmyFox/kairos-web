import { useState } from 'react'
import { ChevronLeft, ChevronRight, GripVertical, Undo2 } from 'lucide-react'
import { TRACKING_STATUSES, statusMeta } from '../lib/statusMeta'
import Badge from './ui/badge'

function shortResource(item) {
  const labels = { page: 'Página', assignment: 'Tarea', module: 'Módulo', module_item: 'Recurso', course: 'Materia' }
  return `${labels[item.resource_type] || item.resource_type} · ${item.resource_id}`
}

export default function TrackingBoard({ items, allItems, canModerate, busyId, highlightDrop, compact, onMove, onOpen }) {
  const [draggingId, setDraggingId] = useState(null)
  const moveRelative = (item, offset) => {
    const index = TRACKING_STATUSES.indexOf(item.status)
    const next = TRACKING_STATUSES[index + offset]
    if (next) onMove(item, next)
  }
  const sourceItems = allItems || items
  const convertMode = Boolean(highlightDrop)
  const isMini = Boolean(compact)
  return (
    <div className={`uax-scrollbar grid min-w-max grid-cols-6 pb-2 ${isMini ? 'gap-1.5' : 'gap-2'}`} aria-label={isMini ? 'Mini tablero para convertir comentarios' : 'Tablero de pendientes'}>
      {TRACKING_STATUSES.map((status) => {
        const meta = statusMeta(status)
        const StatusIcon = meta.icon
        const column = items.filter((item) => item.status === status)
        return (
          <section
            key={status}
            className={`flex flex-col rounded-xl border transition ${isMini ? 'w-[188px] p-1.5' : 'w-[248px] p-2'} ${convertMode ? 'border-blue-400/60 bg-blue-50/40 ring-1 ring-blue-400/30 dark:border-blue-500/40 dark:bg-blue-950/10' : 'border-line/60 bg-canvas/30 dark:border-line-dark/60 dark:bg-canvas-dark/20'}`}
            onDragOver={(event) => {
              if (canModerate) event.preventDefault()
            }}
            onDrop={(event) => {
              event.preventDefault()
              const raw = event.dataTransfer.getData('text/plain') || draggingId
              const item = sourceItems.find((row) => String(row.id) === String(raw)) || items.find((row) => String(row.id) === String(raw))
              setDraggingId(null)
              if (item && item.status !== status) onMove(item, status)
            }}
          >
            <header className="mb-2 flex shrink-0 items-center gap-1.5 px-1 py-0.5">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${meta.activeClass}`}>
                <StatusIcon className="h-3 w-3" />
              </span>
              <h3 className="truncate text-xs font-bold leading-none text-ink dark:text-ink-dark">{meta.label}</h3>
              <Badge variant={meta.variant} className="ml-auto px-1.5 py-0 text-[10px]">{column.length}</Badge>
            </header>
            <div className={`uax-scrollbar flex flex-1 flex-col ${isMini ? 'max-h-[24vh] min-h-16 gap-1 overflow-y-auto overscroll-contain' : 'min-h-20 gap-1.5'}`}>
              {column.map((item) => (
                <article
                  key={item.id}
                  draggable={canModerate}
                  onDragStart={(event) => {
                    setDraggingId(item.id)
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', String(item.id))
                  }}
                  onDragEnd={() => setDraggingId(null)}
                  className={`group rounded-lg border bg-surface shadow-sm transition dark:bg-surface-dark ${
                    isMini ? 'px-1.5 py-1' : 'p-2.5'
                  } ${
                    draggingId === item.id ? 'opacity-40' : 'border-line/60 hover:border-line dark:border-line-dark/60'
                  }`}
                >{isMini ? (
                    <div className="flex items-center gap-0.5">
                      <button type="button" onClick={() => onOpen(item)} title={item.text} className="min-w-0 flex-1 truncate text-left text-[11px] font-medium leading-snug text-ink/75 dark:text-ink-dark/75">
                        {String(item.text || '').replace(/\s+/g, ' ').trim() || shortResource(item)}
                      </button>
                      {canModerate && (
                        <>
                          <button
                            type="button"
                            onClick={() => moveRelative(item, -1)}
                            disabled={TRACKING_STATUSES.indexOf(status) === 0 || busyId === item.id}
                            className="shrink-0 rounded p-0.5 text-ink/30 hover:bg-surface2 hover:text-ink disabled:opacity-20 dark:text-ink-dark/30 dark:hover:bg-surface2-dark"
                            aria-label="Mover al estado anterior"
                            title="Mover al estado anterior"
                          >
                            <ChevronLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMove(item, 'comentario')}
                            disabled={busyId === item.id}
                            className="shrink-0 rounded p-0.5 text-ink/30 hover:bg-surface2 hover:text-ink disabled:opacity-20 dark:text-ink-dark/30 dark:hover:bg-surface2-dark"
                            aria-label="Revertir a comentario"
                            title="Revertir a comentario"
                          >
                            <Undo2 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveRelative(item, 1)}
                            disabled={TRACKING_STATUSES.indexOf(status) === TRACKING_STATUSES.length - 1 || busyId === item.id}
                            className="shrink-0 rounded p-0.5 text-ink/30 hover:bg-surface2 hover:text-ink disabled:opacity-20 dark:text-ink-dark/30 dark:hover:bg-surface2-dark"
                            aria-label="Mover al estado siguiente"
                            title="Mover al estado siguiente"
                          >
                            <ChevronRight className="h-3 w-3" />
                          </button>
                        </>
                      )}
                    </div>
                  ) : null}
                  <div className={isMini ? 'hidden' : undefined}>
                  <button type="button" onClick={() => onOpen(item)} className="w-full text-left">
                    <span className="block truncate text-[10px] font-semibold tracking-wide text-ink/35 dark:text-ink-dark/35">{shortResource(item)}</span>
                    <span className="mt-1 line-clamp-3 block break-words text-xs font-medium leading-snug text-ink/75 dark:text-ink-dark/75">{item.text}</span>
                  </button>
                  {canModerate && (
                    <div className="mt-2 flex items-center justify-between border-t border-line/40 pt-1.5 dark:border-line-dark/40">
                      <button
                        type="button"
                        onClick={() => moveRelative(item, -1)}
                        disabled={TRACKING_STATUSES.indexOf(status) === 0 || busyId === item.id}
                        className="rounded-md p-1 text-ink/30 hover:bg-surface2 hover:text-ink disabled:opacity-20 dark:text-ink-dark/30 dark:hover:bg-surface2-dark"
                        aria-label="Mover al estado anterior"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <GripVertical className="h-3 w-3 text-ink/15 dark:text-ink-dark/15" aria-hidden="true" />
                      <button
                        type="button"
                        onClick={() => moveRelative(item, 1)}
                        disabled={TRACKING_STATUSES.indexOf(status) === TRACKING_STATUSES.length - 1 || busyId === item.id}
                        className="rounded-md p-1 text-ink/30 hover:bg-surface2 hover:text-ink disabled:opacity-20 dark:text-ink-dark/30 dark:hover:bg-surface2-dark"
                        aria-label="Mover al estado siguiente"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  </div>
                </article>
              ))}
              {column.length === 0 && (
                <div className={`rounded-lg border border-dashed px-2 text-left ${isMini ? 'py-2' : 'py-3'} ${convertMode ? 'border-blue-400/60 bg-blue-50/50 dark:border-blue-500/40 dark:bg-blue-950/20' : 'border-line/60 bg-surface/40 dark:border-line-dark/60 dark:bg-surface-dark/20'}`}>
                  <p className={`text-center text-[11px] font-semibold ${convertMode ? 'text-blue-700 dark:text-blue-300' : 'text-ink/30 dark:text-ink-dark/30'}`}>{convertMode ? 'Suelta para convertir' : 'Suelta aquí'}</p>
                  {isMini ? (
                    <p className="mt-0.5 text-center text-[10px] leading-snug text-ink/25 dark:text-ink-dark/25">arrastra un comentario</p>
                  ) : (
                    (() => {
                      const sample = sourceItems.filter((row) => row.status === status).slice(0, 3)
                      if (sample.length === 0) return <p className="mt-1 text-center text-[10px] leading-snug text-ink/25 dark:text-ink-dark/25">vacío · arrastra un comentario para convertirlo</p>
                      return (
                        <ul className="mt-1.5 space-y-1 border-t border-line/30 pt-1.5 dark:border-line-dark/30">
                          {sample.map((row) => (
                            <li key={row.id} className="truncate text-[10px] leading-snug text-ink/45 dark:text-ink-dark/45">· {String(row.text || '').replace(/\s+/g, ' ').trim().slice(0, 42) || shortResource(row)}</li>
                          ))}
                          {sourceItems.filter((row) => row.status === status).length > 3 && <li className="text-[10px] font-semibold text-ink/30 dark:text-ink-dark/30">+{sourceItems.filter((row) => row.status === status).length - 3} más</li>}
                        </ul>
                      )
                    })()
                  )}
                </div>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
