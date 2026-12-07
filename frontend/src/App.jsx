import { Routes, Route } from 'react-router-dom'
import Sidebar from './components/Sidebar/Sidebar.jsx'
import Dashboard from './pages/Dashboard/Dashboard.jsx'
import Headcount from './pages/Headcount/Headcount.jsx'
import CryDetection from './pages/CryDetection/CryDetection.jsx'
import AlertHistory from './pages/AlertHistory/AlertHistory.jsx'
import Settings from './pages/Settings/Settings.jsx'

function NotFound() {
  return (
    <>
      <h1 className="page-title">Page not found</h1>
      <p className="muted">This page does not exist.</p>
    </>
  )
}

export default function App() {
  return (
    <div className="layout">
      <a className="skip-link" href="#main">Skip to content</a>
      <Sidebar />
      <main id="main" className="main" tabIndex={-1}>
        <div className="page">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/headcount" element={<Headcount />} />
            <Route path="/cry" element={<CryDetection />} />
            <Route path="/alerts" element={<AlertHistory />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </div>
      </main>
    </div>
  )
}
