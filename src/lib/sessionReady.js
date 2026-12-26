/**
 * Memoria de sesión: qué materias ya cargaron completas alguna vez.
 * Solo orienta el RITMO de la cortina (rápida si el destino ya se vio);
 * las compuertas de progreso y de datos no dependen de esto.
 */

const loadedCourseIds = new Set()

export const markCourseLoaded = (courseId) => {
  if (courseId != null) loadedCourseIds.add(String(courseId))
}

export const isCourseLoaded = (courseId) => loadedCourseIds.has(String(courseId))

export const hasBrowsedCourses = () => loadedCourseIds.size > 0
