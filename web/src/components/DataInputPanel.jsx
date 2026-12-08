import React, { useState, useRef } from 'react'
import { Upload, Play, Trash2 } from 'lucide-react'
import { parseUserData, generate2DEquation, generate3DSurface } from '../utils/dataParser'

const DEFAULT_CSV = `x, y
0, 0
1, 1.8
2, 4.1
3, 8.9
4, 15.6
5, 24.8`

export default function DataInputPanel({ onPlotData }) {
  const [inputMode, setInputMode] = useState('data') // 'data' | 'eq2d' | 'eq3d'
  const [rawText, setRawText] = useState(DEFAULT_CSV)
  const [seriesName, setSeriesName] = useState('My dataset')
  const [preferred2DType, setPreferred2DType] = useState('line')

  // 2D equation state
  const [eq2d, setEq2d] = useState('sin(x) * x')
  const [xMin, setXMin] = useState('-10')
  const [xMax, setXMax] = useState('10')

  // 3D surface equation state
  const [eq3d, setEq3d] = useState('sin(sqrt(x^2 + y^2)) * 3')
  const [range3d, setRange3d] = useState('6')

  const [error, setError] = useState('')
  const fileRef = useRef(null)

  const handlePlotRaw = (e) => {
    e?.preventDefault()
    setError('')
    try {
      const parsed = parseUserData(rawText, seriesName.trim() || 'Custom dataset')
      if (!parsed.z) {
        parsed.chart_type = preferred2DType
      }
      onPlotData(parsed, parsed.z ? 'studio_3d' : 'studio_2d')
    } catch (err) {
      setError(err.message || 'Unable to parse data.')
    }
  }

  const handlePlot2DEq = (e) => {
    e?.preventDefault()
    setError('')
    try {
      const min = parseFloat(xMin)
      const max = parseFloat(xMax)
      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
        throw new Error('x max must be greater than x min.')
      }
      const data = generate2DEquation(eq2d, min, max, 50)
      data.chart_type = preferred2DType
      onPlotData(data, 'studio_2d')
    } catch (err) {
      setError(err.message || 'Invalid 2D equation.')
    }
  }

  const handlePlot3DSurface = (e) => {
    e?.preventDefault()
    setError('')
    try {
      const r = parseFloat(range3d)
      if (!Number.isFinite(r) || r <= 0) throw new Error('Range must be positive.')
      const data = generate3DSurface(eq3d, r, 30)
      onPlotData(data, 'studio_3d')
    } catch (err) {
      setError(err.message || 'Invalid 3D surface equation.')
    }
  }

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result || '')
      setRawText(text)
      const cleanName = file.name.replace(/\.[^/.]+$/, '')
      setSeriesName(cleanName)
      setError('')
      try {
        const parsed = parseUserData(text, cleanName)
        if (!parsed.z) parsed.chart_type = preferred2DType
        onPlotData(parsed, parsed.z ? 'studio_3d' : 'studio_2d')
      } catch (err) {
        setError(err.message || 'Could not parse uploaded file.')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div className="space-y-4">
      {/* Mode switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
        {[
          { id: 'data', label: 'CSV / Data' },
          { id: 'eq2d', label: 'y = f(x)' },
          { id: 'eq3d', label: 'z = f(x,y)' },
        ].map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setInputMode(m.id)
              setError('')
            }}
            className={`h-7 rounded-md text-xs font-medium transition-colors ${
              inputMode === m.id
                ? 'bg-[var(--surface-raised)] text-[var(--text-pri)]'
                : 'text-[var(--text-sec)] hover:text-[var(--text-pri)]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {inputMode === 'data' && (
        <form onSubmit={handlePlotRaw} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={seriesName}
              onChange={(e) => setSeriesName(e.target.value)}
              placeholder="Graph title"
              className="flex-1 h-8 px-2.5 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-pri)] outline-none focus:border-[var(--border-strong)]"
            />
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt,.json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="btn-secondary h-8 px-2.5 text-xs inline-flex items-center gap-1.5 shrink-0"
              title="Upload CSV or JSON file"
            >
              <Upload className="w-3.5 h-3.5 stroke-[1.5]" />
              <span>File</span>
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-[var(--text-muted)]">Paste x,y or x,y,z rows (CSV / JSON)</span>
              <button
                type="button"
                onClick={() => setRawText('')}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-pri)] inline-flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3 stroke-[1.5]" />
                <span>Clear</span>
              </button>
            </div>
            <textarea
              rows={7}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={"x, y\n1, 10\n2, 24\n3, 38\n\nOr 3D:\nx, y, z\n0, 0, 0\n1, 2, 3"}
              className="mono w-full p-2.5 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-pri)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--border-strong)] resize-y"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[var(--text-muted)]">2D style</span>
            <div className="flex gap-1">
              {['line', 'bar', 'scatter'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPreferred2DType(t)}
                  className={`h-7 px-2.5 rounded-md text-xs capitalize transition-colors ${
                    preferred2DType === t
                      ? 'bg-[var(--surface-raised)] text-[var(--text-pri)] border border-[var(--border-strong)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-pri)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="btn-primary w-full h-9 text-xs inline-flex items-center justify-center gap-2">
            <Play className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Plot graph</span>
          </button>
        </form>
      )}

      {inputMode === 'eq2d' && (
        <form onSubmit={handlePlot2DEq} className="space-y-3">
          <label className="block">
            <span className="text-xs text-[var(--text-muted)] block mb-1">Equation y = f(x)</span>
            <input
              type="text"
              value={eq2d}
              onChange={(e) => setEq2d(e.target.value)}
              placeholder="e.g. x^2 - 4*x + 2 or sin(x)*exp(-x/5)"
              className="mono w-full h-9 px-3 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-pri)] outline-none focus:border-[var(--border-strong)]"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mono text-[11px] text-[var(--text-muted)] block mb-1">x min</span>
              <input
                type="number"
                step="any"
                value={xMin}
                onChange={(e) => setXMin(e.target.value)}
                className="mono w-full h-8 px-2.5 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-pri)] outline-none"
              />
            </label>
            <label className="block">
              <span className="mono text-[11px] text-[var(--text-muted)] block mb-1">x max</span>
              <input
                type="number"
                step="any"
                value={xMax}
                onChange={(e) => setXMax(e.target.value)}
                className="mono w-full h-8 px-2.5 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-pri)] outline-none"
              />
            </label>
          </div>
          <button type="submit" className="btn-primary w-full h-9 text-xs inline-flex items-center justify-center gap-2">
            <Play className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Plot 2D curve</span>
          </button>
        </form>
      )}

      {inputMode === 'eq3d' && (
        <form onSubmit={handlePlot3DSurface} className="space-y-3">
          <label className="block">
            <span className="text-xs text-[var(--text-muted)] block mb-1">3D Surface z = f(x, y)</span>
            <input
              type="text"
              value={eq3d}
              onChange={(e) => setEq3d(e.target.value)}
              placeholder="e.g. sin(sqrt(x^2 + y^2)) or (x^2 - y^2)/4"
              className="mono w-full h-9 px-3 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-pri)] outline-none focus:border-[var(--border-strong)]"
            />
          </label>
          <label className="block">
            <span className="mono text-[11px] text-[var(--text-muted)] block mb-1">Axis range (±)</span>
            <input
              type="number"
              step="any"
              value={range3d}
              onChange={(e) => setRange3d(e.target.value)}
              className="mono w-full h-8 px-2.5 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-pri)] outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Ripple', expr: 'sin(sqrt(x^2 + y^2)) * 3' },
              { label: 'Saddle', expr: '(x^2 - y^2) / 5' },
              { label: 'Gaussian', expr: '5 * exp(-(x^2 + y^2) / 10)' },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  setEq3d(q.expr)
                  const data = generate3DSurface(q.expr, parseFloat(range3d) || 6, 30)
                  onPlotData(data, 'studio_3d')
                }}
                className="mono h-6 px-2 rounded text-[11px] bg-[var(--surface)] border border-[var(--border)] text-[var(--text-sec)] hover:text-[var(--text-pri)]"
              >
                {q.label}
              </button>
            ))}
          </div>
          <button type="submit" className="btn-primary w-full h-9 text-xs inline-flex items-center justify-center gap-2">
            <Play className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Render 3D surface</span>
          </button>
        </form>
      )}

      {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
    </div>
  )
}
