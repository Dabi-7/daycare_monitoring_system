import { useCallback, useMemo, useState } from 'react'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { formatTime } from '../../utils/format.js'
import StatusBadge from '../../components/StatusBadge/StatusBadge.jsx'
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { ListSkeleton } from '../../components/Skeleton/Skeleton.jsx'
import { IconLock, IconSearch, IconShield, IconX } from '../../components/Icons/Icons.jsx'

function PermissionModal({ admin, allPermissions, onClose, onSave }) {
  const assignable = allPermissions.filter((p) => !p.super_admin_only)
  const [selected, setSelected] = useState(() => new Set(admin?.effective_permissions || []))
  const [busy, setBusy] = useState(false)

  if (!admin) return null

  function toggle(code) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  }

  async function save(e) {
    e.preventDefault()
    setBusy(true)
    const ok = await onSave(admin, Array.from(selected))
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
      <div className="modal-card perm-modal" role="dialog" aria-modal="true" aria-labelledby="perm-modal-title">
        <div className="profile-modal-head">
          <div>
            <h2 id="perm-modal-title" className="modal-title">Admin Permissions — {admin.full_name}</h2>
            <span className="mono muted">@{admin.username} · Changes apply immediately on next API call</span>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close modal">
            <IconX />
          </button>
        </div>

        <form onSubmit={save}>
          <div className="perm-modal-list">
            {assignable.map((perm) => (
              <label className="perm-check-row" key={perm.code}>
                <div>
                  <div className="perm-name">{perm.label}</div>
                  <div className="help">{perm.description} <span className="mono">({perm.code})</span></div>
                </div>
                <span className="switch">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={selected.has(perm.code)}
                    onChange={() => toggle(perm.code)}
                  />
                  <span className="switch-track" aria-hidden="true">
                    <span className="switch-thumb" />
                  </span>
                </span>
              </label>
            ))}
          </div>

          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Saving permissions…' : 'Save permissions'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function AdminManagement() {
  const { user: me } = useAuth()
  const load = useCallback(async () => {
    const [admins, matrix] = await Promise.all([api.superAdminAdmins(), api.rolesMatrix()])
    return { admins, permissions: matrix.permissions || [] }
  }, [])

  const { data, error, loading, refresh } = usePolling(load, 0)
  const [query, setQuery] = useState('')
  const [message, setMessage] = useState(null)
  const [permTarget, setPermTarget] = useState(null)
  const [pendingAction, setPendingAction] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)

  // New admin form
  const [form, setForm] = useState({ username: '', full_name: '', password: '' })
  const [creating, setCreating] = useState(false)

  const admins = data?.admins || []
  const allPermissions = data?.permissions || []

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return admins
    return admins.filter((a) => a.full_name.toLowerCase().includes(q) || a.username.toLowerCase().includes(q))
  }, [admins, query])

  async function handleCreateAdmin(e) {
    e.preventDefault()
    setCreating(true)
    setMessage(null)
    try {
      const created = await api.createAdmin({
        username: form.username.trim(),
        full_name: form.full_name.trim(),
        password: form.password
      })
      setForm({ username: '', full_name: '', password: '' })
      setMessage({ ok: true, text: `Created administrator account '${created.username}'.` })
      refresh()
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setCreating(false)
    }
  }

  async function savePermissions(admin, perms) {
    setMessage(null)
    try {
      await api.updateAdminPermissions(admin.id, perms)
      setMessage({ ok: true, text: `Updated permissions for ${admin.full_name}.` })
      refresh()
      return true
    } catch (err) {
      setMessage({ ok: false, text: err.message })
      return false
    }
  }

  async function runConfirmed() {
    if (!pendingAction) return
    setConfirmBusy(true)
    setMessage(null)
    try {
      await api.updateAdmin(pendingAction.admin.id, pendingAction.changes)
      setMessage({ ok: true, text: `Updated administrator account '${pendingAction.admin.username}'.` })
      refresh()
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setConfirmBusy(false)
      setPendingAction(null)
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Admin Account Management</h1>
          <p className="page-subtitle">
            Create administrator accounts, control active status, and grant or revoke individual operational permissions.
          </p>
        </div>
        <span className="module-chip module-chip-purple">
          <IconShield size={13} />
          <span>Super Admin Exclusive</span>
        </span>
      </header>

      <div className="stack">
        <section className="card">
          <div className="table-toolbar">
            <h2 className="card-title">Platform Administrators ({admins.length})</h2>
            <div className="toolbar-controls">
              <div className="search-box">
                <IconSearch size={15} />
                <input
                  type="search"
                  className="input search-input"
                  placeholder="Search administrators…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div aria-live="polite">
            {message && <p className={message.ok ? 'message message-success' : 'message message-error'}>{message.text}</p>}
            {error && <p className="message message-error">{error}</p>}
          </div>

          {loading && !data ? (
            <ListSkeleton rows={2} />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Administrator</th>
                    <th scope="col">Role</th>
                    <th scope="col">Status</th>
                    <th scope="col">Effective Permissions</th>
                    <th scope="col">Created</th>
                    <th scope="col">Governance Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => {
                    const isSelf = a.id === me?.id
                    const isSA = a.role === 'super_admin'
                    return (
                      <tr key={a.id}>
                        <td>
                          <div className="user-name-line">
                            <strong>{a.full_name}</strong>
                            {isSelf && <span className="muted"> (you)</span>}
                          </div>
                          <div className="mono muted">@{a.username}</div>
                        </td>
                        <td>
                          <StatusBadge tone={isSA ? 'purple' : 'blue'}>
                            {isSA ? 'Super Admin' : 'Administrator'}
                          </StatusBadge>
                        </td>
                        <td>
                          <StatusBadge tone={a.is_active ? 'green' : 'red'}>
                            {a.is_active ? 'Active' : 'Inactive'}
                          </StatusBadge>
                        </td>
                        <td>
                          <span className="mono">{a.effective_permissions.length}</span>
                          {a.revoked_overrides.length > 0 && (
                            <span className="muted small"> · {a.revoked_overrides.length} revoked</span>
                          )}
                        </td>
                        <td className="mono muted">{formatTime(a.created_at)}</td>
                        <td>
                          {isSA ? (
                            <span className="muted small">
                              <IconLock size={12} /> Full immutable access
                            </span>
                          ) : (
                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn btn-small btn-secondary"
                                onClick={() => setPermTarget(a)}
                              >
                                Permissions
                              </button>
                              <button
                                type="button"
                                className="btn btn-small"
                                onClick={() =>
                                  setPendingAction({
                                    admin: a,
                                    changes: { is_active: !a.is_active },
                                    tone: a.is_active ? 'danger' : 'warning',
                                    title: a.is_active ? `Deactivate admin ${a.full_name}?` : `Activate admin ${a.full_name}?`,
                                    message: a.is_active
                                      ? 'This administrator will immediately lose all API and dashboard access.'
                                      : 'This administrator will regain access according to their assigned permissions.',
                                    confirmLabel: a.is_active ? 'Deactivate admin' : 'Activate admin'
                                  })
                                }
                              >
                                {a.is_active ? 'Deactivate' : 'Activate'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <form className="card" onSubmit={handleCreateAdmin}>
          <h2 className="card-title">Create Administrator Account</h2>
          <p className="help" style={{ marginBottom: 14 }}>
            New administrators receive baseline operational permissions only — never Super Admin privileges.
          </p>
          <fieldset className="fieldset user-form" disabled={creating}>
            <div className="field">
              <label className="field-label" htmlFor="sa-new-user">Username</label>
              <input
                id="sa-new-user"
                className="input"
                required
                minLength={3}
                maxLength={50}
                pattern="[A-Za-z0-9._\-]+"
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="sa-new-name">Full name</label>
              <input
                id="sa-new-name"
                className="input"
                required
                maxLength={100}
                value={form.full_name}
                onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="sa-new-pass">Initial password</label>
              <input
                id="sa-new-pass"
                className="input"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              />
            </div>
          </fieldset>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? 'Creating…' : 'Create administrator'}
            </button>
          </div>
        </form>
      </div>

      <PermissionModal
        key={permTarget?.id || 'closed'}
        admin={permTarget}
        allPermissions={allPermissions}
        onClose={() => setPermTarget(null)}
        onSave={savePermissions}
      />

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.title || ''}
        message={pendingAction?.message || ''}
        confirmLabel={pendingAction?.confirmLabel || 'Confirm'}
        tone={pendingAction?.tone || 'warning'}
        busy={confirmBusy}
        onCancel={() => setPendingAction(null)}
        onConfirm={runConfirmed}
      />
    </>
  )
}
