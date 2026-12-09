import { useId, useRef, useState } from 'react'
import { formatBytes } from '../../utils/format.js'
import { IconUpload } from '../Icons/Icons.jsx'

export default function UploadForm({ label, accept, hint, onUpload }) {
  const inputId = useId()
  const hintId = useId()
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  function selectFile(picked) {
    setFile(picked || null)
    setError(null)
  }

  function handleDrop(event) {
    event.preventDefault()
    setDragging(false)
    const dropped = event.dataTransfer?.files?.[0]
    if (dropped) selectFile(dropped)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!file) {
      setError('Choose a file first.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onUpload(file)
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card upload" onSubmit={handleSubmit}>
      <div className="upload-header">
        <label className="card-title upload-title" htmlFor={inputId}>{label}</label>
        <span className="muted small upload-hint-inline">{hint}</span>
      </div>

      <div
        className={`dropzone${dragging ? ' dropzone-active' : ''}${file ? ' dropzone-ready' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          id={inputId}
          className="dropzone-input"
          type="file"
          accept={accept}
          aria-describedby={hintId}
          onChange={(e) => selectFile(e.target.files?.[0])}
        />
        <div className="dropzone-body">
          <span className="dropzone-icon">
            <IconUpload />
          </span>
          <div className="dropzone-copy">
            {file ? (
              <>
                <span className="dropzone-filename">{file.name}</span>
                <span className="dropzone-meta">{formatBytes(file.size)} · Ready for analysis</span>
              </>
            ) : (
              <>
                <span className="dropzone-prompt">Click to browse or drop a recording here</span>
                <span id={hintId} className="dropzone-meta">{hint}</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="upload-footer">
        {file ? (
          <button
            className="btn btn-small"
            type="button"
            disabled={busy}
            onClick={() => {
              setFile(null)
              if (inputRef.current) inputRef.current.value = ''
            }}
          >
            Clear file
          </button>
        ) : (
          <span className="muted small">Processed asynchronously on local AI services</span>
        )}
        <button className="btn btn-primary" type="submit" disabled={busy || !file}>
          {busy ? 'Uploading…' : 'Upload & analyse'}
        </button>
      </div>

      {error && <p className="message message-error" role="alert">{error}</p>}
    </form>
  )
}
