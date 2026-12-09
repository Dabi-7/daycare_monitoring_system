import { useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import { formatTime } from '../../utils/format.js'
import { useAuth } from '../../context/AuthContext.jsx'
import TestNotification from '../../components/TestNotification/TestNotification.jsx'
import { IconLock, IconShield } from '../../components/Icons/Icons.jsx'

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

function SwitchField({ id, label, help, checked, onChange }) {
  return (
    <div className="field">
      <label className="switch-row" htmlFor={id}>
        <span className="switch-label">{label}</span>
        <span className="switch">
          <input
            id={id}
            type="checkbox"
            role="switch"
            checked={checked}
            aria-describedby={`${id}-help`}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span className="switch-track" aria-hidden="true">
            <span className="switch-thumb" />
          </span>
        </span>
      </label>
      <p id={`${id}-help`} className="help">{help}</p>
    </div>
  )
}

export default function Settings() {
  const { hasPermission } = useAuth()
  const canEdit = hasPermission('settings.manage')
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
    if (!canEdit) return
    setSaving(true)
    setMessage(null)
    try {
      const saved = await api.saveSettings(toPayload(form))
      setForm(toForm(saved))
      setUpdatedAt(saved.updated_at)
      setMessage({ ok: true, text: 'Alert settings saved.' })
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Alert Settings</h1>
          <p className="page-subtitle">Define expected classroom counts, duplicate cooldowns, and escalation schedules.</p>
        </div>
        <span className={canEdit ? 'module-chip module-chip-teal' : 'module-chip'}>
          {canEdit ? <IconShield size={13} /> : <IconLock size={13} />}
          <span>{canEdit ? 'Settings edit enabled' : 'View-only access'}</span>
        </span>
      </header>

      <div className="stack">
        <form className="card settings" onSubmit={handleSubmit} aria-busy={loading}>
          <h2 className="card-title">Safety Thresholds &amp; Escalation</h2>
          {!canEdit && (
            <p className="message message-info privacy-banner">
              <IconLock size={15} />
              <span>Your account does not have the settings.manage permission. You are viewing active thresholds in read-only mode.</span>
            </p>
          )}

          <div className="settings-grid">
            <fieldset className="fieldset settings-group" disabled={loading || saving || !canEdit}>
              <legend className="legend">Child Headcount</legend>
              <NumberField
                id="expected"
                label="Expected children"
                min={0}
                max={500}
                placeholder="Not set"
                value={form.expected_children}
                onChange={set('expected_children')}
                help="Raises an urgent alert whenever detected children fall below this number."
              />
              <SwitchField
                id="headcount-alerts"
                label="Enable headcount alerts"
                checked={form.headcount_alerts}
                onChange={set('headcount_alerts')}
                help="Turn off to track counts without dispatching alerts."
              />
            </fieldset>

            <fieldset className="fieldset settings-group" disabled={loading || saving || !canEdit}>
              <legend className="legend">Room Occupancy</legend>
              <NumberField
                id="expected-persons"
                label="Expected persons"
                min={0}
                max={500}
                placeholder="Not set"
                value={form.expected_persons}
                onChange={set('expected_persons')}
                help="Raises an alert when total detected persons (children and staff) fall below expected."
              />
              <SwitchField
                id="person-alerts"
                label="Enable occupancy alerts"
                checked={form.person_alerts}
                onChange={set('person_alerts')}
                help="Turn off to record occupancy counts silently."
              />
            </fieldset>

            <fieldset className="fieldset settings-group" disabled={loading || saving || !canEdit}>
              <legend className="legend">Infant Cry Audio</legend>
              <SwitchField
                id="cry-alerts"
                label="Enable cry detection alerts"
                checked={form.cry_alerts}
                onChange={set('cry_alerts')}
                help="Raises a high-priority alert when sustained infant crying is detected in an uploaded clip."
              />
            </fieldset>

            <fieldset className="fieldset settings-group" disabled={loading || saving || !canEdit}>
              <legend className="legend">Cooldown &amp; Reminders</legend>
              <NumberField
                id="cooldown"
                label="Cooldown window (minutes)"
                min={0}
                max={1440}
                value={form.cooldown_minutes}
                onChange={set('cooldown_minutes')}
                help="Suppresses duplicate open alerts of the same type within this window. 0 disables cooldown."
              />
              <NumberField
                id="reminder"
                label="Reminder interval (minutes)"
                min={0}
                max={1440}
                value={form.reminder_minutes}
                onChange={set('reminder_minutes')}
                help="Resends unacknowledged alerts at urgent priority every N minutes. 0 disables reminders."
              />
              <NumberField
                id="max-reminders"
                label="Maximum reminders"
                min={0}
                max={20}
                value={form.max_reminders}
                onChange={set('max_reminders')}
                help="Stops escalating after this many reminders per alert."
              />
            </fieldset>
          </div>

          <div className="form-actions">
            {canEdit && (
              <button className="btn btn-primary" type="submit" disabled={loading || saving}>
                {saving ? 'Saving changes…' : 'Save settings'}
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
