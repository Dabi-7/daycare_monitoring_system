function toDate(value) {
  if (!value) return null
  const text = String(value)
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(text)
  const date = new Date(hasZone ? text : `${text}Z`)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatTime(value) {
  const date = toDate(value)
  return date ? date.toLocaleString() : '—'
}

export function formatSeconds(value) {
  const n = Number(value)
  return Number.isFinite(n) ? `${n.toFixed(1)} s` : '—'
}

export function formatPercent(value) {
  const n = Number(value)
  return Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : '—'
}

export function formatBytes(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export function formatClock(seconds) {
  const n = Number(seconds)
  if (!Number.isFinite(n)) return '—'
  const m = Math.floor(n / 60)
  const s = (n % 60).toFixed(1).padStart(4, '0')
  return `${m}:${s}`
}
