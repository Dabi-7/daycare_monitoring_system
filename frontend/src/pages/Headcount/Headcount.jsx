import { useState } from 'react'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { formatSeconds, formatTime } from '../../utils/format.js'
import UploadForm from '../../components/UploadForm/UploadForm.jsx'
import JobStatus from '../../components/JobStatus/JobStatus.jsx'
import ChildCounter from '../../components/ChildCounter/ChildCounter.jsx'
import CountTimeline from '../../components/CountTimeline/CountTimeline.jsx'

const VIDEO_TYPES = '.mp4,.avi,.mov,.mkv,.m4v,.webm'

async function loadPage() {
  const [results, settings] = await Promise.all([
    api.headcountResults(20),
    api.settings().catch(() => null)
  ])
  return { results, expected: settings?.expected_children ?? null }
}

function Stat({ label, value }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  )
}

function HeadcountResult({ result, expected }) {
  return (
    <section className="card" aria-labelledby="hc-result">
      <h2 id="hc-result" className="card-title">Result for job <span className="mono">#{result.job_id}</span></h2>
      <ChildCounter count={result.children_final} expected={expected} label="Final headcount" />
      <div className="stats">
        <Stat label="Median" value={result.children_median} />
        <Stat label="Min" value={result.children_min} />
        <Stat label="Max" value={result.children_max} />
        <Stat label="Final" value={result.children_final} />
        <Stat label="Frames analysed" value={result.frames_analysed} />
        <Stat label="Video length" value={formatSeconds(result.duration_sec)} />
        <Stat label="Processing time" value={formatSeconds(result.processing_sec)} />
      </div>
      <h3 className="subheading">Count over time</h3>
      <CountTimeline timeline={result.timeline} expected={expected} />
    </section>
  )
}

function ResultsTable({ results, onView }) {
  if (results.length === 0) {
    return (
      <div className="card empty-panel">
        <p className="muted">No headcount results yet. Upload a classroom video above to start.</p>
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
              <td>{r.children_final}</td>
              <td>{r.children_median}</td>
              <td>{r.children_min}–{r.children_max}</td>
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

export default function Headcount() {
  const { data, error, refresh } = usePolling(loadPage, 0)
  const [jobId, setJobId] = useState(null)
  const [result, setResult] = useState(null)
  const expected = data?.expected ?? null

  async function handleUpload(file) {
    const job = await api.uploadVideo(file)
    setResult(null)
    setJobId(job.id)
  }

  function handleFinished(job) {
    if (job.status === 'done' && job.headcount_result) setResult(job.headcount_result)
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
          <h1 className="page-title">Child Headcount</h1>
          <p className="page-subtitle">Upload a classroom video to count children with temporal smoothing and calibration.</p>
        </div>
        <span className="module-chip module-chip-teal">Vision · YOLO26m</span>
      </header>
      <div className="stack">
        <UploadForm
          label="Video file"
          accept={VIDEO_TYPES}
          hint="Accepted formats: MP4, AVI, MOV, MKV, M4V, WebM."
          onUpload={handleUpload}
        />
        {jobId && <JobStatus jobId={jobId} onFinished={handleFinished} />}
        {result && <HeadcountResult result={result} expected={expected} />}
      </div>
      <section className="section" aria-labelledby="hc-history">
        <h2 id="hc-history" className="section-title">Past results</h2>
        {error && <p className="message message-error" role="alert">{error}</p>}
        {data && <ResultsTable results={data.results} onView={handleView} />}
      </section>
    </>
  )
}
