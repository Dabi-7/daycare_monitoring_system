import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { IconLock } from '../Icons/Icons.jsx'

export default function RequireAuth({ superAdmin = false, admin = false, permission = null, children }) {
  const { user, isSuperAdmin, isAdmin, hasPermission } = useAuth()
  const location = useLocation()

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />

  if (superAdmin && !isSuperAdmin) {
    return (
      <section className="card restricted-card" role="alert">
        <span className="restricted-icon"><IconLock size={20} /></span>
        <h1 className="page-title restricted-title">Super Admin Access Required</h1>
        <p className="muted">
          This area is exclusively restricted to the platform Super Administrator. Unauthorized access attempts are logged for security review.
        </p>
        <Link to="/" className="btn btn-primary btn-small">Return to Dashboard</Link>
      </section>
    )
  }

  if (admin && !isAdmin) {
    return (
      <section className="card restricted-card" role="alert">
        <span className="restricted-icon"><IconLock size={20} /></span>
        <h1 className="page-title restricted-title">Administrator Access Required</h1>
        <p className="muted">
          Your current role does not have permission to open this administrative module.
        </p>
        <Link to="/" className="btn btn-primary btn-small">Return to Dashboard</Link>
      </section>
    )
  }

  if (permission && !hasPermission(permission)) {
    return (
      <section className="card restricted-card" role="alert">
        <span className="restricted-icon"><IconLock size={20} /></span>
        <h1 className="page-title restricted-title">Permission Restricted</h1>
        <p className="muted">
          Your account does not currently hold the <span className="mono">{permission}</span> permission required for this section. Contact the Super Administrator if you need access.
        </p>
        <Link to="/" className="btn btn-primary btn-small">Return to Dashboard</Link>
      </section>
    )
  }

  return children
}
