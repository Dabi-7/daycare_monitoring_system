import { useState } from 'react'

export function RangeTabs({ value, onChange, options }) {
  return (
    <div className="range-tabs" role="group" aria-label="Time range filter">
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          className={value === opt.id ? 'range-tab active' : 'range-tab'}
          aria-pressed={value === opt.id}
          onClick={() => onChange(opt.id)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}

export function TrendLineChart({
  data,
  series,
  referenceLine = null,
  yLabel = '',
  emptyText = 'No recorded data available for the selected range.'
}) {
  const [hoverIdx, setHoverIdx] = useState(null)

  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div className="chart-empty">
        <p className="muted">{emptyText}</p>
      </div>
    )
  }

  const width = 560
  const height = 210
  const pad = { top: 18, right: 18, bottom: 30, left: 38 }
  const plotW = width - pad.left - pad.right
  const plotH = height - pad.top - pad.bottom

  const allVals = []
  data.forEach((d) => {
    series.forEach((s) => {
      const v = Number(d[s.key])
      if (Number.isFinite(v)) allVals.push(v)
    })
  })
  if (referenceLine && Number.isFinite(referenceLine.value)) allVals.push(referenceLine.value)
  const maxVal = Math.max(1, ...allVals)
  const niceMax = maxVal <= 5 ? Math.ceil(maxVal) : Math.ceil(maxVal * 1.12)

  const xAt = (i) => (data.length === 1 ? pad.left + plotW / 2 : pad.left + (i / (data.length - 1)) * plotW)
  const yAt = (v) => pad.top + plotH - (Math.max(0, v) / niceMax) * plotH

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => ({
    val: Math.round(niceMax * frac * 10) / 10,
    y: pad.top + plotH * (1 - frac)
  }))

  const activePoint = hoverIdx !== null ? data[hoverIdx] : null

  return (
    <div className="svg-chart-wrap">
      <div className="svg-chart-top">
        <div className="chart-legend">
          {series.map((s) => (
            <span className="legend-item" key={s.key}>
              <span className="legend-swatch" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
          {referenceLine && (
            <span className="legend-item">
              <span className="legend-swatch swatch-line" />
              {referenceLine.label} ({referenceLine.value})
            </span>
          )}
        </div>
        <span className="chart-readout">
          {activePoint
            ? `${activePoint.label} · ${series.map((s) => `${s.label}: ${activePoint[s.key] ?? 0}`).join(' · ')}`
            : `${data.length} ${data.length === 1 ? 'point' : 'points'}`}
        </span>
      </div>

      <svg
        className="svg-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={yLabel || 'Trend chart'}
        onMouseLeave={() => setHoverIdx(null)}
      >
        {gridTicks.map((t, i) => (
          <g key={i}>
            <line x1={pad.left} x2={width - pad.right} y1={t.y} y2={t.y} className="svg-grid-line" />
            <text x={pad.left - 8} y={t.y + 4} textAnchor="end" className="svg-axis-text">
              {Number.isInteger(t.val) ? t.val : t.val.toFixed(0)}
            </text>
          </g>
        ))}

        {referenceLine && Number.isFinite(referenceLine.value) && (
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={yAt(referenceLine.value)}
            y2={yAt(referenceLine.value)}
            className="svg-ref-line"
          />
        )}

        {series.map((s) => {
          const pts = data.map((d, i) => ({ x: xAt(i), y: yAt(Number(d[s.key]) || 0) }))
          const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
          const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} L${pts[0].x.toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`
          return (
            <g key={s.key}>
              {pts.length > 1 && s.area && (
                <path d={areaPath} fill={s.color} fillOpacity="0.11" className="svg-area-fade" />
              )}
              {pts.length > 1 && (
                <path d={linePath} fill="none" stroke={s.color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              )}
              {pts.map((p, i) => (
                <circle
                  key={i}
                  cx={p.x}
                  cy={p.y}
                  r={hoverIdx === i ? 5 : 3.2}
                  fill={s.color}
                  className="svg-dot"
                />
              ))}
            </g>
          )
        })}

        {hoverIdx !== null && (
          <line
            x1={xAt(hoverIdx)}
            x2={xAt(hoverIdx)}
            y1={pad.top}
            y2={pad.top + plotH}
            className="svg-crosshair"
          />
        )}

        {data.map((d, i) => {
          const showLabel =
            data.length <= 7 || i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 6) === 0
          const hitW = data.length === 1 ? plotW : plotW / data.length
          return (
            <g key={i}>
              {showLabel && (
                <text x={xAt(i)} y={height - 8} textAnchor="middle" className="svg-axis-text">
                  {d.label}
                </text>
              )}
              <rect
                x={Math.max(pad.left, xAt(i) - hitW / 2)}
                y={pad.top}
                width={hitW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
              />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function StackedBarChart({
  data,
  series,
  emptyText = 'No activity recorded for the selected range.'
}) {
  const [hoverIdx, setHoverIdx] = useState(null)

  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div className="chart-empty">
        <p className="muted">{emptyText}</p>
      </div>
    )
  }

  const width = 560
  const height = 210
  const pad = { top: 18, right: 16, bottom: 30, left: 36 }
  const plotW = width - pad.left - pad.right
  const plotH = height - pad.top - pad.bottom

  const totals = data.map((d) => series.reduce((sum, s) => sum + (Number(d[s.key]) || 0), 0))
  const maxTotal = Math.max(1, ...totals)
  const niceMax = maxTotal <= 5 ? Math.ceil(maxTotal) : Math.ceil(maxTotal * 1.15)

  const slotW = plotW / data.length
  const barW = Math.min(34, Math.max(10, slotW * 0.56))
  const gridTicks = [0, 0.5, 1].map((f) => ({
    val: Math.round(niceMax * f),
    y: pad.top + plotH * (1 - f)
  }))

  const active = hoverIdx !== null ? data[hoverIdx] : null

  return (
    <div className="svg-chart-wrap">
      <div className="svg-chart-top">
        <div className="chart-legend">
          {series.map((s) => (
            <span className="legend-item" key={s.key}>
              <span className="legend-swatch" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
        <span className="chart-readout">
          {active
            ? `${active.label} · ${series.map((s) => `${s.label}: ${active[s.key] || 0}`).join(' · ')}`
            : `Total: ${totals.reduce((a, b) => a + b, 0)}`}
        </span>
      </div>

      <svg
        className="svg-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Stacked bar chart"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {gridTicks.map((t, i) => (
          <g key={i}>
            <line x1={pad.left} x2={width - pad.right} y1={t.y} y2={t.y} className="svg-grid-line" />
            <text x={pad.left - 8} y={t.y + 4} textAnchor="end" className="svg-axis-text">
              {t.val}
            </text>
          </g>
        ))}

        {data.map((d, i) => {
          const cx = pad.left + slotW * i + slotW / 2
          let yCursor = pad.top + plotH
          const showLabel =
            data.length <= 8 || i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 6) === 0

          return (
            <g key={i} onMouseEnter={() => setHoverIdx(i)} style={{ cursor: 'pointer' }}>
              {series.map((s) => {
                const v = Number(d[s.key]) || 0
                if (v <= 0) return null
                const h = (v / niceMax) * plotH
                yCursor -= h
                return (
                  <rect
                    key={s.key}
                    x={cx - barW / 2}
                    y={yCursor}
                    width={barW}
                    height={Math.max(2, h)}
                    rx="3"
                    fill={s.color}
                    opacity={hoverIdx === null || hoverIdx === i ? 0.9 : 0.45}
                  />
                )
              })}
              {showLabel && (
                <text x={cx} y={height - 8} textAnchor="middle" className="svg-axis-text">
                  {d.label}
                </text>
              )}
              <rect x={pad.left + slotW * i} y={pad.top} width={slotW} height={plotH} fill="transparent" />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function DonutChart({
  segments,
  centerLabel = 'Total',
  emptyText = 'No distribution data available yet.'
}) {
  const [hoverKey, setHoverKey] = useState(null)
  const list = (segments || []).filter((s) => s.value > 0)
  const total = list.reduce((sum, s) => sum + s.value, 0)

  if (total === 0) {
    return (
      <div className="chart-empty">
        <p className="muted">{emptyText}</p>
      </div>
    )
  }

  const size = 168
  const r = 60
  const stroke = 20
  const circ = 2 * Math.PI * r
  let offset = 0

  const active = list.find((s) => s.key === hoverKey)

  return (
    <div className="donut-layout">
      <div className="donut-ring-wrap">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${centerLabel}: ${total}`}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="donut-track" strokeWidth={stroke} />
          {list.map((seg) => {
            const frac = seg.value / total
            const dash = frac * circ
            const gap = Math.max(0, circ - dash)
            const curOffset = offset
            offset += dash
            const isHover = hoverKey === seg.key
            return (
              <circle
                key={seg.key}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth={isHover ? stroke + 3 : stroke}
                strokeDasharray={`${Math.max(0, dash - 2)} ${gap + 2}`}
                strokeDashoffset={-curOffset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                className="donut-seg"
                onMouseEnter={() => setHoverKey(seg.key)}
                onMouseLeave={() => setHoverKey(null)}
              />
            )
          })}
        </svg>
        <div className="donut-center">
          <span className="donut-center-val">{active ? active.value : total}</span>
          <span className="donut-center-lbl">{active ? active.label : centerLabel}</span>
        </div>
      </div>

      <ul className="donut-legend">
        {(segments || []).map((seg) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0
          return (
            <li
              key={seg.key}
              className={hoverKey === seg.key ? 'donut-legend-row active' : 'donut-legend-row'}
              onMouseEnter={() => seg.value > 0 && setHoverKey(seg.key)}
              onMouseLeave={() => setHoverKey(null)}
            >
              <span className="legend-swatch" style={{ background: seg.color }} />
              <span className="donut-legend-name">{seg.label}</span>
              <span className="donut-legend-val mono">{seg.value}</span>
              <span className="donut-legend-pct mono">{pct}%</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
