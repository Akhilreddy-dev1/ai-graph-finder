import React from 'react'
import { ArrowRight } from 'lucide-react'
import { CLIENT_PRESETS_2D } from '../api'
import { generate3DSurface, generate2DEquation } from '../utils/dataParser'

export function MachineLearningSection({ onLoadGraph }) {
  const models = [
    {
      title: '3D Gradient Descent Loss Surface',
      desc: 'Inspect convex and non-convex optimization landscapes L(w1, w2) in 3D.',
      tag: '3D surface',
      action: () => onLoadGraph(generate3DSurface('(x^2 + 0.6 * y^2) / 4 + sin(x) * 1.2', 5, 30), 'studio_3d'),
    },
    {
      title: 'Gaussian Normal Distribution',
      desc: 'Standard probability density bell curve for feature scaling and Z-score checks.',
      tag: '2D bar',
      action: () => onLoadGraph({ ...CLIENT_PRESETS_2D.bell, mode: 'series' }, 'studio_2d'),
    },
    {
      title: 'Sigmoid Activation Function',
      desc: 'Plot σ(x) = 1 / (1 + e^-x) and inspect its instantaneous derivative dy/dx.',
      tag: '2D line',
      action: () => onLoadGraph(generate2DEquation('1 / (1 + exp(-x))', -6, 6, 45), 'studio_2d'),
    },
    {
      title: 'Training Loss Decay Curve',
      desc: 'Exponential epoch loss convergence across 12 training iterations.',
      tag: '2D line',
      action: () =>
        onLoadGraph(
          {
            mode: 'series',
            label: 'Training Loss vs Epoch',
            chart_type: 'line',
            x: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
            y: [2.42, 1.85, 1.38, 1.04, 0.81, 0.65, 0.54, 0.46, 0.41, 0.37, 0.35, 0.34],
            z: null,
          },
          'studio_2d'
        ),
    },
  ]

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-medium text-[var(--text-pri)]">Machine Learning</h2>
        <p className="text-sm text-[var(--text-sec)] mt-1">
          Dedicated workspace for loss surfaces, activation functions, and probability distributions.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {models.map((item) => (
          <div key={item.title} className="surface-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-[var(--text-pri)]">{item.title}</h3>
                <span className="mono text-[11px] text-[var(--text-muted)]">{item.tag}</span>
              </div>
              <p className="text-xs text-[var(--text-sec)] leading-relaxed">{item.desc}</p>
            </div>
            <button
              onClick={item.action}
              className="btn-secondary h-8 px-3 text-xs inline-flex items-center justify-center gap-1.5 self-start"
            >
              <span>Open in plotter</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[1.5]" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export function BusinessAnalyticsSection({ onLoadGraph }) {
  const templates = [
    {
      title: 'Quarterly Revenue Growth',
      desc: 'Compare quarterly revenue ($M) as a bar chart with regression trend analysis.',
      tag: '2D bar',
      action: () => onLoadGraph({ ...CLIENT_PRESETS_2D.sales, mode: 'series' }, 'studio_2d'),
    },
    {
      title: 'Market Asset Price Trend',
      desc: 'Track 12-period asset valuation with local slope and peak/trough detection.',
      tag: '2D line',
      action: () => onLoadGraph({ ...CLIENT_PRESETS_2D.stock, mode: 'series' }, 'studio_2d'),
    },
    {
      title: 'User Adoption Curve',
      desc: 'Exponential product adoption across 10 cohorts (users in thousands).',
      tag: '2D line',
      action: () => onLoadGraph({ ...CLIENT_PRESETS_2D.growth, mode: 'series' }, 'studio_2d'),
    },
  ]

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-medium text-[var(--text-pri)]">Business Analytics</h2>
        <p className="text-sm text-[var(--text-sec)] mt-1">
          Optional revenue, growth, and market trend templates. For your own business CSV, paste it directly in the main Data Plotter.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {templates.map((item) => (
          <div key={item.title} className="surface-card p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium text-[var(--text-pri)]">{item.title}</h3>
                <span className="mono text-[11px] text-[var(--text-muted)]">{item.tag}</span>
              </div>
              <p className="text-xs text-[var(--text-sec)] leading-relaxed">{item.desc}</p>
            </div>
            <button
              onClick={item.action}
              className="btn-secondary h-8 px-3 text-xs inline-flex items-center justify-center gap-1.5 self-start"
            >
              <span>Open in plotter</span>
              <ArrowRight className="w-3.5 h-3.5 stroke-[1.5]" />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
