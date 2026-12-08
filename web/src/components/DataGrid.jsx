import React, { useState, useEffect, useRef } from 'react'
import { Plus, Trash2, RotateCcw } from 'lucide-react'

export default function DataGrid({ data, onUpdateData, onResetData }) {
  const [newX, setNewX] = useState('')
  const [newY, setNewY] = useState('')
  const [newZ, setNewZ] = useState('')
  const [localRows, setLocalRows] = useState([])
  const [notice, setNotice] = useState('')
  const editingRef = useRef(false)

  const is3D = Boolean(
    data?.chart_type === '3d' && Array.isArray(data?.z) && data.z.length === data.x?.length
  )

  useEffect(() => {
    if (editingRef.current) {
      editingRef.current = false
      return
    }
    if (data?.x && data?.y) {
      setLocalRows(
        data.x.map((xVal, idx) => ({
          x: String(xVal),
          y: String(data.y[idx] ?? ''),
          z: is3D && data.z ? String(data.z[idx] ?? '') : '',
        }))
      )
    }
  }, [data, is3D])

  if (!data || !data.x || !data.y) return null

  const handleFieldChange = (idx, field, rawValue) => {
    setNotice('')
    const updatedRows = [...localRows]
    updatedRows[idx] = { ...updatedRows[idx], [field]: rawValue }
    setLocalRows(updatedRows)

    const num = parseFloat(rawValue)
    if (rawValue.trim() !== '' && !isNaN(num) && Number.isFinite(num)) {
      const nextX = [...data.x]
      const nextY = [...data.y]
      const nextZ = is3D && data.z ? [...data.z] : null

      if (field === 'x') nextX[idx] = num
      if (field === 'y') nextY[idx] = num
      if (field === 'z' && nextZ) nextZ[idx] = num

      editingRef.current = true
      onUpdateData({
        ...data,
        x: nextX,
        y: nextY,
        z: nextZ,
      })
    }
  }

  const handleDelete = (idx) => {
    if (data.x.length <= 2) {
      setNotice('A series requires at least 2 points')
      return
    }
    setNotice('')
    const nextX = data.x.filter((_, i) => i !== idx)
    const nextY = data.y.filter((_, i) => i !== idx)
    const nextZ = is3D && data.z ? data.z.filter((_, i) => i !== idx) : null

    onUpdateData({
      ...data,
      x: nextX,
      y: nextY,
      z: nextZ,
    })
  }

  const handleAddPoint = (e) => {
    e.preventDefault()
    const parsedX = parseFloat(newX)
    const parsedY = parseFloat(newY)
    const parsedZ = is3D ? parseFloat(newZ) : null

    if (isNaN(parsedX) || isNaN(parsedY) || (is3D && isNaN(parsedZ))) {
      setNotice('Enter valid numeric values for every axis')
      return
    }

    setNotice('')
    const nextX = [...data.x, parsedX]
    const nextY = [...data.y, parsedY]
    const nextZ = is3D && data.z ? [...data.z, parsedZ] : null

    onUpdateData({
      ...data,
      x: nextX,
      y: nextY,
      z: nextZ,
    })

    setNewX('')
    setNewY('')
    setNewZ('')
  }

  return (
    <div className="space-y-4 text-[var(--text-pri)]">
      <div className="flex items-center justify-between">
        <span className="mono text-xs text-[var(--text-muted)]">
          {is3D ? 'Axes: x, y, z' : 'Axes: x, y'}
        </span>

        {onResetData && (
          <button
            onClick={() => {
              setNotice('')
              onResetData()
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--text-sec)] hover:text-[var(--text-pri)] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Reset series</span>
          </button>
        )}
      </div>

      <div className="max-h-64 overflow-y-auto rounded-lg border border-[var(--border)]">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="text-xs font-medium text-[var(--text-muted)] bg-[var(--bg-deep)] sticky top-0 border-b border-[var(--border)]">
            <tr>
              <th className="py-2 px-3 font-medium">#</th>
              <th className="py-2 px-3 font-medium">x</th>
              <th className="py-2 px-3 font-medium">y</th>
              {is3D && <th className="py-2 px-3 font-medium">z</th>}
              <th className="py-2 px-3 font-medium text-right">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)] mono">
            {localRows.map((row, idx) => (
              <tr key={idx} className="hover:bg-[var(--surface-raised)]/50 transition-colors">
                <td className="py-1.5 px-3 text-[var(--text-muted)]">{idx + 1}</td>
                <td className="py-1.5 px-2">
                  <input
                    type="number"
                    step="any"
                    value={row.x}
                    onChange={(e) => handleFieldChange(idx, 'x', e.target.value)}
                    className="w-24 h-7 bg-[var(--bg-deep)] border border-[var(--border)] rounded-md px-2 text-xs text-[var(--text-pri)] focus:border-[var(--border-strong)] outline-none transition-colors"
                  />
                </td>
                <td className="py-1.5 px-2">
                  <input
                    type="number"
                    step="any"
                    value={row.y}
                    onChange={(e) => handleFieldChange(idx, 'y', e.target.value)}
                    className="w-24 h-7 bg-[var(--bg-deep)] border border-[var(--border)] rounded-md px-2 text-xs text-[var(--text-pri)] focus:border-[var(--border-strong)] outline-none transition-colors"
                  />
                </td>
                {is3D && (
                  <td className="py-1.5 px-2">
                    <input
                      type="number"
                      step="any"
                      value={row.z}
                      onChange={(e) => handleFieldChange(idx, 'z', e.target.value)}
                      className="w-24 h-7 bg-[var(--bg-deep)] border border-[var(--border)] rounded-md px-2 text-xs text-[var(--text-pri)] focus:border-[var(--border-strong)] outline-none transition-colors"
                    />
                  </td>
                )}
                <td className="py-1.5 px-3 text-right">
                  <button
                    onClick={() => handleDelete(idx)}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[var(--text-muted)] hover:text-[var(--danger)] hover:bg-[var(--surface-raised)] transition-colors"
                    title="Delete row"
                    aria-label={`Delete row ${idx + 1}`}
                  >
                    <Trash2 className="w-3.5 h-3.5 stroke-[1.5]" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {notice && <p className="text-xs text-[var(--warn)]">{notice}</p>}

      <form onSubmit={handleAddPoint} className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-2 items-center">
        <span className="text-xs text-[var(--text-muted)]">Add point</span>
        <input
          type="number"
          step="any"
          value={newX}
          onChange={(e) => setNewX(e.target.value)}
          placeholder="x"
          className="mono w-20 h-8 bg-[var(--bg-deep)] border border-[var(--border)] rounded-lg px-2 text-xs text-[var(--text-pri)] outline-none focus:border-[var(--border-strong)]"
        />
        <input
          type="number"
          step="any"
          value={newY}
          onChange={(e) => setNewY(e.target.value)}
          placeholder="y"
          className="mono w-20 h-8 bg-[var(--bg-deep)] border border-[var(--border)] rounded-lg px-2 text-xs text-[var(--text-pri)] outline-none focus:border-[var(--border-strong)]"
        />
        {is3D && (
          <input
            type="number"
            step="any"
            value={newZ}
            onChange={(e) => setNewZ(e.target.value)}
            placeholder="z"
            className="mono w-20 h-8 bg-[var(--bg-deep)] border border-[var(--border)] rounded-lg px-2 text-xs text-[var(--text-pri)] outline-none focus:border-[var(--border-strong)]"
          />
        )}
        <button type="submit" className="btn-primary h-8 px-3 text-xs inline-flex items-center gap-1.5 ml-auto">
          <Plus className="w-3.5 h-3.5 stroke-[1.5]" />
          <span>Append</span>
        </button>
      </form>
    </div>
  )
}
