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

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(path, options)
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
  uploadAudio: (file) => upload('/api/media/audio', file),
  jobs: (params = {}) => request(`/api/jobs${query(params)}`),
  job: (id) => request(`/api/jobs/${id}`),
  headcountResults: (limit = 20) => request(`/api/headcount/results${query({ limit })}`),
  latestHeadcount: () => orNull(request('/api/headcount/results/latest')),
  cryResults: (limit = 20) => request(`/api/cry/results${query({ limit })}`),
  latestCry: () => orNull(request('/api/cry/results/latest')),
  alerts: (params = {}) => request(`/api/alerts${query(params)}`),
  acknowledge: (id, name) => request(`/api/alerts/${id}/acknowledge`, json('POST', { acknowledged_by: name })),
  settings: () => request('/api/alerts/settings'),
  saveSettings: (data) => request('/api/alerts/settings', json('PUT', data)),
  testNotification: () => request('/api/alerts/test-notification', { method: 'POST' })
}
