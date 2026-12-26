import { useEffect, useState } from 'react'
import { getMentionable } from '../api'

const CACHE_KEY = 'cv-mentionable'
const TTL_MS = 60 * 60 * 1000

let memoryCache = null

function readCache() {
  if (memoryCache) return memoryCache
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Date.now() - (parsed.ts || 0) > TTL_MS) return null
    memoryCache = parsed.users
    return memoryCache
  } catch {
    return null
  }
}

/** Usuarios mencionables con @ (cache 1h, cambia poco). */
export function useMentionable() {
  const [users, setUsers] = useState(() => readCache() || [])
  useEffect(() => {
    let alive = true
    getMentionable()
      .then((list) => {
        if (!alive || !Array.isArray(list)) return
        memoryCache = list
        setUsers(list)
        try {
          window.localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), users: list }))
        } catch {
          /* sin almacenamiento */
        }
      })
      .catch(() => {
        /* sin permiso o sin red: sin autocompletado */
      })
    return () => {
      alive = false
    }
  }, [])
  return users
}

export function isKnownUser(users, name) {
  const target = String(name || '').toLowerCase()
  return (users || []).some((u) => String(u.username || '').toLowerCase() === target)
}
