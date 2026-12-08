import { NavLink } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

const links = [
  { to: '/', label: 'Dashboard', glyph: '◧' },
  { to: '/headcount', label: 'Headcount', glyph: '☺' },
  { to: '/persons', label: 'Person count', glyph: '◎' },
  { to: '/cry', label: 'Cry detection', glyph: '♪' },
  { to: '/alerts', label: 'Alerts', glyph: '!' },
  { to: '/phone-alerts', label: 'Phone alerts', glyph: '☏' },
  { to: '/settings', label: 'Settings', glyph: '⚙' },
  { to: '/users', label: 'Caregivers', glyph: '♟', admin: true }
]

export default function Sidebar() {
  const { user, isAdmin, logout } = useAuth()

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">W</span>
        <span className="brand-name">WatchNest</span>
      </div>
      <nav className="nav" aria-label="Main">
        {links.filter((link) => !link.admin || isAdmin).map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            <span className="nav-glyph" aria-hidden="true">{link.glyph}</span>
            {link.label}
          </NavLink>
        ))}
      </nav>
      {user && (
        <div className="sidebar-user">
          <div className="sidebar-user-info">
            <span className="sidebar-user-name">{user.full_name}</span>
            <span className="muted small">{user.role === 'admin' ? 'Admin' : 'Caregiver'}</span>
          </div>
          <button className="btn btn-small" type="button" onClick={logout}>Log out</button>
        </div>
      )}
    </aside>
  )
}
