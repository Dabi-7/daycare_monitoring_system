import { useId, useState } from 'react'
import { api } from '../../services/api.js'
import { formatTime } from '../../utils/format.js'
import StatusBadge from '../StatusBadge/StatusBadge.jsx'

function AcknowledgeForm({ alertId, onDone, onCancel }) {
  const inputId = useId()
  const [name, setName] = useState('Caregiver')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const updated = await api.acknowledge(alertId, name.trim() || 'Caregiver')
      onDone(updated)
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
    <form className="ack-form" onSubmit={handleSubmit}>
      <label className="field-label" htmlFor={inputId}>Acknowledged by</label>
      <div className="ack-row">
        <input
          id={inputId}
          className="input"
          value={name}
          maxLength={100}
          autoFocus
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Confirm'}
        </button>
        <button className="btn" type="button" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
      {error && <p className="message message-error" role="alert">{error}</p>}
    </form>
  )
}

export default function AlertCard({ alert, onChange, compact = false }) {
  const [acking, setAcking] = useState(false)
  const [notice, setNotice] = useState(null)
  const isOpen = alert.status === 'open'
  const notifications = alert.notifications || []

  function handleDone(updated, message) {
    setAcking(false)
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
      {isOpen && !acking && (
        <button className="btn" type="button" onClick={() => setAcking(true)}>
          Acknowledge
        </button>
      )}
      {isOpen && acking && (
        <AcknowledgeForm alertId={alert.id} onDone={handleDone} onCancel={() => setAcking(false)} />
      )}
    </article>
  )
}
