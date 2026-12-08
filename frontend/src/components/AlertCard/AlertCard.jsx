import { useState } from 'react'
import { api } from '../../services/api.js'
import { formatTime } from '../../utils/format.js'
import StatusBadge from '../StatusBadge/StatusBadge.jsx'

function AcknowledgeButton({ alertId, onDone }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function acknowledge() {
    setBusy(true)
    setError(null)
    try {
      onDone(await api.acknowledge(alertId))
    } catch (err) {
      if (err.status === 409 || err.status === 404) {
        onDone(null, err.status === 409 ? 'This alert was already acknowledged.' : 'This alert no longer exists.')
      } else {
        setError(err.message)
        setBusy(false)
      }
    }
  }

  return (
    <>
      <button className="btn" type="button" onClick={acknowledge} disabled={busy}>
        {busy ? 'Saving…' : 'Acknowledge'}
      </button>
      <div aria-live="polite">
        {error && <p className="message message-error">{error}</p>}
      </div>
    </>
  )
}

export default function AlertCard({ alert, onChange, compact = false }) {
  const [notice, setNotice] = useState(null)
  const isOpen = alert.status === 'open'
  const notifications = alert.notifications || []

  function handleDone(updated, message) {
    setNotice(message || null)
    onChange?.(updated)
  }

  return (
    <article className={isOpen ? 'card alert-card alert-open' : 'card alert-card'}>
      <header className="alert-head">
        <h3 className="card-title">{alert.title}</h3>
        <div className="badges">
          <StatusBadge status={alert.alert_type} />
          <StatusBadge status={alert.status} />
        </div>
      </header>
      <p className="alert-message">{alert.message}</p>
      <dl className="meta">
        <div><dt>Raised</dt><dd>{formatTime(alert.created_at)}</dd></div>
        <div><dt>Job</dt><dd>#{alert.job_id}</dd></div>
        {!compact && <div><dt>Reminders sent</dt><dd>{alert.reminder_count ?? 0}</dd></div>}
        {alert.acknowledged_at && (
          <div>
            <dt>Acknowledged</dt>
            <dd>{formatTime(alert.acknowledged_at)} by {alert.acknowledged_by || 'unknown'}</dd>
          </div>
        )}
      </dl>
      {!compact && notifications.length > 0 && (
        <ul className="notifications" aria-label="Notifications">
          {notifications.map((n) => (
            <li key={n.id}>
              <StatusBadge status={n.status} />
              <span>{n.channel}</span>
              <span className="muted">{formatTime(n.created_at)}</span>
              {n.error && <span className="error-text">{n.error}</span>}
            </li>
          ))}
        </ul>
      )}
      {notice && <p className="message message-info" role="status">{notice}</p>}
      {isOpen && <AcknowledgeButton alertId={alert.id} onDone={handleDone} />}
    </article>
  )
}
