import { useState } from 'react'
import { api } from '../../services/api.js'
import { IconPhone } from '../Icons/Icons.jsx'

export default function TestNotification({
  title = 'Verify Mobile Delivery',
  help = 'Send a test push notification to your personal ntfy topic to confirm alerts arrive on your phone.'
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  async function send() {
    setBusy(true)
    setMessage(null)
    try {
      await api.testNotification()
      setMessage({ ok: true, text: 'Test notification delivered to your personal topic.' })
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card test-card" aria-labelledby="test-title">
      <div className="test-card-row">
        <div>
          <h2 id="test-title" className="card-title">{title}</h2>
          <p className="help">{help}</p>
        </div>
        <button className="btn btn-secondary" type="button" onClick={send} disabled={busy}>
          <IconPhone />
          <span>{busy ? 'Sending…' : 'Send test alert'}</span>
        </button>
      </div>
      <div aria-live="polite">
        {message && (
          <p className={message.ok ? 'message message-success' : 'message message-error'}>{message.text}</p>
        )}
      </div>
    </section>
  )
}
