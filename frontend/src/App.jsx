import { Routes, Route, useLocation } from 'react-router-dom'
import Sidebar from './components/Sidebar/Sidebar.jsx'
import TopBar from './components/TopBar/TopBar.jsx'
import RequireAuth from './components/RequireAuth/RequireAuth.jsx'
import Dashboard from './pages/Dashboard/Dashboard.jsx'
import Headcount from './pages/Headcount/Headcount.jsx'
import PersonCount from './pages/PersonCount/PersonCount.jsx'
import CryDetection from './pages/CryDetection/CryDetection.jsx'
import AlertHistory from './pages/AlertHistory/AlertHistory.jsx'
import Analytics from './pages/Analytics/Analytics.jsx'
import Settings from './pages/Settings/Settings.jsx'
import PhoneAlerts from './pages/PhoneAlerts/PhoneAlerts.jsx'
import Users from './pages/Users/Users.jsx'
import Login from './pages/Login/Login.jsx'
import SuperAdminOverview from './pages/SuperAdmin/SuperAdminOverview.jsx'
import AdminManagement from './pages/SuperAdmin/AdminManagement.jsx'
import RolesPermissions from './pages/SuperAdmin/RolesPermissions.jsx'
import AuditLogs from './pages/SuperAdmin/AuditLogs.jsx'

function NotFound() {
  return (
    <section className="card restricted-card">
      <h1 className="page-title restricted-title">Page not found</h1>
      <p className="muted">The requested monitoring view does not exist.</p>
    </section>
  )
}

function Shell() {
  const location = useLocation()
  return (
    <RequireAuth>
      <div className="layout">
        <a className="skip-link" href="#main">Skip to content</a>
        <Sidebar />
        <div className="workspace">
          <TopBar />
          <main id="main" className="main" tabIndex={-1}>
            <div className="page page-enter" key={location.pathname}>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/headcount" element={<Headcount />} />
                <Route path="/persons" element={<PersonCount />} />
                <Route path="/cry" element={<CryDetection />} />
                <Route path="/alerts" element={<AlertHistory />} />
                <Route path="/phone-alerts" element={<PhoneAlerts />} />
                <Route
                  path="/analytics"
                  element={<RequireAuth permission="analytics.view"><Analytics /></RequireAuth>}
                />
                <Route path="/settings" element={<Settings />} />
                <Route
                  path="/users"
                  element={<RequireAuth permission="caregivers.view"><Users /></RequireAuth>}
                />
                <Route
                  path="/super-admin"
                  element={<RequireAuth superAdmin><SuperAdminOverview /></RequireAuth>}
                />
                <Route
                  path="/super-admin/admins"
                  element={<RequireAuth superAdmin><AdminManagement /></RequireAuth>}
                />
                <Route
                  path="/super-admin/roles"
                  element={<RequireAuth superAdmin><RolesPermissions /></RequireAuth>}
                />
                <Route
                  path="/super-admin/audit-logs"
                  element={<RequireAuth superAdmin><AuditLogs /></RequireAuth>}
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </div>
          </main>
        </div>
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
