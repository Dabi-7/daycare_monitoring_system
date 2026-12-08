import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

export default function RequireAuth({ admin = false, children }) {
  const { user, isAdmin } = useAuth()
  const location = useLocation()
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (admin && !isAdmin) {
    return (
      <>
        <h1 className="page-title">Not allowed</h1>
        <p className="muted">Only an admin can open this page.</p>
      </>
    )
  }
  return children
}
