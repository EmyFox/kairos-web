import { useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { useCourse } from '../courseContext'

export function buildResourceList(courseId, modules = [], pages = [], assignments = []) {
  const resources = []
  const representedPages = new Set()
  const representedAssignments = new Set()

  for (const mod of modules) {
    resources.push({
      type: 'module',
      id: String(mod.id),
      label: mod.name || `Módulo ${mod.id}`,
      to: `/course/${courseId}/module/${mod.id}`,
      canvasPath: `courses/${courseId}/modules/${mod.id}?include[]=items`,
    })
    for (const item of mod.items || []) {
      if (item.type === 'Page' && item.page_url) representedPages.add(String(item.page_url))
      if (item.type === 'Assignment' && item.content_id != null) representedAssignments.add(String(item.content_id))
      resources.push({
        type: 'item',
        id: String(item.id),
        label: item.title || `Ítem ${item.id}`,
        to: `/course/${courseId}/item/${item.id}`,
        canvasPath: `courses/${courseId}/modules/${mod.id}/items/${item.id}?include[]=content_details`,
        contentPath: item.type === 'Page' && item.page_url
          ? `courses/${courseId}/pages/${encodeURIComponent(item.page_url)}`
          : item.type === 'Assignment' && item.content_id != null
            ? `courses/${courseId}/assignments/${item.content_id}?include[]=rubric&include[]=rubric_settings`
            : null,
        parentModule: mod.name || `Módulo ${mod.id}`,
        parentModuleTo: `/course/${courseId}/module/${mod.id}`,
      })
    }
  }

  for (const page of pages) {
    if (representedPages.has(String(page.url))) continue
    resources.push({
      type: 'page',
      id: page.url,
      label: page.title || page.url,
      to: `/course/${courseId}/page/${encodeURIComponent(page.url)}`,
      canvasPath: `courses/${courseId}/pages/${encodeURIComponent(page.url)}`,
    })
  }

  for (const assignment of assignments) {
    if (representedAssignments.has(String(assignment.id))) continue
    resources.push({
      type: 'assignment',
      id: String(assignment.id),
      label: assignment.name || `Tarea ${assignment.id}`,
      to: `/course/${courseId}/assignment/${assignment.id}`,
      canvasPath: `courses/${courseId}/assignments/${assignment.id}?include[]=rubric&include[]=rubric_settings`,
    })
  }
  return resources
}

/** Ruta interna de un recurso para deep-links (campana, seguimiento). */
export function resourcePath(courseId, resourceType, resourceId) {
  const cid = encodeURIComponent(String(courseId))
  const rid = encodeURIComponent(String(resourceId))
  switch (resourceType) {
    case 'page':
      return `/course/${cid}/page/${rid}`
    case 'assignment':
      return `/course/${cid}/assignment/${rid}`
    case 'module':
      return `/course/${cid}/module/${rid}`
    case 'module_item':
      return `/course/${cid}/item/${rid}`
    case 'quiz':
      return `/course/${cid}/quiz/${rid}`
    case 'discussion':
      return `/course/${cid}/discussion/${rid}`
    case 'announcement':
      return `/course/${cid}/announcement/${rid}`
    case 'external_tool':
      return `/course/${cid}/tool/${rid}`
    case 'file':
      return `/course/${cid}/file/${rid}`
    default:
      return `/course/${cid}`
  }
}

/** Recurso activo a partir de la ruta, aunque la página viva dentro de un módulo. */
export function findResourceByPath(courseId, pathname, modules = [], pages = [], assignments = []) {
  const segments = pathname.split('/').filter(Boolean)
  if (segments[0] !== 'course' || String(segments[1]) !== String(courseId)) return null
  const kind = segments[2]
  const rest = segments.slice(3).map((part) => decodeURIComponent(part)).join('/')
  if (!kind || !rest) return null
  if (kind === 'module') {
    const mod = modules.find((item) => String(item.id) === rest)
    return mod ? { type: 'module', id: String(mod.id), label: mod.name || `Módulo ${mod.id}`, to: `/course/${courseId}/module/${mod.id}` } : null
  }
  if (kind === 'page') {
    const page = pages.find((item) => String(item.url) === rest)
    return page ? { type: 'page', id: String(page.url), label: page.title || page.url, to: `/course/${courseId}/page/${encodeURIComponent(page.url)}` } : null
  }
  if (kind === 'assignment') {
    const assignment = assignments.find((item) => String(item.id) === rest)
    return assignment ? { type: 'assignment', id: String(assignment.id), label: assignment.name || `Tarea ${assignment.id}`, to: `/course/${courseId}/assignment/${assignment.id}` } : null
  }
  if (kind === 'item') {
    for (const mod of modules) {
      const item = (mod.items || []).find((entry) => String(entry.id) === rest)
      if (item) return { type: 'item', id: String(item.id), label: item.title || `Ítem ${item.id}`, to: `/course/${courseId}/item/${item.id}` }
    }
  }
  return null
}

export default function useResourceNav(courseId, displayName) {
  const { modules, pages, assignments } = useCourse()
  const { pathname } = useLocation()

  return useMemo(() => {
    const resources = buildResourceList(courseId, modules, pages, assignments)
    const normalizedPath = pathname.replace(/\/+$/, '')
    const index = resources.findIndex((resource) => resource.to.replace(/\/+$/, '') === normalizedPath)
    const current = index >= 0 ? resources[index] : null
    const breadcrumbs = [
      { label: 'Materias', to: '/' },
      { label: displayName || 'Materia', to: `/course/${courseId}` },
    ]
    if (current?.parentModule) breadcrumbs.push({ label: current.parentModule, to: current.parentModuleTo })
    if (current) breadcrumbs.push({ label: current.label })
    return {
      breadcrumbs,
      prev: index > 0 ? resources[index - 1] : null,
      next: index >= 0 && index < resources.length - 1 ? resources[index + 1] : null,
      currentLabel: current?.label || null,
      resources,
    }
  }, [assignments, courseId, displayName, modules, pages, pathname])
}
