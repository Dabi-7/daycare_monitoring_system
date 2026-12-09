import { useEffect, useMemo, useState } from 'react'
import { api } from '../../services/api.js'
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { ListSkeleton } from '../../components/Skeleton/Skeleton.jsx'
import { IconLock, IconShield } from '../../components/Icons/Icons.jsx'

export default function RolesPermissions() {
  const [matrix, setMatrix] = useState(null)
  const [activeRole, setActiveRole] = useState('admin')
  const [draft, setDraft] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [message, setMessage] = useState(null)

  async function loadMatrix() {
    try {
      const res = await api.rolesMatrix()
      setMatrix(res)
      const current = res.roles.find((r) => r.role === activeRole)
      if (current) setDraft(new Set(current.permissions))
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMatrix()
  }, [])

  function selectRole(roleId) {
    setActiveRole(roleId)
    setMessage(null)
    const found = matrix?.roles?.find((r) => r.role === roleId)
    setDraft(new Set(found?.permissions || []))
  }

  const roleObj = matrix?.roles?.find((r) => r.role === activeRole)
  const editable = Boolean(roleObj?.editable)

  const grouped = useMemo(() => {
    const map = new Map()
    for (const p of matrix?.permissions || []) {
      if (!map.has(p.category)) map.set(p.category, [])
      map.get(p.category).push(p)
    }
    return Array.from(map.entries())
  }, [matrix])

  function togglePerm(perm) {
    if (!editable || perm.super_admin_only) return
    setDraft((prev) => {
      const next = new Set(prev)
      if (next.has(perm.code)) next.delete(perm.code)
      else next.add(perm.code)
      return next
    })
  }

  async function saveRole() {
    setSaving(true)
    setMessage(null)
    try {
      const updated = await api.updateRolePermissions(activeRole, Array.from(draft))
      setMatrix((prev) => ({
        ...prev,
        roles: prev.roles.map((r) => (r.role === activeRole ? updated : r))
      }))
      setMessage({ ok: true, text: `Saved baseline permissions for ${updated.label}.` })
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setSaving(false)
      setConfirmOpen(false)
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Roles &amp; Permission Matrix</h1>
          <p className="page-subtitle">
            Define least-privilege baseline permissions for each platform role. Super Admin permissions remain strictly locked.
          </p>
        </div>
        <span className="module-chip module-chip-purple">
          <IconShield size={13} />
          <span>Super Admin Exclusive</span>
        </span>
      </header>

      {loading && !matrix ? (
        <ListSkeleton rows={3} />
      ) : (
        <div className="stack">
          <div className="card role-tabs-bar">
            <div className="range-tabs" role="tablist" aria-label="Select role">
              {(matrix?.roles || []).map((r) => (
                <button
                  key={r.role}
                  type="button"
                  role="tab"
                  aria-selected={activeRole === r.role}
                  className={activeRole === r.role ? 'range-tab active' : 'range-tab'}
                  onClick={() => selectRole(r.role)}
                >
                  {r.label} ({r.permissions.length})
                </button>
              ))}
            </div>
            {editable ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={saving}
                onClick={() => setConfirmOpen(true)}
              >
                {saving ? 'Saving…' : `Save ${roleObj?.label} permissions`}
              </button>
            ) : (
              <span className="module-chip">
                <IconLock size={13} />
                <span>Immutable full access</span>
              </span>
            )}
          </div>

          <div aria-live="polite">
            {message && <p className={message.ok ? 'message message-success' : 'message message-error'}>{message.text}</p>}
          </div>

          <div className="settings-grid">
            {grouped.map(([category, perms]) => (
              <section className="card" key={category}>
                <h2 className="legend">{category}</h2>
                <div className="perm-list">
                  {perms.map((perm) => {
                    const checked = activeRole === 'super_admin' ? true : draft.has(perm.code)
                    const locked = !editable || perm.super_admin_only
                    return (
                      <label
                        key={perm.code}
                        className={locked ? 'perm-check-row perm-locked' : 'perm-check-row'}
                      >
                        <div>
                          <div className="perm-name">
                            {perm.label}
                            {perm.super_admin_only && (
                              <span className="perm-sa-tag">Super Admin only</span>
                            )}
                          </div>
                          <div className="help">
                            {perm.description} <span className="mono">({perm.code})</span>
                          </div>
                        </div>
                        <span className="switch">
                          <input
                            type="checkbox"
                            role="switch"
                            checked={checked}
                            disabled={locked}
                            onChange={() => togglePerm(perm)}
                          />
                          <span className="switch-track" aria-hidden="true">
                            <span className="switch-thumb" />
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={`Update ${roleObj?.label} baseline permissions?`}
        message={`This updates baseline permissions for all ${roleObj?.label} accounts immediately on their next API request.`}
        confirmLabel="Apply permissions"
        tone="warning"
        busy={saving}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={saveRole}
      />
    </>
  )
}
