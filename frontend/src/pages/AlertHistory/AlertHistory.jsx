import { useEffect, useMemo, useState } from 'react'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { RANGE_OPTIONS, downloadCsv, filterByRange } from '../../utils/analytics.js'
import AlertCard from '../../components/AlertCard/AlertCard.jsx'
import { ListSkeleton } from '../../components/Skeleton/Skeleton.jsx'
import { IconAlertTriangle, IconCheckCircle, IconDownload, IconSearch } from '../../components/Icons/Icons.jsx'

const PAGE_SIZE = 10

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
  const [range, setRange] = useState('all')
  const [query, setQuery] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [page, setPage] = useState(1)

  const { data, error, loading, refresh } = usePolling(
    () => api.alerts({ alert_type: type, status, limit: 200 }),
    10000
  )

  useEffect(() => {
    refresh()
    setPage(1)
  }, [type, status, refresh])

  const filtered = useMemo(() => {
    const ranged = filterByRange(data || [], range)
    const q = query.trim().toLowerCase()
    const matched = q
      ? ranged.filter((a) => {
          const text = `${a.title} ${a.message} ${a.acknowledged_by || ''} #${a.job_id}`.toLowerCase()
          return text.includes(q)
        })
      : ranged
    return [...matched].sort((a, b) => {
      const ta = new Date(a.created_at).getTime()
      const tb = new Date(b.created_at).getTime()
      return sortBy === 'oldest' ? ta - tb : tb - ta
    })
  }, [data, range, query, sortBy])

  const openCount = filtered.filter((a) => a.status === 'open').length
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  function exportFiltered() {
    const headers = ['ID', 'Job', 'Type', 'Status', 'Title', 'Message', 'Raised', 'Acknowledged At', 'Acknowledged By']
    const rows = filtered.map((a) => [
      a.id, a.job_id, a.alert_type, a.status, a.title, a.message, a.created_at,
      a.acknowledged_at || '', a.acknowledged_by || ''
    ])
    downloadCsv(`watchnest-alerts-${range}.csv`, headers, rows)
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Alert &amp; Incident Log</h1>
          <p className="page-subtitle">Search, filter, audit, and acknowledge all headcount, occupancy, and cry detection alerts.</p>
        </div>
        <div className="header-right-actions">
          {data && (
            <span className={openCount > 0 ? 'module-chip module-chip-red' : 'module-chip module-chip-green'}>
              {openCount > 0 ? <IconAlertTriangle size={13} /> : <IconCheckCircle size={13} />}
              <span>{openCount > 0 ? `${openCount} open` : 'All acknowledged'}</span>
            </span>
          )}
          <button
            type="button"
            className="btn btn-small"
            disabled={filtered.length === 0}
            onClick={exportFiltered}
          >
            <IconDownload size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      <div className="card filter-bar">
        <div className="filters" role="group" aria-label="Filter alerts">
          <div className="field filter-search">
            <label className="field-label" htmlFor="alert-search">Search</label>
            <div className="search-box">
              <IconSearch size={15} />
              <input
                id="alert-search"
                type="search"
                className="input search-input"
                placeholder="Search alert, file, caregiver, #job…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
              />
            </div>
          </div>
          <Select
            id="filter-type"
            label="Module"
            value={type}
            onChange={setType}
            options={[['', 'All modules'], ['headcount', 'Headcount'], ['person', 'Occupancy'], ['cry', 'Cry audio']]}
          />
          <Select
            id="filter-status"
            label="Status"
            value={status}
            onChange={setStatus}
            options={[['', 'All statuses'], ['open', 'Open'], ['acknowledged', 'Acknowledged']]}
          />
          <Select
            id="filter-range"
            label="Time range"
            value={range}
            onChange={(v) => {
              setRange(v)
              setPage(1)
            }}
            options={RANGE_OPTIONS.map((o) => [o.id, o.label])}
          />
          <Select
            id="filter-sort"
            label="Sort"
            value={sortBy}
            onChange={setSortBy}
            options={[['newest', 'Newest first'], ['oldest', 'Oldest first']]}
          />
        </div>
      </div>

      {error && <p className="message message-error" role="alert">{error}</p>}

      <div aria-live="polite">
        {loading && !data && <ListSkeleton rows={3} />}
        {data && filtered.length === 0 && (
          <div className="card empty-panel">
            <p className="muted">No incidents match the selected search or filters.</p>
          </div>
        )}
        <p className="sr-only">{data ? `${filtered.length} alerts shown` : ''}</p>
      </div>

      <div className="stack">
        {paged.map((alert) => (
          <AlertCard key={alert.id} alert={alert} onChange={refresh} />
        ))}
      </div>

      {filtered.length > PAGE_SIZE && (
        <div className="pagination">
          <span className="muted small">
            Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} incidents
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
  )
}
