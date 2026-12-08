import { useState } from 'react'
import { api } from '../../services/api.js'

export default function TestNotification({ title = 'Notifications', help = 'Send a test message to check that phone notifications arrive.' }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  async function send() {
    setBusy(true)
    setMessage(null)
    try {
      await api.testNotification()
      setMessage({ ok: true, text: 'Test notification sent.' })
    } catch (err) {
      setMessage({ ok: false, text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card" aria-labelledby="test-title">
      <h2 id="test-title" className="card-title">{title}</h2>
      <p className="help">{help}</p>
      <button className="btn" type="button" onClick={send} disabled={busy}>
        {busy ? 'Sending…' : 'Send test notification'}
      </button>
      <div aria-live="polite">
        {message && (
          <p className={message.ok ? 'message message-success' : 'message message-error'}>{message.text}</p>
        )}
      </div>
    </section>
  )
}
