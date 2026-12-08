import { useState } from 'react'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { formatTime } from '../../utils/format.js'
import { useAuth } from '../../context/AuthContext.jsx'

const blank = { username: '', full_name: '', password: '', role: 'caregiver' }

function AddUser({ onAdded }) {
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  function set(key) {
    return (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const user = await api.createUser({ ...form, username: form.username.trim(), full_name: form.full_name.trim() })
      setForm(blank)
      setMessage({ ok: true, text: `Added ${user.username}.` })
      onAdded()
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} aria-labelledby="add-user-title">
      <h2 id="add-user-title" className="card-title">Add a user</h2>
      <fieldset className="fieldset user-form" disabled={busy}>
        <legend className="sr-only">New user</legend>
        <div className="field">
          <label className="field-label" htmlFor="new-username">Username</label>
          <input id="new-username" className="input" required minLength={3} maxLength={50} pattern="[A-Za-z0-9._\-]+" autoComplete="off" aria-describedby="new-username-help" value={form.username} onChange={set('username')} />
          <p id="new-username-help" className="help">3–50 letters, digits, dot, underscore or dash.</p>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="new-full-name">Full name</label>
          <input id="new-full-name" className="input" required maxLength={100} value={form.full_name} onChange={set('full_name')} />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="new-password">Password</label>
          <input id="new-password" className="input" type="password" required minLength={8} autoComplete="new-password" aria-describedby="new-password-help" value={form.password} onChange={set('password')} />
          <p id="new-password-help" className="help">At least 8 characters.</p>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="new-role">Role</label>
          <select id="new-role" className="input" value={form.role} onChange={set('role')}>
            <option value="caregiver">Caregiver</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      </fieldset>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add user'}</button>
      </div>
      <div aria-live="polite">
        {message && <p className={message.ok ? 'message message-success' : 'message message-error'}>{message.text}</p>}
      </div>
    </form>
  )
}

function ResetPassword({ user, onSave, onCancel, busy }) {
  const [password, setPassword] = useState('')
  const id = `reset-${user.id}`

  function handleSubmit(event) {
    event.preventDefault()
    onSave({ password })
  }

  return (
    <form className="ack-row" onSubmit={handleSubmit}>
      <label className="sr-only" htmlFor={id}>New password for {user.username}</label>
      <input id={id} className="input" type="password" required minLength={8} autoComplete="new-password" autoFocus placeholder="New password (min 8)" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button className="btn btn-primary btn-small" type="submit" disabled={busy}>Save</button>
      <button className="btn btn-small" type="button" onClick={onCancel} disabled={busy}>Cancel</button>
    </form>
  )
}

function UserRow({ user, isSelf, onUpdate }) {
  const [resetting, setResetting] = useState(false)
  const [busy, setBusy] = useState(false)

  async function update(data) {
    setBusy(true)
    const ok = await onUpdate(user, data)
    setBusy(false)
    if (ok) setResetting(false)
  }

  return (
    <tr>
      <td>{user.username}</td>
      <td>{user.full_name}{isSelf && <span className="muted"> (you)</span>}</td>
      <td>{user.role === 'admin' ? 'Admin' : 'Caregiver'}</td>
      <td>{user.is_active ? 'Yes' : 'No'}</td>
      <td>{formatTime(user.created_at)}</td>
      <td>
        {resetting ? (
          <ResetPassword user={user} busy={busy} onSave={update} onCancel={() => setResetting(false)} />
        ) : (
          <div className="row-actions">
            <button className="btn btn-small" type="button" disabled={busy} onClick={() => update({ is_active: !user.is_active })}>
              {user.is_active ? 'Deactivate' : 'Activate'}
            </button>
            <button className="btn btn-small" type="button" disabled={busy} onClick={() => update({ role: user.role === 'admin' ? 'caregiver' : 'admin' })}>
              {user.role === 'admin' ? 'Make caregiver' : 'Make admin'}
            </button>
            <button className="btn btn-small" type="button" disabled={busy} onClick={() => setResetting(true)}>Reset password</button>
            <button className="btn btn-small" type="button" disabled={busy} onClick={() => update({ resetTopic: true })}>Reset topic</button>
          </div>
        )}
      </td>
    </tr>
  )
}

export default function Users() {
  const { user: me } = useAuth()
  const { data, error, loading, refresh } = usePolling(api.users, 0)
  const [message, setMessage] = useState(null)

  async function handleUpdate(user, changes) {
    setMessage(null)
    try {
      const updated = changes.resetTopic ? await api.resetTopic(user.id) : await api.updateUser(user.id, changes)
      const text = changes.resetTopic
        ? `New phone topic for ${updated.username}. They must subscribe to it again from Phone alerts.`
        : changes.password ? `Password reset for ${updated.username}.` : `Updated ${updated.username}.`
      setMessage({ ok: true, text })
      refresh()
      return true
    } catch (err) {
      setMessage({ ok: false, text: err.message })
      return false
    }
  }

  return (
    <>
      <h1 className="page-title">Caregivers</h1>
      <p className="page-subtitle">Manage who can sign in to WatchNest.</p>
      <div className="stack">
        <section className="card" aria-labelledby="users-title">
          <h2 id="users-title" className="card-title">Users</h2>
          <div aria-live="polite">
            {message && <p className={message.ok ? 'message message-success' : 'message message-error'}>{message.text}</p>}
            {error && <p className="message message-error">{error}</p>}
          </div>
          {loading && !data ? (
            <p className="muted" role="status">Loading…</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Username</th>
                    <th scope="col">Full name</th>
                    <th scope="col">Role</th>
                    <th scope="col">Active</th>
                    <th scope="col">Created</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(data || []).map((user) => (
                    <UserRow key={user.id} user={user} isSelf={user.id === me?.id} onUpdate={handleUpdate} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <AddUser onAdded={refresh} />
      </div>
    </>
  )
}
