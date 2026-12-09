import { useMemo, useState } from 'react'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { formatTime } from '../../utils/format.js'
import { downloadCsv } from '../../utils/analytics.js'
import StatusBadge from '../../components/StatusBadge/StatusBadge.jsx'
import { ListSkeleton } from '../../components/Skeleton/Skeleton.jsx'
import { IconDownload, IconSearch, IconShield } from '../../components/Icons/Icons.jsx'

const PAGE_SIZE = 15

export default function AuditLogs() {
  const [outcome, setOutcome] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)

  const { data, error, loading } = usePolling(
    () => api.auditLogs({ outcome, action: actionFilter, limit: 300 }),
    15000
  )

  const filtered = useMemo(() => {
    const list = data || []
    const q = query.trim().toLowerCase()
    if (!q) return list
    return list.filter((e) =>
      `${e.actor_username || ''} ${e.action} ${e.target_resource} ${e.details || ''} ${e.ip_address || ''}`
        .toLowerCase()
        .includes(q)
    )
  }, [data, query])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  function exportCsv() {
    const headers = ['ID', 'Timestamp', 'Actor', 'Action', 'Target Resource', 'Outcome', 'IP Address', 'Details']
    const rows = filtered.map((e) => [
      e.id, e.created_at, e.actor_username || '', e.action, e.target_resource, e.outcome, e.ip_address || '', e.details || ''
    ])
    downloadCsv('watchnest-security-audit-logs.csv', headers, rows)
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Security &amp; Audit Logs</h1>
          <p className="page-subtitle">
            Immutable record of administrative operations, permission updates, and blocked unauthorized attempts.
          </p>
        </div>
        <div className="header-right-actions">
          <span className="module-chip module-chip-purple">
            <IconShield size={13} />
            <span>Super Admin Exclusive</span>
          </span>
          <button type="button" className="btn btn-small" disabled={filtered.length === 0} onClick={exportCsv}>
            <IconDownload size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      <div className="card filter-bar">
        <div className="filters">
          <div className="field filter-search">
            <label className="field-label" htmlFor="audit-search">Search events</label>
            <div className="search-box">
              <IconSearch size={15} />
              <input
                id="audit-search"
                type="search"
                className="input search-input"
                placeholder="Actor, action, target, IP, details…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
              />
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="audit-outcome">Outcome</label>
            <select
              id="audit-outcome"
              className="input"
              value={outcome}
              onChange={(e) => {
                setOutcome(e.target.value)
                setPage(1)
              }}
            >
              <option value="">All outcomes</option>
              <option value="success">Success</option>
              <option value="denied">Denied (403)</option>
              <option value="failed">Failed (401)</option>
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="audit-action">Event type</label>
            <select
              id="audit-action"
              className="input"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">All actions</option>
              <option value="auth.forbidden">Forbidden access</option>
              <option value="auth.login_failed">Failed login</option>
              <option value="admin.create">Admin created</option>
              <option value="admin.update">Admin updated</option>
              <option value="admin.permissions_update">Admin permissions</option>
              <option value="role.permissions_update">Role permissions</option>
              <option value="user.create">User created</option>
              <option value="user.update">User updated</option>
              <option value="settings.update">Settings updated</option>
              <option value="topic.reset">Topic rotated</option>
            </select>
          </div>
        </div>
      </div>

      {error && <p className="message message-error" role="alert">{error}</p>}

      {loading && !data ? (
        <ListSkeleton rows={3} />
      ) : paged.length === 0 ? (
        <div className="card empty-panel">
          <p className="muted">No audit events match the selected filters.</p>
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Timestamp</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Action</th>
                  <th scope="col">Target</th>
                  <th scope="col">Outcome</th>
                  <th scope="col">IP</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((entry) => (
                  <tr key={entry.id}>
                    <td className="mono muted">{formatTime(entry.created_at)}</td>
                    <td className="mono">{entry.actor_username || 'system'}</td>
                    <td className="mono">{entry.action}</td>
                    <td className="truncate">{entry.target_resource}</td>
                    <td>
                      <StatusBadge
                        tone={entry.outcome === 'success' ? 'green' : entry.outcome === 'denied' ? 'red' : 'orange'}
                      >
                        {entry.outcome}
                      </StatusBadge>
                    </td>
                    <td className="mono muted">{entry.ip_address || '—'}</td>
                    <td className="truncate muted" title={entry.details || ''}>{entry.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filtered.length > PAGE_SIZE && (
            <div className="pagination">
              <span className="muted small">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} events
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
    </>
  )
}
