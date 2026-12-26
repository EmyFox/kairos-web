import { useCallback, useEffect, useRef, useState } from 'react'
import { getProgramCatalog, getUnread, markSeen, markSeenMany } from '../api'
import { useAuth } from '../auth'

/**
 * Bandeja de no-leídos con costo mínimo para el servidor (teléfono con
 * problemas de calentamiento): sin intervalo agresivo. Refresca por eventos
 * (foco visible, reconexión, mutaciones) + red de seguridad cada 10 min solo
 * con pestaña visible y con foco. Falla en silencio conservando caché.
 */

const CACHE_KEY = 'cv-unread-cache'
const SAFETY_MS = 10 * 60 * 1000

function readCache(scope) {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const cache = JSON.parse(raw)
    return cache?.scope === scope ? cache.data : null
  } catch {
    return null
  }
}

function flattenUnread(payload) {
  const mentions = []
  const replies = []
  const fresh = []
  let total = 0
  for (const group of payload?.items || []) {
    total += group.unread_count || 0
    for (const item of group.items || []) {
      const entry = { ...item, course_id: group.course_id }
      if (item.kind === 'mention') mentions.push(entry)
      else if (item.kind === 'reply') replies.push(entry)
      else fresh.push(entry)
    }
  }
  const byDate = (a, b) => String(b.created_at).localeCompare(String(a.created_at))
  mentions.sort(byDate)
  replies.sort(byDate)
  fresh.sort(byDate)
  return { total, mentions, replies, fresh }
}

const emptyUnread = () => ({ total: 0, mentions: [], replies: [], fresh: [] })

function withoutCourse(data, courseId) {
  const keep = (list) => list.filter((i) => String(i.course_id) !== String(courseId))
  const replies = keep(data.replies || [])
  const fresh = keep(data.fresh || [])
  const mentions = keep(data.mentions || [])
  return {
    total: replies.length + fresh.length + mentions.length,
    mentions,
    replies,
    fresh,
  }
}

export function useUnread() {
  const { user } = useAuth()
  const scope = `${user.username}:${user.role}`
  const [data, setData] = useState(() => ({ ...emptyUnread(), ...(readCache(scope) || {}) }))
  const [courseNames, setCourseNames] = useState({})
  const busyRef = useRef(false)

  const refresh = useCallback(async () => {
    if (busyRef.current) return
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
    busyRef.current = true
    try {
      const { programs } = await getProgramCatalog()
      const names = {}
      for (const program of programs) {
        for (const group of program.groups) {
          for (const subject of group.materias) {
            if (subject.canvas_id) names[subject.canvas_id] = subject.nombre
          }
        }
      }
      setCourseNames(names)
      const ids = Object.keys(names).map(Number)
      if (ids.length === 0) {
        setData(emptyUnread())
        return
      }
      const payload = await getUnread(ids)
      const flat = flattenUnread(payload)
      setData(flat)
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify({ scope, data: flat }))
      } catch {
        /* sin almacenamiento */
      }
    } catch {
      /* falla en silencio: se conserva el último valor */
    } finally {
      busyRef.current = false
    }
  }, [scope])

  // Eventos: foco, visibilidad y reconexión. Red de seguridad lenta.
  useEffect(() => {
    refresh()
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    const onFocus = () => refresh()
    const onOnline = () => refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onFocus)
    window.addEventListener('online', onOnline)
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && document.hasFocus?.()) refresh()
    }, SAFETY_MS)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('online', onOnline)
      window.clearInterval(timer)
    }
  }, [refresh])

  const markCourseSeen = useCallback(
    async (courseId) => {
      setData((current) => withoutCourse(current, courseId))
      try {
        await markSeen(Number(courseId))
      } catch {
        refresh()
      }
    },
    [refresh]
  )

  const markAllSeen = useCallback(async () => {
    const ids = [...new Set([...(data.mentions || []), ...data.replies, ...data.fresh].map((i) => Number(i.course_id)).filter((n) => n > 0))]
    setData(emptyUnread())
    try {
      if (ids.length) await markSeenMany(ids)
    } catch {
      refresh()
    }
  }, [data, refresh])

  return { unread: data, courseNames, refresh, markCourseSeen, markAllSeen }
}
