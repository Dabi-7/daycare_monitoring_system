import { useState } from 'react'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { formatSeconds, formatTime } from '../../utils/format.js'
import UploadForm from '../../components/UploadForm/UploadForm.jsx'
import JobStatus from '../../components/JobStatus/JobStatus.jsx'
import { IconAlertTriangle, IconCheckCircle } from '../../components/Icons/Icons.jsx'
import CountTimeline from '../../components/CountTimeline/CountTimeline.jsx'

const VIDEO_TYPES = '.mp4,.avi,.mov,.mkv,.m4v,.webm'

async function loadPage() {
  const [results, settings] = await Promise.all([
    api.personResults(20),
    api.settings().catch(() => null)
  ])
  return { results, expected: settings?.expected_persons ?? null }
}

function Stat({ label, value }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  )
}

function PersonResult({ result, expected }) {
  const hasExpected = expected !== null && expected !== undefined
  const below = hasExpected && result.persons_final < expected
  return (
    <section className="card" aria-labelledby="pc-result">
      <h2 id="pc-result" className="card-title">Result for job <span className="mono">#{result.job_id}</span></h2>
      <div className={below ? 'counter counter-alert' : 'counter'}>
        <span className="counter-value">{result.persons_final}</span>
        <span className="counter-expected">
          {result.persons_final === 1 ? 'person' : 'persons'}
          {hasExpected ? ` of ${expected} expected` : ''}
        </span>
        {below && (
          <span className="counter-warning">
            <IconAlertTriangle size={13} />
            <span>{expected - result.persons_final} below expected</span>
          </span>
        )}
        {hasExpected && !below && (
          <span className="counter-ok">
            <IconCheckCircle size={13} />
            <span>Occupancy normal</span>
          </span>
        )}
      </div>
      <div className="stats">
        <Stat label="Median" value={result.persons_median} />
        <Stat label="Min" value={result.persons_min} />
        <Stat label="Max" value={result.persons_max} />
        <Stat label="Final" value={result.persons_final} />
        <Stat label="Frames analysed" value={result.frames_analysed} />
        <Stat label="Video length" value={formatSeconds(result.duration_sec)} />
        <Stat label="Processing time" value={formatSeconds(result.processing_sec)} />
      </div>
      <h3 className="subheading">Count over time</h3>
      <CountTimeline timeline={result.timeline} expected={expected} unit="persons" />
    </section>
  )
}

function ResultsTable({ results, onView }) {
  if (results.length === 0) {
    return (
      <div className="card empty-panel">
        <p className="muted">No occupancy checks recorded yet. Upload a room video above to begin.</p>
      </div>
    )
  }
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Job</th>
            <th scope="col">Analysed</th>
            <th scope="col">Final</th>
            <th scope="col">Median</th>
            <th scope="col">Min–Max</th>
            <th scope="col">Frames</th>
            <th scope="col">Length</th>
            <th scope="col">Processing</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <tr key={r.id}>
              <td>#{r.job_id}</td>
              <td>{formatTime(r.created_at)}</td>
              <td>{r.persons_final}</td>
              <td>{r.persons_median}</td>
              <td>{r.persons_min}–{r.persons_max}</td>
              <td>{r.frames_analysed}</td>
              <td>{formatSeconds(r.duration_sec)}</td>
              <td>{formatSeconds(r.processing_sec)}</td>
              <td>
                <button className="btn btn-small" type="button" onClick={() => onView(r)}>
                  View<span className="sr-only"> result for job {r.job_id}</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function PersonCount() {
  const { data, error, refresh } = usePolling(loadPage, 0)
  const [jobId, setJobId] = useState(null)
  const [result, setResult] = useState(null)
  const expected = data?.expected ?? null

  async function handleUpload(file) {
    const job = await api.uploadPersonVideo(file)
    setResult(null)
    setJobId(job.id)
  }

  function handleFinished(job) {
    if (job.status === 'done' && job.person_result) setResult(job.person_result)
    refresh()
  }

  function handleView(r) {
    setJobId(null)
    setResult(r)
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Person Count</h1>
          <p className="page-subtitle">Upload a video to count total room occupancy, including children and caregivers.</p>
        </div>
        <span className="module-chip module-chip-blue">Vision · YOLO11s</span>
      </header>
      <div className="stack">
        <UploadForm
          label="Video file"
          accept={VIDEO_TYPES}
          hint="Accepted formats: MP4, AVI, MOV, MKV, M4V, WebM."
          onUpload={handleUpload}
        />
        {jobId && <JobStatus jobId={jobId} onFinished={handleFinished} />}
        {result && <PersonResult result={result} expected={expected} />}
      </div>
      <section className="section" aria-labelledby="pc-history">
        <h2 id="pc-history" className="section-title">Past results</h2>
        {error && <p className="message message-error" role="alert">{error}</p>}
        {data && <ResultsTable results={data.results} onView={handleView} />}
      </section>
    </>
  )
}
