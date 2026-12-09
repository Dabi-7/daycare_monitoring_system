import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { formatPercent, formatSeconds, formatTime } from '../../utils/format.js'
import {
  RANGE_OPTIONS,
  averageAckMinutes,
  bucketByTime,
  computePeriodDelta,
  filterByRange,
  isToday
} from '../../utils/analytics.js'
import HealthPills from '../../components/HealthPills/HealthPills.jsx'
import ChildCounter from '../../components/ChildCounter/ChildCounter.jsx'
import StatusBadge from '../../components/StatusBadge/StatusBadge.jsx'
import AlertCard from '../../components/AlertCard/AlertCard.jsx'
import { DashboardSkeleton } from '../../components/Skeleton/Skeleton.jsx'
import { DonutChart, RangeTabs, TrendLineChart } from '../../components/Charts/AdminCharts.jsx'
import {
  IconActivity,
  IconAlertTriangle,
  IconAlerts,
  IconArrowRight,
  IconChartBar,
  IconCheckCircle,
  IconClock,
  IconCry,
  IconHeadcount,
  IconPersons,
  IconUsers
} from '../../components/Icons/Icons.jsx'

function KpiCard({ title, icon, iconTone = 'teal', value, sub, delta, alert = false, children }) {
  return (
    <section className={alert ? 'card kpi-card kpi-card-alert' : 'card kpi-card'}>
      <div className="metric-card-head">
        <h2 className="card-kicker">{title}</h2>
        <span className={`metric-icon metric-icon-${iconTone}`}>{icon}</span>
      </div>
      {children || (
        <div className="kpi-value-row">
          <span className={alert ? 'kpi-value kpi-value-alert' : 'kpi-value'}>{value}</span>
          {delta && (
            <span className={`kpi-delta kpi-delta-${delta.direction}`}>{delta.text}</span>
          )}
        </div>
      )}
      {sub && <p className="metric-foot">{sub}</p>}
    </section>
  )
}

function buildActivityFeed(jobs, alerts) {
  const items = []
  for (const a of (alerts || []).slice(0, 12)) {
    items.push({
      id: `alert-${a.id}`,
      time: a.created_at,
      kind: 'alert',
      badge: a.alert_type,
      title: a.title,
      detail: a.status === 'acknowledged' ? `Acknowledged by ${a.acknowledged_by || 'staff'}` : 'Open · awaiting acknowledgement'
    })
    if (a.acknowledged_at) {
      items.push({
        id: `ack-${a.id}`,
        time: a.acknowledged_at,
        kind: 'ack',
        badge: 'acknowledged',
        title: `Incident #${a.id} acknowledged`,
        detail: `Recorded by ${a.acknowledged_by || 'staff'}`
      })
    }
  }
  for (const j of (jobs || []).slice(0, 12)) {
    items.push({
      id: `job-${j.id}`,
      time: j.finished_at || j.created_at,
      kind: 'job',
      badge: j.status,
      title: `${j.job_type[0].toUpperCase() + j.job_type.slice(1)} analysis #${j.id}`,
      detail: j.media?.original_name || 'Media file'
    })
  }
  return items
    .filter((i) => i.time)
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 8)
}

function RecentJobs({ jobs }) {
  if (jobs.length === 0) {
    return (
      <div className="card empty-panel">
        <p className="muted">No analysis jobs queued yet. Upload a clip from any monitoring module to start.</p>
      </div>
    )
  }
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Job</th>
            <th scope="col">Module</th>
            <th scope="col">Media File</th>
            <th scope="col">Status</th>
            <th scope="col">Submitted</th>
          </tr>
        </thead>
        <tbody>
          {jobs.slice(0, 8).map((job) => (
            <tr key={job.id}>
              <td className="mono">#{job.id}</td>
              <td><StatusBadge status={job.job_type} /></td>
              <td className="truncate">{job.media?.original_name || '—'}</td>
              <td><StatusBadge status={job.status} /></td>
              <td className="mono muted">{formatTime(job.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Dashboard() {
  const { hasPermission } = useAuth()
  const canViewUsers = hasPermission('caregivers.view')
  const canViewAnalytics = hasPermission('analytics.view')
  const [range, setRange] = useState('7d')
  const [donutMode, setDonutMode] = useState('alerts')

  const loadDashboard = useCallback(async () => {
    const calls = [
      api.health(),
      api.headcountResults(100),
      api.personResults(100),
      api.cryResults(100),
      api.settings(),
      api.alerts({ limit: 100 }),
      api.jobs({ limit: 100 }),
      canViewUsers ? api.users() : Promise.resolve(null)
    ]
    const [health, headcounts, persons, cries, settings, alerts, jobs, users] = await Promise.allSettled(calls)
    const val = (r) => (r.status === 'fulfilled' ? r.value : null)
    return {
      health: val(health),
      healthError: health.status === 'rejected' ? health.reason.message : null,
      headcounts: val(headcounts) || [],
      persons: val(persons) || [],
      cries: val(cries) || [],
      settings: val(settings),
      alerts: val(alerts) || [],
      jobs: val(jobs) || [],
      users: val(users)
    }
  }, [canViewUsers])

  const { data, loading, refresh } = usePolling(loadDashboard, 5000)

  const latestHc = data?.headcounts?.[0] || null
  const prevHc = data?.headcounts?.[1] || null
  const latestPerson = data?.persons?.[0] || null
  const prevPerson = data?.persons?.[1] || null
  const latestCry = data?.cries?.[0] || null
  const expectedChildren = data?.settings?.expected_children ?? null
  const expectedPersons = data?.settings?.expected_persons ?? null

  const openAlerts = useMemo(
    () => (data?.alerts || []).filter((a) => a.status === 'open'),
    [data?.alerts]
  )

  const jobsInRange = useMemo(() => filterByRange(data?.jobs, range), [data?.jobs, range])
  const alertsInRange = useMemo(() => filterByRange(data?.alerts, range), [data?.alerts, range])

  const trendData = useMemo(() => {
    const jobBuckets = bucketByTime(jobsInRange, range)
    const alertBuckets = bucketByTime(alertsInRange, range)
    const map = new Map()
    for (const b of jobBuckets) map.set(b.key, { key: b.key, label: b.label, jobs: b.items.length, alerts: 0 })
    for (const b of alertBuckets) {
      if (!map.has(b.key)) map.set(b.key, { key: b.key, label: b.label, jobs: 0, alerts: b.items.length })
      else map.get(b.key).alerts = b.items.length
    }
    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key))
  }, [jobsInRange, alertsInRange, range])

  const donutSegments = useMemo(() => {
    if (donutMode === 'jobs') {
      const counts = { done: 0, processing: 0, queued: 0, failed: 0 }
      for (const j of jobsInRange) {
        if (j.status in counts) counts[j.status] += 1
      }
      return [
        { key: 'done', label: 'Completed', value: counts.done, color: '#0d9488' },
        { key: 'processing', label: 'Processing', value: counts.processing, color: '#2563eb' },
        { key: 'queued', label: 'Queued', value: counts.queued, color: '#d97706' },
        { key: 'failed', label: 'Failed', value: counts.failed, color: '#dc2626' }
      ]
    }
    const counts = { headcount: 0, person: 0, cry: 0 }
    for (const a of alertsInRange) {
      if (a.alert_type in counts) counts[a.alert_type] += 1
    }
    return [
      { key: 'headcount', label: 'Headcount', value: counts.headcount, color: '#0d9488' },
      { key: 'person', label: 'Occupancy', value: counts.person, color: '#2563eb' },
      { key: 'cry', label: 'Cry Audio', value: counts.cry, color: '#8b7cc7' }
    ]
  }, [donutMode, jobsInRange, alertsInRange])

  const activityFeed = useMemo(
    () => buildActivityFeed(data?.jobs, data?.alerts),
    [data?.jobs, data?.alerts]
  )

  const totalJobs = data?.jobs?.length || 0
  const doneJobs = (data?.jobs || []).filter((j) => j.status === 'done').length
  const todayJobs = (data?.jobs || []).filter((j) => isToday(j.created_at)).length
  const jobDelta = computePeriodDelta(data?.jobs, range === 'all' ? '7d' : range)

  const totalAlerts = data?.alerts?.length || 0
  const ackRate = totalAlerts > 0 ? Math.round(((totalAlerts - openAlerts.length) / totalAlerts) * 100) : null
  const avgAck = averageAckMinutes(data?.alerts)

  const activeUsers = (data?.users || []).filter((u) => u.is_active).length
  const totalUsers = data?.users?.length || 0
  const adminUsers = (data?.users || []).filter((u) => u.role === 'admin').length

  const hcDelta =
    latestHc && prevHc
      ? {
          text: `${latestHc.children_final - prevHc.children_final >= 0 ? '+' : ''}${latestHc.children_final - prevHc.children_final} vs prev`,
          direction: latestHc.children_final >= prevHc.children_final ? 'up' : 'down'
        }
      : null

  const personDelta =
    latestPerson && prevPerson
      ? {
          text: `${latestPerson.persons_final - prevPerson.persons_final >= 0 ? '+' : ''}${latestPerson.persons_final - prevPerson.persons_final} vs prev`,
          direction: latestPerson.persons_final >= prevPerson.persons_final ? 'up' : 'down'
        }
      : null

  return (
    <>
      <header className="page-header">
        <div className="page-header-brand">
          <div className="header-logo-badge" aria-hidden="true">
            <img src="/watchnest-logo.jpg" alt="" />
          </div>
          <div>
            <h1 className="page-title">Healthcare Admin Overview</h1>
            <p className="page-subtitle">Real-time classroom telemetry, AI analytics, incident response, and operational health.</p>
          </div>
        </div>
        <div className="header-right-actions">
          {canViewAnalytics && (
            <Link to="/analytics" className="btn btn-small">
              <IconChartBar size={14} />
              <span>Full Analytics</span>
            </Link>
          )}
          <span className="sync-chip" aria-label="Auto refreshes every 5 seconds">
            <IconActivity size={13} />
            <span>Live · 5s</span>
          </span>
        </div>
      </header>

      <div className="status-strip">
        <span className="status-strip-label">System Diagnostics</span>
        <HealthPills health={data?.health} error={data?.healthError} />
      </div>

      {loading && !data ? (
        <DashboardSkeleton />
      ) : (
        <>
          {/* Enterprise KPI Grid */}
          <div className="kpi-grid">
            <KpiCard
              title="Latest Child Count"
              icon={<IconHeadcount />}
              iconTone="teal"
              alert={Boolean(latestHc && expectedChildren !== null && latestHc.children_final < expectedChildren)}
              sub={
                latestHc
                  ? `Median ${latestHc.children_median} · Range ${latestHc.children_min}–${latestHc.children_max} · ${formatTime(latestHc.created_at)}`
                  : 'No headcount runs recorded yet'
              }
            >
              {latestHc ? (
                <div className="kpi-custom">
                  <ChildCounter count={latestHc.children_final} expected={expectedChildren} label="Latest headcount" />
                  {hcDelta && <span className={`kpi-delta kpi-delta-${hcDelta.direction}`}>{hcDelta.text}</span>}
                </div>
              ) : (
                <Link to="/headcount" className="inline-link">Upload classroom video</Link>
              )}
            </KpiCard>

            <KpiCard
              title="Room Occupancy"
              icon={<IconPersons />}
              iconTone="blue"
              value={latestPerson ? latestPerson.persons_final : '—'}
              delta={personDelta}
              alert={Boolean(latestPerson && expectedPersons !== null && latestPerson.persons_final < expectedPersons)}
              sub={
                latestPerson
                  ? `${expectedPersons !== null ? `Expected ${expectedPersons} · ` : ''}Median ${latestPerson.persons_median} · ${formatTime(latestPerson.created_at)}`
                  : 'No occupancy runs recorded yet'
              }
            />

            <KpiCard
              title="Cry Audio Status"
              icon={<IconCry />}
              iconTone="purple"
              alert={Boolean(latestCry?.cry_detected)}
              sub={
                latestCry
                  ? `Peak ${formatPercent(latestCry.max_probability)} · ${latestCry.event_count} events · ${formatSeconds(latestCry.cry_seconds)}`
                  : 'No cry scans recorded yet'
              }
            >
              {latestCry ? (
                <div className={latestCry.cry_detected ? 'big-status big-status-alert' : 'big-status big-status-ok'}>
                  {latestCry.cry_detected ? <IconAlertTriangle size={16} /> : <IconCheckCircle size={16} />}
                  <span>{latestCry.cry_detected ? 'Crying detected' : 'Room quiet'}</span>
                </div>
              ) : (
                <Link to="/cry" className="inline-link">Upload audio clip</Link>
              )}
            </KpiCard>

            <KpiCard
              title="Open Safety Alerts"
              icon={<IconAlerts />}
              iconTone={openAlerts.length > 0 ? 'red' : 'green'}
              value={openAlerts.length}
              alert={openAlerts.length > 0}
              sub={
                totalAlerts > 0
                  ? `${totalAlerts} total · ${ackRate}% acknowledged${avgAck ? ` · Avg ack ${avgAck}` : ''}`
                  : 'No safety alerts recorded'
              }
            />

            <KpiCard
              title="Total Analysis Jobs"
              icon={<IconChartBar />}
              iconTone="blue"
              value={totalJobs}
              delta={jobDelta}
              sub={
                totalJobs > 0
                  ? `${todayJobs} today · ${Math.round((doneJobs / totalJobs) * 100)}% completed (${doneJobs}/${totalJobs})`
                  : 'Ready to process video & audio'
              }
            />

            {canViewUsers && data.users ? (
              <KpiCard
                title="Managed Staff"
                icon={<IconUsers />}
                iconTone="teal"
                value={activeUsers}
                sub={`${totalUsers} in scope · ${adminUsers > 0 ? `${adminUsers} admin${adminUsers === 1 ? '' : 's'}, ` : ''}${totalUsers - adminUsers} caregiver${totalUsers - adminUsers === 1 ? '' : 's'}`}
              />
            ) : (
              <KpiCard
                title="Avg Alert Response"
                icon={<IconClock size={16} />}
                iconTone="teal"
                value={avgAck || '—'}
                sub={avgAck ? 'Mean time from alert creation to acknowledgement' : 'Calculated once alerts are acknowledged'}
              />
            )}
          </div>

          {/* Analytics Row */}
          <section className="section" aria-labelledby="dash-analytics">
            <div className="section-head">
              <h2 id="dash-analytics" className="section-title">Platform Analytics</h2>
              <RangeTabs value={range} onChange={setRange} options={RANGE_OPTIONS} />
            </div>

            <div className="analytics-two-col">
              <div className="card chart-card">
                <div className="chart-card-head">
                  <div>
                    <h3 className="card-title">Analysis &amp; Alert Activity</h3>
                    <p className="help">Real job executions and raised incidents over time.</p>
                  </div>
                </div>
                <TrendLineChart
                  data={trendData}
                  series={[
                    { key: 'jobs', label: 'Jobs', color: '#0d9488', area: true },
                    { key: 'alerts', label: 'Alerts', color: '#dc2626', area: false }
                  ]}
                  yLabel="Jobs and alerts over time"
                  emptyText="No jobs or alerts recorded in this time range. Upload media to see live trends."
                />
              </div>

              <div className="card chart-card">
                <div className="chart-card-head">
                  <div>
                    <h3 className="card-title">Distribution Breakdown</h3>
                    <p className="help">Proportional mix from live database records.</p>
                  </div>
                  <div className="mini-toggle" role="group" aria-label="Distribution metric">
                    <button
                      type="button"
                      className={donutMode === 'alerts' ? 'mini-toggle-btn active' : 'mini-toggle-btn'}
                      onClick={() => setDonutMode('alerts')}
                    >
                      Alerts
                    </button>
                    <button
                      type="button"
                      className={donutMode === 'jobs' ? 'mini-toggle-btn active' : 'mini-toggle-btn'}
                      onClick={() => setDonutMode('jobs')}
                    >
                      Jobs
                    </button>
                  </div>
                </div>
                <DonutChart
                  segments={donutSegments}
                  centerLabel={donutMode === 'alerts' ? 'Alerts' : 'Jobs'}
                  emptyText={`No ${donutMode} recorded in the selected range yet.`}
                />
              </div>
            </div>
          </section>

          {/* Quick Run Tiles */}
          <section className="section section-compact" aria-labelledby="quick-upload">
            <h2 id="quick-upload" className="section-title">Run AI Check</h2>
            <div className="action-tiles">
              <Link to="/headcount" className="action-tile">
                <span className="action-tile-icon action-tile-teal"><IconHeadcount /></span>
                <span className="action-tile-body">
                  <span className="action-tile-title">Child Headcount</span>
                  <span className="action-tile-desc">YOLO26m child counting &amp; smoothing</span>
                </span>
                <span className="action-tile-arrow"><IconArrowRight /></span>
              </Link>
              <Link to="/persons" className="action-tile">
                <span className="action-tile-icon action-tile-blue"><IconPersons /></span>
                <span className="action-tile-body">
                  <span className="action-tile-title">Room Occupancy</span>
                  <span className="action-tile-desc">YOLO11s children &amp; staff occupancy</span>
                </span>
                <span className="action-tile-arrow"><IconArrowRight /></span>
              </Link>
              <Link to="/cry" className="action-tile">
                <span className="action-tile-icon action-tile-purple"><IconCry /></span>
                <span className="action-tile-body">
                  <span className="action-tile-title">Cry Audio Screen</span>
                  <span className="action-tile-desc">PANNs CNN14 infant cry detection</span>
                </span>
                <span className="action-tile-arrow"><IconArrowRight /></span>
              </Link>
            </div>
          </section>

          {/* Active Alerts + Recent Activity Feed */}
          <section className="section">
            <div className="ops-two-col">
              <div>
                <div className="section-head">
                  <h2 className="section-title">Active Safety Alerts</h2>
                  <Link to="/alerts" className="link">View full log</Link>
                </div>
                <div aria-live="polite">
                  {openAlerts.length === 0 ? (
                    <div className="card empty-panel empty-panel-ok">
                      <IconCheckCircle size={17} />
                      <span>All clear — no unacknowledged safety alerts require attention.</span>
                    </div>
                  ) : (
                    <div className="stack">
                      {openAlerts.slice(0, 5).map((alert) => (
                        <AlertCard key={alert.id} alert={alert} onChange={refresh} compact />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="section-head">
                  <h2 className="section-title">Recent Activity Feed</h2>
                  <span className="muted small">Latest events</span>
                </div>
                <div className="card activity-card">
                  {activityFeed.length === 0 ? (
                    <p className="muted">No recent jobs, alerts, or acknowledgements yet.</p>
                  ) : (
                    <ul className="activity-list">
                      {activityFeed.map((ev) => (
                        <li key={ev.id} className="activity-item">
                          <div className="activity-top">
                            <StatusBadge status={ev.badge} />
                            <span className="mono muted">{formatTime(ev.time)}</span>
                          </div>
                          <div className="activity-title">{ev.title}</div>
                          <div className="activity-detail">{ev.detail}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Recent Jobs Table */}
          <section className="section" aria-labelledby="recent-jobs">
            <h2 id="recent-jobs" className="section-title">Recent Analysis Jobs</h2>
            <RecentJobs jobs={data.jobs} />
          </section>
        </>
      )}
    </>
  )
}
