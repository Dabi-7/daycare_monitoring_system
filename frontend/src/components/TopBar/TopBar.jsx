import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { formatTime } from '../../utils/format.js'
import StatusBadge from '../StatusBadge/StatusBadge.jsx'
import { IconAlerts, IconCheckCircle, IconShield } from '../Icons/Icons.jsx'

const routeTitles = {
  '/': 'Overview Dashboard',
  '/headcount': 'Child Headcount',
  '/persons': 'Room Occupancy',
  '/cry': 'Cry Audio Monitor',
  '/alerts': 'Alert Log',
  '/phone-alerts': 'Mobile Alerts',
  '/analytics': 'Reports & Analytics',
  '/settings': 'Alert Settings',
  '/users': 'Caregiver Directory',
  '/super-admin': 'Super Admin — Platform Command',
  '/super-admin/admins': 'Super Admin — Admin Accounts',
  '/super-admin/roles': 'Super Admin — Roles & Permissions',
  '/super-admin/audit-logs': 'Super Admin — Security Audit Logs'
}

export default function TopBar() {
  const { user, isSuperAdmin, isAdmin } = useAuth()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [ackBusy, setAckBusy] = useState(null)
  const menuRef = useRef(null)
  const { data: openAlerts, refresh } = usePolling(() => api.alerts({ status: 'open', limit: 10 }), 10000)

  const alerts = openAlerts || []
  const currentTitle = routeTitles[location.pathname] || 'WatchNest'

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!open) return undefined
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false)
    }
    function handleKey(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKey)
    }
  }, [open])

  async function quickAck(alertId) {
    setAckBusy(alertId)
    try {
      await api.acknowledge(alertId)
      refresh()
    } catch {
      refresh()
    } finally {
      setAckBusy(null)
    }
  }

  return (
    <div className="topbar">
      <div className="topbar-left">
        <span className="topbar-crumb">WatchNest</span>
        <span className="topbar-sep" aria-hidden="true">/</span>
        <span className="topbar-current">{currentTitle}</span>
      </div>

      <div className="topbar-right">
        <span
          className={
            isSuperAdmin
              ? 'topbar-role topbar-role-super'
              : isAdmin
                ? 'topbar-role topbar-role-admin'
                : 'topbar-role'
          }
        >
          <IconShield size={13} />
          <span>{isSuperAdmin ? 'Super Admin' : isAdmin ? 'Administrator' : 'Caregiver'}</span>
        </span>

        <div className="notif-wrap" ref={menuRef}>
          <button
            type="button"
            className="btn-icon notif-trigger"
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label={`Open alerts (${alerts.length})`}
            onClick={() => setOpen((o) => !o)}
          >
            <IconAlerts />
            {alerts.length > 0 && <span className="notif-count">{alerts.length > 9 ? '9+' : alerts.length}</span>}
          </button>

          {open && (
            <div className="notif-popover" role="dialog" aria-label="Active notifications">
              <div className="notif-pop-head">
                <strong>Active Alerts ({alerts.length})</strong>
                <Link to="/alerts" className="notif-pop-link">View all</Link>
              </div>
              {alerts.length === 0 ? (
                <div className="notif-pop-empty">
                  <IconCheckCircle size={16} />
                  <span>All clear — no open alerts for {user?.full_name || 'your room'}.</span>
                </div>
              ) : (
                <ul className="notif-pop-list">
                  {alerts.map((a) => (
                    <li key={a.id} className="notif-pop-item">
                      <div className="notif-pop-row">
                        <StatusBadge status={a.alert_type} />
                        <span className="mono muted">{formatTime(a.created_at)}</span>
                      </div>
                      <div className="notif-pop-title">{a.title}</div>
                      <div className="notif-pop-actions">
                        <button
                          type="button"
                          className="btn btn-small btn-primary"
                          disabled={ackBusy === a.id}
                          onClick={() => quickAck(a.id)}
                        >
                          {ackBusy === a.id ? 'Saving…' : 'Acknowledge'}
                        </button>
                        <Link to="/alerts" className="btn btn-small">Details</Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
