/**
 * Safe expression evaluator, CSV/JSON/table data parser, and 3D mechanics generators.
 */

const ALLOWED_MATH = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  exp: Math.exp,
  log: Math.log,
  ln: Math.log,
  log10: Math.log10,
  pow: Math.pow,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  min: Math.min,
  max: Math.max,
  pi: Math.PI,
  PI: Math.PI,
  e: Math.E,
  E: Math.E,
}

export function compileMathExpr(rawExpr, argNames = ['x']) {
  const cleaned = String(rawExpr || '')
    .trim()
    .replace(/^[yz]\s*=\s*/i, '')
    .replace(/\^/g, '**')

  if (!cleaned) {
    throw new Error('Enter a mathematical expression.')
  }

  // Block anything outside safe math characters and identifiers
  if (/[^0-9a-zA-Z_+\-*/().,\s*]/.test(cleaned)) {
    throw new Error('Expression contains unsupported characters.')
  }

  const identifiers = cleaned.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || []
  const allowedSet = new Set([...argNames, ...Object.keys(ALLOWED_MATH)])
  for (const id of identifiers) {
    if (!allowedSet.has(id)) {
      throw new Error(`Unknown symbol "${id}". Allowed variables: ${argNames.join(', ')}`)
    }
  }

  const mathKeys = Object.keys(ALLOWED_MATH)
  const mathVals = mathKeys.map((k) => ALLOWED_MATH[k])
  const fn = new Function(...mathKeys, ...argNames, `"use strict"; return (${cleaned});`)

  return (...args) => {
    const val = fn(...mathVals, ...args)
    return typeof val === 'number' && Number.isFinite(val) ? val : NaN
  }
}

/**
 * Parse pasted CSV, TSV, space-separated values, or JSON into graph data.
 */
export function parseUserData(rawText, label = 'Custom dataset') {
  const text = String(rawText || '').trim()
  if (!text) {
    throw new Error('Paste CSV, JSON, or coordinate pairs first.')
  }

  // JSON format
  if (text.startsWith('{') || text.startsWith('[')) {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) throw new Error('JSON array is empty.')
      if (typeof parsed[0] === 'number') {
        const y = parsed.map(Number).filter(Number.isFinite)
        return {
          mode: 'series',
          x: y.map((_, i) => i + 1),
          y,
          z: null,
          label,
          chart_type: 'line',
        }
      }
      if (Array.isArray(parsed[0])) {
        const x = []
        const y = []
        const z = []
        let hasZ = true
        for (const row of parsed) {
          const xv = Number(row[0])
          const yv = Number(row[1])
          if (!Number.isFinite(xv) || !Number.isFinite(yv)) continue
          x.push(xv)
          y.push(yv)
          if (row.length >= 3 && Number.isFinite(Number(row[2]))) z.push(Number(row[2]))
          else hasZ = false
        }
        if (x.length < 2) throw new Error('Need at least 2 numeric rows.')
        return {
          mode: 'series',
          x,
          y,
          z: hasZ && z.length === x.length ? z : null,
          label,
          chart_type: hasZ && z.length === x.length ? '3d' : 'line',
        }
      }
      if (typeof parsed[0] === 'object') {
        const keys = Object.keys(parsed[0])
        const xKey = keys.find((k) => /^x$/i.test(k)) || keys[0]
        const yKey = keys.find((k) => /^y$/i.test(k)) || keys[1]
        const zKey = keys.find((k) => /^z$/i.test(k)) || keys[2]
        const x = []
        const y = []
        const z = []
        let hasZ = Boolean(zKey)
        for (const obj of parsed) {
          const xv = Number(obj[xKey])
          const yv = Number(obj[yKey])
          if (!Number.isFinite(xv) || !Number.isFinite(yv)) continue
          x.push(xv)
          y.push(yv)
          if (hasZ && Number.isFinite(Number(obj[zKey]))) z.push(Number(obj[zKey]))
          else hasZ = false
        }
        if (x.length < 2) throw new Error('Need at least 2 valid numeric records.')
        return {
          mode: 'series',
          x,
          y,
          z: hasZ && z.length === x.length ? z : null,
          label,
          chart_type: hasZ && z.length === x.length ? '3d' : 'line',
        }
      }
    } else if (parsed && Array.isArray(parsed.x) && Array.isArray(parsed.y)) {
      const hasZ = Array.isArray(parsed.z) && parsed.z.length === parsed.x.length
      return {
        mode: 'series',
        x: parsed.x.map(Number),
        y: parsed.y.map(Number),
        z: hasZ ? parsed.z.map(Number) : null,
        label: parsed.label || label,
        chart_type: parsed.chart_type || (hasZ ? '3d' : 'line'),
      }
    }
  }

  // Delimited text (CSV, TSV, whitespace)
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)

  const x = []
  const y = []
  const z = []
  let hasZ = true
  let singleColValues = []

  for (const line of lines) {
    const parts = line.split(/[,\t;\s]+/).filter(Boolean)
    const nums = parts.map(Number)
    if (nums.some((n) => !Number.isFinite(n))) {
      // Skip header row
      continue
    }
    if (nums.length === 1) {
      singleColValues.push(nums[0])
      continue
    }
    x.push(nums[0])
    y.push(nums[1])
    if (nums.length >= 3) z.push(nums[2])
    else hasZ = false
  }

  if (x.length === 0 && singleColValues.length >= 2) {
    return {
      mode: 'series',
      x: singleColValues.map((_, i) => i + 1),
      y: singleColValues,
      z: null,
      label,
      chart_type: 'line',
    }
  }

  if (x.length < 2) {
    throw new Error('Could not parse at least 2 numeric rows. Use "x, y" or "x, y, z" per line.')
  }

  const useZ = hasZ && z.length === x.length
  return {
    mode: 'series',
    x,
    y,
    z: useZ ? z : null,
    label,
    chart_type: useZ ? '3d' : 'line',
  }
}

/**
 * Generate a 2D curve from y = f(x).
 */
export function generate2DEquation(expr, xMin = -10, xMax = 10, steps = 40) {
  const fn = compileMathExpr(expr, ['x'])
  const count = Math.max(5, Math.min(200, Math.round(steps)))
  const x = []
  const y = []
  for (let i = 0; i < count; i++) {
    const xv = xMin + ((xMax - xMin) * i) / (count - 1)
    const yv = fn(xv)
    if (Number.isFinite(yv)) {
      x.push(Number(xv.toFixed(3)))
      y.push(Number(yv.toFixed(4)))
    }
  }
  if (x.length < 2) throw new Error('Expression did not produce finite values in this range.')
  return {
    mode: 'series',
    x,
    y,
    z: null,
    label: `y = ${expr}`,
    chart_type: 'line',
  }
}

/**
 * Generate a 3D surface map z = f(x, y) for mesh rendering + sampled summary points.
 */
export function generate3DSurface(expr, range = 5, resolution = 28) {
  const fn = compileMathExpr(expr, ['x', 'y'])
  const res = Math.max(8, Math.min(48, Math.round(resolution)))
  const grid = []
  const sampleX = []
  const sampleY = []
  const sampleZ = []

  let minZ = Infinity
  let maxZ = -Infinity

  for (let iy = 0; iy <= res; iy++) {
    const row = []
    const yv = -range + (2 * range * iy) / res
    for (let ix = 0; ix <= res; ix++) {
      const xv = -range + (2 * range * ix) / res
      let zv = fn(xv, yv)
      if (!Number.isFinite(zv)) zv = 0
      zv = Math.max(-50, Math.min(50, zv))
      if (zv < minZ) minZ = zv
      if (zv > maxZ) maxZ = zv
      row.push({ x: xv, y: yv, z: zv })

      // Keep diagonal slice as coordinate summary for 2D/Table/Math console
      if (ix === iy) {
        sampleX.push(Number(xv.toFixed(2)))
        sampleY.push(Number(zv.toFixed(3)))
        sampleZ.push(Number(yv.toFixed(2)))
      }
    }
    grid.push(row)
  }

  return {
    mode: 'surface',
    label: `z = ${expr}`,
    chart_type: '3d',
    x: sampleX,
    y: sampleY,
    z: sampleZ,
    surface: {
      expr,
      range,
      resolution: res,
      minZ,
      maxZ,
      grid,
    },
  }
}

/**
 * Generate a 3D Mechanics projectile trajectory with optional wind acceleration.
 */
export function generate3DProjectile({
  v0 = 28,
  elevationDeg = 48,
  azimuthDeg = 25,
  gravity = 9.81,
  height0 = 2,
  windZ = 0,
  steps = 36,
}) {
  const elev = (elevationDeg * Math.PI) / 180
  const azim = (azimuthDeg * Math.PI) / 180

  const vHoriz = v0 * Math.cos(elev)
  const vx = vHoriz * Math.cos(azim)
  const vy0 = v0 * Math.sin(elev)
  const vz0 = vHoriz * Math.sin(azim)

  const g = Math.max(0.1, gravity)
  const disc = vy0 * vy0 + 2 * g * Math.max(0, height0)
  const flightTime = (vy0 + Math.sqrt(disc)) / g
  const tPeak = Math.max(0, vy0 / g)
  const maxHeight = height0 + vy0 * tPeak - 0.5 * g * tPeak * tPeak

  const x = []
  const y = []
  const z = []
  const tList = []

  for (let i = 0; i <= steps; i++) {
    const t = (flightTime * i) / steps
    const px = vx * t
    const py = Math.max(0, height0 + vy0 * t - 0.5 * g * t * t)
    const pz = vz0 * t + 0.5 * windZ * t * t
    x.push(Number(px.toFixed(2)))
    y.push(Number(py.toFixed(2)))
    z.push(Number(pz.toFixed(2)))
    tList.push(Number(t.toFixed(2)))
  }

  const rangeDist = Math.hypot(x[x.length - 1], z[z.length - 1])

  return {
    mode: 'projectile',
    label: `3D Projectile (v₀=${v0} m/s, θ=${elevationDeg}°)`,
    chart_type: '3d',
    x,
    y,
    z,
    mechanics: {
      kind: 'projectile',
      flightTime: Number(flightTime.toFixed(2)),
      maxHeight: Number(maxHeight.toFixed(2)),
      range: Number(rangeDist.toFixed(2)),
      vx: Number(vx.toFixed(2)),
      vy0: Number(vy0.toFixed(2)),
      vz0: Number(vz0.toFixed(2)),
      tList,
    },
  }
}

/**
 * Generate a 3D Mechanics force/vector equilibrium diagram.
 */
export function generate3DVectors(vectors, label = '3D Force Vector Equilibrium') {
  const clean = (vectors || []).map((v, idx) => ({
    name: v.name || `F${idx + 1}`,
    fx: Number(v.fx) || 0,
    fy: Number(v.fy) || 0,
    fz: Number(v.fz) || 0,
  }))

  const rx = clean.reduce((s, v) => s + v.fx, 0)
  const ry = clean.reduce((s, v) => s + v.fy, 0)
  const rz = clean.reduce((s, v) => s + v.fz, 0)
  const rMag = Math.hypot(rx, ry, rz)

  const x = [0, ...clean.map((v) => v.fx), rx]
  const y = [0, ...clean.map((v) => v.fy), ry]
  const z = [0, ...clean.map((v) => v.fz), rz]

  return {
    mode: 'vectors',
    label,
    chart_type: '3d',
    x,
    y,
    z,
    mechanics: {
      kind: 'vectors',
      vectors: clean,
      resultant: {
        fx: Number(rx.toFixed(3)),
        fy: Number(ry.toFixed(3)),
        fz: Number(rz.toFixed(3)),
        magnitude: Number(rMag.toFixed(3)),
        alphaDeg: rMag > 0 ? Number(((Math.acos(rx / rMag) * 180) / Math.PI).toFixed(1)) : 0,
        betaDeg: rMag > 0 ? Number(((Math.acos(ry / rMag) * 180) / Math.PI).toFixed(1)) : 0,
        gammaDeg: rMag > 0 ? Number(((Math.acos(rz / rMag) * 180) / Math.PI).toFixed(1)) : 0,
      },
    },
  }
}
