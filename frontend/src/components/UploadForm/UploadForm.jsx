import { useId, useRef, useState } from 'react'
import { formatBytes } from '../../utils/format.js'

export default function UploadForm({ label, accept, hint, onUpload }) {
  const inputId = useId()
  const hintId = useId()
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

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
      <label className="field-label" htmlFor={inputId}>{label}</label>
      <div className="upload-row">
        <input
          ref={inputRef}
          id={inputId}
          className="file-input"
          type="file"
          accept={accept}
          aria-describedby={hintId}
          onChange={(e) => {
            setFile(e.target.files?.[0] || null)
            setError(null)
          }}
        />
        <button className="btn btn-primary" type="submit" disabled={busy || !file}>
          {busy ? 'Uploading…' : 'Upload and analyse'}
        </button>
      </div>
      <p id={hintId} className="help">
        {file ? `${file.name} · ${formatBytes(file.size)}` : hint}
      </p>
      {error && <p className="message message-error" role="alert">{error}</p>}
    </form>
  )
}
