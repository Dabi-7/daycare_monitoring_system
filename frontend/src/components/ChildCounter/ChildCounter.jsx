export default function ChildCounter({ count, expected, label = 'Children counted' }) {
  const hasExpected = expected !== null && expected !== undefined
  const below = hasExpected && count < expected
  const text = hasExpected ? `${count} of ${expected} expected` : `${count}`
  return (
    <div className={below ? 'counter counter-alert' : 'counter'} aria-label={`${label}: ${text}`}>
      <span className="counter-value">{count}</span>
      {hasExpected && <span className="counter-expected">of {expected} expected</span>}
      {below && <span className="counter-warning">{expected - count} missing</span>}
    </div>
  )
}
