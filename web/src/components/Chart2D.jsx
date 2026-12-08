import React, { useMemo, useCallback } from 'react'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'
import { Line, Bar, Scatter } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

const formatTick = (v) => (typeof v === 'number' ? Number(v.toFixed(2)) : v)

export default function Chart2D({
  data,
  chartType = 'line',
  physicsOpts = { showCurve: true, showGrid: true },
  selectedIndex = null,
  onNodeClick,
}) {
  const hasData = Boolean(data && Array.isArray(data.x) && Array.isArray(data.y) && data.x.length > 0)
  const effectiveType = chartType || data?.chart_type || 'line'
  const showGrid = physicsOpts?.showGrid !== false
  const showCurve = physicsOpts?.showCurve !== false

  const onClick = useCallback(
    (_event, elements) => {
      if (elements.length > 0 && onNodeClick) {
        onNodeClick(elements[0].index)
      }
    },
    [onNodeClick]
  )

  const chartData = useMemo(() => {
    if (!hasData) return { labels: [], datasets: [] }

    const ACCENT = '#2dd4bf'
    const SELECTED = '#f2b84b'

    if (effectiveType === 'scatter') {
      return {
        datasets: [
          {
            label: data.label || 'Series',
            data: data.x.map((xv, i) => ({ x: xv, y: data.y[i] })),
            backgroundColor: data.y.map((_, i) => (i === selectedIndex ? SELECTED : ACCENT)),
            borderColor: data.y.map((_, i) => (i === selectedIndex ? '#ededed' : 'rgba(45, 212, 191, 0.4)')),
            borderWidth: data.y.map((_, i) => (i === selectedIndex ? 2 : 1)),
            pointRadius: data.y.map((_, i) => (i === selectedIndex ? 7 : 5)),
            pointHoverRadius: 7,
          },
        ],
      }
    }

    if (effectiveType === 'bar') {
      return {
        labels: data.x.map((v) => String(formatTick(v))),
        datasets: [
          {
            label: data.label || 'Series',
            data: data.y,
            backgroundColor: data.y.map((_, i) =>
              i === selectedIndex ? SELECTED : 'rgba(45, 212, 191, 0.72)'
            ),
            hoverBackgroundColor: '#5eead4',
            borderColor: 'transparent',
            borderRadius: 4,
            maxBarThickness: 44,
          },
        ],
      }
    }

    return {
      labels: data.x.map((v) => String(formatTick(v))),
      datasets: [
        {
          label: data.label || 'Series',
          data: data.y,
          borderColor: ACCENT,
          backgroundColor: (ctx) => {
            const h = ctx.chart.height || 300
            const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, h)
            g.addColorStop(0, 'rgba(45, 212, 191, 0.16)')
            g.addColorStop(1, 'rgba(45, 212, 191, 0.0)')
            return g
          },
          borderWidth: showCurve ? 2 : 0,
          showLine: showCurve,
          pointBackgroundColor: data.y.map((_, i) => (i === selectedIndex ? SELECTED : '#ededed')),
          pointBorderColor: data.y.map((_, i) => (i === selectedIndex ? '#ededed' : ACCENT)),
          pointBorderWidth: 1.5,
          pointRadius: data.y.map((_, i) => (i === selectedIndex ? 6 : 4)),
          pointHoverRadius: 6,
          tension: 0.25,
          fill: showCurve,
        },
      ],
    }
  }, [hasData, data, effectiveType, selectedIndex, showCurve])

  const options = useMemo(() => {
    const gridColor = showGrid ? 'rgba(237, 237, 237, 0.07)' : 'transparent'
    return {
      responsive: true,
      maintainAspectRatio: false,
      onClick,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          align: 'start',
          labels: {
            color: '#a1a1a6',
            font: { size: 12, family: "'IBM Plex Sans', sans-serif", weight: '400' },
            boxWidth: 10,
            usePointStyle: true,
            padding: 16,
          },
        },
        tooltip: {
          backgroundColor: '#19191b',
          titleColor: '#ededed',
          bodyColor: '#a1a1a6',
          borderColor: 'rgba(237, 237, 237, 0.14)',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 8,
          titleFont: { family: "'IBM Plex Mono', monospace", size: 12, weight: '500' },
          bodyFont: { family: "'IBM Plex Mono', monospace", size: 12 },
          callbacks: {
            title: (items) => {
              if (!items.length || !data?.x) return ''
              const idx = items[0].dataIndex
              return `Point #${idx + 1}   x = ${formatTick(data.x[idx])}`
            },
            label: (item) => {
              const val = typeof item.parsed.y === 'number' ? item.parsed.y.toFixed(4) : item.parsed.y
              return ` y = ${val}`
            },
          },
        },
      },
      scales: {
        x: {
          type: effectiveType === 'scatter' ? 'linear' : 'category',
          grid: { color: gridColor, lineWidth: 1 },
          border: { color: 'rgba(237, 237, 237, 0.1)' },
          ticks: {
            color: '#85858b',
            font: { size: 11, family: "'IBM Plex Mono', monospace" },
          },
        },
        y: {
          grid: { color: gridColor, lineWidth: 1 },
          border: { color: 'rgba(237, 237, 237, 0.1)' },
          ticks: {
            color: '#85858b',
            font: { size: 11, family: "'IBM Plex Mono', monospace" },
          },
        },
      },
      animation: { duration: 160 },
    }
  }, [data, effectiveType, onClick, showGrid])

  if (!hasData) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-[var(--text-muted)]">
        <p className="text-sm text-[var(--text-sec)]">No coordinate series loaded</p>
        <p className="text-xs mt-1">Select a dataset or digitize a chart image</p>
      </div>
    )
  }

  return (
    <div className="w-full h-full surface-card p-6" style={{ cursor: 'crosshair' }}>
      {effectiveType === 'bar' ? (
        <Bar data={chartData} options={options} />
      ) : effectiveType === 'scatter' ? (
        <Scatter data={chartData} options={options} />
      ) : (
        <Line data={chartData} options={options} />
      )}
    </div>
  )
}
