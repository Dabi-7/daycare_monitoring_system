export const RANGE_OPTIONS = [
  { id: '24h', label: '24h', ms: 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 days', ms: 7 * 24 * 60 * 60 * 1000 },
  { id: '30d', label: '30 days', ms: 30 * 24 * 60 * 60 * 1000 },
  { id: 'all', label: 'All time', ms: null }
]

export function filterByRange(items, rangeId, dateField = 'created_at') {
  const list = Array.isArray(items) ? items : []
  const opt = RANGE_OPTIONS.find((r) => r.id === rangeId)
  if (!opt || !opt.ms) return list
  const cutoff = Date.now() - opt.ms
  return list.filter((item) => {
    const t = new Date(item?.[dateField]).getTime()
    return Number.isFinite(t) && t >= cutoff
  })
}

export function computePeriodDelta(items, rangeId, dateField = 'created_at') {
  const opt = RANGE_OPTIONS.find((r) => r.id === rangeId)
  if (!opt || !opt.ms || !Array.isArray(items)) return null
  const now = Date.now()
  const curStart = now - opt.ms
  const prevStart = curStart - opt.ms
  let current = 0
  let previous = 0
  for (const item of items) {
    const t = new Date(item?.[dateField]).getTime()
    if (!Number.isFinite(t)) continue
    if (t >= curStart) current += 1
    else if (t >= prevStart) previous += 1
  }
  if (previous === 0) {
    return current > 0 ? { text: `+${current} new`, direction: 'up' } : null
  }
  const pct = Math.round(((current - previous) / previous) * 100)
  return {
    text: `${pct >= 0 ? '+' : ''}${pct}% vs prev ${opt.label}`,
    direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat'
  }
}

export function bucketByTime(items, rangeId, dateField = 'created_at') {
  const list = Array.isArray(items) ? items : []
  if (list.length === 0) return []
  const byHour = rangeId === '24h'
  const buckets = new Map()
  for (const item of list) {
    const d = new Date(item?.[dateField])
    if (Number.isNaN(d.getTime())) continue
    const key = byHour
      ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:00`
      : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const label = byHour
      ? `${String(d.getHours()).padStart(2, '0')}:00`
      : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    if (!buckets.has(key)) buckets.set(key, { key, label, items: [] })
    buckets.get(key).items.push(item)
  }
  return Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key))
}

export function averageAckMinutes(alerts) {
  const acked = (alerts || []).filter((a) => a.created_at && a.acknowledged_at)
  if (acked.length === 0) return null
  let totalMin = 0
  let count = 0
  for (const a of acked) {
    const diff = (new Date(a.acknowledged_at).getTime() - new Date(a.created_at).getTime()) / 60000
    if (Number.isFinite(diff) && diff >= 0) {
      totalMin += diff
      count += 1
    }
  }
  if (count === 0) return null
  const avg = totalMin / count
  return avg < 1 ? `${Math.round(avg * 60)}s` : `${avg.toFixed(1)} min`
}

export function isToday(iso) {
  if (!iso) return false
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return false
  const now = new Date()
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  )
}

export function downloadCsv(filename, headers, rows) {
  const escape = (val) => {
    const s = val === null || val === undefined ? '' : String(val)
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))]
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
