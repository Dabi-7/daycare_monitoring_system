import { IconAlertTriangle, IconCheckCircle, IconClock, IconInfo } from '../Icons/Icons.jsx'

const tones = {
  queued: 'gray',
  processing: 'orange',
  done: 'green',
  failed: 'red',
  open: 'red',
  acknowledged: 'green',
  sent: 'green',
  skipped: 'gray',
  pending: 'orange',
  ok: 'green',
  degraded: 'orange',
  down: 'red',
  headcount: 'blue',
  cry: 'purple',
  person: 'teal'
}

function BadgeIcon({ color }) {
  if (color === 'green') return <IconCheckCircle size={12} />
  if (color === 'red') return <IconAlertTriangle size={12} />
  if (color === 'orange') return <IconClock size={12} />
  return <IconInfo size={12} />
}

export default function StatusBadge({ status, tone, children }) {
  const key = String(status || '').toLowerCase()
  const color = tone || tones[key] || 'gray'
  return (
    <span className={`badge badge-${color}`}>
      <BadgeIcon color={color} />
      <span>{children || status || 'unknown'}</span>
    </span>
  )
}
