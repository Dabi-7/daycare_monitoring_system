import { useState } from 'react'
import { formatClock, formatPercent } from '../../utils/format.js'

export default function ProbabilityTimeline({ timeline, threshold = 0.7 }) {
  const [hovered, setHovered] = useState(null)
  const windows = Array.isArray(timeline) ? timeline : []
  if (windows.length === 0) return <p className="muted">No timeline data.</p>
  const cries = windows.filter((w) => w.is_cry).length

  return (
    <figure className="chart">
      <div className="chart-toolbar">
        <div className="chart-legend">
          <span className="legend-item"><span className="legend-swatch swatch-normal" />Ambient / Quiet</span>
          <span className="legend-item"><span className="legend-swatch swatch-alert" />Cry detected ({cries})</span>
          <span className="legend-item"><span className="legend-swatch swatch-line" />Threshold ({formatPercent(threshold)})</span>
        </div>
        <span className="chart-readout">
          {hovered ? `${hovered.range} · ${hovered.pct}${hovered.cry ? ' (Cry)' : ''}` : `${windows.length} audio windows`}
        </span>
      </div>
      <div
        className="bars"
        role="img"
        aria-label={`Cry probability over time, ${windows.length} windows, ${cries} above threshold`}
        onMouseLeave={() => setHovered(null)}
      >
        <div className="threshold" style={{ bottom: `${threshold * 100}%` }}>
          <span>Threshold {formatPercent(threshold)}</span>
        </div>
        {windows.map((w, i) => {
          const p = Math.min(1, Math.max(0, Number(w.probability) || 0))
          const cry = w.is_cry ?? p >= threshold
          const range = `${formatClock(w.start_sec)}–${formatClock(w.end_sec)}`
          const pct = formatPercent(p)
          return (
            <div
              key={i}
              className={cry ? 'bar bar-low' : 'bar'}
              style={{ height: `${Math.max(3, p * 100)}%` }}
              title={`${range} · ${pct}`}
              onMouseEnter={() => setHovered({ range, pct, cry })}
            />
          )
        })}
      </div>
      <figcaption className="chart-axis">
        <span>{formatClock(windows[0].start_sec)}</span>
        <span>Smoothed cry probability per window</span>
        <span>{formatClock(windows[windows.length - 1].end_sec)}</span>
      </figcaption>
    </figure>
  )
}
