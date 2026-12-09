import { useState } from 'react'
import { formatClock } from '../../utils/format.js'

function countOf(point) {
  const value = point?.children ?? point?.persons ?? point?.count ?? point?.raw_detections
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

function timeOf(point, index) {
  const n = Number(point?.time_sec ?? point?.t ?? index)
  return Number.isFinite(n) ? n : index
}

export default function CountTimeline({ timeline, expected, unit = 'children' }) {
  const [hovered, setHovered] = useState(null)
  const points = Array.isArray(timeline) ? timeline : []
  if (points.length === 0) return <p className="muted">No timeline data.</p>
  const counts = points.map(countOf)
  const top = Math.max(1, expected || 0, ...counts)
  const hasExpected = expected !== null && expected !== undefined
  const first = timeOf(points[0], 0)
  const last = timeOf(points[points.length - 1], points.length - 1)

  return (
    <figure className="chart">
      <div className="chart-toolbar">
        <div className="chart-legend">
          <span className="legend-item"><span className="legend-swatch swatch-normal" />Normal count</span>
          {hasExpected && (
            <>
              <span className="legend-item"><span className="legend-swatch swatch-alert" />Below expected ({expected})</span>
              <span className="legend-item"><span className="legend-swatch swatch-line" />Expected threshold</span>
            </>
          )}
        </div>
        <span className="chart-readout">
          {hovered ? `${hovered.time} · ${hovered.count} ${unit}${hovered.low ? ' (below expected)' : ''}` : `${points.length} samples`}
        </span>
      </div>
      <div
        className="bars"
        role="img"
        aria-label={`Count of ${unit} over time, ${points.length} samples, from ${Math.min(...counts)} to ${Math.max(...counts)}`}
        onMouseLeave={() => setHovered(null)}
      >
        {hasExpected && (
          <div className="threshold" style={{ bottom: `${(expected / top) * 100}%` }}>
            <span>Expected {expected}</span>
          </div>
        )}
        {points.map((point, i) => {
          const count = counts[i]
          const low = hasExpected && count < expected
          const timeLabel = formatClock(timeOf(point, i))
          return (
            <div
              key={i}
              className={low ? 'bar bar-low' : 'bar'}
              style={{ height: `${Math.max(3, (count / top) * 100)}%` }}
              title={`${timeLabel} · ${count} ${unit}`}
              onMouseEnter={() => setHovered({ time: timeLabel, count, low })}
            />
          )
        })}
      </div>
      <figcaption className="chart-axis">
        <span>{formatClock(first)}</span>
        <span>{unit[0].toUpperCase() + unit.slice(1)} per sampled frame (max {top})</span>
        <span>{formatClock(last)}</span>
      </figcaption>
    </figure>
  )
}
