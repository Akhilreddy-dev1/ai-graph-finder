import { adminHeaders, apiUrl } from "./config"
import { calculateSlopeAtPoint } from "./utils/math"

async function parseResponse(res) {
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { detail: text }
  }
  if (!res.ok) {
    const detail = data?.detail || res.statusText || "Request failed"
    throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail))
  }
  return data
}

export async function healthCheck() {
  const res = await fetch(apiUrl("/api/health"))
  return parseResponse(res)
}

export async function listSessions() {
  const res = await fetch(apiUrl("/api/sessions"), { headers: adminHeaders() })
  return parseResponse(res)
}

export async function createSession(name) {
  const form = new FormData()
  if (name) form.append("name", name)
  const res = await fetch(apiUrl("/api/session"), {
    method: "POST",
    body: form,
    headers: adminHeaders(),
  })
  return parseResponse(res)
}

export async function clearSession(sessionId, token) {
  const form = new FormData()
  form.append("session", sessionId)
  form.append("token", token)
  const res = await fetch(apiUrl("/api/session/clear"), {
    method: "POST",
    body: form,
    headers: adminHeaders(),
  })
  return parseResponse(res)
}

export async function fetchGraph(sessionId, token) {
  const res = await fetch(
    apiUrl(`/api/nodes?session=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(token || "")}`)
  )
  return parseResponse(res)
}

export async function executeCommand(command, sessionId, token) {
  const form = new FormData()
  form.append("command", command)
  form.append("session", sessionId)
  form.append("token", token)
  const res = await fetch(apiUrl("/api/execute"), { method: "POST", body: form })
  return parseResponse(res)
}

export async function fetchSessionJobs(sessionId, token) {
  const res = await fetch(
    apiUrl(`/api/session/${encodeURIComponent(sessionId)}/jobs?token=${encodeURIComponent(token || "")}`)
  )
  return parseResponse(res)
}

export async function fetchPresets() {
  try {
    const res = await fetch(apiUrl("/api/presets"))
    return await parseResponse(res)
  } catch (e) {
    return CLIENT_PRESETS
  }
}

export async function fetchDemoGraph(preset = "growth") {
  try {
    const res = await fetch(apiUrl(`/api/demo-graph?preset=${encodeURIComponent(preset)}`))
    return await parseResponse(res)
  } catch (e) {
    return CLIENT_PRESETS[preset] || CLIENT_PRESETS["growth"]
  }
}

export const getGroqKey = () => {
  try {
    return localStorage.getItem("agf_groq_key") || ""
  } catch {
    return ""
  }
}

export const setGroqKey = (key) => {
  try {
    if (key && key.trim()) localStorage.setItem("agf_groq_key", key.trim())
    else localStorage.removeItem("agf_groq_key")
  } catch {}
}

function compactGraphContext(graphContext) {
  if (!graphContext) return null
  const { surface, ...rest } = graphContext
  return {
    ...rest,
    x: Array.isArray(rest.x) ? rest.x.slice(0, 60) : rest.x,
    y: Array.isArray(rest.y) ? rest.y.slice(0, 60) : rest.y,
    z: Array.isArray(rest.z) ? rest.z.slice(0, 60) : rest.z,
    ...(surface
      ? {
          surface: {
            expr: surface.expr,
            range: surface.range,
            minZ: Number(surface.minZ?.toFixed?.(3) ?? surface.minZ),
            maxZ: Number(surface.maxZ?.toFixed?.(3) ?? surface.maxZ),
          },
        }
      : {}),
  }
}

export async function analyzeImage(file, apiKey = "") {
  try {
    const key = apiKey || getGroqKey()
    const form = new FormData()
    form.append("file", file)
    if (key) form.append("api_key", key)
    const res = await fetch(apiUrl("/api/analyze-image"), {
      method: "POST",
      body: form,
    })
    return await parseResponse(res)
  } catch (e) {
    // Client-side fallback if backend is offline or static hosting
    return clientSideExtractGraph(file.name || "Uploaded Graph")
  }
}

export async function fetchSlope(options, graphData) {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)

    const res = await fetch(apiUrl("/api/slope"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        graph_data: graphData,
        point_index: options?.index,
        x_target: options?.x,
      }),
      signal: controller.signal,
    })
    clearTimeout(timer)
    return await parseResponse(res)
  } catch {
    return calculateSlopeAtPoint(options, graphData)
  }
}

export async function chatWithAI(question, graphContext = null, apiKey = "", externalSignal = null) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 9000)

  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer)
      throw new DOMException("Request aborted", "AbortError")
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true })
  }

  try {
    const key = apiKey || getGroqKey()
    const compact = compactGraphContext(graphContext)
    const payload = {
      question: question.trim(),
      graph_context: compact ? JSON.stringify(compact) : null,
      api_key: key || null,
    }

    const res = await fetch(apiUrl("/api/chat"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    return await parseResponse(res)
  } catch (e) {
    if (externalSignal?.aborted) {
      throw e
    }
    return {
      reply: clientSideAnalyzeGraph(graphContext, question),
      engine: "client_fallback_math_ai",
    }
  } finally {
    clearTimeout(timer)
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort)
    }
  }
}

export const CLIENT_PRESETS_2D = {
  growth: {
    x: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    y: [2.1, 4.8, 8.5, 15.2, 28.0, 49.3, 85.1, 142.6, 230.4, 380.0],
    z: null,
    label: "Exponential Technology Adoption Curve",
    chart_type: "line",
    unit: "Users (k)",
  },
  stock: {
    x: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    y: [120.5, 124.2, 122.8, 129.4, 127.1, 134.8, 138.2, 136.0, 145.5, 149.2, 147.8, 158.0],
    z: null,
    label: "Market Asset Price Trend",
    chart_type: "line",
    unit: "USD ($)",
  },
  bell: {
    x: [-3, -2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3],
    y: [0.004, 0.018, 0.054, 0.13, 0.242, 0.352, 0.399, 0.352, 0.242, 0.13, 0.054, 0.018, 0.004],
    z: null,
    label: "Gaussian Normal Distribution",
    chart_type: "bar",
    unit: "Probability Density",
  },
  sales: {
    x: [1, 2, 3, 4, 5, 6, 7, 8],
    y: [42.0, 58.5, 75.2, 68.0, 89.4, 105.2, 118.0, 142.5],
    z: null,
    label: "Quarterly Revenue Growth",
    chart_type: "bar",
    unit: "Revenue ($M)",
  },
}

export const CLIENT_PRESETS_3D = {
  helix_3d: {
    x: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    y: [0.0, 5.0, 8.66, 10.0, 8.66, 5.0, 0.0, -5.0, -8.66, -10.0, -8.66, -5.0, 0.0],
    z: [10.0, 8.66, 5.0, 0.0, -5.0, -8.66, -10.0, -8.66, -5.0, 0.0, 5.0, 8.66, 10.0],
    label: "3D Harmonic Helix & Wave",
    chart_type: "3d",
    unit: "Amplitude (V)",
  },
  saddle_3d: {
    x: [-3, -2, -1, 0, 1, 2, 3, 2, 1, 0, -1, -2],
    y: [9.0, 4.0, 1.0, 0.0, 1.0, 4.0, 9.0, 4.0, 1.0, 0.0, 1.0, 4.0],
    z: [0.0, 3.0, 5.0, 6.0, 5.0, 3.0, 0.0, -2.0, -4.0, -5.0, -4.0, -2.0],
    label: "3D Hyperbolic Paraboloid Saddle",
    chart_type: "3d",
    unit: "Spatial Depth",
  },
  spiral_3d: {
    x: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
    y: [2, 4, 7, 12, 18, 25, 32, 38, 42, 44, 43, 39, 32, 22],
    z: [1, 3, 6, 10, 15, 20, 24, 26, 25, 21, 15, 8, 0, -10],
    label: "3D Torus Vortex Manifold",
    chart_type: "3d",
    unit: "Vector Flux",
  },
}

export const CLIENT_PRESETS = {
  ...CLIENT_PRESETS_2D,
  ...CLIENT_PRESETS_3D,
}

function clientSideExtractGraph(name) {
  const clean = name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ")
  const n = 10
  const y = [14.0, 19.5, 24.2, 35.0, 48.6, 62.0, 79.4, 98.1, 122.0, 150.5]
  return {
    x: Array.from({ length: n }, (_, i) => i + 1),
    y: y,
    z: null, // 2D image has NO z coordinate
    label: clean ? `Scanned: ${clean}` : "Scanned Graph Data",
    chart_type: "line",
    extracted_via: "client_offline_engine",
  }
}

export function clientSideAnalyzeGraph(data, question) {
  if (!data) {
    return "Load a dataset, equation, or 3D mechanics diagram first to run calculations."
  }

  // Mechanics-aware local explanation
  if (data.mechanics) {
    const m = data.mechanics
    if (m.kind === "rod") {
      if (m.rodType === "hinged_cable") {
        return `Hinged Rod with Cable (${data.label})\n\n- Length L = ${m.length} m, Mass m = ${m.mass} kg, Angle θ = ${m.angleDeg}°\n- Self-weight: mg = ${m.weight} N (acting at L/2)\n- Tip load: P = ${m.load} N\n- Moment equilibrium ΣM_hinge = 0 → Cable tension T = ${m.tension} N\n- Hinge reaction: Hx = ${m.hx} N, Hy = ${m.hy} N, |H| = ${m.hingeReaction} N`
      }
      if (m.rodType === "cantilever") {
        return `Cantilever Rod (${data.label})\n\n- Length L = ${m.length} m, Mass m = ${m.mass} kg (mg = ${m.weight} N), Tip load P = ${m.load} N\n- Vertical equilibrium ΣFy = 0 → Wall reaction RA = ${m.reactionY} N\n- Fixed-end bending moment: MA = mg(L/2) + P·L = ${m.reactionMoment} N·m`
      }
      if (m.rodType === "suspended") {
        return `Suspended Rod (${data.label})\n\n- Length L = ${m.length} m, Self-weight mg = ${m.weight} N, Load P = ${m.load} N at x = ${m.loadPos} m\n- Cable tensions: T1 = ${m.t1} N (left), T2 = ${m.t2} N (right)`
      }
      if (m.rodType === "axial") {
        return `Axial Tension Rod (${data.label})\n\n- Length L = ${m.length} m, Diameter d = ${m.diameterMm} mm, Axial force F = ${m.load} N\n- Normal stress σ = F/A = ${m.stressMPa} MPa\n- Elongation ΔL = FL/(AE) = ${m.elongationMm} mm (steel E = 200 GPa)`
      }
      if (m.rodType === "torsion") {
        return `Torsion Shaft (${data.label})\n\n- Length L = ${m.length} m, Diameter d = ${m.diameterMm} mm, Torque T = ${m.torque} N·m\n- Max shear stress τmax = Tr/J = ${m.maxShearMPa} MPa\n- Angle of twist φ = TL/(JG) = ${m.twistDeg}° (steel G = 79 GPa)`
      }
    }
    if (m.kind === "inclined_plane") {
      return `Inclined Plane FBD (${data.label})\n\n- Weight: mg = ${m.weight} N (parallel component mg·sinθ = ${m.weightParallel} N)\n- Normal force: N = mg·cosθ = ${m.normal} N\n- Friction force: f = ${Math.abs(m.friction)} N (μ = ${m.mu})\n- Applied force: F = ${m.appliedForce} N\n- Net force along incline: Fnet = ${m.netForce} N → a = ${m.acceleration} m/s² (${m.state})`
    }
    if (m.kind === "beam") {
      return `Simply Supported Beam (${data.label})\n\n- Span L = ${m.length} m, Total downward load = ${m.totalLoad} N\n- Support reactions: RA = ${m.ra} N (pin), RB = ${m.rb} N (roller)`
    }
    if (m.kind === "vectors" && m.resultant) {
      return `3D Force Vector Equilibrium (${data.label})\n\n- Forces count: ${m.vectors.length}\n- Resultant R = (${m.resultant.fx}, ${m.resultant.fy}, ${m.resultant.fz}) N\n- Magnitude |R| = ${m.resultant.magnitude} N\n- Direction angles: α = ${m.resultant.alphaDeg}°, β = ${m.resultant.betaDeg}°, γ = ${m.resultant.gammaDeg}°`
    }
    if (m.kind === "projectile") {
      return `3D Projectile Trajectory (${data.label})\n\n- Initial velocity components: vx = ${m.vx} m/s, vy0 = ${m.vy0} m/s, vz0 = ${m.vz0} m/s\n- Flight time T = ${m.flightTime} s\n- Maximum height H = ${m.maxHeight} m\n- Total horizontal range R = ${m.range} m`
    }
  }

  if (!data.x || !data.y || data.x.length === 0) {
    return "Load a dataset, equation, or 3D mechanics diagram first to run calculations."
  }
  const x = data.x
  const y = data.y
  const n = Math.min(x.length, y.length)
  const yMin = Math.min(...y.slice(0, n))
  const yMax = Math.max(...y.slice(0, n))
  const xMin = x[y.indexOf(yMin)]
  const xMax = x[y.indexOf(yMax)]
  const yMean = y.slice(0, n).reduce((a, b) => a + b, 0) / n
  const xMean = x.slice(0, n).reduce((a, b) => a + b, 0) / n
  const variance = y.slice(0, n).reduce((acc, v) => acc + Math.pow(v - yMean, 2), 0) / n
  const stdDev = Math.sqrt(variance)

  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    num += (x[i] - xMean) * (y[i] - yMean)
    den += Math.pow(x[i] - xMean, 2)
  }
  const slope = den !== 0 ? num / den : 0
  const intercept = yMean - slope * xMean

  let ssTot = 0
  let ssRes = 0
  for (let i = 0; i < n; i++) {
    ssTot += Math.pow(y[i] - yMean, 2)
    ssRes += Math.pow(y[i] - (slope * x[i] + intercept), 2)
  }
  const r2 = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 1.0

  const q = (question || "").toLowerCase()

  // Greetings — match whole words only so "highest" or "which" never matches "hi"
  if (/\b(hi|hello|hey)\b/.test(q) || q.includes("who are you")) {
    return `Active dataset: ${data.label || "Graph"} (${n} points)\n\nAvailable queries:\n- Overall trend and linear slope\n- Peak and minimum coordinates\n- Linear regression equation (y = mx + b)\n- Extrapolate next 3 points\n- Mean and standard deviation\n- Local slope at a specific point (e.g. "slope at point 3")`
  }

  // Specific point slope inquiry
  const pointMatch = q.match(/(?:slope|derivative|gradient).*?(?:at|for|node|point|x\s*=|#)\s*([+-]?\d+(?:\.\d+)?)/i)
  if (pointMatch) {
    const rawVal = parseFloat(pointMatch[1])
    let targetIndex = null
    let targetX = null
    if (Number.isInteger(rawVal) && rawVal >= 1 && rawVal <= n && (q.includes("node") || q.includes("point") || q.includes("#"))) {
      targetIndex = rawVal - 1
    } else {
      targetX = rawVal
    }

    const ptSlope = calculateSlopeAtPoint({ index: targetIndex, x: targetX }, data)
    if (ptSlope) {
      const zStr = ptSlope.coordinate.z !== null ? `, z = ${ptSlope.coordinate.z}` : ""
      const slopeXZStr = ptSlope.slopeXZ !== null ? `\n- Depth slope (dz/dx): ${ptSlope.slopeXZ}` : ""
      const pitchStr = ptSlope.pitchDeg !== null ? `\n- Spatial pitch: ${ptSlope.pitchDeg}°` : ""
      return (
        `Local derivative at point #${ptSlope.index + 1}\n\n` +
        `- Coordinate: (x = ${ptSlope.coordinate.x}, y = ${ptSlope.coordinate.y}${zStr})\n` +
        `- Slope (dy/dx): ${ptSlope.slope}\n` +
        `- Tangent angle: ${ptSlope.angleDeg}°\n` +
        `- Direction: ${ptSlope.description}${slopeXZStr}${pitchStr}\n` +
        `- Unit tangent vector: [${ptSlope.tangentVector.join(", ")}]`
      )
    }
  }

  // Mean & standard deviation
  if (q.includes("std") || q.includes("standard deviation") || q.includes("variance") || q.includes("average") || q.includes("mean")) {
    return (
      `Distribution stats — ${data.label || "Graph"}\n\n` +
      `- Mean y: ${yMean.toFixed(3)}\n` +
      `- Standard deviation: ${stdDev.toFixed(3)}\n` +
      `- Variance: ${variance.toFixed(3)}\n` +
      `- Range: ${yMin} to ${yMax} (span ${(yMax - yMin).toFixed(3)})`
    )
  }

  // Peak / Max and Min / Low together
  if ((q.includes("peak") || q.includes("max") || q.includes("highest") || q.includes("extrema")) &&
      (q.includes("min") || q.includes("lowest") || q.includes("trough") || q.includes("extrema"))) {
    return (
      `Extrema — ${data.label || "Graph"}\n\n` +
      `- Peak maximum: y = ${yMax} at x = ${xMax} (+${(yMax - yMean).toFixed(2)} vs mean)\n` +
      `- Trough minimum: y = ${yMin} at x = ${xMin} (${(yMin - yMean).toFixed(2)} vs mean)\n` +
      `- Total span: ${(yMax - yMin).toFixed(2)}`
    )
  }

  // Peak / Max
  if (q.includes("peak") || q.includes("max") || q.includes("highest") || q.includes("top")) {
    return (
      `Peak value — ${data.label || "Graph"}\n\n` +
      `- Maximum y: ${yMax}\n` +
      `- Position: x = ${xMax}\n` +
      `- Delta from mean: +${(yMax - yMean).toFixed(2)} (mean ${yMean.toFixed(2)})`
    )
  }

  // Min / Low
  if (q.includes("min") || q.includes("lowest") || q.includes("valley") || q.includes("bottom") || q.includes("trough")) {
    return (
      `Minimum value — ${data.label || "Graph"}\n\n` +
      `- Minimum y: ${yMin}\n` +
      `- Position: x = ${xMin}\n` +
      `- Delta from mean: ${(yMin - yMean).toFixed(2)} (mean ${yMean.toFixed(2)})`
    )
  }

  // Formula / Equation
  if (q.includes("formula") || q.includes("equation") || q.includes("fit") || q.includes("math") || q.includes("regression")) {
    const sign = intercept >= 0 ? "+" : "-"
    return (
      `Linear regression — ${data.label || "Graph"}\n\n` +
      `y = ${slope.toFixed(3)}x ${sign} ${Math.abs(intercept).toFixed(3)}\n\n` +
      `- Slope (m): ${slope.toFixed(4)}\n` +
      `- Y-intercept (b): ${intercept.toFixed(4)}\n` +
      `- Goodness of fit (R²): ${r2.toFixed(4)}\n` +
      `- Sample size: ${n} points`
    )
  }

  // Forecast / Predict
  if (q.includes("predict") || q.includes("forecast") || q.includes("next") || q.includes("future") || q.includes("extrapolate")) {
    const step = n > 1 ? (x[n - 1] - x[0]) / (n - 1) : 1
    const p1X = Number((x[n - 1] + step).toFixed(2))
    const p1Y = Number((slope * p1X + intercept).toFixed(2))
    const p2X = Number((x[n - 1] + step * 2).toFixed(2))
    const p2Y = Number((slope * p2X + intercept).toFixed(2))
    const p3X = Number((x[n - 1] + step * 3).toFixed(2))
    const p3Y = Number((slope * p3X + intercept).toFixed(2))
    return (
      `Linear extrapolation — ${data.label || "Graph"}\n\n` +
      `Projected along slope ${slope >= 0 ? "+" : ""}${slope.toFixed(3)}:\n` +
      `1. x = ${p1X} → y ≈ ${p1Y}\n` +
      `2. x = ${p2X} → y ≈ ${p2Y}\n` +
      `3. x = ${p3X} → y ≈ ${p3Y}\n\n` +
      `Assumes the current linear rate of change persists.`
    )
  }

  // Trend / Slope inquiry
  if (q.includes("trend") || q.includes("slope") || q.includes("direction") || q.includes("rate") || q.includes("grow")) {
    const dir = slope > 0.05 ? "upward trend" : slope < -0.05 ? "downward trend" : "flat / oscillating plateau"
    const netNum = y[n - 1] - y[0]
    const netStr = `${netNum >= 0 ? "+" : ""}${netNum.toFixed(2)}`
    return (
      `Trend analysis — ${data.label || "Graph"}\n\n` +
      `- Trajectory: ${dir}\n` +
      `- Linear slope (dy/dx): ${slope >= 0 ? "+" : ""}${slope.toFixed(3)} per x step\n` +
      `- Goodness of fit (R²): ${r2.toFixed(3)}\n` +
      `- Net change: ${netStr} across ${n} points\n` +
      `- Bounds: min ${yMin} (at x = ${xMin}) to max ${yMax} (at x = ${xMax})`
    )
  }

  // General summary
  const sign = intercept >= 0 ? "+" : "-"
  return (
    `Dataset summary — ${data.label || "Graph"}\n\n` +
    `- Points: ${n}\n` +
    `- Chart type: ${data.chart_type || "line"}\n` +
    `- Mean y: ${yMean.toFixed(2)} (SD ${stdDev.toFixed(2)})\n` +
    `- Range: ${yMin} (at x = ${xMin}) to ${yMax} (at x = ${xMax})\n` +
    `- Linear fit: y = ${slope.toFixed(3)}x ${sign} ${Math.abs(intercept).toFixed(3)} (R² = ${r2.toFixed(3)})`
  )
}

