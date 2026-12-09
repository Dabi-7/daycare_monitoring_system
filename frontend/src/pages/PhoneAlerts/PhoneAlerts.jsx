import { useEffect, useState } from 'react'
import { api } from '../../services/api.js'
import TestNotification from '../../components/TestNotification/TestNotification.jsx'
import { ListSkeleton } from '../../components/Skeleton/Skeleton.jsx'
import { IconEye, IconEyeOff, IconShield } from '../../components/Icons/Icons.jsx'

function maskSecret(value) {
  if (!value || value.length <= 12) return '••••••••••••'
  return `${value.slice(0, 10)}••••••••${value.slice(-4)}`
}

function CopyField({ id, label, value, sensitive = false }) {
  const [copied, setCopied] = useState(false)
  const [revealed, setRevealed] = useState(!sensitive)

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
        <input
          id={id}
          className="input copy-input"
          readOnly
          value={revealed ? value : maskSecret(value)}
          onFocus={(e) => {
            if (revealed) e.target.select()
          }}
        />
        {sensitive && (
          <button
            className="btn"
            type="button"
            onClick={() => setRevealed((r) => !r)}
            aria-label={revealed ? `Hide ${label.toLowerCase()}` : `Reveal ${label.toLowerCase()}`}
          >
            {revealed ? <IconEyeOff size={15} /> : <IconEye size={15} />}
            <span>{revealed ? 'Hide' : 'Reveal'}</span>
          </button>
        )}
        <button className="btn btn-primary" type="button" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

function Subscription({ sub }) {
  const server = sub.server.replace(/^https?:\/\//, '')
  return (
    <>
      <section className="card" aria-labelledby="topic-title">
        <h2 id="topic-title" className="card-title">Your Personal Alert Channel</h2>
        <CopyField id="ntfy-server" label="Notification server" value={server} />
        <CopyField id="ntfy-topic" label="Private topic key" value={sub.topic} sensitive />
        <div className="quick-actions">
          {sub.app_url && <a className="btn btn-primary" href={sub.app_url}>Open in ntfy app</a>}
          {sub.web_url && <a className="btn" href={sub.web_url} target="_blank" rel="noreferrer">Open in browser</a>}
        </div>
      </section>

      <section className="card" aria-labelledby="steps-title">
        <h2 id="steps-title" className="card-title">Mobile Setup Guide</h2>
        <ol className="steps">
          <li>
            Install the free <strong>ntfy</strong> app on Android (<a href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noreferrer">Google Play</a> / <a href="https://f-droid.org/packages/io.heckel.ntfy/" target="_blank" rel="noreferrer">F-Droid</a>) or iPhone (<a href="https://apps.apple.com/app/ntfy/id1625396347" target="_blank" rel="noreferrer">App Store</a>).
          </li>
          <li>Open the app and tap <strong>+</strong> (Subscribe to topic).</li>
          <li>Copy and paste your private topic key above. Keep the default server (<strong>{server}</strong>).</li>
          <li>Allow urgent notifications when prompted by your device.</li>
          <li>Tap <strong>Send test alert</strong> below to confirm delivery on your phone.</li>
        </ol>
        <p className="message message-info privacy-banner">
          <IconShield size={15} />
          <span>
            This topic key is unique to your account so mobile acknowledgements are recorded under your name. Keep it private — administrators can rotate it anytime if shared accidentally.
          </span>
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
      <header className="page-header">
        <div>
          <h1 className="page-title">Mobile Alerts</h1>
          <p className="page-subtitle">Configure real-time push notifications and one-tap acknowledgements on your phone.</p>
        </div>
        <span className="module-chip module-chip-teal">Push · ntfy.sh</span>
      </header>

      <div className="stack">
        <div aria-live="polite">
          {error && <p className="message message-error">{error}</p>}
          {!sub && !error && <ListSkeleton rows={2} />}
          {sub && !sub.configured && (
            <p className="message message-info">Mobile notifications are not configured on the server yet (NTFY_TOPIC).</p>
          )}
        </div>
        {sub?.configured && sub.topic && <Subscription sub={sub} />}
        <TestNotification />
      </div>
    </>
  )
}
