import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import ThemeSwitcher from '../../components/ThemeSwitcher/ThemeSwitcher.jsx'
import { IconLock, IconShield } from '../../components/Icons/Icons.jsx'

export default function Login() {
  const { user, login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const from = location.state?.from
  const target = from && from.pathname !== '/login' ? `${from.pathname}${from.search || ''}${from.hash || ''}` : '/'

  if (user) return <Navigate to={target} replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(username.trim(), password)
      navigate(target, { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <main className="login-page">
      <div className="login-theme-bar">
        <ThemeSwitcher />
      </div>
      <div className="login-shell page-enter">
        <form className="card login-card" onSubmit={handleSubmit} aria-describedby="login-error">
          <div className="login-header">
            <div className="login-logo-plate">
              <img src="/watchnest-logo.jpg" alt="WatchNest" className="login-logo-img" />
            </div>
            <h1 className="login-heading">Care &amp; Safety Monitoring Console</h1>
            <p className="login-desc">
              Sign in with your authorized caregiver or administrator credentials.
            </p>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="login-username">Username</label>
            <input
              id="login-username"
              className="input"
              autoComplete="username"
              autoFocus
              required
              placeholder="Enter your username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="login-password">Password</label>
            <input
              id="login-password"
              className="input"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button className="btn btn-primary login-submit" type="submit" disabled={busy}>
            <IconLock size={15} />
            <span>{busy ? 'Signing in…' : 'Sign in securely'}</span>
          </button>

          <div id="login-error" aria-live="assertive">
            {error && <p className="message message-error">{error}</p>}
          </div>
        </form>

        <div className="login-security-note">
          <IconShield size={14} />
          <span>Authorized daycare staff only · Local on-premise AI processing</span>
        </div>
      </div>
    </main>
  )
}
