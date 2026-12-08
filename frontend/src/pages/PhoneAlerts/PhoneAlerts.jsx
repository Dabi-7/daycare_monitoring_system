import { useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import TestNotification from '../../components/TestNotification/TestNotification.jsx'

function CopyField({ id, label, value }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="ack-row">
        <input id={id} className="input copy-input" readOnly value={value} onFocus={(e) => e.target.select()} />
        <button className="btn" type="button" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>Copy</button>
        <span className="muted small" aria-live="polite">{copied ? 'Copied' : ''}</span>
      </div>
    </div>
  )
}

function Subscription({ sub }) {
  const server = sub.server.replace(/^https?:\/\//, '')
  return (
    <>
      <section className="card" aria-labelledby="topic-title">
        <h2 id="topic-title" className="card-title">Your topic</h2>
        <CopyField id="ntfy-server" label="Server" value={server} />
        <CopyField id="ntfy-topic" label="Topic" value={sub.topic} />
        <div className="quick-actions">
          {sub.app_url && <a className="btn btn-primary" href={sub.app_url}>Open in ntfy app</a>}
          {sub.web_url && <a className="btn" href={sub.web_url} target="_blank" rel="noreferrer">Open in browser</a>}
        </div>
      </section>
      <section className="card" aria-labelledby="steps-title">
        <h2 id="steps-title" className="card-title">Set up your phone</h2>
        <ol className="steps">
          <li>
            Install the free ntfy app. Android: <a href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noreferrer">Google Play</a> or <a href="https://f-droid.org/packages/io.heckel.ntfy/" target="_blank" rel="noreferrer">F-Droid</a>. iPhone: <a href="https://apps.apple.com/app/ntfy/id1625396347" target="_blank" rel="noreferrer">App Store</a>.
          </li>
          <li>Open the app and tap <strong>+</strong> (Subscribe to topic).</li>
          <li>Enter the topic name <strong>{sub.topic}</strong>. The server {server} is the default, so leave it as is.</li>
          <li>Allow notifications when your phone asks.</li>
          <li>Use <strong>Send test notification</strong> below and check that it arrives.</li>
        </ol>
        <p className="message message-info">
          This topic is yours alone, so acknowledgements from your phone are saved under your name. Do not share it. The Acknowledge button in a notification only works when your phone can reach the WatchNest server.
        </p>
      </section>
    </>
  )
}

export default function PhoneAlerts() {
  const [sub, setSub] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.subscription().then(setSub).catch((err) => setError(err.message))
  }, [])

  return (
    <>
      <h1 className="page-title">Phone alerts</h1>
      <p className="page-subtitle">Get WatchNest alerts on your phone with the ntfy app.</p>
      <div className="stack">
        <div aria-live="polite">
          {error && <p className="message message-error">{error}</p>}
          {!sub && !error && <p className="muted">Loading…</p>}
          {sub && !sub.configured && (
            <p className="message message-info">Phone notifications are not set up on the server yet (NTFY_TOPIC).</p>
          )}
        </div>
        {sub?.configured && sub.topic && <Subscription sub={sub} />}
        <TestNotification title="Test" help="Send a test message to confirm that alerts reach your phone." />
      </div>
    </>
  )
}
