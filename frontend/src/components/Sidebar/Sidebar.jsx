import { NavLink } from 'react-router-dom'

const links = [
  { to: '/', label: 'Dashboard', glyph: '◧' },
  { to: '/headcount', label: 'Headcount', glyph: '☺' },
  { to: '/cry', label: 'Cry detection', glyph: '♪' },
  { to: '/alerts', label: 'Alerts', glyph: '!' },
  { to: '/settings', label: 'Settings', glyph: '⚙' }
]

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">W</span>
        <span className="brand-name">WatchNest</span>
      </div>
      <nav className="nav" aria-label="Main">
        {links.map((link) => (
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
    </aside>
  )
}
