import { useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import { formatTime } from '../../utils/format.js'
import { useAuth } from '../../context/AuthContext.jsx'
import TestNotification from '../../components/TestNotification/TestNotification.jsx'

const empty = {
  expected_children: '',
  headcount_alerts: true,
  cry_alerts: true,
  expected_persons: '',
  person_alerts: true,
  cooldown_minutes: 0,
  reminder_minutes: 0,
  max_reminders: 0
}

function toForm(s) {
  return {
    expected_children: s.expected_children ?? '',
    headcount_alerts: Boolean(s.headcount_alerts),
    cry_alerts: Boolean(s.cry_alerts),
    expected_persons: s.expected_persons ?? '',
    person_alerts: Boolean(s.person_alerts),
    cooldown_minutes: s.cooldown_minutes ?? 0,
    reminder_minutes: s.reminder_minutes ?? 0,
    max_reminders: s.max_reminders ?? 0
  }
}

function toPayload(f) {
  return {
    expected_children: f.expected_children === '' ? null : Number(f.expected_children),
    headcount_alerts: f.headcount_alerts,
    cry_alerts: f.cry_alerts,
    expected_persons: f.expected_persons === '' ? null : Number(f.expected_persons),
    person_alerts: f.person_alerts,
    cooldown_minutes: Number(f.cooldown_minutes) || 0,
    reminder_minutes: Number(f.reminder_minutes) || 0,
    max_reminders: Number(f.max_reminders) || 0
  }
}

function NumberField({ id, label, help, value, min, max, onChange, placeholder }) {
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input input-number"
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        value={value}
        placeholder={placeholder}
        aria-describedby={`${id}-help`}
        onChange={(e) => onChange(e.target.value)}
      />
      <p id={`${id}-help`} className="help">{help}</p>
    </div>
  )
}

function CheckField({ id, label, help, checked, onChange }) {
  return (
    <div className="field">
      <div className="check">
        <input id={id} type="checkbox" checked={checked} aria-describedby={`${id}-help`} onChange={(e) => onChange(e.target.checked)} />
        <label htmlFor={id}>{label}</label>
      </div>
      <p id={`${id}-help`} className="help">{help}</p>
    </div>
  )
}

export default function Settings() {
  const { isAdmin } = useAuth()
  const [form, setForm] = useState(empty)
  const [updatedAt, setUpdatedAt] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    api
      .settings()
      .then((s) => {
        setForm(toForm(s))
        setUpdatedAt(s.updated_at)
      })
      .catch((err) => setMessage({ ok: false, text: err.message }))
      .finally(() => setLoading(false))
  }, [])

  function set(key) {
    return (value) => setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!isAdmin) return
    setSaving(true)
    setMessage(null)
    try {
      const saved = await api.saveSettings(toPayload(form))
      setForm(toForm(saved))
      setUpdatedAt(saved.updated_at)
      setMessage({ ok: true, text: 'Settings saved.' })
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <h1 className="page-title">Settings</h1>
      <p className="page-subtitle">Choose when WatchNest raises alerts and how often it reminds you.</p>
      <div className="stack">
        <form className="card settings" onSubmit={handleSubmit} aria-busy={loading}>
          <h2 className="card-title">Alert settings</h2>
          {!isAdmin && <p className="message message-info">Only an admin can change these.</p>}
          <fieldset className="fieldset" disabled={loading || saving || !isAdmin}>
            <legend className="legend">Headcount</legend>
            <NumberField
              id="expected"
              label="Expected children"
              min={0}
              max={500}
              placeholder="Not set"
              value={form.expected_children}
              onChange={set('expected_children')}
              help="An alert is raised when fewer children are counted. Leave this empty or turn headcount alerts off to only view the count."
            />
            <CheckField
              id="headcount-alerts"
              label="Headcount alerts"
              checked={form.headcount_alerts}
              onChange={set('headcount_alerts')}
              help="Raise an alert when the count is below the expected number."
            />
          </fieldset>
          <fieldset className="fieldset" disabled={loading || saving || !isAdmin}>
            <legend className="legend">Person count</legend>
            <NumberField
              id="expected-persons"
              label="Expected persons"
              min={0}
              max={500}
              placeholder="Not set"
              value={form.expected_persons}
              onChange={set('expected_persons')}
              help="An alert is raised when fewer persons (children and adults) are counted. Leave this empty or turn person alerts off to only view the count."
            />
            <CheckField
              id="person-alerts"
              label="Person count alerts"
              checked={form.person_alerts}
              onChange={set('person_alerts')}
              help="Raise an alert when the person count is below the expected number."
            />
          </fieldset>
          <fieldset className="fieldset" disabled={loading || saving || !isAdmin}>
            <legend className="legend">Cry detection</legend>
            <CheckField
              id="cry-alerts"
              label="Cry alerts"
              checked={form.cry_alerts}
              onChange={set('cry_alerts')}
              help="Raise an alert when crying is detected in an uploaded recording."
            />
          </fieldset>
          <fieldset className="fieldset" disabled={loading || saving || !isAdmin}>
            <legend className="legend">Repeats and reminders</legend>
            <NumberField
              id="cooldown"
              label="Cooldown (minutes)"
              min={0}
              max={1440}
              value={form.cooldown_minutes}
              onChange={set('cooldown_minutes')}
              help="Suppresses duplicate alerts of the same type while one is still open. 0 turns it off."
            />
            <NumberField
              id="reminder"
              label="Reminder interval (minutes)"
              min={0}
              max={1440}
              value={form.reminder_minutes}
              onChange={set('reminder_minutes')}
              help="Resends unacknowledged alerts every N minutes. 0 turns reminders off."
            />
            <NumberField
              id="max-reminders"
              label="Maximum reminders"
              min={0}
              max={20}
              value={form.max_reminders}
              onChange={set('max_reminders')}
              help="Stops reminding after this many resends for one alert."
            />
          </fieldset>
          <div className="form-actions">
            {isAdmin && (
              <button className="btn btn-primary" type="submit" disabled={loading || saving}>
                {saving ? 'Saving…' : 'Save settings'}
              </button>
            )}
            {updatedAt && <span className="muted small">Last updated {formatTime(updatedAt)}</span>}
          </div>
          <div aria-live="polite">
            {message && (
              <p className={message.ok ? 'message message-success' : 'message message-error'}>{message.text}</p>
            )}
          </div>
        </form>
        <TestNotification />
      </div>
    </>
  )
}
