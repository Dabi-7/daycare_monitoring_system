import { useEffect, useRef, useState } from 'react'
import { api } from '../../services/api.js'
import { formatTime } from '../../utils/format.js'
import StatusBadge from '../StatusBadge/StatusBadge.jsx'

const finished = ['done', 'failed']

export default function JobStatus({ jobId, onFinished }) {
  const [job, setJob] = useState(null)
  const [error, setError] = useState(null)
  const finishedRef = useRef(onFinished)
  finishedRef.current = onFinished

  useEffect(() => {
    let active = true
    let timer = null

    async function poll() {
      try {
        const data = await api.job(jobId)
        if (!active) return
        setJob(data)
        setError(null)
        if (finished.includes(data.status)) {
          finishedRef.current?.(data)
          return
        }
      } catch (err) {
        if (!active) return
        setError(err.message)
      }
      timer = setTimeout(poll, 2000)
    }

    setJob(null)
    poll()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [jobId])

  const status = job?.status || 'queued'
  const messages = {
    queued: 'Queued for local AI analysis…',
    processing: 'Running model inference and temporal smoothing…',
    done: 'Analysis complete.',
    failed: 'Analysis failed.'
  }

  return (
    <section className="card job-status" aria-labelledby={`job-${jobId}`}>
      <div className="job-head">
        <div>
          <h3 id={`job-${jobId}`} className="card-title">Analysis Job <span className="mono">#{jobId}</span></h3>
          <p className="job-file muted">{job?.media?.original_name || 'Preparing media…'}</p>
        </div>
        <StatusBadge status={status} />
      </div>

      {!finished.includes(status) && (
        <div className="progress-track" aria-hidden="true">
          <div className={status === 'processing' ? 'progress-bar progress-active' : 'progress-bar progress-queued'} />
        </div>
      )}

      <p className="job-msg" aria-live="polite" role="status">
        {!finished.includes(status) && <span className="spinner" aria-hidden="true" />}
        {messages[status] || status}
      </p>

      {job?.status === 'failed' && job.error && (
        <p className="message message-error" role="alert">{job.error}</p>
      )}
      {error && <p className="message message-error" role="alert">{error}</p>}

      <dl className="meta">
        <div><dt>Queued</dt><dd>{formatTime(job?.created_at)}</dd></div>
        <div><dt>Started</dt><dd>{formatTime(job?.started_at)}</dd></div>
        <div><dt>Finished</dt><dd>{formatTime(job?.finished_at)}</dd></div>
      </dl>
    </section>
  )
}
