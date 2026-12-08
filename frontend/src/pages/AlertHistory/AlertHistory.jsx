import { useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import AlertCard from '../../components/AlertCard/AlertCard.jsx'

function Select({ id, label, value, options, onChange }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>{text}</option>
        ))}
      </select>
    </div>
  )
}

export default function AlertHistory() {
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const { data, error, loading, refresh } = usePolling(
    () => api.alerts({ alert_type: type, status, limit: 100 }),
    10000
  )

  useEffect(() => {
    refresh()
  }, [type, status, refresh])

  const alerts = data || []

  return (
    <>
      <h1 className="page-title">Alerts</h1>
      <p className="page-subtitle">Every alert raised by headcount, person count and cry detection.</p>
      <div className="filters" role="group" aria-label="Filter alerts">
        <Select
          id="filter-type"
          label="Type"
          value={type}
          onChange={setType}
          options={[['', 'All types'], ['headcount', 'Headcount'], ['person', 'Person count'], ['cry', 'Cry']]}
        />
        <Select
          id="filter-status"
          label="Status"
          value={status}
          onChange={setStatus}
          options={[['', 'All statuses'], ['open', 'Open'], ['acknowledged', 'Acknowledged']]}
        />
      </div>
      {error && <p className="message message-error" role="alert">{error}</p>}
      <div aria-live="polite">
        {loading && !data && <p className="muted" role="status">Loading…</p>}
        {data && alerts.length === 0 && <p className="muted">No alerts match these filters.</p>}
        <p className="sr-only">{data ? `${alerts.length} alerts shown` : ''}</p>
      </div>
      <div className="stack">
        {alerts.map((alert) => (
          <AlertCard key={alert.id} alert={alert} onChange={refresh} />
        ))}
      </div>
    </>
  )
}
