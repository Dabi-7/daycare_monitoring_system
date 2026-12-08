import { Routes, Route } from 'react-router-dom'
import Sidebar from './components/Sidebar/Sidebar.jsx'
import RequireAuth from './components/RequireAuth/RequireAuth.jsx'
import Dashboard from './pages/Dashboard/Dashboard.jsx'
import Headcount from './pages/Headcount/Headcount.jsx'
import PersonCount from './pages/PersonCount/PersonCount.jsx'
import CryDetection from './pages/CryDetection/CryDetection.jsx'
import AlertHistory from './pages/AlertHistory/AlertHistory.jsx'
import Settings from './pages/Settings/Settings.jsx'
import PhoneAlerts from './pages/PhoneAlerts/PhoneAlerts.jsx'
import Users from './pages/Users/Users.jsx'
import Login from './pages/Login/Login.jsx'

function NotFound() {
  return (
    <>
      <h1 className="page-title">Page not found</h1>
      <p className="muted">This page does not exist.</p>
    </>
  )
}

function Shell() {
  return (
    <RequireAuth>
      <div className="layout">
        <a className="skip-link" href="#main">Skip to content</a>
        <Sidebar />
        <main id="main" className="main" tabIndex={-1}>
          <div className="page">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/headcount" element={<Headcount />} />
              <Route path="/persons" element={<PersonCount />} />
              <Route path="/cry" element={<CryDetection />} />
              <Route path="/alerts" element={<AlertHistory />} />
              <Route path="/phone-alerts" element={<PhoneAlerts />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/users" element={<RequireAuth admin><Users /></RequireAuth>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
        </main>
      </div>
    </RequireAuth>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/*" element={<Shell />} />
    </Routes>
  )
}
