export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

function detailText(detail) {
  if (!detail) return null
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        const field = Array.isArray(d.loc) ? d.loc.filter((p) => p !== 'body').join('.') : ''
        return field ? `${field}: ${d.msg}` : d.msg
      })
      .join('; ')
  }
  return JSON.stringify(detail)
}

const SESSION_KEY = 'watchnest.session'
let unauthorizedHandler = null

export function loadSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY))
    return session && session.token && session.user ? session : null
  } catch {
    return null
  }
}

export function saveSession(session) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  else localStorage.removeItem(SESSION_KEY)
}

export function onUnauthorized(handler) {
  unauthorizedHandler = handler
}

function withAuth(path, options) {
  const session = loadSession()
  if (!session || !path.startsWith('/api/')) return options
  return { ...options, headers: { ...options.headers, Authorization: `Bearer ${session.token}` } }
}

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(path, withAuth(path, options))
  } catch {
    throw new ApiError('Cannot reach the server. Check that the backend is running.', 0)
  }
  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  if (response.status === 401 && path !== '/api/auth/login') {
    saveSession(null)
    unauthorizedHandler?.()
  }
  if (!response.ok) {
    const message = (data && detailText(data.detail)) || `Request failed (${response.status})`
    throw new ApiError(message, response.status)
  }
  return data
}

function query(params) {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, value)
  })
  const text = search.toString()
  return text ? `?${text}` : ''
}

function json(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }
}

function upload(path, file) {
  const form = new FormData()
  form.append('file', file)
  return request(path, { method: 'POST', body: form })
}

async function orNull(promise) {
  try {
    return await promise
  } catch (err) {
    if (err.status === 404) return null
    throw err
  }
}

export const api = {
  health: () => request('/health'),
  uploadVideo: (file) => upload('/api/media/video', file),
  uploadPersonVideo: (file) => upload('/api/media/person-video', file),
  uploadAudio: (file) => upload('/api/media/audio', file),
  jobs: (params = {}) => request(`/api/jobs${query(params)}`),
  job: (id) => request(`/api/jobs/${id}`),
  headcountResults: (limit = 20) => request(`/api/headcount/results${query({ limit })}`),
  latestHeadcount: () => orNull(request('/api/headcount/results/latest')),
  personResults: (limit = 20) => request(`/api/persons/results${query({ limit })}`),
  latestPerson: () => orNull(request('/api/persons/results/latest')),
  cryResults: (limit = 20) => request(`/api/cry/results${query({ limit })}`),
  latestCry: () => orNull(request('/api/cry/results/latest')),
  alerts: (params = {}) => request(`/api/alerts${query(params)}`),
  login: (username, password) => request('/api/auth/login', json('POST', { username, password })),
  me: () => request('/api/auth/me'),
  acknowledge: (id) => request(`/api/alerts/${id}/acknowledge`, { method: 'POST' }),
  settings: () => request('/api/alerts/settings'),
  saveSettings: (data) => request('/api/alerts/settings', json('PUT', data)),
  testNotification: () => request('/api/alerts/test-notification', { method: 'POST' }),
  subscription: () => request('/api/notifications/subscription'),
  users: () => request('/api/users'),
  createUser: (data) => request('/api/users', json('POST', data)),
  updateUser: (id, data) => request(`/api/users/${id}`, json('PATCH', data)),
  resetTopic: (id) => request(`/api/users/${id}/reset-topic`, { method: 'POST' }),
  superAdminOverview: () => request('/api/super-admin/overview'),
  superAdminAdmins: () => request('/api/super-admin/admins'),
  createAdmin: (data) => request('/api/super-admin/admins', json('POST', data)),
  updateAdmin: (id, data) => request(`/api/super-admin/admins/${id}`, json('PATCH', data)),
  updateAdminPermissions: (id, permissions) =>
    request(`/api/super-admin/admins/${id}/permissions`, json('PUT', { permissions })),
  rolesMatrix: () => request('/api/super-admin/roles'),
  updateRolePermissions: (role, permissions) =>
    request(`/api/super-admin/roles/${role}/permissions`, json('PUT', { permissions })),
  auditLogs: (params = {}) => request(`/api/super-admin/audit-logs${query(params)}`)
}
