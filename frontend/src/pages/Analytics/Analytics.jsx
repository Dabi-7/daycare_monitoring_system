import { useCallback, useMemo, useState } from 'react'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { formatPercent, formatSeconds } from '../../utils/format.js'
import {
  RANGE_OPTIONS,
  averageAckMinutes,
  bucketByTime,
  downloadCsv,
  filterByRange
} from '../../utils/analytics.js'
import { DashboardSkeleton } from '../../components/Skeleton/Skeleton.jsx'
import {
  DonutChart,
  RangeTabs,
  StackedBarChart,
  TrendLineChart
} from '../../components/Charts/AdminCharts.jsx'
import { IconDownload, IconPrinter } from '../../components/Icons/Icons.jsx'

export default function Analytics() {
  const { isAdmin } = useAuth()
  const [range, setRange] = useState('30d')
  const [breakdownMode, setBreakdownMode] = useState('resolution')

  const loadAll = useCallback(async () => {
    const calls = [
      api.headcountResults(200),
      api.personResults(200),
      api.cryResults(200),
      api.alerts({ limit: 200 }),
      api.jobs({ limit: 200 }),
      api.settings(),
      isAdmin ? api.users() : Promise.resolve(null)
    ]
    const [headcounts, persons, cries, alerts, jobs, settings, users] = await Promise.allSettled(calls)
    const val = (r) => (r.status === 'fulfilled' ? r.value : null)
    return {
      headcounts: val(headcounts) || [],
      persons: val(persons) || [],
      cries: val(cries) || [],
      alerts: val(alerts) || [],
      jobs: val(jobs) || [],
      settings: val(settings),
      users: val(users)
    }
  }, [isAdmin])

  const { data, loading } = usePolling(loadAll, 30000)

  const hcFiltered = useMemo(() => filterByRange(data?.headcounts, range), [data?.headcounts, range])
  const personFiltered = useMemo(() => filterByRange(data?.persons, range), [data?.persons, range])
  const cryFiltered = useMemo(() => filterByRange(data?.cries, range), [data?.cries, range])
  const alertsFiltered = useMemo(() => filterByRange(data?.alerts, range), [data?.alerts, range])
  const jobsFiltered = useMemo(() => filterByRange(data?.jobs, range), [data?.jobs, range])

  // 1. Child Count & Occupancy Trend
  const countTrend = useMemo(() => {
    const combined = []
    for (const h of [...hcFiltered].reverse()) {
      combined.push({
        t: new Date(h.created_at).getTime(),
        label: `#${h.job_id}`,
        children: h.children_final,
        persons: null
      })
    }
    for (const p of [...personFiltered].reverse()) {
      combined.push({
        t: new Date(p.created_at).getTime(),
        label: `#${p.job_id}`,
        children: null,
        persons: p.persons_final
      })
    }
    combined.sort((a, b) => a.t - b.t)
    let lastC = 0
    let lastP = 0
    return combined.slice(-24).map((pt) => {
      if (pt.children !== null) lastC = pt.children
      if (pt.persons !== null) lastP = pt.persons
      return {
        label: pt.label,
        children: hcFiltered.length ? lastC : 0,
        persons: personFiltered.length ? lastP : 0
      }
    })
  }, [hcFiltered, personFiltered])

  // 2. Jobs by AI Module Stacked Bar
  const moduleBars = useMemo(() => {
    return bucketByTime(jobsFiltered, range).map((b) => {
      let headcount = 0
      let person = 0
      let cry = 0
      for (const j of b.items) {
        if (j.job_type === 'headcount') headcount += 1
        else if (j.job_type === 'person') person += 1
        else if (j.job_type === 'cry') cry += 1
      }
      return { label: b.label, headcount, person, cry }
    })
  }, [jobsFiltered, range])

  // 3. Cry Peak Confidence Trend
  const cryTrend = useMemo(() => {
    return [...cryFiltered]
      .reverse()
      .slice(-24)
      .map((c) => ({
        label: `#${c.job_id}`,
        prob: Math.round((Number(c.max_probability) || 0) * 100),
        crySec: Math.round(Number(c.cry_seconds) || 0)
      }))
  }, [cryFiltered])

  // 4. Resolution / Delivery / Staff Donut
  const notifStats = useMemo(() => {
    const stats = { sent: 0, failed: 0, skipped: 0 }
    for (const a of alertsFiltered) {
      for (const n of a.notifications || []) {
        if (n.status in stats) stats[n.status] += 1
      }
    }
    return stats
  }, [alertsFiltered])

  const breakdownSegments = useMemo(() => {
    if (breakdownMode === 'delivery') {
      return [
        { key: 'sent', label: 'Delivered', value: notifStats.sent, color: '#0d9488' },
        { key: 'failed', label: 'Failed', value: notifStats.failed, color: '#dc2626' },
        { key: 'skipped', label: 'Skipped', value: notifStats.skipped, color: '#64748b' }
      ]
    }
    if (breakdownMode === 'staff' && data?.users) {
      const admins = data.users.filter((u) => u.role === 'admin').length
      const caregivers = data.users.length - admins
      return [
        { key: 'admin', label: 'Administrators', value: admins, color: '#2563eb' },
        { key: 'caregiver', label: 'Caregivers', value: caregivers, color: '#0d9488' }
      ]
    }
    const open = alertsFiltered.filter((a) => a.status === 'open').length
    const acked = alertsFiltered.length - open
    return [
      { key: 'acked', label: 'Acknowledged', value: acked, color: '#0d9488' },
      { key: 'open', label: 'Open', value: open, color: '#dc2626' }
    ]
  }, [breakdownMode, alertsFiltered, notifStats, data?.users])

  // Summary metrics
  const totalNotifs = notifStats.sent + notifStats.failed + notifStats.skipped
  const deliveryRate = totalNotifs > 0 ? `${Math.round((notifStats.sent / totalNotifs) * 100)}%` : '—'
  const ackedCount = alertsFiltered.filter((a) => a.status === 'acknowledged').length
  const resolutionRate = alertsFiltered.length > 0 ? `${Math.round((ackedCount / alertsFiltered.length) * 100)}%` : '—'
  const avgAck = averageAckMinutes(alertsFiltered) || '—'

  const moduleRows = useMemo(() => {
    const avgProc = (list) => {
      if (!list.length) return '—'
      const sum = list.reduce((acc, x) => acc + (Number(x.processing_sec) || 0), 0)
      return formatSeconds(sum / list.length)
    }
    const countAlertType = (t) => alertsFiltered.filter((a) => a.alert_type === t).length
    return [
      {
        name: 'Child Headcount (YOLO26m)',
        runs: hcFiltered.length,
        avgProc: avgProc(hcFiltered),
        alerts: countAlertType('headcount'),
        note: hcFiltered.length ? `Latest count: ${hcFiltered[0].children_final}` : 'No runs in range'
      },
      {
        name: 'Room Occupancy (YOLO11s)',
        runs: personFiltered.length,
        avgProc: avgProc(personFiltered),
        alerts: countAlertType('person'),
        note: personFiltered.length ? `Latest occupancy: ${personFiltered[0].persons_final}` : 'No runs in range'
      },
      {
        name: 'Cry Audio (PANNs CNN14)',
        runs: cryFiltered.length,
        avgProc: avgProc(cryFiltered),
        alerts: countAlertType('cry'),
        note: cryFiltered.length ? `Latest peak: ${formatPercent(cryFiltered[0].max_probability)}` : 'No runs in range'
      }
    ]
  }, [hcFiltered, personFiltered, cryFiltered, alertsFiltered])

  function handleExportCsv() {
    const headers = ['Alert ID', 'Job ID', 'Type', 'Status', 'Title', 'Created At', 'Acknowledged At', 'Acknowledged By', 'Reminders']
    const rows = alertsFiltered.map((a) => [
      a.id,
      a.job_id,
      a.alert_type,
      a.status,
      a.title,
      a.created_at,
      a.acknowledged_at || '',
      a.acknowledged_by || '',
      a.reminder_count ?? 0
    ])
    downloadCsv(`watchnest-report-${range}.csv`, headers, rows)
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Reports &amp; Analytics</h1>
          <p className="page-subtitle">Real-data monitoring trends, AI module telemetry, alert response times, and exportable audit logs.</p>
        </div>
        <div className="header-right-actions no-print">
          <RangeTabs value={range} onChange={setRange} options={RANGE_OPTIONS} />
          <button
            type="button"
            className="btn btn-small"
            onClick={handleExportCsv}
            disabled={!data || alertsFiltered.length === 0}
            title={alertsFiltered.length === 0 ? 'No alerts in selected range to export' : 'Download alerts CSV'}
          >
            <IconDownload size={14} />
            <span>Export CSV</span>
          </button>
          <button type="button" className="btn btn-small btn-primary" onClick={() => window.print()}>
            <IconPrinter size={14} />
            <span>Print Report</span>
          </button>
        </div>
      </header>

      {loading && !data ? (
        <DashboardSkeleton />
      ) : (
        <div className="stack">
          {/* Summary Metrics Strip */}
          <div className="stats report-stats">
            <div className="stat">
              <span className="stat-label">Analyses in Range</span>
              <span className="stat-value">{jobsFiltered.length}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Alerts Raised</span>
              <span className="stat-value">{alertsFiltered.length}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Resolution Rate</span>
              <span className="stat-value">{resolutionRate}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Avg Ack Time</span>
              <span className="stat-value">{avgAck}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Push Delivery Rate</span>
              <span className="stat-value">{deliveryRate}</span>
            </div>
            {isAdmin && data.users && (
              <div className="stat">
                <span className="stat-label">Active Staff</span>
                <span className="stat-value">
                  {data.users.filter((u) => u.is_active).length}/{data.users.length}
                </span>
              </div>
            )}
          </div>

          {/* 2x2 Charts Grid */}
          <div className="analytics-grid">
            <section className="card chart-card">
              <h2 className="card-title">Headcount &amp; Occupancy Trends</h2>
              <p className="help">Detected children and total persons across completed video checks.</p>
              <TrendLineChart
                data={countTrend}
                series={[
                  { key: 'children', label: 'Children', color: '#0d9488', area: true },
                  { key: 'persons', label: 'Total Persons', color: '#2563eb', area: false }
                ]}
                referenceLine={
                  data?.settings?.expected_children !== null && data?.settings?.expected_children !== undefined
                    ? { label: 'Expected children', value: data.settings.expected_children }
                    : null
                }
                yLabel="Headcount and occupancy over time"
                emptyText="No headcount or occupancy videos analysed in this range."
              />
            </section>

            <section className="card chart-card">
              <h2 className="card-title">AI Module Workload</h2>
              <p className="help">Stacked count of submitted Headcount, Occupancy, and Cry analyses.</p>
              <StackedBarChart
                data={moduleBars}
                series={[
                  { key: 'headcount', label: 'Headcount', color: '#0d9488' },
                  { key: 'person', label: 'Occupancy', color: '#2563eb' },
                  { key: 'cry', label: 'Cry Audio', color: '#8b7cc7' }
                ]}
                emptyText="No analysis jobs submitted in this time range."
              />
            </section>

            <section className="card chart-card">
              <h2 className="card-title">Cry Detection Peak Confidence (%)</h2>
              <p className="help">Maximum cry probability recorded per audio analysis run.</p>
              <TrendLineChart
                data={cryTrend}
                series={[{ key: 'prob', label: 'Peak %', color: '#8b7cc7', area: true }]}
                referenceLine={{ label: 'Reference', value: 70 }}
                yLabel="Cry peak probability percentage"
                emptyText="No cry audio analyses recorded in this time range."
              />
            </section>

            <section className="card chart-card">
              <div className="chart-card-head">
                <div>
                  <h2 className="card-title">Operational Breakdown</h2>
                  <p className="help">Alert resolution, push delivery, and staff distribution.</p>
                </div>
                <div className="mini-toggle no-print" role="group" aria-label="Breakdown mode">
                  <button
                    type="button"
                    className={breakdownMode === 'resolution' ? 'mini-toggle-btn active' : 'mini-toggle-btn'}
                    onClick={() => setBreakdownMode('resolution')}
                  >
                    Alerts
                  </button>
                  <button
                    type="button"
                    className={breakdownMode === 'delivery' ? 'mini-toggle-btn active' : 'mini-toggle-btn'}
                    onClick={() => setBreakdownMode('delivery')}
                  >
                    Push
                  </button>
                  {isAdmin && data.users && (
                    <button
                      type="button"
                      className={breakdownMode === 'staff' ? 'mini-toggle-btn active' : 'mini-toggle-btn'}
                      onClick={() => setBreakdownMode('staff')}
                    >
                      Staff
                    </button>
                  )}
                </div>
              </div>
              <DonutChart
                segments={breakdownSegments}
                centerLabel={
                  breakdownMode === 'delivery' ? 'Pushes' : breakdownMode === 'staff' ? 'Staff' : 'Alerts'
                }
                emptyText="No records available for this breakdown yet."
              />
            </section>
          </div>

          {/* Module Performance Table */}
          <section className="card">
            <h2 className="card-title">AI Module Summary Table</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">AI Service Module</th>
                    <th scope="col">Analyses</th>
                    <th scope="col">Avg Processing Time</th>
                    <th scope="col">Alerts Triggered</th>
                    <th scope="col">Latest Observation</th>
                  </tr>
                </thead>
                <tbody>
                  {moduleRows.map((row) => (
                    <tr key={row.name}>
                      <td><strong>{row.name}</strong></td>
                      <td className="mono">{row.runs}</td>
                      <td className="mono">{row.avgProc}</td>
                      <td className="mono">{row.alerts}</td>
                      <td className="muted">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
