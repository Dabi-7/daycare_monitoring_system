import { Link } from 'react-router-dom'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { formatPercent, formatSeconds, formatTime } from '../../utils/format.js'
import HealthPills from '../../components/HealthPills/HealthPills.jsx'
import ChildCounter from '../../components/ChildCounter/ChildCounter.jsx'
import StatusBadge from '../../components/StatusBadge/StatusBadge.jsx'
import AlertCard from '../../components/AlertCard/AlertCard.jsx'

async function loadDashboard() {
  const calls = [
    api.health(),
    api.latestHeadcount(),
    api.latestCry(),
    api.latestPerson(),
    api.settings(),
    api.alerts({ status: 'open', limit: 20 }),
    api.jobs({ limit: 8 })
  ]
  const [health, headcount, cry, person, settings, alerts, jobs] = await Promise.allSettled(calls)
  const value = (r) => (r.status === 'fulfilled' ? r.value : null)
  return {
    health: value(health),
    healthError: health.status === 'rejected' ? health.reason.message : null,
    headcount: value(headcount),
    cry: value(cry),
    person: value(person),
    settings: value(settings),
    alerts: value(alerts) || [],
    jobs: value(jobs) || []
  }
}

function LatestHeadcount({ result, expected }) {
  return (
    <section className="card" aria-labelledby="latest-headcount">
      <h2 id="latest-headcount" className="card-title">Latest headcount</h2>
      {result ? (
        <>
          <ChildCounter count={result.children_final} expected={expected} label="Latest headcount" />
          <p className="muted small">
            Median {result.children_median} · range {result.children_min}–{result.children_max} · {formatTime(result.created_at)}
          </p>
        </>
      ) : (
        <p className="muted">No headcount results yet. <Link to="/headcount">Upload a video</Link>.</p>
      )}
    </section>
  )
}

function LatestPerson({ result }) {
  return (
    <section className="card" aria-labelledby="latest-person">
      <h2 id="latest-person" className="card-title">Latest person count</h2>
      {result ? (
        <>
          <div className="big-status">{result.persons_final} {result.persons_final === 1 ? 'person' : 'persons'}</div>
          <p className="muted small">
            Median {result.persons_median} · range {result.persons_min}–{result.persons_max} · {formatTime(result.created_at)}
          </p>
        </>
      ) : (
        <p className="muted">No person count results yet. <Link to="/persons">Upload a video</Link>.</p>
      )}
    </section>
  )
}

function LatestCry({ result }) {
  return (
    <section className="card" aria-labelledby="latest-cry">
      <h2 id="latest-cry" className="card-title">Latest cry detection</h2>
      {result ? (
        <>
          <div className={result.cry_detected ? 'big-status big-status-alert' : 'big-status big-status-ok'}>
            {result.cry_detected ? 'Crying detected' : 'No crying'}
          </div>
          <p className="muted small">
            Confidence {formatPercent(result.max_probability)} · {result.event_count} events · {formatSeconds(result.cry_seconds)} of crying · {formatTime(result.created_at)}
          </p>
        </>
      ) : (
        <p className="muted">No cry detection results yet. <Link to="/cry">Upload audio</Link>.</p>
      )}
    </section>
  )
}

function RecentJobs({ jobs }) {
  if (jobs.length === 0) return <p className="muted">No jobs yet.</p>
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Job</th>
            <th scope="col">Type</th>
            <th scope="col">File</th>
            <th scope="col">Status</th>
            <th scope="col">Created</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => (
            <tr key={job.id}>
              <td>#{job.id}</td>
              <td>{job.job_type}</td>
              <td className="truncate">{job.media?.original_name || '—'}</td>
              <td><StatusBadge status={job.status} /></td>
              <td>{formatTime(job.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function QuickUpload() {
  return (
    <section className="card" aria-labelledby="quick-upload">
      <h2 id="quick-upload" className="card-title">Upload</h2>
      <div className="quick-actions">
        <Link to="/headcount" className="btn">Upload video for headcount</Link>
        <Link to="/persons" className="btn">Upload video for person count</Link>
        <Link to="/cry" className="btn">Upload audio for cry detection</Link>
      </div>
    </section>
  )
}

export default function Dashboard() {
  const { data, loading, refresh } = usePolling(loadDashboard, 5000)
  const expected = data?.settings?.expected_children ?? null

  return (
    <>
      <h1 className="page-title">Dashboard</h1>
      <p className="page-subtitle">Live overview of the room. Refreshes every 5 seconds.</p>
      <HealthPills health={data?.health} error={data?.healthError} />
      <QuickUpload />
      {loading && !data ? (
        <p className="muted" role="status">Loading…</p>
      ) : (
        <>
          <div className="grid">
            <LatestHeadcount result={data.headcount} expected={expected} />
            <LatestPerson result={data.person} />
            <LatestCry result={data.cry} />
          </div>
          <section className="section" aria-labelledby="open-alerts">
            <div className="section-head">
              <h2 id="open-alerts" className="section-title">Open alerts</h2>
              <Link to="/alerts" className="link">View all</Link>
            </div>
            <div aria-live="polite">
              {data.alerts.length === 0 ? (
                <p className="muted">No open alerts.</p>
              ) : (
                <div className="stack">
                  {data.alerts.map((alert) => (
                    <AlertCard key={alert.id} alert={alert} onChange={refresh} compact />
                  ))}
                </div>
              )}
            </div>
          </section>
          <section className="section" aria-labelledby="recent-jobs">
            <h2 id="recent-jobs" className="section-title">Recent jobs</h2>
            <RecentJobs jobs={data.jobs} />
          </section>
        </>
      )}
    </>
  )
}
