import { useEffect, useState } from 'react'
import { getChecklistsSummary, getProductionSummaries, getTeamSummary } from '../api'

/**
 * Resumen de checklist de una materia. Se comparte entre la tarjeta del
 * sidebar y la portada para no duplicar peticiones.
 */
export function useChecklistSummary(courseId) {
  const [summary, setSummary] = useState(null)

  useEffect(() => {
    let cancelled = false
    setSummary(null)
    const load = () => {
      getChecklistsSummary([Number(courseId)])
        .then((result) => {
          if (cancelled) return
          const item = result.items?.find((entry) => Number(entry.course_id) === Number(courseId))
          setSummary(item?.summary || null)
        })
        .catch(() => {
          if (!cancelled) setSummary(null)
        })
    }
    load()
    const onChange = (event) => {
      if (event.detail?.courseId && Number(event.detail.courseId) !== Number(courseId)) return
      load()
    }
    window.addEventListener('uax-checklists-changed', onChange)
    return () => {
      cancelled = true
      window.removeEventListener('uax-checklists-changed', onChange)
    }
  }, [courseId])

  return summary
}

/** Resumen de producción por materia (estado, avance y tareas). */
export function useProductionSummary(courseId) {
  const [summary, setSummary] = useState(null)

  useEffect(() => {
    let cancelled = false
    setSummary(null)
    const load = () => {
      getProductionSummaries([Number(courseId)])
        .then((result) => {
          if (cancelled) return
          const item = result.items?.find((entry) => Number(entry.course_id) === Number(courseId))
          setSummary(item || null)
        })
        .catch(() => {
          if (!cancelled) setSummary(null)
        })
    }
    load()
    const onChange = (event) => {
      if (event.detail?.courseId && Number(event.detail.courseId) !== Number(courseId)) return
      load()
    }
    window.addEventListener('uax-production-changed', onChange)
    return () => {
      cancelled = true
      window.removeEventListener('uax-production-changed', onChange)
    }
  }, [courseId])

  return summary
}

/** Resumen del equipo de producción; misma idea de caché compartida. */
export function useTeamSummary(courseId) {
  const [summary, setSummary] = useState(null)

  useEffect(() => {
    let cancelled = false
    setSummary(null)
    const load = () => {
      getTeamSummary(Number(courseId))
        .then((result) => {
          if (!cancelled) setSummary(result)
        })
        .catch(() => {
          if (!cancelled) setSummary(null)
        })
    }
    load()
    const onChange = (event) => {
      if (event.detail?.courseId && Number(event.detail.courseId) !== Number(courseId)) return
      load()
    }
    window.addEventListener('uax-team-changed', onChange)
    return () => {
      cancelled = true
      window.removeEventListener('uax-team-changed', onChange)
    }
  }, [courseId])

  return summary
}
