import React, { useState, useEffect, useMemo } from 'react'
import { X, TrendingUp, TrendingDown, Minus, Camera, Compass, ChevronLeft, ChevronRight } from 'lucide-react'
import { calculateSlopeAtPoint } from '../utils/math'

export default function NodeDetailsPanel({
  node,
  graphData,
  onUpdateData,
  onSelectNode,
  onClose,
  onMoveCamera,
}) {
  const [editX, setEditX] = useState('')
  const [editY, setEditY] = useState('')
  const [editZ, setEditZ] = useState('')
  const [saved, setSaved] = useState(false)

  const hasValidNode =
    node !== null &&
    graphData &&
    Array.isArray(graphData.x) &&
    Array.isArray(graphData.y) &&
    node >= 0 &&
    node < graphData.x.length

  const is3D = Boolean(
    hasValidNode && graphData.chart_type === '3d' && Array.isArray(graphData.z) && graphData.z.length === graphData.x.length
  )

  useEffect(() => {
    if (hasValidNode) {
      setEditX(String(graphData.x[node] ?? ''))
      setEditY(String(graphData.y[node] ?? ''))
      setEditZ(is3D ? String(graphData.z[node] ?? '') : '')
    }
  }, [hasValidNode, node, graphData, is3D])

  const slopeData = useMemo(() => {
    if (!hasValidNode) return null
    return calculateSlopeAtPoint({ index: node }, graphData)
  }, [hasValidNode, node, graphData])

  if (!hasValidNode) return null

  const x = graphData.x[node]
  const y = graphData.y[node]
  const z = is3D ? graphData.z[node] : null
  const n = graphData.y.length
  const mean = graphData.y.reduce((a, b) => a + b, 0) / n
  const prevY = node > 0 ? graphData.y[node - 1] : null
  const deltaY = prevY !== null ? y - prevY : null
  const pctFromMean = mean !== 0 ? ((y - mean) / Math.abs(mean)) * 100 : 0

  const mValue = slopeData?.slope ?? (deltaY !== null ? deltaY : 0)
  const isRising = typeof mValue === 'number' && mValue > 0.05
  const isFalling = typeof mValue === 'number' && mValue < -0.05

  const TrendIcon = isRising ? TrendingUp : isFalling ? TrendingDown : Minus
  const trendColor = isRising ? 'var(--success)' : isFalling ? 'var(--danger)' : 'var(--text-muted)'
  const trendLabel = isRising ? 'Ascending' : isFalling ? 'Descending' : 'Flat'

  const handleApply = () => {
    const nx = parseFloat(editX)
    const ny = parseFloat(editY)
    const nz = parseFloat(editZ)
    if (isNaN(nx) || isNaN(ny)) return

    const newX = [...graphData.x]
    newX[node] = nx
    const newY = [...graphData.y]
    newY[node] = ny
    let newZ = graphData.z ? [...graphData.z] : null
    if (is3D && newZ && !isNaN(nz)) newZ[node] = nz

    onUpdateData({ ...graphData, x: newX, y: newY, z: newZ })
    setSaved(true)
    setTimeout(() => setSaved(false), 1500)
  }

  const handleFocusNode = () => {
    if (!onMoveCamera || !slopeData?.sceneCoordinate) return
    const { x: sx, y: sy, z: sz } = slopeData.sceneCoordinate
    onMoveCamera({
      position: { x: Number((sx + 10).toFixed(2)), y: Number((sy + 8).toFixed(2)), z: Number((sz + 14).toFixed(2)) },
      target: { x: sx, y: sy, z: sz },
    })
  }

  const handleAlignToSlope = () => {
    if (!onMoveCamera || !slopeData?.suggestedCamera) return
    onMoveCamera(slopeData.suggestedCamera)
  }

  const StatRow = ({ label, value, mono = true, color }) => (
    <div className="flex items-center justify-between py-1">
      <span className="text-xs text-[var(--text-muted)]">{label}</span>
      <span className={`text-xs font-medium ${mono ? 'mono' : ''}`} style={{ color: color || 'var(--text-pri)' }}>
        {value}
      </span>
    </div>
  )

  return (
    <aside className="panel-enter-right w-72 shrink-0 h-full surface-panel border-l border-[var(--border)] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
        <div>
          <div className="text-xs text-[var(--text-muted)]">Selected point</div>
          <div className="text-sm font-medium text-[var(--text-pri)] mono">
            Point {node + 1} <span className="text-[var(--text-muted)]">/ {n}</span>
          </div>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-pri)] hover:bg-[var(--surface-raised)] transition-colors"
          aria-label="Close inspector"
        >
          <X className="w-4 h-4 stroke-[1.5]" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Coordinates */}
        <section>
          <h3 className="text-xs font-medium text-[var(--text-muted)] mb-2">Coordinates</h3>
          <div className="surface-card px-3 py-2 space-y-0.5">
            <StatRow label="x" value={typeof x === 'number' ? x.toFixed(3) : x} />
            <StatRow label="y" value={typeof y === 'number' ? y.toFixed(3) : y} />
            {is3D && <StatRow label="z" value={typeof z === 'number' ? z.toFixed(3) : z} />}
          </div>
        </section>

        {/* Instantaneous slope */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-medium text-[var(--text-muted)]">Instantaneous slope</h3>
            <span className="mono text-xs text-[var(--accent)]">dy/dx</span>
          </div>
          <div className="surface-card px-3 py-2 space-y-0.5">
            <StatRow
              label="Derivative"
              value={slopeData?.slope ?? 'N/A'}
              color={isRising ? 'var(--success)' : isFalling ? 'var(--danger)' : 'var(--text-pri)'}
            />
            {slopeData?.angleDeg !== undefined && (
              <StatRow label="Tangent angle" value={`${slopeData.angleDeg}°`} color="var(--text-sec)" />
            )}
            {slopeData?.slopeXZ !== null && slopeData?.slopeXZ !== undefined && (
              <StatRow label="Depth slope (dz/dx)" value={slopeData.slopeXZ} color="var(--text-sec)" />
            )}
            {slopeData?.pitchDeg !== undefined && (
              <StatRow label="Spatial pitch" value={`${slopeData.pitchDeg}°`} color="var(--text-sec)" />
            )}
            <div className="flex items-center justify-between py-1">
              <span className="text-xs text-[var(--text-muted)]">Direction</span>
              <span className="flex items-center gap-1.5 text-xs font-medium" style={{ color: trendColor }}>
                <TrendIcon className="w-4 h-4 stroke-[1.5]" />
                {trendLabel}
              </span>
            </div>
          </div>
        </section>

        {/* 3D Camera alignment */}
        <section>
          <h3 className="text-xs font-medium text-[var(--text-muted)] mb-2">Camera alignment</h3>
          <div className="space-y-2">
            <button
              onClick={handleFocusNode}
              className="btn-secondary w-full h-9 px-3 flex items-center justify-center gap-2 text-xs"
            >
              <Camera className="w-4 h-4 stroke-[1.5] text-[var(--text-muted)]" />
              <span>Focus on point</span>
            </button>
            <button
              onClick={handleAlignToSlope}
              className="btn-secondary w-full h-9 px-3 flex items-center justify-center gap-2 text-xs"
            >
              <Compass className="w-4 h-4 stroke-[1.5] text-[var(--text-muted)]" />
              <span>Align to tangent</span>
            </button>
          </div>
        </section>

        {/* Dataset comparison */}
        <section>
          <h3 className="text-xs font-medium text-[var(--text-muted)] mb-2">Relative to series</h3>
          <div className="surface-card px-3 py-2 space-y-0.5">
            <StatRow label="Series mean" value={mean.toFixed(3)} color="var(--text-sec)" />
            {deltaY !== null && (
              <StatRow
                label="Delta from prev"
                value={(deltaY >= 0 ? '+' : '') + deltaY.toFixed(3)}
                color={deltaY > 0 ? 'var(--success)' : deltaY < 0 ? 'var(--danger)' : 'var(--text-muted)'}
              />
            )}
            <StatRow
              label="Offset vs mean"
              value={(pctFromMean >= 0 ? '+' : '') + pctFromMean.toFixed(1) + '%'}
              color={pctFromMean > 0 ? 'var(--success)' : pctFromMean < 0 ? 'var(--warn)' : 'var(--text-muted)'}
            />
          </div>
        </section>

        {/* Edit coordinates */}
        <section>
          <h3 className="text-xs font-medium text-[var(--text-muted)] mb-2">Edit coordinates</h3>
          <div className="space-y-2">
            {[
              { label: 'x', val: editX, set: setEditX },
              { label: 'y', val: editY, set: setEditY },
              ...(is3D ? [{ label: 'z', val: editZ, set: setEditZ }] : []),
            ].map((f) => (
              <label key={f.label} className="flex items-center gap-2">
                <span className="mono text-xs w-4 text-[var(--text-muted)]">{f.label}</span>
                <input
                  type="number"
                  step="any"
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleApply()}
                  className="mono flex-1 h-8 px-2.5 text-xs rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-pri)] outline-none focus:border-[var(--border-strong)] transition-colors"
                />
              </label>
            ))}
            <button onClick={handleApply} className="btn-primary w-full h-9 text-xs mt-1">
              {saved ? 'Saved' : 'Apply changes'}
            </button>
          </div>
        </section>
      </div>

      {/* Footer stepper */}
      <div className="border-t border-[var(--border)] px-4 py-2.5 flex items-center justify-between">
        <button
          disabled={node === 0}
          onClick={() => onSelectNode(node - 1)}
          className="h-8 px-2 rounded-lg inline-flex items-center gap-1 text-xs text-[var(--text-sec)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-pri)] disabled:opacity-30 transition-colors"
        >
          <ChevronLeft className="w-4 h-4 stroke-[1.5]" />
          <span>Prev</span>
        </button>
        <span className="mono text-xs text-[var(--text-muted)]">
          {node + 1} / {n}
        </span>
        <button
          disabled={node === n - 1}
          onClick={() => onSelectNode(node + 1)}
          className="h-8 px-2 rounded-lg inline-flex items-center gap-1 text-xs text-[var(--text-sec)] hover:bg-[var(--surface-raised)] hover:text-[var(--text-pri)] disabled:opacity-30 transition-colors"
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4 stroke-[1.5]" />
        </button>
      </div>
    </aside>
  )
}
