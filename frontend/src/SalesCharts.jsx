import './SalesCharts.css'

const palette = ['#4967e8', '#1a9a8a', '#e6a23c', '#8a6be8', '#e06470', '#3a8bc2', '#7b879a']

export function HorizontalBarChart({ data, formatValue = value => String(value), loading = false, error = '', emptyMessage = 'No data available yet.' }) {
  if (loading) return <p className="chart-message" role="status">Loading chart data…</p>
  if (error) return <p className="chart-message chart-error" role="alert">{error}</p>
  const rows = data.filter(item => Number.isFinite(Number(item.value)) && Number(item.value) >= 0)
  if (!rows.length) return <p className="chart-message">{emptyMessage}</p>

  const maxValue = Math.max(...rows.map(item => Number(item.value)), 1)
  const step = maxValue / 4
  const chartX = 156
  const chartWidth = 352
  const rowHeight = 38
  const height = rows.length * rowHeight + 24

  return (
    <div className="chart-scroll">
      <svg className="bar-chart" viewBox={`0 0 630 ${height}`} role="img" aria-label="Horizontal bar chart">
        {[0, 1, 2, 3, 4].map(index => {
          const x = chartX + chartWidth * index / 4
          return <g key={index}>
            <line x1={x} y1="4" x2={x} y2={height - 18} className="chart-gridline" />
            <text x={x} y={height - 3} textAnchor="middle" className="chart-axis-label">{formatValue(step * index, true)}</text>
          </g>
        })}
        {rows.map((item, index) => {
          const y = 8 + index * rowHeight
          const barWidth = chartWidth * Number(item.value) / maxValue
          const label = String(item.label)
          const visibleLabel = label.length > 20 ? `${label.slice(0, 19)}…` : label
          return <g key={`${label}-${index}`}>
            <title>{`${label}: ${formatValue(Number(item.value))}`}</title>
            <text x="0" y={y + 17} className="chart-category-label">{visibleLabel}</text>
            <rect x={chartX} y={y + 4} width={chartWidth} height="18" rx="7" className="chart-bar-track" />
            <rect x={chartX} y={y + 4} width={Math.max(barWidth, item.value > 0 ? 2 : 0)} height="18" rx="7" fill={palette[index % palette.length]} className="chart-bar" />
            <text x={chartX + chartWidth + 12} y={y + 17} className="chart-value-label">{formatValue(Number(item.value))}</text>
          </g>
        })}
      </svg>
    </div>
  )
}

export function DoughnutChart({ data, loading = false, error = '', emptyMessage = 'No data available yet.' }) {
  if (loading) return <p className="chart-message" role="status">Loading chart data…</p>
  if (error) return <p className="chart-message chart-error" role="alert">{error}</p>
  const slices = data.filter(item => Number(item.value) > 0)
  const total = slices.reduce((sum, item) => sum + Number(item.value), 0)
  if (!total) return <p className="chart-message">{emptyMessage}</p>

  const radius = 52
  const circumference = 2 * Math.PI * radius
  return (
    <div className="doughnut-layout">
      <svg className="doughnut-chart" viewBox="0 0 144 144" role="img" aria-label={`Doughnut chart showing ${total} quotes`}>
        <circle cx="72" cy="72" r={radius} className="doughnut-track" />
        {slices.map((item, index) => {
          const length = circumference * Number(item.value) / total
          const offset = slices.slice(0, index).reduce((sum, previous) => sum + circumference * Number(previous.value) / total, 0)
          const segment = <circle
            key={`${item.label}-${index}`}
            cx="72" cy="72" r={radius}
            stroke={palette[index % palette.length]}
            strokeDasharray={`${length} ${circumference - length}`}
            strokeDashoffset={-offset}
            className="doughnut-segment"
          >
            <title>{`${item.label}: ${item.value} (${Math.round(Number(item.value) / total * 100)}%)`}</title>
          </circle>
          return segment
        })}
        <text x="72" y="68" textAnchor="middle" className="doughnut-total">{total}</text>
        <text x="72" y="84" textAnchor="middle" className="doughnut-caption">quotes</text>
      </svg>
      <ul className="chart-legend">
        {data.map((item, index) => <li key={`${item.label}-${index}`}>
          <span className="chart-legend-swatch" style={{ backgroundColor: palette[index % palette.length] }} />
          <span className="chart-legend-label">{item.label}</span>
          <strong>{item.value}</strong>
        </li>)}
      </ul>
    </div>
  )
}

export function RevenueTrendChart({ data, loading = false, error = '' }) {
  if (loading) return <p className="chart-message" role="status">Loading chart data…</p>
  if (error) return <p className="chart-message chart-error" role="alert">{error}</p>
  if (data.length < 2) return <p className="chart-message">Dated orders in at least two different months are needed to show a revenue trend.</p>

  const width = 660
  const height = 250
  const left = 74
  const right = 18
  const top = 20
  const bottom = 52
  const plotWidth = width - left - right
  const plotHeight = height - top - bottom
  const maxValue = Math.max(...data.map(item => item.value), 1)
  const points = data.map((item, index) => ({
    ...item,
    x: left + plotWidth * index / (data.length - 1),
    y: top + plotHeight * (1 - item.value / maxValue),
  }))
  const linePoints = points.map(point => `${point.x},${point.y}`).join(' ')

  return (
    <div className="chart-scroll">
      <svg className="revenue-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Monthly revenue from dated orders">
        {[0, 1, 2, 3].map(index => {
          const y = top + plotHeight * index / 3
          const amount = maxValue * (1 - index / 3)
          return <g key={index}>
            <line x1={left} y1={y} x2={width - right} y2={y} className="chart-gridline" />
            <text x={left - 10} y={y + 4} textAnchor="end" className="chart-axis-label">{moneyCompact(amount)}</text>
          </g>
        })}
        <polyline points={linePoints} className="revenue-line" />
        {points.map(point => <g key={point.label}>
          <circle cx={point.x} cy={point.y} r="4.5" className="revenue-point">
            <title>{`${point.label}: ${moneyCompact(point.value)}`}</title>
          </circle>
          <text x={point.x} y={height - 22} textAnchor="middle" className="chart-axis-label">{point.label}</text>
        </g>)}
      </svg>
    </div>
  )
}

function moneyCompact(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', notation: 'compact', maximumFractionDigits: 1 }).format(value)
}
