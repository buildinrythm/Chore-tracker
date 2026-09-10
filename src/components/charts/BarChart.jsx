import { useState } from 'react'
import '../../styles/Charts.css'

const MAX_LABEL_CHARS = 8

function truncateLabel(label) {
  if (label.length <= MAX_LABEL_CHARS) return label
  return `${label.slice(0, MAX_LABEL_CHARS)}…`
}

function BarChart({ data, height = 220 }) {
  const [activeIndex, setActiveIndex] = useState(null)
  const max = Math.max(1, ...data.map((d) => d.value))
  const barWidth = 28
  const gap = 70
  const width = Math.max(280, data.length * gap + 20)
  const padding = { top: 24, bottom: 30 }
  const innerH = height - padding.top - padding.bottom

  const active = activeIndex !== null ? data[activeIndex] : null
  const tooltipWidth = 130
  const tooltipX = active ? Math.min(Math.max(20 + activeIndex * gap - 20, 4), width - tooltipWidth - 4) : 0

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="chart-svg" role="img" aria-label="Bar chart">
      {[0, 0.5, 1].map((t) => {
        const y = padding.top + innerH - t * innerH
        return <line key={t} x1={10} x2={width - 10} y1={y} y2={y} className="chart-gridline" />
      })}
      {data.map((d, i) => {
        const barHeight = (d.value / max) * innerH
        const x = 20 + i * gap
        const y = padding.top + innerH - barHeight
        return (
          <g
            key={d.label}
            onClick={() => setActiveIndex(activeIndex === i ? null : i)}
            style={{ cursor: 'pointer' }}
          >
            <rect x={x} y={y} width={barWidth} height={Math.max(barHeight, 1)} rx={4} fill={d.color} opacity={activeIndex === null || activeIndex === i ? 1 : 0.45} />
            <text x={x + barWidth / 2} y={y - 6} textAnchor="middle" className="chart-value-label">{d.value}</text>
            <text x={x + barWidth / 2} y={height - 8} textAnchor="middle" className="chart-axis-label">{truncateLabel(d.label)}</text>
          </g>
        )
      })}
      {active && (
        <g className="chart-tooltip" transform={`translate(${tooltipX}, ${padding.top - 12})`}>
          <rect width={tooltipWidth} height={44} rx={8} />
          <text x={12} y={18} className="chart-tooltip-title">{active.label}</text>
          <text x={12} y={34} className="chart-tooltip-value">completed: {active.value}</text>
        </g>
      )}
    </svg>
  )
}

export default BarChart
