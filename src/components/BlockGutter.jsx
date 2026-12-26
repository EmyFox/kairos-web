import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { useCourse } from '../courseContext'
import { ACTIVE_STATUSES, statusMeta } from '../lib/statusMeta'
import { expandCollapsiblesTo, flashHighlight, nextFrames } from '../lib/reveal'
import { useAuth } from '../auth'
import { toast } from 'sonner'
import { MessageSquarePlus } from 'lucide-react'

const BLOCK_SELECTOR = '[data-annotation-eid]'

function blocksFor(root) {
  if (!root) return []
  return [...(root.matches?.(BLOCK_SELECTOR) ? [root] : []), ...root.querySelectorAll(BLOCK_SELECTOR)]
}

function findBlock(root, eid) {
  if (root?.dataset?.annotationEid === eid) return root
  return root?.querySelector(`[data-annotation-eid="${CSS.escape(eid)}"]`) || null
}

function strongestStatus(thread) {
  const order = ['faltante', 'pendiente', 'correccion', 'en_trabajo', 'completado', 'resuelto', 'comentario']
  return order.find((status) => thread.some((item) => item.status === status)) || 'comentario'
}

function snippetFor(root, eid) {
  const element = findBlock(root, eid)
  if (!element) return 'Bloque seleccionado'
  const text = (element.getAttribute('alt') || element.textContent || element.tagName || '').replace(/\s+/g, ' ').trim()
  return text ? (text.length > 160 ? `${text.slice(0, 157)}…` : text) : `Bloque ${eid}`
}

function revealBlock(root, eid, reduced) {
  const element = findBlock(root, eid)
  if (!element?.isConnected) return null
  const opened = expandCollapsiblesTo(element, root)
  const show = () => {
    element.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
    flashHighlight(element)
  }
  if (opened > 0) nextFrames(2).then(show)
  else show()
  return element
}

export default function BlockGutter({ frameRef, contentRef, resourceType, resourceId, annotations = [], onCreate, onUpdate, onDelete, mode, presetStatus, orderGroup = 'content' }) {
  const { openBlockEditor, pendingAnnotationTarget, completeAnnotationNavigation, failAnnotationNavigation, registerAnnotationOrder } = useCourse()
  const reduced = useReducedMotion()
  const { can } = useAuth()
  const [positions, setPositions] = useState({})
  const [hoverEid, setHoverEid] = useState(null)
  const [quickEid, setQuickEid] = useState(null)
  const [quickBusy, setQuickBusy] = useState(false)

  const computePositions = useCallback(() => {
    const frame = frameRef?.current
    const root = contentRef?.current
    if (!frame || !root) return
    const frameRect = frame.getBoundingClientRect()
    const maxTop = Math.max(10, (frame.scrollHeight || 0) - 50)
    const next = {}
    const blocks = blocksFor(root)
    blocks.forEach((element) => {
      const rect = element.getBoundingClientRect()
      let top = rect.top - frameRect.top + frame.scrollTop
      let height = rect.height
      const closedDetails = element.closest('details:not([open])')
      if (closedDetails) {
        const detailsRect = closedDetails.getBoundingClientRect()
        top = detailsRect.top - frameRect.top + frame.scrollTop
        height = detailsRect.height
      } else if (element.getClientRects().length === 0) {
        let anchor = element.parentElement
        while (anchor && anchor !== root && anchor.getClientRects().length === 0) anchor = anchor.parentElement
        if (anchor && anchor !== root) {
          const anchorRect = anchor.getBoundingClientRect()
          top = anchorRect.top - frameRect.top + frame.scrollTop
          height = anchorRect.height
        }
      }
      // Anclado al centro vertical del bloque (mitad del botón de 40px).
      const centerTop = top + Math.max(0, height) / 2 - 20
      next[element.dataset.annotationEid] = Math.round(Math.min(Math.max(10, centerTop), maxTop))
    })
    setPositions(next)
    registerAnnotationOrder?.(resourceType, resourceId, blocks.map((element) => element.dataset.annotationEid), orderGroup)
  }, [contentRef, frameRef, orderGroup, registerAnnotationOrder, resourceId, resourceType])

  useLayoutEffect(() => {
    const frame = frameRef?.current
    const root = contentRef?.current
    if (!frame || !root) return undefined
    computePositions()
    const resizeObserver = new ResizeObserver(computePositions)
    resizeObserver.observe(frame)
    resizeObserver.observe(root)
    root.querySelectorAll('img, iframe').forEach((element) => resizeObserver.observe(element))
    const mutationObserver = new MutationObserver(computePositions)
    mutationObserver.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-annotation-eid', 'open'] })
    window.addEventListener('resize', computePositions)
    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
      window.removeEventListener('resize', computePositions)
    }
  }, [computePositions])

  const byEid = useMemo(() => {
    const map = new Map()
    annotations.forEach((item) => {
      if (!item.element_id) return
      if (!map.has(item.element_id)) map.set(item.element_id, [])
      map.get(item.element_id).push(item)
    })
    return map
  }, [annotations])

  // Solo las anotaciones activas (pendientes, faltantes, correcciones o en trabajo)
  // pintan marcadores sobre el contenido. Las resueltas/completadas quedan
  // disponibles en Seguimiento sin ensuciar el HTML.
  const markersByEid = useMemo(() => {
    const map = new Map()
    byEid.forEach((thread, eid) => {
      if (thread.some((item) => ACTIVE_STATUSES.includes(item.status))) map.set(eid, thread)
    })
    return map
  }, [byEid])

  useEffect(() => {
    const root = contentRef?.current
    if (!root) return undefined
    const touched = []
    markersByEid.forEach((thread, eid) => {
      const element = findBlock(root, eid)
      if (!element) return
      const primary = strongestStatus(thread)
      element.classList.add('has-annotation', `annotation-${primary}`)
      element.dataset.annotationCount = String(thread.length)
      touched.push({ element, primary })
    })
    return () => touched.forEach(({ element, primary }) => {
      element.classList.remove('has-annotation', `annotation-${primary}`)
      delete element.dataset.annotationCount
    })
  }, [markersByEid, contentRef])

  const openBlock = useCallback((eid, requestedKind = null, presentation = {}) => {
    if (!eid) return
    const thread = byEid.get(eid) || []
    const resolvedType = resourceType || thread[0]?.resource_type
    const resolvedId = resourceId != null ? String(resourceId) : thread[0]?.resource_id
    openBlockEditor?.({
      key: `${resolvedType || 'resource'}:${resolvedId || 'unknown'}:${eid}`,
      elementId: eid,
      resourceType: resolvedType,
      resourceId: resolvedId,
      snippet: snippetFor(contentRef?.current, eid),
      initialKind: requestedKind || (mode === 'anotar' ? 'pendiente' : 'comentario'),
      initialStatus: presetStatus || 'pendiente',
      onCreate,
      onUpdate,
      onDelete,
      onRelocate: () => revealBlock(contentRef?.current, eid, reduced),
      ...presentation,
    })
  }, [byEid, contentRef, mode, onCreate, onDelete, onUpdate, openBlockEditor, presetStatus, reduced, resourceId, resourceType])

  useEffect(() => {
    const root = contentRef?.current
    if (!root) return undefined
    root.classList.toggle('annotation-selecting', Boolean(mode))
    const handleClick = (event) => {
      if (!mode || event.target.closest('button,input,textarea,select,label')) return
      const block = event.target.closest(BLOCK_SELECTOR)
      if (!block || !root.contains(block)) return
      event.preventDefault()
      event.stopPropagation()
      openBlock(block.dataset.annotationEid, mode === 'anotar' ? 'pendiente' : 'comentario')
    }
    root.addEventListener('click', handleClick, true)
    return () => {
      root.classList.remove('annotation-selecting')
      root.removeEventListener('click', handleClick, true)
    }
  }, [contentRef, mode, openBlock])

  useEffect(() => {
    const root = contentRef?.current
    if (!root || mode) return undefined
    let timer = null
    let origin = null
    const clear = () => { window.clearTimeout(timer); timer = null; origin = null }
    const onStart = (event) => {
      if (event.touches.length !== 1 || event.target.closest('a,button,input,textarea,select,label')) return
      const block = event.target.closest(BLOCK_SELECTOR)
      if (!block || !root.contains(block)) return
      origin = { x: event.touches[0].clientX, y: event.touches[0].clientY }
      timer = window.setTimeout(() => {
        openBlock(block.dataset.annotationEid)
        if (navigator.vibrate) navigator.vibrate(20)
        clear()
      }, 560)
    }
    const onMove = (event) => {
      if (!origin || !event.touches[0]) return
      if (Math.hypot(event.touches[0].clientX - origin.x, event.touches[0].clientY - origin.y) > 10) clear()
    }
    root.addEventListener('touchstart', onStart, { passive: true })
    root.addEventListener('touchmove', onMove, { passive: true })
    root.addEventListener('touchend', clear, { passive: true })
    root.addEventListener('touchcancel', clear, { passive: true })
    return () => {
      clear()
      root.removeEventListener('touchstart', onStart)
      root.removeEventListener('touchmove', onMove)
      root.removeEventListener('touchend', clear)
      root.removeEventListener('touchcancel', clear)
    }
  }, [contentRef, mode, openBlock])

  useEffect(() => {
    const target = pendingAnnotationTarget
    const root = contentRef?.current
    if (!target || !root || !target.elementId) return undefined
    if (target.resourceType !== resourceType || String(target.resourceId) !== String(resourceId)) return undefined

    let delivered = false
    let observer
    let missingTimer
    const centerIfNeeded = (element) => {
      if (!element.isConnected) return
      const rect = element.getBoundingClientRect()
      if (rect.top < 76 || rect.bottom > window.innerHeight - 96) {
        element.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
      }
    }
    const deliver = (element) => {
      if (delivered) return
      delivered = true
      observer?.disconnect()
      window.clearTimeout(missingTimer)
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        if (!element.isConnected) {
          failAnnotationNavigation(target.requestId)
          return
        }
        const opened = expandCollapsiblesTo(element, root)
        const run = () => {
          if (!element.isConnected) {
            failAnnotationNavigation(target.requestId)
            return
          }
          element.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' })
          revealBlock(root, target.elementId, true)
          if (!target.presentation?.locateOnly) {
            openBlock(target.elementId, null, {
              compact: true,
              focusCommentId: target.commentId,
              selectedText: target.label,
              ...(target.presentation || {}),
            })
          }
          window.requestAnimationFrame(() => {
            if (!element.isConnected) {
              failAnnotationNavigation(target.requestId)
              return
            }
            centerIfNeeded(element)
            completeAnnotationNavigation(target.requestId)
          })
          window.setTimeout(() => centerIfNeeded(element), 450)
          window.setTimeout(() => centerIfNeeded(element), 1100)
        }
        if (opened > 0) nextFrames(2).then(run)
        else run()
      }))
    }
    const check = () => {
      const element = findBlock(root, target.elementId)
      if (element) deliver(element)
    }

    observer = new MutationObserver(check)
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-annotation-eid', 'open'] })
    check()
    missingTimer = window.setTimeout(() => {
      if (!delivered) {
        observer.disconnect()
        completeAnnotationNavigation(target.requestId)
        if (!target.presentation?.locateOnly) {
          openBlock(target.elementId, null, {
            compact: false,
            focusCommentId: target.commentId,
            selectedText: target.label,
            missing: true,
          })
        }
      }
    }, 7000)
    return () => {
      observer.disconnect()
      window.clearTimeout(missingTimer)
    }
  }, [completeAnnotationNavigation, contentRef, failAnnotationNavigation, openBlock, pendingAnnotationTarget, reduced, resourceId, resourceType])

  useEffect(() => {
    const root = contentRef?.current
    if (!root || !can('comment.write')) return
    const hover = event => {
      const block = event.target.closest?.(BLOCK_SELECTOR)
      if (block && root.contains(block)) setHoverEid(block.dataset.annotationEid)
    }
    root.addEventListener('pointerover', hover)
    return () => root.removeEventListener('pointerover', hover)
  }, [contentRef, can])

  let previousMarkerTop = Number.NEGATIVE_INFINITY
  const markers = [...markersByEid.entries()]
    .filter(([eid]) => positions[eid] != null)
    .sort((a, b) => positions[a[0]] - positions[b[0]])
    .map(([eid, thread]) => {
      const top = Math.max(positions[eid], previousMarkerTop + 44)
      previousMarkerTop = top
      return [eid, thread, top]
    })

  return (
    <>
      {mode && <div className="pointer-events-none absolute left-1/2 top-3 z-20 flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 py-2 text-center text-xs font-bold text-white shadow-lg dark:bg-ink-dark dark:text-ink"><span className="h-2 w-2 animate-pulse rounded-full bg-brand-400" />Selecciona un bloque para {mode === 'comentar' ? 'comentarlo' : 'crear un pendiente'}</div>}
      <div className="pointer-events-none absolute inset-y-0 right-2 z-10">
        {hoverEid && !markersByEid.has(hoverEid) && positions[hoverEid] != null && can('comment.write') && <button type="button" className="pointer-events-auto absolute right-0 flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink/45 shadow-sm hover:text-ink focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-line-dark dark:bg-surface-dark dark:text-ink-dark/60" style={{ top: positions[hoverEid] }} onClick={() => openBlock(hoverEid, 'comentario')} aria-label="Comentar este bloque" title="Comentar este bloque"><MessageSquarePlus size={16} /></button>}
        {markers.map(([eid, thread, top]) => {
          const primary = strongestStatus(thread)
          const meta = statusMeta(primary)
          const StatusIcon = meta.icon
          const target = thread.find((item) => item.status === primary && item.status !== 'comentario') || thread.find((item) => item.status !== 'comentario')
          return (
            <div key={eid} className="pointer-events-auto absolute right-0" style={{ top }} onMouseEnter={() => setQuickEid(eid)} onMouseLeave={() => setQuickEid((current) => current === eid ? null : current)} onFocusCapture={() => setQuickEid(eid)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setQuickEid(null) }}>
              <button type="button" onClick={() => openBlock(eid)} className={`flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-lg border border-line px-2 text-xs font-medium shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-surface-dark ${primary === 'comentario' ? 'bg-surface text-ink/55 dark:bg-surface-dark dark:text-ink-dark/65' : meta.activeClass}`} title={`${thread.length} anotación${thread.length === 1 ? '' : 'es'} · ${meta.label}`} aria-label={`Abrir ${thread.length} anotación${thread.length === 1 ? '' : 'es'} del bloque, estado ${meta.label}`}><StatusIcon className="h-5 w-5" aria-hidden="true" /><span>{thread.length}</span></button>
              {quickEid === eid && target && can('comment.moderate') && (
                <div className="absolute right-12 top-0 flex gap-1 rounded-xl border border-line bg-surface/95 p-1.5 shadow-popover backdrop-blur dark:border-line-dark dark:bg-surface-dark/95" role="toolbar" aria-label="Cambio rápido de estado">
                  {['faltante', 'pendiente', 'en_trabajo', 'correccion', 'completado', 'resuelto'].map((value) => {
                    const option = statusMeta(value)
                    const OptionIcon = option.icon
                    return <button key={value} type="button" disabled={quickBusy} onClick={async (event) => { event.stopPropagation(); if (target.status === value) return; setQuickBusy(true); try { await onUpdate?.(target.id, { status: value }); toast.success(`Estado actualizado: ${option.label}`) } catch (error) { toast.error('No se pudo actualizar el estado.', { description: error?.message }) } finally { setQuickBusy(false) } }} className={`flex h-8 w-8 items-center justify-center rounded-lg transition disabled:opacity-40 ${target.status === value ? option.activeClass : 'bg-surface2 text-ink/55 hover:text-ink dark:bg-surface2-dark dark:text-ink-dark/55'}`} title={option.label} aria-label={`Cambiar a ${option.label}`}><OptionIcon className="h-3.5 w-3.5" /></button>
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}
