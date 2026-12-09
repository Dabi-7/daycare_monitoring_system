import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { formatTime } from '../../utils/format.js'
import StatusBadge from '../../components/StatusBadge/StatusBadge.jsx'
import { DashboardSkeleton } from '../../components/Skeleton/Skeleton.jsx'
import {
  IconActivity,
  IconAlertTriangle,
  IconArrowRight,
  IconChartBar,
  IconLock,
  IconShield,
  IconUsers
} from '../../components/Icons/Icons.jsx'

export default function SuperAdminOverview() {
  const load = useCallback(async () => {
    const [overview, logs] = await Promise.all([
      api.superAdminOverview(),
      api.auditLogs({ limit: 8 })
    ])
    return { overview, logs }
  }, [])

  const { data, error, loading } = usePolling(load, 15000)
  const ov = data?.overview
  const logs = data?.logs || []
  const cfg = ov?.system_config || {}

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Platform Command Center</h1>
          <p className="page-subtitle">
            Exclusive Super Admin governance — global accounts, security telemetry, permissions, and system configuration.
          </p>
        </div>
        <span className="module-chip module-chip-purple">
          <IconShield size={13} />
          <span>Super Admin Exclusive</span>
        </span>
      </header>

      {error && <p className="message message-error" role="alert">{error}</p>}

      {loading && !data ? (
        <DashboardSkeleton />
      ) : ov ? (
        <div className="stack">
          {/* Global Platform KPIs */}
          <div className="kpi-grid">
            <section className="card kpi-card">
              <div className="metric-card-head">
                <h2 className="card-kicker">Total Platform Accounts</h2>
                <span className="metric-icon metric-icon-teal"><IconUsers /></span>
              </div>
              <div className="kpi-value">{ov.total_users}</div>
              <p className="metric-foot">
                {ov.active_users} active · {ov.inactive_users} inactive
              </p>
            </section>

            <section className="card kpi-card">
              <div className="metric-card-head">
                <h2 className="card-kicker">Administrative Accounts</h2>
                <span className="metric-icon metric-icon-blue"><IconShield /></span>
              </div>
              <div className="kpi-value">{ov.super_admins + ov.admins}</div>
              <p className="metric-foot">
                {ov.super_admins} Super Admin · {ov.admins} Regular Admin{ov.admins === 1 ? '' : 's'}
              </p>
            </section>

            <section className="card kpi-card">
              <div className="metric-card-head">
                <h2 className="card-kicker">Caregiver Staff</h2>
                <span className="metric-icon metric-icon-teal"><IconUsers /></span>
              </div>
              <div className="kpi-value">{ov.caregivers}</div>
              <p className="metric-foot">Frontline monitoring accounts</p>
            </section>

            <section className="card kpi-card">
              <div className="metric-card-head">
                <h2 className="card-kicker">Total AI Analyses</h2>
                <span className="metric-icon metric-icon-blue"><IconChartBar /></span>
              </div>
              <div className="kpi-value">{ov.total_jobs}</div>
              <p className="metric-foot">Across Headcount, Occupancy &amp; Cry services</p>
            </section>

            <section className={ov.open_alerts > 0 ? 'card kpi-card kpi-card-alert' : 'card kpi-card'}>
              <div className="metric-card-head">
                <h2 className="card-kicker">Safety Alerts</h2>
                <span className={`metric-icon metric-icon-${ov.open_alerts > 0 ? 'red' : 'green'}`}>
                  <IconAlertTriangle size={16} />
                </span>
              </div>
              <div className={ov.open_alerts > 0 ? 'kpi-value kpi-value-alert' : 'kpi-value'}>
                {ov.open_alerts}
              </div>
              <p className="metric-foot">{ov.total_alerts} total incidents logged</p>
            </section>

            <section className={ov.denied_attempts_24h > 0 ? 'card kpi-card kpi-card-alert' : 'card kpi-card'}>
              <div className="metric-card-head">
                <h2 className="card-kicker">Security Denials (24h)</h2>
                <span className={`metric-icon metric-icon-${ov.denied_attempts_24h > 0 ? 'red' : 'purple'}`}>
                  <IconLock size={16} />
                </span>
              </div>
              <div className={ov.denied_attempts_24h > 0 ? 'kpi-value kpi-value-alert' : 'kpi-value'}>
                {ov.denied_attempts_24h}
              </div>
              <p className="metric-foot">{ov.audit_events_total} immutable audit events total</p>
            </section>
          </div>

          {/* Governance Quick Links */}
          <div className="action-tiles">
            <Link to="/super-admin/admins" className="action-tile">
              <span className="action-tile-icon action-tile-blue"><IconUsers /></span>
              <span className="action-tile-body">
                <span className="action-tile-title">Admin Accounts</span>
                <span className="action-tile-desc">Create admins &amp; assign granular permissions</span>
              </span>
              <span className="action-tile-arrow"><IconArrowRight /></span>
            </Link>
            <Link to="/super-admin/roles" className="action-tile">
              <span className="action-tile-icon action-tile-purple"><IconLock /></span>
              <span className="action-tile-body">
                <span className="action-tile-title">Roles &amp; Permissions</span>
                <span className="action-tile-desc">Configure baseline platform RBAC policies</span>
              </span>
              <span className="action-tile-arrow"><IconArrowRight /></span>
            </Link>
            <Link to="/super-admin/audit-logs" className="action-tile">
              <span className="action-tile-icon action-tile-teal"><IconActivity /></span>
              <span className="action-tile-body">
                <span className="action-tile-title">Security Audit Logs</span>
                <span className="action-tile-desc">Inspect access denials &amp; admin changes</span>
              </span>
              <span className="action-tile-arrow"><IconArrowRight /></span>
            </Link>
          </div>

          {/* System Configuration (Sanitized — zero secrets) */}
          <section className="card">
            <h2 className="card-title">System Configuration (Read-Only)</h2>
            <div className="config-grid">
              <div className="config-item">
                <span className="stat-label">Database Driver</span>
                <span className="mono">{cfg.database_driver || '—'}</span>
              </div>
              <div className="config-item">
                <span className="stat-label">Vision AI Endpoint</span>
                <span className="mono">{cfg.headcount_service_url || '—'}</span>
              </div>
              <div className="config-item">
                <span className="stat-label">Audio Cry Endpoint</span>
                <span className="mono">{cfg.cry_service_url || '—'}</span>
              </div>
              <div className="config-item">
                <span className="stat-label">Push Broker</span>
                <span className="mono">{cfg.ntfy_server || '—'} ({cfg.ntfy_configured ? 'Active' : 'Unconfigured'})</span>
              </div>
              <div className="config-item">
                <span className="stat-label">Phone Ack Callback</span>
                <span className="mono">{cfg.public_callback_configured ? 'Enabled' : 'Local / Not set'}</span>
              </div>
              <div className="config-item">
                <span className="stat-label">Session / Ack Expiry</span>
                <span className="mono">{cfg.token_expire_minutes} min / {cfg.ack_link_hours}h · Max {cfg.max_upload_mb} MB</span>
              </div>
            </div>
          </section>

          {/* Recent Audit Events */}
          <section className="card">
            <div className="section-head">
              <h2 className="card-title" style={{ marginBottom: 0 }}>Recent Security &amp; Audit Events</h2>
              <Link to="/super-admin/audit-logs" className="link">View full audit trail</Link>
            </div>
            {logs.length === 0 ? (
              <p className="muted" style={{ marginTop: 12 }}>No security or administrative events recorded yet.</p>
            ) : (
              <div className="table-wrap" style={{ marginTop: 12 }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">Timestamp</th>
                      <th scope="col">Actor</th>
                      <th scope="col">Action</th>
                      <th scope="col">Target</th>
                      <th scope="col">Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((entry) => (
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </>
  )
}
