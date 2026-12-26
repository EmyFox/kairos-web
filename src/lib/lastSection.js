const STORAGE_PREFIX = 'cv-last-section:'

const SECTION_PATHS = new Set(['/', '/produccion', '/equipo', '/integracion', '/mi-trabajo', '/users'])

export function sectionForPath(pathname) {
  const path = String(pathname || '')
  if (SECTION_PATHS.has(path)) return path
  if (path.startsWith('/integracion/') || path.startsWith('/course/')) return '/integracion'
  if (path.startsWith('/produccion/') || path.startsWith('/programa/')) return '/produccion'
  return null
}

function storageKey(username) {
  return `${STORAGE_PREFIX}${encodeURIComponent(String(username || ''))}`
}

export function recallLastSection(username, storage = window.localStorage) {
  if (!username) return null
  try {
    const saved = storage.getItem(storageKey(username))
    return SECTION_PATHS.has(saved) ? saved : null
  } catch {
    // La preferencia es opcional; el acceso funciona aunque el navegador la bloquee.
    return null
  }
}

export function rememberLastSection(username, pathname, storage = window.localStorage) {
  if (!username) return
  const section = sectionForPath(pathname)
  if (!section) return
  try {
    storage.setItem(storageKey(username), section)
  } catch {
    // Sin almacenamiento se conserva únicamente la navegación de esta carga.
  }
}
