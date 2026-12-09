import { useMemo, useState } from 'react'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { formatTime } from '../../utils/format.js'
import { useAuth } from '../../context/AuthContext.jsx'
import StatusBadge from '../../components/StatusBadge/StatusBadge.jsx'
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { ListSkeleton } from '../../components/Skeleton/Skeleton.jsx'
import { IconSearch, IconShield, IconX } from '../../components/Icons/Icons.jsx'

const blank = { username: '', full_name: '', password: '', role: 'caregiver' }
const PAGE_SIZE = 8

function initialsOf(user) {
  return String(user.full_name || user.username || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

function AddUser({ onAdded, isSuperAdmin }) {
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
      setMessage({ ok: true, text: `Added ${user.full_name} (${user.username}).` })
      onAdded()
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit} aria-labelledby="add-user-title">
      <h2 id="add-user-title" className="card-title">Register New Staff Member</h2>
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
          <label className="field-label" htmlFor="new-password">Initial password</label>
          <input id="new-password" className="input" type="password" required minLength={8} autoComplete="new-password" aria-describedby="new-password-help" value={form.password} onChange={set('password')} />
          <p id="new-password-help" className="help">Minimum 8 characters.</p>
        </div>
        {isSuperAdmin && (
          <div className="field">
            <label className="field-label" htmlFor="new-role">Access role</label>
            <select id="new-role" className="input" value={form.role} onChange={set('role')}>
              <option value="caregiver">Caregiver</option>
              <option value="admin">Administrator</option>
            </select>
          </div>
        )}
      </fieldset>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Adding…' : 'Create account'}</button>
      </div>
      <div aria-live="polite">
        {message && <p className={message.ok ? 'message message-success' : 'message message-error'}>{message.text}</p>}
      </div>
    </form>
  )
}

function ProfileModal({ user, onClose, onSaveName }) {
  const [name, setName] = useState(user?.full_name || '')
  const [busy, setBusy] = useState(false)

  if (!user) return null

  async function save(e) {
    e.preventDefault()
    if (!name.trim() || name.trim() === user.full_name) {
      onClose()
      return
    }
    setBusy(true)
    const ok = await onSaveName(user, { full_name: name.trim() })
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div className="modal-card profile-modal" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title">
        <div className="profile-modal-head">
          <div className="user-cell">
            <span className="sidebar-avatar" aria-hidden="true">{initialsOf(user)}</span>
            <div>
              <h2 id="profile-modal-title" className="modal-title">{user.full_name}</h2>
              <span className="mono muted">@{user.username} · ID #{user.id}</span>
            </div>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close profile">
            <IconX />
          </button>
        </div>

        <dl className="profile-details">
          <div>
            <dt>Role &amp; Access</dt>
            <dd>
              <StatusBadge tone={user.role === 'admin' ? 'blue' : 'gray'}>
                {user.role === 'admin' ? 'Administrator' : 'Caregiver'}
              </StatusBadge>
            </dd>
          </div>
          <div>
            <dt>Account Status</dt>
            <dd>
              <StatusBadge tone={user.is_active ? 'green' : 'red'}>
                {user.is_active ? 'Active' : 'Inactive'}
              </StatusBadge>
            </dd>
          </div>
          <div>
            <dt>Registered</dt>
            <dd className="mono">{formatTime(user.created_at)}</dd>
          </div>
          <div>
            <dt>Permissions Scope</dt>
            <dd>
              {user.role === 'admin'
                ? 'Full monitoring, analytics, threshold configuration, and staff access governance.'
                : 'Classroom monitoring, media uploads, alert acknowledgement, and personal mobile alerts.'}
            </dd>
          </div>
        </dl>

        <form onSubmit={save} className="profile-edit-form">
          <div className="field">
            <label className="field-label" htmlFor="edit-profile-name">Display name</label>
            <input
              id="edit-profile-name"
              className="input"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose} disabled={busy}>Close</button>
            <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>
              {busy ? 'Saving…' : 'Save name'}
            </button>
          </div>
        </form>
      </div>
    </div>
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

function UserRow({ user, isSelf, isSuperAdmin, canManage, onViewProfile, onRequestAction, onDirectUpdate }) {
  const [resetting, setResetting] = useState(false)
  const [busy, setBusy] = useState(false)

  async function savePassword(data) {
    setBusy(true)
    const ok = await onDirectUpdate(user, data)
    setBusy(false)
    if (ok) setResetting(false)
  }

  return (
    <tr>
      <td>
        <div className="user-cell">
          <span className="user-mini-avatar" aria-hidden="true">{initialsOf(user)}</span>
          <div>
            <div className="user-name-line">
              <strong>{user.full_name}</strong>
              {isSelf && <span className="muted"> (you)</span>}
            </div>
            <div className="mono muted">{user.username}</div>
          </div>
        </div>
      </td>
      <td>
        <StatusBadge tone={user.role === 'super_admin' ? 'purple' : user.role === 'admin' ? 'blue' : 'gray'}>
          {user.role === 'super_admin' ? 'Super Admin' : user.role === 'admin' ? 'Admin' : 'Caregiver'}
        </StatusBadge>
      </td>
      <td>
        <StatusBadge tone={user.is_active ? 'green' : 'red'}>
          {user.is_active ? 'Active' : 'Inactive'}
        </StatusBadge>
      </td>
      <td className="mono muted">{formatTime(user.created_at)}</td>
      <td>
        {resetting ? (
          <ResetPassword user={user} busy={busy} onSave={savePassword} onCancel={() => setResetting(false)} />
        ) : (
          <div className="row-actions">
            <button className="btn btn-small" type="button" onClick={() => onViewProfile(user)}>
              Profile
            </button>
            {canManage && user.role !== 'super_admin' && (
              <>
                <button
                  className="btn btn-small"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onRequestAction({
                      user,
                      changes: { is_active: !user.is_active },
                      tone: user.is_active ? 'danger' : 'warning',
                      title: user.is_active ? `Deactivate ${user.full_name}?` : `Reactivate ${user.full_name}?`,
                      message: user.is_active
                        ? 'This staff member will immediately lose web access, phone acknowledge links, and future push alerts.'
                        : 'This staff member will regain access to WatchNest and receive future alerts.',
                      confirmLabel: user.is_active ? 'Deactivate account' : 'Activate account'
                    })
                  }
                >
                  {user.is_active ? 'Deactivate' : 'Activate'}
                </button>
                {isSuperAdmin && (
                  <button
                    className="btn btn-small"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onRequestAction({
                        user,
                        changes: { role: user.role === 'admin' ? 'caregiver' : 'admin' },
                        tone: 'warning',
                        title: `Change role for ${user.full_name}?`,
                        message:
                          user.role === 'admin'
                            ? 'Demoting to Caregiver removes permission to edit alert thresholds and manage caregiver accounts.'
                            : 'Promoting to Administrator grants operational permissions configured by Super Admin.',
                        confirmLabel: user.role === 'admin' ? 'Make caregiver' : 'Make admin'
                      })
                    }
                  >
                    {user.role === 'admin' ? 'Make caregiver' : 'Make admin'}
                  </button>
                )}
                <button className="btn btn-small" type="button" disabled={busy} onClick={() => setResetting(true)}>
                  Reset password
                </button>
                <button
                  className="btn btn-small"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onRequestAction({
                      user,
                      changes: { resetTopic: true },
                      tone: 'danger',
                      title: `Rotate alert topic for ${user.full_name}?`,
                      message:
                        'Their existing ntfy phone subscription will stop receiving alerts immediately. They will need to subscribe to their new topic from Mobile Alerts.',
                      confirmLabel: 'Rotate topic key'
                    })
                  }
                >
                  Reset topic
                </button>
              </>
            )}
          </div>
        )}
      </td>
    </tr>
  )
}

export default function Users() {
  const { user: me, isSuperAdmin, hasPermission } = useAuth()
  const canManage = hasPermission('caregivers.manage')
  const { data, error, loading, refresh } = usePolling(api.users, 0)
  const [message, setMessage] = useState(null)
  const [pendingAction, setPendingAction] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [profileUser, setProfileUser] = useState(null)

  // Enterprise table search, filters, sort, pagination
  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [page, setPage] = useState(1)

  const allUsers = data || []
  const activeCount = allUsers.filter((u) => u.is_active).length
  const adminCount = allUsers.filter((u) => u.role === 'admin').length

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = allUsers.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false
      if (statusFilter === 'active' && !u.is_active) return false
      if (statusFilter === 'inactive' && u.is_active) return false
      if (q && !u.full_name.toLowerCase().includes(q) && !u.username.toLowerCase().includes(q)) return false
      return true
    })
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.full_name.localeCompare(b.full_name)
      if (sortBy === 'role') return a.role.localeCompare(b.role) || a.full_name.localeCompare(b.full_name)
      if (sortBy === 'oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
  }, [allUsers, query, roleFilter, statusFilter, sortBy])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  async function executeUpdate(user, changes) {
    setMessage(null)
    try {
      const updated = changes.resetTopic ? await api.resetTopic(user.id) : await api.updateUser(user.id, changes)
      const text = changes.resetTopic
        ? `Rotated personal alert topic for ${updated.username}. They must re-subscribe from Mobile Alerts.`
        : changes.password
          ? `Password updated for ${updated.username}.`
          : `Updated account for ${updated.username}.`
      setMessage({ ok: true, text })
      refresh()
      return true
    } catch (err) {
      setMessage({ ok: false, text: err.message })
      return false
    }
  }

  async function confirmPending() {
    if (!pendingAction) return
    setConfirmBusy(true)
    await executeUpdate(pendingAction.user, pendingAction.changes)
    setConfirmBusy(false)
    setPendingAction(null)
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Staff &amp; Access Control</h1>
          <p className="page-subtitle">Directory of authorized caregivers and administrators, roles, and private alert channels.</p>
        </div>
        <span className="module-chip module-chip-teal">
          <IconShield size={13} />
          <span>Administrator only</span>
        </span>
      </header>

      <div className="stack">
        {/* Staff Summary KPI Strip */}
        <div className="stats report-stats">
          <div className="stat"><span className="stat-label">Total Staff</span><span className="stat-value">{allUsers.length}</span></div>
          <div className="stat"><span className="stat-label">Active Accounts</span><span className="stat-value">{activeCount}</span></div>
          <div className="stat"><span className="stat-label">Administrators</span><span className="stat-value">{adminCount}</span></div>
          <div className="stat"><span className="stat-label">Caregivers</span><span className="stat-value">{allUsers.length - adminCount}</span></div>
        </div>

        <section className="card" aria-labelledby="users-title">
          <div className="table-toolbar">
            <h2 id="users-title" className="card-title">Staff Directory</h2>
            <div className="toolbar-controls">
              <div className="search-box">
                <IconSearch size={15} />
                <input
                  type="search"
                  className="input search-input"
                  placeholder="Search name or username…"
                  aria-label="Search staff"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setPage(1)
                  }}
                />
              </div>
              <select
                className="input"
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">All roles</option>
                <option value="admin">Administrators</option>
                <option value="caregiver">Caregivers</option>
              </select>
              <select
                className="input"
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
              <select
                className="input"
                aria-label="Sort staff"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="name">Name (A–Z)</option>
                <option value="role">Role</option>
              </select>
            </div>
          </div>

          <div aria-live="polite">
            {message && <p className={message.ok ? 'message message-success' : 'message message-error'}>{message.text}</p>}
            {error && <p className="message message-error">{error}</p>}
          </div>

          {loading && !data ? (
            <ListSkeleton rows={2} />
          ) : paged.length === 0 ? (
            <p className="muted" style={{ marginTop: 12 }}>No staff accounts match the current search or filters.</p>
          ) : (
            <>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Staff Member</th>
                      <th scope="col">Role</th>
                      <th scope="col">Status</th>
                      <th scope="col">Added</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.map((user) => (
                      <UserRow
                        key={user.id}
                        user={user}
                        isSelf={user.id === me?.id}
                        isSuperAdmin={isSuperAdmin}
                        canManage={canManage}
                        onViewProfile={setProfileUser}
                        onRequestAction={setPendingAction}
                        onDirectUpdate={executeUpdate}
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              {filtered.length > PAGE_SIZE && (
                <div className="pagination">
                  <span className="muted small">
                    Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
                  </span>
                  <div className="pagination-btns">
                    <button type="button" className="btn btn-small" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>
                      Previous
                    </button>
                    <span className="mono muted">Page {safePage} / {totalPages}</span>
                    <button type="button" className="btn btn-small" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)}>
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {canManage && <AddUser onAdded={refresh} isSuperAdmin={isSuperAdmin} />}
      </div>

      <ProfileModal
        key={profileUser?.id || 'closed'}
        user={profileUser}
        onClose={() => setProfileUser(null)}
        onSaveName={executeUpdate}
      />

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.title || ''}
        message={pendingAction?.message || ''}
        confirmLabel={pendingAction?.confirmLabel || 'Confirm'}
        tone={pendingAction?.tone || 'warning'}
        busy={confirmBusy}
        onCancel={() => setPendingAction(null)}
        onConfirm={confirmPending}
      />
    </>
  )
}
