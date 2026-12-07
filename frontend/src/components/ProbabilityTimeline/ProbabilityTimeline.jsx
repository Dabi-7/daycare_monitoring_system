import { formatClock, formatPercent } from '../../utils/format.js'

export default function ProbabilityTimeline({ timeline, threshold = 0.7 }) {
  const windows = Array.isArray(timeline) ? timeline : []
  if (windows.length === 0) return <p className="muted">No timeline data.</p>
  const cries = windows.filter((w) => w.is_cry).length

  return (
    <figure className="chart">
      <div
        className="bars"
        role="img"
        aria-label={`Cry probability over time, ${windows.length} windows, ${cries} above threshold`}
      >
        <div className="threshold" style={{ bottom: `${threshold * 100}%` }}>
          <span>threshold {formatPercent(threshold)}</span>
        </div>
        {windows.map((w, i) => {
          const p = Math.min(1, Math.max(0, Number(w.probability) || 0))
          const cry = w.is_cry ?? p >= threshold
          return (
            <div
              key={i}
              className={cry ? 'bar bar-low' : 'bar'}
              style={{ height: `${Math.max(2, p * 100)}%` }}
              title={`${formatClock(w.start_sec)}–${formatClock(w.end_sec)} · ${formatPercent(p)}`}
            />
          )
        })}
      </div>
      <figcaption className="chart-axis">
        <span>{formatClock(windows[0].start_sec)}</span>
        <span>Cry probability per window</span>
        <span>{formatClock(windows[windows.length - 1].end_sec)}</span>
      </figcaption>
    </figure>
  )
}
