async function errorFromResponse(res) {
  let message = `HTTP ${res.status}`
  let payload = null
  try {
    payload = await res.json()
    if (typeof payload?.detail === 'string' && payload.detail.trim()) message = payload.detail
  } catch {
    /* respuesta sin JSON */
  }
  const error = new Error(message)
  error.status = res.status
  error.code = payload?.code || (res.status === 401 ? 'unauthorized' : res.status === 404 ? 'canvas_not_found' : res.status >= 500 ? 'server_error' : 'request_error')
  error.retryable = payload?.retryable ?? res.status >= 500
  error.retryAfterMs = payload?.retry_after_ms ?? null
  return error
}

async function request(path, options = {}) {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 20000)
  let res
  try {
    res = await fetch(`/api/${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
      signal: options.signal || controller.signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      const timeoutError = new Error('La operación tardó demasiado. Intenta de nuevo.')
      timeoutError.code = 'timeout'
      timeoutError.retryable = true
      throw timeoutError
    }
    const networkError = new Error('No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.')
    networkError.code = 'network'
    networkError.retryable = true
    throw networkError
  } finally {
    window.clearTimeout(timeout)
  }
  if (!res.ok) {
    const error = await errorFromResponse(res)
    if (error.status === 401 && error.code !== 'canvas_auth' && !path.startsWith('auth/')) {
      window.dispatchEvent(new Event('uax:session-expired'))
    }
    throw error
  }
  if (res.status === 204) return null
  return res.json()
}

const CANVAS_CACHE_TTL = 5 * 60 * 1000
const CANVAS_CACHE_LIMIT = 60
const canvasCache = new Map()

const trimCanvasCache = () => {
  while (canvasCache.size > CANVAS_CACHE_LIMIT) canvasCache.delete(canvasCache.keys().next().value)
}

const refreshCanvasEntry = (key, staleValue) => {
  const existing = canvasCache.get(key)
  if (existing?.promise) return existing.promise
  const promise = request(key)
    .then((value) => {
      canvasCache.delete(key)
      canvasCache.set(key, { value, expiresAt: Date.now() + CANVAS_CACHE_TTL, promise: null })
      trimCanvasCache()
      return value
    })
    .catch((error) => {
      if (staleValue !== undefined) canvasCache.set(key, { value: staleValue, expiresAt: Date.now() + 30_000, promise: null })
      else canvasCache.delete(key)
      throw error
    })
  canvasCache.delete(key)
  canvasCache.set(key, { value: staleValue, expiresAt: 0, promise })
  trimCanvasCache()
  return promise
}

export const canvasProxy = (path) => {
  const key = `canvas/${path}`
  const entry = canvasCache.get(key)
  if (entry?.value !== undefined && entry.expiresAt > Date.now()) return Promise.resolve(entry.value)
  if (entry?.value !== undefined) {
    // Stale-while-revalidate: la navegación recibe el dato conocido al instante.
    refreshCanvasEntry(key, entry.value).catch(() => {})
    return Promise.resolve(entry.value)
  }
  return refreshCanvasEntry(key, undefined)
}

export const prefetchCanvas = (path) => {
  if (!path) return undefined
  const key = `canvas/${path}`
  const entry = canvasCache.get(key)
  if (entry?.value !== undefined && entry.expiresAt > Date.now()) return Promise.resolve(entry.value)
  return refreshCanvasEntry(key, entry?.value).catch(() => entry?.value)
}

export const peekCanvasCache = (path) => canvasCache.get(`canvas/${path}`)?.value

export async function fetchAssignmentFull(courseId, assignmentId) {
  let a = await canvasProxy(
    `courses/${courseId}/assignments/${assignmentId}?include[]=rubric&include[]=rubric_settings&include[]=assignment_visibility&include[]=overrides&include[]=all_dates`
  )
  if (a?.rubric_settings?.id && (!Array.isArray(a.rubric) || a.rubric.length === 0)) {
    try {
      const full = await canvasProxy(`courses/${courseId}/rubrics/${a.rubric_settings.id}?include[]=associations`)
      const criteria = full.data || full.rubric || []
      if (criteria.length) a = { ...a, rubric: criteria, rubric_settings: { ...a.rubric_settings, ...full } }
    } catch {
      /* rubrica reutilizable no accesible con este token */
    }
  }
  return a
}

export async function canvasAll(path) {
  let url = `canvas/${path}${path.includes('?') ? '&' : '?'}per_page=100`
  const items = []
  while (url) {
    const m = url.match(/^\/api\/(.*)/)
    const fetchUrl = m ? m[1] : url
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 20000)
    let res
    try {
      res = await fetch(`/api/${fetchUrl}`, {
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
      })
    } catch (error) {
      if (error?.name === 'AbortError') {
        const timeoutError = new Error('Canvas tardó demasiado en responder. Intenta de nuevo.')
        timeoutError.code = 'timeout'
        timeoutError.retryable = true
        throw timeoutError
      }
      const canvasError = new Error('No se pudo conectar con Canvas. Revisa tu conexión e intenta de nuevo.')
      canvasError.code = 'network'
      canvasError.retryable = true
      throw canvasError
    } finally {
      window.clearTimeout(timeout)
    }
    if (!res.ok) {
      const error = await errorFromResponse(res)
      if (error.status === 401 && error.code !== 'canvas_auth') {
        window.dispatchEvent(new Event('uax:session-expired'))
      }
      throw error
    }
    const data = await res.json()
    if (Array.isArray(data)) items.push(...data)
    const link = res.headers.get('link') || ''
    const next = link.split(',').find((p) => p.includes('rel="next"'))
    url = next ? next.slice(next.indexOf('<') + 1, next.indexOf('>')) : null
  }
  return items
}

export const getInfo = () => request('info')
export const getRecents = (courseId = null, limit = 6) => {
  const params = new URLSearchParams()
  if (courseId != null) params.set('course_id', String(courseId))
  params.set('limit', String(limit))
  return request(`me/recents?${params.toString()}`)
}
export const saveRecent = (recent) => request('me/recents', { method: 'POST', body: JSON.stringify(recent) })
export const resolveUrl = (url) => request(`resolve?url=${encodeURIComponent(url)}`)
export const fileUrl = (url) => `/api/file?url=${encodeURIComponent(url)}`
export const getFileMeta = (url) => request(`file-meta?url=${encodeURIComponent(url)}`)

export const getComments = (type, id, courseId) => {
  const base = `comments?resource_type=${encodeURIComponent(type)}&resource_id=${encodeURIComponent(id)}`
  return request(courseId != null && courseId !== '' ? `${base}&course_id=${encodeURIComponent(courseId)}` : base)
}
export const getCommentsSummary = (courseId) =>
  request(`comments/summary?course_id=${courseId}`)
export const getCommentsSummaryBatch = (courseIds) =>
  request(`comments/summaries?course_ids=${courseIds.join(',')}`)
export const getCommentsByCourse = (courseId, status) => {
  const qs = status ? `&status=${encodeURIComponent(status)}` : ''
  return request(`comments/by-course?course_id=${courseId}${qs}`)
}
export const getThread = (rootId) => request(`comments/thread?root_id=${rootId}`)
export const getUnread = (courseIds, limit = 5) =>
  request(`comments/unread?course_ids=${courseIds.join(',')}&limit=${limit}`)
export const markSeen = (courseId) =>
  request('comments/mark-seen', { method: 'POST', body: JSON.stringify({ course_id: courseId }) })
export const markSeenMany = (courseIds) =>
  request('comments/mark-seen', { method: 'POST', body: JSON.stringify({ course_ids: courseIds }) })
export const getMentionable = () => request('users/mentionable')
export const addComment = (c) =>
  request('comments', { method: 'POST', body: JSON.stringify(c) })
export const updateComment = (id, patch) =>
  request(`comments/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })
export const removeComment = (id) =>
  request(`comments/${id}`, { method: 'DELETE' })

export const getCourseLogs = (courseId) =>
  request(`course-logs?course_id=${courseId}`)
export const addCourseLog = (entry) =>
  request('course-logs', { method: 'POST', body: JSON.stringify(entry) })
export const removeCourseLog = (id) =>
  request(`course-logs/${id}`, { method: 'DELETE' })

export const getCourseMeta = () => request('course-meta')
export const setCourseWorking = (courseId, working) =>
  request(`course-meta/${courseId}/working`, {
    method: 'PUT',
    body: JSON.stringify({ working }),
  })
export const getMasterMaterias = () => request('master-materias')
export const getProgramCatalog = () => request('program-catalog')
export const linkCatalogCourse = (catalogKey, canvasUrl) =>
  request('program-catalog/link', {
    method: 'PUT',
    body: JSON.stringify({ catalog_key: catalogKey, canvas_url: canvasUrl }),
  })
export const moveCourse = (courseId, organization) =>
  request(`course-meta/${courseId}/organization`, {
    method: 'PUT',
    body: JSON.stringify(organization),
  })

export const getProgress = (courseId) => request(`progress/${courseId}`)
export const saveProgress = (courseId, payload) =>
  request(`progress/${courseId}`, { method: 'POST', body: JSON.stringify(payload) })
export const saveProgressItems = (courseId, items) =>
  request(`progress/${courseId}/items`, { method: 'PUT', body: JSON.stringify({ items }) })
export const getProgressBatch = (courseIds) =>
  request(`progress?course_ids=${courseIds.join(',')}`)

export const getTeamCatalog = () => request('team/catalog')
export const getTeamDirectory = () => request('team/directory')
export const getCourseTeam = (courseId) => request(`team/course/${courseId}`)
export const getTeamSummary = (courseId) => request(`team/summary?course_id=${courseId}`)
export const getTeamPerson = (personId) => request(`team/people/${personId}`)
export const createTeamPerson = (person) =>
  request('team/people', { method: 'POST', body: JSON.stringify(person) })
export const updateTeamPerson = (personId, person) =>
  request(`team/people/${personId}`, { method: 'PUT', body: JSON.stringify(person) })
export const assignTeamRole = (courseId, assignment) =>
  request(`team/course/${courseId}/assignments`, {
    method: 'POST',
    body: JSON.stringify(assignment),
  })
export const removeTeamAssignment = (assignmentId) =>
  request(`team/assignments/${assignmentId}`, { method: 'DELETE' })

export const getChecklists = (courseId) => request(`checklists?course_id=${courseId}`)
export const getChecklistsSummary = (courseIds) =>
  request(`checklists/summary?course_ids=${courseIds.join(',')}`)
export const getChecklist = (checklistId) => request(`checklists/${checklistId}`)
export const createChecklists = (payload) =>
  request('checklists', { method: 'POST', body: JSON.stringify(payload) })
export const updateChecklist = (checklistId, patch) =>
  request(`checklists/${checklistId}`, { method: 'PATCH', body: JSON.stringify(patch) })
export const updateChecklistItem = (checklistId, code, patch) =>
  request(`checklists/${checklistId}/items/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
export const refreshChecklistEvidence = (checklistId) =>
  request(`checklists/${checklistId}/evidence`, { method: 'POST' })
export const removeChecklist = (checklistId) =>
  request(`checklists/${checklistId}`, { method: 'DELETE' })

export const login = (username, password) =>
  request('auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
export const logout = () => request('auth/logout', { method: 'POST' })
export const getMe = () => request('me')
export const listUsers = () => request('users')
export const createUser = (u) =>
  request('users', { method: 'POST', body: JSON.stringify(u) })
export const updateUser = (username, patch) =>
  request(`users/${encodeURIComponent(username)}`, { method: 'PATCH', body: JSON.stringify(patch) })
export const resetUserPassword = (username, password) =>
  request(`users/${encodeURIComponent(username)}/password`, { method: 'POST', body: JSON.stringify({ password }) })
export const createActivationLink = (username) =>
  request(`users/${encodeURIComponent(username)}/activation-link`, { method: 'POST' })
export const activateAccount = (token, password) =>
  request('auth/activate', { method: 'POST', body: JSON.stringify({ token, password }) })
export const revokeUserSessions = (username) =>
  request(`users/${encodeURIComponent(username)}/revoke-sessions`, { method: 'POST' })
export const listUserAudit = () => request('users-audit')

export const getProductionSummaries = (courseIds) =>
  request(`production/summaries?course_ids=${courseIds.join(',')}`)
export const getCourseProduction = (courseId) => request(`production/${courseId}`)
export const saveCourseProduction = (courseId, patch) =>
  request(`production/${courseId}`, { method: 'PATCH', body: JSON.stringify(patch) })
export const saveProductionStages = (courseId, stages) =>
  request(`production/${courseId}/stages`, { method: 'PUT', body: JSON.stringify({ stages }) })
export const saveProductionStage = (courseId, areaKey, stage) =>
  request(`production/${courseId}/stages/${encodeURIComponent(areaKey)}`, {
    method: 'PUT',
    body: JSON.stringify(stage),
  })
export const getProductionTasks = (params = {}) => {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
  }
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return request(`production/tasks${suffix}`)
}
export const getCourseProductionTasks = (courseId) => request(`production/${courseId}/tasks`)
export const createProductionTask = (courseId, task) =>
  request(`production/${courseId}/tasks`, { method: 'POST', body: JSON.stringify(task) })
export const updateProductionTask = (taskId, patch) =>
  request(`production/tasks/${taskId}`, { method: 'PATCH', body: JSON.stringify(patch) })
export const deleteProductionTask = (taskId) =>
  request(`production/tasks/${taskId}`, { method: 'DELETE' })
export const getMyWork = () => request('me/work')
export const getMyNotifications = () => request('me/notifications')
export const getWorkspaceOverview = () => request('workspace/overview')
export const getProgramOverview = (slug) =>
  request(`programs/${encodeURIComponent(slug)}/overview`)
export const createProgramUpdate = (slug, payload) =>
  request(`programs/${encodeURIComponent(slug)}/updates`, { method: 'POST', body: JSON.stringify(payload) })
export const updateProgramUpdate = (updateId, payload) =>
  request(`program-updates/${updateId}`, { method: 'PATCH', body: JSON.stringify(payload) })
export const deleteProgramUpdate = (updateId) =>
  request(`program-updates/${updateId}`, { method: 'DELETE' })

export const getCourseImages = (ids) => request(`course-images?ids=${ids.join(',')}`)
export const courseImageUrl = (id) => `/api/course-image/${id}`

export async function setCourseMeta(id, formData) {
  const res = await fetch(`/api/course-meta/${id}`, { method: 'POST', body: formData })
  if (!res.ok) {
    let msg = `HTTP ${res.status}`
    try {
      const data = await res.json()
      msg = data.detail || msg
    } catch {
      /* ignore */
    }
    const error = new Error(msg)
    error.status = res.status
    throw error
  }
  return res.json()
}

export const removeCourseImage = (id) =>
  request(`course-meta/${id}/image`, { method: 'DELETE' })
