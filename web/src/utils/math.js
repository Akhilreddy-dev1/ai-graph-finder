/**
 * Math utilities for 3D scene coordinate normalization and local derivatives.
 */

export function normalizeGraphToScene(graphData) {
  const nodeGraph = Array.isArray(graphData?.nodes)
  const graphNodes = nodeGraph ? graphData.nodes : []

  const xVals = nodeGraph
    ? graphNodes.map((_, index) => Math.cos((index / Math.max(graphNodes.length, 1)) * Math.PI * 2) * 10)
    : (Array.isArray(graphData?.x) && graphData.x.length > 0 ? graphData.x : [])

  const yVals = nodeGraph
    ? graphNodes.map((_, index) => Math.sin((index / Math.max(graphNodes.length, 1)) * Math.PI * 2) * 8)
    : (Array.isArray(graphData?.y) && graphData.y.length > 0 ? graphData.y : [])

  const count = Math.min(xVals.length, yVals.length)
  if (count === 0) {
    return { count: 0, xVals: [], yVals: [], zVals: [], scenePoints: [], nodeGraph, graphNodes }
  }

  const trimmedX = xVals.slice(0, count)
  const trimmedY = yVals.slice(0, count)
  const zVals =
    Array.isArray(graphData?.z) && graphData.z.length >= count
      ? graphData.z.slice(0, count)
      : nodeGraph
        ? graphNodes.slice(0, count).map((_, index) => ((index % 3) - 1) * 3)
        : trimmedY.map((y, i) => y * Math.sin(i * 0.8))

  const minX = Math.min(...trimmedX)
  const maxX = Math.max(...trimmedX)
  const minY = Math.min(...trimmedY)
  const maxY = Math.max(...trimmedY)
  const minZ = Math.min(...zVals)
  const maxZ = Math.max(...zVals)

  const scale = (val, min, max, span) => {
    if (max === min) return 0
    return ((val - min) / (max - min) - 0.5) * span
  }

  const scenePoints = trimmedX.map((xv, i) => ({
    x: scale(xv, minX, maxX, 20),
    y: scale(trimmedY[i], minY, maxY, 14),
    z: scale(zVals[i], minZ, maxZ, 20),
  }))

  return {
    count,
    xVals: trimmedX,
    yVals: trimmedY,
    zVals,
    scenePoints,
    nodeGraph,
    graphNodes,
  }
}

export function calculateSlopeAtPoint(options, graphData) {
  if (!graphData || !Array.isArray(graphData.x) || !Array.isArray(graphData.y) || graphData.x.length < 2) {
    return null
  }

  const { x, y } = graphData
  const is3D = Boolean(graphData.z && Array.isArray(graphData.z) && graphData.z.length === x.length)
  const z = is3D ? graphData.z : null
  const n = Math.min(x.length, y.length)

  let idx = 0
  if (typeof options?.index === 'number' && options.index >= 0 && options.index < n) {
    idx = Math.round(options.index)
  } else if (typeof options?.x === 'number') {
    let minDistance = Infinity
    for (let i = 0; i < n; i++) {
      const dist = Math.abs(x[i] - options.x)
      if (dist < minDistance) {
        minDistance = dist
        idx = i
      }
    }
  }

  let dx = 0
  let dy = 0
  let dz = 0

  if (idx === 0) {
    dx = x[1] - x[0]
    dy = y[1] - y[0]
    dz = z ? z[1] - z[0] : 0
  } else if (idx === n - 1) {
    dx = x[n - 1] - x[n - 2]
    dy = y[n - 1] - y[n - 2]
    dz = z ? z[n - 1] - z[n - 2] : 0
  } else {
    dx = x[idx + 1] - x[idx - 1]
    dy = y[idx + 1] - y[idx - 1]
    dz = z ? z[idx + 1] - z[idx - 1] : 0
  }

  const slopeXY = dx !== 0 ? dy / dx : Infinity
  const slopeXZ = z && dx !== 0 ? dz / dx : null

  const angleRad = Math.atan(slopeXY)
  const angleDeg = (angleRad * 180) / Math.PI

  const spatialLength = Math.sqrt(dx * dx + dy * dy + dz * dz)
  const tangentVector =
    spatialLength > 0 ? [dx / spatialLength, dy / spatialLength, dz / spatialLength] : [1, 0, 0]

  const horizontalDist = Math.sqrt(dx * dx + dz * dz)
  const pitchDeg = (Math.atan2(dy, horizontalDist) * 180) / Math.PI

  const px = x[idx]
  const py = y[idx]
  const pz = z ? z[idx] : 0

  // Compute suggested camera in normalized 3D scene space so OrbitControls targets the rendered mesh.
  const { scenePoints } = normalizeGraphToScene(graphData)
  const sp = scenePoints[idx] || { x: 0, y: 0, z: 0 }
  const prevSp = scenePoints[Math.max(0, idx - 1)] || sp
  const nextSp = scenePoints[Math.min(scenePoints.length - 1, idx + 1)] || sp
  const sdx = nextSp.x - prevSp.x
  const sdy = nextSp.y - prevSp.y
  const sdz = nextSp.z - prevSp.z
  const sLen = Math.hypot(sdx, sdy, sdz) || 1
  const stx = sdx / sLen
  const stz = sdz / sLen

  const normalX = Math.hypot(stx, stz) > 0.05 ? -stz : 0.6
  const normalZ = Math.hypot(stx, stz) > 0.05 ? stx : 0.8
  const cameraDistance = 16

  const cameraPosition = {
    x: Number((sp.x + normalX * cameraDistance + stx * 3).toFixed(2)),
    y: Number((sp.y + 6).toFixed(2)),
    z: Number((sp.z + normalZ * cameraDistance + stz * 3).toFixed(2)),
  }

  const cameraTarget = {
    x: Number(sp.x.toFixed(2)),
    y: Number(sp.y.toFixed(2)),
    z: Number(sp.z.toFixed(2)),
  }

  let description = 'Flat'
  if (slopeXY > 0.05) description = 'Ascending'
  else if (slopeXY < -0.05) description = 'Descending'

  return {
    index: idx,
    coordinate: {
      x: px,
      y: py,
      z: z ? pz : null,
    },
    sceneCoordinate: cameraTarget,
    slope: Number.isFinite(slopeXY) ? Number(slopeXY.toFixed(4)) : 'Undefined',
    slopeXZ: slopeXZ !== null && Number.isFinite(slopeXZ) ? Number(slopeXZ.toFixed(4)) : null,
    angleDeg: Number(angleDeg.toFixed(2)),
    pitchDeg: Number(pitchDeg.toFixed(2)),
    tangentVector: tangentVector.map((v) => Number(v.toFixed(4))),
    description,
    suggestedCamera: {
      position: cameraPosition,
      target: cameraTarget,
    },
  }
}

export function calculateFunctionDerivative(fn, x, h = 1e-5) {
  try {
    return (fn(x + h) - fn(x - h)) / (2 * h)
  } catch {
    return 0
  }
}
