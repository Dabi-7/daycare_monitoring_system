const tones = {
  queued: 'gray',
  processing: 'orange',
  done: 'green',
  failed: 'red',
  open: 'red',
  acknowledged: 'green',
  sent: 'green',
  pending: 'orange',
  ok: 'green',
  degraded: 'orange',
  down: 'red',
  headcount: 'blue',
  cry: 'purple',
  person: 'orange'
}

export default function StatusBadge({ status, tone, children }) {
  const key = String(status || '').toLowerCase()
  const color = tone || tones[key] || 'gray'
  return <span className={`badge badge-${color}`}>{children || status || 'unknown'}</span>
}
