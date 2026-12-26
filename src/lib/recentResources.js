import { useEffect, useState } from 'react'
import { getRecents, saveRecent } from '../api'
import { useAuth } from '../auth'

const RECENT_LIMIT = 6
const RECENT_TYPES = new Set(['module', 'item', 'page', 'assignment'])

const recentKey = (scope, courseId) => `cv-recent-${scope}-${courseId}`

export function readRecentResources(scope, courseId) {
  try {
    const raw = JSON.parse(window.localStorage.getItem(recentKey(scope, courseId)) || '[]')
    if (!Array.isArray(raw)) return []
    return raw
      .filter((item) => item && typeof item.to === 'string' && typeof item.label === 'string' && RECENT_TYPES.has(item.type))
      .slice(0, RECENT_LIMIT)
  } catch {
    return []
  }
}

function writeRecentResources(scope, courseId, items) {
  try {
    window.localStorage.setItem(recentKey(scope, courseId), JSON.stringify(items.slice(0, RECENT_LIMIT)))
  } catch {
    /* sin almacenamiento */
  }
}

export function rememberResource(scope, courseId, resource) {
  if (!resource?.to || !RECENT_TYPES.has(resource.type)) return readRecentResources(scope, courseId)
  const entry = {
    type: resource.type,
    label: resource.label || resource.to,
    to: resource.to,
    id: resource.id != null ? String(resource.id) : undefined,
    visitedAt: new Date().toISOString(),
  }
  const next = [entry, ...readRecentResources(scope, courseId).filter((item) => item.to !== entry.to)].slice(0, RECENT_LIMIT)
  writeRecentResources(scope, courseId, next)
  return next
}

function normalizeServerItem(item) {
  if (!item || typeof item.to !== 'string' || typeof item.label !== 'string' || !RECENT_TYPES.has(item.type)) return null
  return {
    type: item.type,
    id: item.id != null ? String(item.id) : undefined,
    label: item.label,
    to: item.to,
    visitedAt: item.visited_at || null,
  }
}

function mergeRecents(local, remote) {
  const merged = new Map()
  for (const item of [...local, ...remote]) {
    const previous = merged.get(item.to)
    const time = Date.parse(item.visitedAt || '') || 0
    const previousTime = previous ? Date.parse(previous.visitedAt || '') || 0 : -1
    if (!previous || time >= previousTime) merged.set(item.to, item)
  }
  return [...merged.values()]
    .sort((a, b) => (Date.parse(b.visitedAt || '') || 0) - (Date.parse(a.visitedAt || '') || 0))
    .slice(0, RECENT_LIMIT)
}

/** Últimos recursos visitados: local optimista + sincronización por usuario. */
export function useRecentResources(courseId, current) {
  const { user } = useAuth()
  const scope = user?.username || 'guest'
  const [items, setItems] = useState(() => readRecentResources(scope, courseId))

  useEffect(() => {
    let cancelled = false
    setItems(readRecentResources(scope, courseId))
    getRecents(courseId, RECENT_LIMIT)
      .then((data) => {
        if (cancelled) return
        const remote = (data?.items || []).map(normalizeServerItem).filter(Boolean)
        if (!remote.length) return
        setItems((local) => {
          const merged = mergeRecents(local, remote)
          writeRecentResources(scope, courseId, merged)
          return merged
        })
      })
      .catch(() => {
        /* sin red: se conserva el historial local */
      })
    return () => {
      cancelled = true
    }
  }, [courseId, scope])

  const currentTo = current?.to || null
  const currentType = current?.type || null
  const currentLabel = current?.label || null
  const currentId = current?.id != null ? String(current.id) : null

  useEffect(() => {
    if (!currentTo) return
    setItems(rememberResource(scope, courseId, { to: currentTo, type: currentType, label: currentLabel, id: currentId }))
    if (currentType && RECENT_TYPES.has(currentType) && currentId != null) {
      saveRecent({
        course_id: Number(courseId),
        resource_type: currentType,
        resource_id: currentId,
        label: currentLabel || currentTo,
        path: currentTo,
      }).catch(() => {
        /* la sesión local sigue funcionando sin servidor */
      })
    }
  }, [courseId, currentId, currentLabel, currentTo, currentType, scope])

  return items
}
