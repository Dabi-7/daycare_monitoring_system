import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import ThemeSwitcher from '../ThemeSwitcher/ThemeSwitcher.jsx'
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog.jsx'
import {
  IconActivity,
  IconAlerts,
  IconChartBar,
  IconCry,
  IconDashboard,
  IconHeadcount,
  IconLock,
  IconLogout,
  IconPanelLeft,
  IconPersons,
  IconPhone,
  IconSettings,
  IconShield,
  IconUsers
} from '../Icons/Icons.jsx'

const COLLAPSE_KEY = 'watchnest.sidebar.collapsed'

const navGroups = [
  {
    label: 'Super Admin',
    superAdminOnly: true,
    items: [
      { to: '/super-admin', label: 'Platform Command', icon: IconShield, end: true },
      { to: '/super-admin/admins', label: 'Admin Accounts', icon: IconUsers },
      { to: '/super-admin/roles', label: 'Roles & Permissions', icon: IconLock },
      { to: '/super-admin/audit-logs', label: 'Audit & Security', icon: IconActivity }
    ]
  },
  {
    label: 'Monitoring',
    items: [
      { to: '/', label: 'Overview', icon: IconDashboard, end: true },
      { to: '/headcount', label: 'Headcount', icon: IconHeadcount },
      { to: '/persons', label: 'Occupancy', icon: IconPersons },
      { to: '/cry', label: 'Cry Audio', icon: IconCry }
    ]
  },
  {
    label: 'Response',
    items: [
      { to: '/alerts', label: 'Alert Log', icon: IconAlerts },
      { to: '/phone-alerts', label: 'Mobile Alerts', icon: IconPhone }
    ]
  },
  {
    label: 'Administration',
    items: [
      { to: '/analytics', label: 'Reports & Analytics', icon: IconChartBar, permission: 'analytics.view' },
      { to: '/settings', label: 'Settings', icon: IconSettings },
      { to: '/users', label: 'Caregiver Directory', icon: IconUsers, permission: 'caregivers.view' }
    ]
  }
]

function initialsOf(name) {
  const parts = String(name || '?').trim().split(/\s+/)
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
}

function roleLabel(role) {
  if (role === 'super_admin') return 'Super Admin'
  if (role === 'admin') return 'Administrator'
  return 'Caregiver'
}

function loadCollapsed() {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1'
  } catch {
    return false
  }
}

export default function Sidebar() {
  const { user, isSuperAdmin, hasPermission, logout } = useAuth()
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [collapsed, setCollapsed] = useState(loadCollapsed)

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
    } catch {
      // ignore
    }
  }, [collapsed])

  return (
    <>
      <aside className={collapsed ? 'sidebar sidebar-collapsed' : 'sidebar'}>
        <div className="brand">
          <div className="brand-logo-frame">
            <img src="/watchnest-logo.jpg" alt="WatchNest" className="brand-logo-img" />
          </div>
          {!collapsed && (
            <div className="brand-text">
              <span className="brand-sub">{isSuperAdmin ? 'Super Admin' : 'Care Console'}</span>
              <span className="brand-session">
                <span className="brand-session-dot" aria-hidden="true" />
                Active session
              </span>
            </div>
          )}
          <button
            type="button"
            className="btn-icon sidebar-collapse-btn"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <IconPanelLeft size={15} />
          </button>
        </div>

        <nav className="nav" aria-label="Main navigation">
          {navGroups.map((group) => {
            if (group.superAdminOnly && !isSuperAdmin) return null
            const visible = group.items.filter((link) => !link.permission || hasPermission(link.permission))
            if (visible.length === 0) return null
            return (
              <div className={group.superAdminOnly ? 'nav-group nav-group-super' : 'nav-group'} key={group.label}>
                {!collapsed && <span className="nav-group-label">{group.label}</span>}
                {visible.map((link) => {
                  const Icon = link.icon
                  return (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      end={Boolean(link.end)}
                      title={collapsed ? link.label : undefined}
                      className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                    >
                      <span className="nav-glyph">
                        <Icon />
                      </span>
                      {!collapsed && <span className="nav-label">{link.label}</span>}
                    </NavLink>
                  )
                })}
              </div>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          {!collapsed && <ThemeSwitcher />}
          {user && (
            <div className="sidebar-user">
              <div className="sidebar-avatar" aria-hidden="true" title={user.full_name}>
                {initialsOf(user.full_name)}
              </div>
              {!collapsed && (
                <div className="sidebar-user-info">
                  <span className="sidebar-user-name">{user.full_name}</span>
                  <span className="sidebar-user-role">{roleLabel(user.role)}</span>
                </div>
              )}
              <button
                className="btn-icon"
                type="button"
                onClick={() => setConfirmLogout(true)}
                title="Sign out"
                aria-label="Sign out"
              >
                <IconLogout />
              </button>
            </div>
          )}
        </div>
      </aside>

      <ConfirmDialog
        open={confirmLogout}
        title="Sign out of WatchNest?"
        message="You will be signed out of this monitoring session on this device. Mobile push alerts remain active for your account."
        confirmLabel="Sign out"
        tone="warning"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false)
          logout()
        }}
      />
    </>
  )
}
