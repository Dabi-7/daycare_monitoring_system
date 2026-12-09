import { useState } from 'react'
import { api } from '../../services/api.js'
import usePolling from '../../hooks/usePolling.js'
import { formatClock, formatPercent, formatSeconds, formatTime } from '../../utils/format.js'
import UploadForm from '../../components/UploadForm/UploadForm.jsx'
import JobStatus from '../../components/JobStatus/JobStatus.jsx'
import ProbabilityTimeline from '../../components/ProbabilityTimeline/ProbabilityTimeline.jsx'
import StatusBadge from '../../components/StatusBadge/StatusBadge.jsx'
import { IconAlertTriangle, IconCheckCircle } from '../../components/Icons/Icons.jsx'

const AUDIO_TYPES = '.wav,.mp3,.m4a,.flac,.ogg,.aac,.mp4,.avi,.mov,.mkv,.m4v,.webm'

function Detected({ value }) {
  return value ? <StatusBadge tone="red">Yes</StatusBadge> : <StatusBadge tone="green">No</StatusBadge>
}

function CryResult({ result }) {
  const events = Array.isArray(result.events) ? result.events : []
  return (
    <section className="card" aria-labelledby="cry-result">
      <h2 id="cry-result" className="card-title">Result for job <span className="mono">#{result.job_id}</span></h2>
      <div className={result.cry_detected ? 'big-status big-status-alert' : 'big-status big-status-ok'}>
        {result.cry_detected ? <IconAlertTriangle size={17} /> : <IconCheckCircle size={17} />}
        <span>{result.cry_detected ? 'Infant crying detected' : 'No crying detected'}</span>
      </div>
      <div className="stats">
        <div className="stat"><span className="stat-label">Confidence</span><span className="stat-value">{formatPercent(result.max_probability)}</span></div>
        <div className="stat"><span className="stat-label">Events</span><span className="stat-value">{result.event_count}</span></div>
        <div className="stat"><span className="stat-label">Crying time</span><span className="stat-value">{formatSeconds(result.cry_seconds)}</span></div>
        <div className="stat"><span className="stat-label">Audio length</span><span className="stat-value">{formatSeconds(result.duration_sec)}</span></div>
        <div className="stat"><span className="stat-label">Processing time</span><span className="stat-value">{formatSeconds(result.processing_sec)}</span></div>
      </div>
      <h3 className="subheading">Probability over time</h3>
      <ProbabilityTimeline timeline={result.timeline} threshold={0.7} />
      <h3 className="subheading">Cry events</h3>
      {events.length === 0 ? (
        <p className="muted">No cry events.</p>
      ) : (
        <ol className="events">
          {events.map((e, i) => (
            <li key={i}>
              <span>{formatClock(e.start_sec)} – {formatClock(e.end_sec)}</span>
              <span className="muted">{formatSeconds(e.end_sec - e.start_sec)}</span>
              <span>peak {formatPercent(e.max_probability)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function ResultsTable({ results, onView }) {
  if (results.length === 0) {
    return (
      <div className="card empty-panel">
        <p className="muted">No audio cry analyses recorded yet. Upload an audio or video clip above to begin.</p>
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
            <th scope="col">Crying</th>
            <th scope="col">Confidence</th>
            <th scope="col">Events</th>
            <th scope="col">Crying time</th>
            <th scope="col">Length</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {results.map((r) => (
            <tr key={r.id}>
              <td>#{r.job_id}</td>
              <td>{formatTime(r.created_at)}</td>
              <td><Detected value={r.cry_detected} /></td>
              <td>{formatPercent(r.max_probability)}</td>
              <td>{r.event_count}</td>
              <td>{formatSeconds(r.cry_seconds)}</td>
              <td>{formatSeconds(r.duration_sec)}</td>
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

export default function CryDetection() {
  const { data, error, refresh } = usePolling(() => api.cryResults(20), 0)
  const [jobId, setJobId] = useState(null)
  const [result, setResult] = useState(null)

  async function handleUpload(file) {
    const job = await api.uploadAudio(file)
    setResult(null)
    setJobId(job.id)
  }

  function handleFinished(job) {
    if (job.status === 'done' && job.cry_result) setResult(job.cry_result)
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
          <h1 className="page-title">Cry Detection</h1>
          <p className="page-subtitle">Upload an audio clip or classroom video with sound to detect infant crying episodes.</p>
        </div>
        <span className="module-chip module-chip-purple">Audio · PANNs CNN14</span>
      </header>
      <div className="stack">
        <UploadForm
          label="Audio or video file"
          accept={AUDIO_TYPES}
          hint="Accepted formats: WAV, MP3, M4A, FLAC, OGG, AAC, or a video file."
          onUpload={handleUpload}
        />
        {jobId && <JobStatus jobId={jobId} onFinished={handleFinished} />}
        {result && <CryResult result={result} />}
      </div>
      <section className="section" aria-labelledby="cry-history">
        <h2 id="cry-history" className="section-title">Past results</h2>
        {error && <p className="message message-error" role="alert">{error}</p>}
        {data && <ResultsTable results={data} onView={handleView} />}
      </section>
    </>
  )
}
