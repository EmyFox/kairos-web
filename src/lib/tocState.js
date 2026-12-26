const keyFor = (courseId) => `cv-toc-min-${courseId}`

/** "En esta página" arranca minimizado en cada materia nueva. */
export function readTocMinimized(courseId) {
  try {
    const saved = window.localStorage.getItem(keyFor(courseId))
    return saved == null ? true : saved === '1'
  } catch {
    return true
  }
}

export function writeTocMinimized(courseId, minimized) {
  try {
    window.localStorage.setItem(keyFor(courseId), minimized ? '1' : '0')
  } catch {
    /* sin almacenamiento */
  }
}
