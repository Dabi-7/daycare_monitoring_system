import { IconAlertTriangle, IconCheckCircle } from '../Icons/Icons.jsx'

export default function ChildCounter({ count, expected, label = 'Children counted' }) {
  const hasExpected = expected !== null && expected !== undefined
  const below = hasExpected && count < expected
  const text = hasExpected ? `${count} of ${expected} expected` : `${count}`
  return (
    <div className={below ? 'counter counter-alert' : 'counter'} aria-label={`${label}: ${text}`}>
      <span className="counter-value">{count}</span>
      {hasExpected && <span className="counter-expected">of {expected} expected</span>}
      {below && (
        <span className="counter-warning">
          <IconAlertTriangle size={13} />
          <span>{expected - count} missing — attention required</span>
        </span>
      )}
      {hasExpected && !below && (
        <span className="counter-ok">
          <IconCheckCircle size={13} />
          <span>Count normal</span>
        </span>
      )}
    </div>
  )
}
