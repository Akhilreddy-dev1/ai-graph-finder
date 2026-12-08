/**
 * Parses plain-English 3D mechanics & physics questions into complete
 * solved 3D diagram models (Inclined Plane FBD, Beam Reactions, 3D Projectile,
 * 3D Force Vectors, and 3D Potential Surfaces).
 */

import { generate3DProjectile, generate3DVectors, generate3DSurface } from './dataParser'

function extractNumber(text, patterns, fallback) {
  for (const re of patterns) {
    const m = text.match(re)
    if (m && m[1] !== undefined) {
      const val = parseFloat(m[1])
      if (Number.isFinite(val)) return val
    }
  }
  return fallback
}

function parseVectorList(text) {
  const vectors = []

  // Pattern 1: Cartesian tuples like F1 = (40, 20, -10) or (10, -5, 20)
  const tupleRe = /(?:([A-Za-z]\w*)\s*=\s*)?\(\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)(?:\s*,\s*([+-]?\d+(?:\.\d+)?))?\s*\)/g
  let m
  while ((m = tupleRe.exec(text)) !== null) {
    vectors.push({
      name: m[1] || `F${vectors.length + 1}`,
      fx: parseFloat(m[2]),
      fy: parseFloat(m[3]),
      fz: m[4] !== undefined ? parseFloat(m[4]) : 0,
    })
  }
  if (vectors.length > 0) return vectors

  // Pattern 2: i, j, k notation like 40i + 20j - 10k
  const ijkBlocks = text.split(/(?:,|;|and|\n)/i)
  for (const chunk of ijkBlocks) {
    if (!/[ijk]\b/i.test(chunk)) continue
    const ix = chunk.match(/([+-]?\s*\d+(?:\.\d+)?)\s*i\b/i)
    const jy = chunk.match(/([+-]?\s*\d+(?:\.\d+)?)\s*j\b/i)
    const kz = chunk.match(/([+-]?\s*\d+(?:\.\d+)?)\s*k\b/i)
    if (ix || jy || kz) {
      const cleanNum = (s) => (s ? parseFloat(s.replace(/\s+/g, '')) : 0)
      const nameMatch = chunk.match(/([A-Za-z]\w*)\s*=/)
      vectors.push({
        name: nameMatch ? nameMatch[1] : `F${vectors.length + 1}`,
        fx: cleanNum(ix?.[1]),
        fy: cleanNum(jy?.[1]),
        fz: cleanNum(kz?.[1]),
      })
    }
  }
  if (vectors.length > 0) return vectors

  // Pattern 3: Magnitude and angle like "50 N at 30 degrees"
  const polarRe = /(\d+(?:\.\d+)?)\s*(?:n|newtons?)\s*(?:at|@)\s*([+-]?\d+(?:\.\d+)?)\s*(?:deg|degrees?|°)/gi
  while ((m = polarRe.exec(text)) !== null) {
    const mag = parseFloat(m[1])
    const deg = parseFloat(m[2])
    const rad = (deg * Math.PI) / 180
    vectors.push({
      name: `F${vectors.length + 1}`,
      fx: Number((mag * Math.cos(rad)).toFixed(2)),
      fy: Number((mag * Math.sin(rad)).toFixed(2)),
      fz: 0,
    })
  }
  return vectors
}

export function solveInclinedPlane({ mass = 10, angleDeg = 30, mu = 0.25, appliedForce = 60, gravity = 9.81 }) {
  const rad = (angleDeg * Math.PI) / 180
  const weight = mass * gravity
  const normal = weight * Math.cos(rad)
  const weightParallel = weight * Math.sin(rad)
  const maxFriction = mu * normal

  const driving = appliedForce - weightParallel
  let friction = 0
  let netForce = 0
  let state = 'Static equilibrium'

  if (Math.abs(driving) <= maxFriction) {
    friction = -driving
    netForce = 0
    state = 'Static equilibrium'
  } else {
    friction = driving > 0 ? -maxFriction : maxFriction
    netForce = driving + friction
    state = netForce > 0 ? 'Accelerating up incline' : 'Sliding down incline'
  }

  const accel = netForce / Math.max(0.001, mass)

  return {
    mode: 'inclined_plane',
    label: `Inclined Plane (${mass} kg, ${angleDeg}°, μ=${mu})`,
    chart_type: '3d',
    x: [0, Number((Math.cos(rad) * 10).toFixed(2))],
    y: [0, Number((Math.sin(rad) * 10).toFixed(2))],
    z: [0, 0],
    mechanics: {
      kind: 'inclined_plane',
      mass,
      angleDeg,
      mu,
      gravity,
      appliedForce: Number(appliedForce.toFixed(2)),
      weight: Number(weight.toFixed(2)),
      normal: Number(normal.toFixed(2)),
      weightParallel: Number(weightParallel.toFixed(2)),
      friction: Number(friction.toFixed(2)),
      netForce: Number(netForce.toFixed(2)),
      acceleration: Number(accel.toFixed(3)),
      state,
    },
  }
}

export function solveBeam({ length = 6, loads = [{ force: 100, pos: 2 }, { force: 60, pos: 4.5 }] }) {
  const L = Math.max(1, length)
  const cleanLoads = (loads.length ? loads : [{ force: 100, pos: L / 2 }]).map((l) => ({
    force: Math.abs(Number(l.force) || 0),
    pos: Math.max(0, Math.min(L, Number(l.pos) || 0)),
  }))

  const totalLoad = cleanLoads.reduce((s, l) => s + l.force, 0)
  const momentAboutA = cleanLoads.reduce((s, l) => s + l.force * l.pos, 0)
  const rb = momentAboutA / L
  const ra = totalLoad - rb

  return {
    mode: 'beam',
    label: `Simply Supported Beam (L=${L} m)`,
    chart_type: '3d',
    x: [0, ...cleanLoads.map((l) => l.pos), L],
    y: [Number(ra.toFixed(2)), ...cleanLoads.map((l) => -l.force), Number(rb.toFixed(2))],
    z: [0, ...cleanLoads.map(() => 0), 0],
    mechanics: {
      kind: 'beam',
      length: L,
      loads: cleanLoads,
      ra: Number(ra.toFixed(2)),
      rb: Number(rb.toFixed(2)),
      totalLoad: Number(totalLoad.toFixed(2)),
      maxMoment: Number((ra * (cleanLoads[0]?.pos || L / 2)).toFixed(2)),
    },
  }
}

export function solveRod({
  rodType = 'cantilever',
  length = 4,
  mass = 12,
  load = 80,
  angleDeg = 35,
  diameterMm = 40,
  torque = 120,
  gravity = 9.81,
}) {
  const L = Math.max(0.5, Number(length) || 4)
  const m = Math.max(0.1, Number(mass) || 10)
  const P = Math.max(0, Number(load) || 0)
  const g = Math.max(0.1, Number(gravity) || 9.81)
  const W = m * g
  const d = Math.max(5, Number(diameterMm) || 40) / 1000 // meters
  const area = (Math.PI * d * d) / 4
  const J = (Math.PI * Math.pow(d, 4)) / 32

  if (rodType === 'hinged_cable') {
    const theta = (Math.max(10, Math.min(80, Number(angleDeg) || 35)) * Math.PI) / 180
    // Wall hinge at bottom-left, rod angled up at theta from horizontal, horizontal cable at tip
    // Sum M_hinge = 0: T * L * sin(theta) = W * (L/2) * cos(theta) + P * L * cos(theta)
    const tension = (W * 0.5 + P) / Math.tan(theta)
    const hx = tension
    const hy = W + P
    const hMag = Math.hypot(hx, hy)

    return {
      mode: 'rod',
      label: `Hinged Rod with Cable (L=${L} m, θ=${angleDeg}°)`,
      chart_type: '3d',
      x: [0, Number((L * Math.cos(theta)).toFixed(2))],
      y: [0, Number((L * Math.sin(theta)).toFixed(2))],
      z: [0, 0],
      mechanics: {
        kind: 'rod',
        rodType: 'hinged_cable',
        length: L,
        mass: m,
        load: P,
        angleDeg: Number(angleDeg) || 35,
        weight: Number(W.toFixed(2)),
        tension: Number(tension.toFixed(2)),
        hx: Number(hx.toFixed(2)),
        hy: Number(hy.toFixed(2)),
        hingeReaction: Number(hMag.toFixed(2)),
      },
    }
  }

  if (rodType === 'suspended') {
    // Horizontal rod suspended by two cables at x=0 and x=L, extra load at 0.72*L
    const loadPos = Number((L * 0.72).toFixed(2))
    const t2 = (W * (L / 2) + P * loadPos) / L
    const t1 = W + P - t2
    return {
      mode: 'rod',
      label: `Suspended Rod (L=${L} m, m=${m} kg)`,
      chart_type: '3d',
      x: [0, loadPos, L],
      y: [Number(t1.toFixed(2)), -P, Number(t2.toFixed(2))],
      z: [0, 0, 0],
      mechanics: {
        kind: 'rod',
        rodType: 'suspended',
        length: L,
        mass: m,
        load: P,
        loadPos,
        weight: Number(W.toFixed(2)),
        t1: Number(t1.toFixed(2)),
        t2: Number(t2.toFixed(2)),
      },
    }
  }

  if (rodType === 'axial') {
    // Axial tension rod (steel E = 200 GPa)
    const E = 200e9
    const F = Math.max(10, P || 1000)
    const stressMPa = (F / area) / 1e6
    const deltaMm = ((F * L) / (area * E)) * 1000
    return {
      mode: 'rod',
      label: `Axial Tension Rod (L=${L} m, F=${F} N)`,
      chart_type: '3d',
      x: [0, L],
      y: [0, 0],
      z: [0, 0],
      mechanics: {
        kind: 'rod',
        rodType: 'axial',
        length: L,
        diameterMm: Number(diameterMm) || 40,
        load: F,
        stressMPa: Number(stressMPa.toFixed(3)),
        elongationMm: Number(deltaMm.toFixed(4)),
      },
    }
  }

  if (rodType === 'torsion') {
    // Torsion shaft (steel G = 79 GPa)
    const G = 79e9
    const T = Math.max(1, Number(torque) || 120)
    const r = d / 2
    const maxShearMPa = ((T * r) / J) / 1e6
    const twistDeg = (((T * L) / (J * G)) * 180) / Math.PI
    return {
      mode: 'rod',
      label: `Torsion Rod / Shaft (L=${L} m, T=${T} N·m)`,
      chart_type: '3d',
      x: [0, L],
      y: [0, 0],
      z: [0, 0],
      mechanics: {
        kind: 'rod',
        rodType: 'torsion',
        length: L,
        diameterMm: Number(diameterMm) || 40,
        torque: T,
        maxShearMPa: Number(maxShearMPa.toFixed(3)),
        twistDeg: Number(twistDeg.toFixed(3)),
      },
    }
  }

  // Default: Cantilever Rod (fixed at wall x=0, free at x=L)
  const reactionY = W + P
  const reactionMoment = W * (L / 2) + P * L
  return {
    mode: 'rod',
    label: `Cantilever Rod (L=${L} m, P=${P} N)`,
    chart_type: '3d',
    x: [0, L / 2, L],
    y: [Number(reactionY.toFixed(2)), -Number(W.toFixed(2)), -P],
    z: [0, 0, 0],
    mechanics: {
      kind: 'rod',
      rodType: 'cantilever',
      length: L,
      mass: m,
      load: P,
      weight: Number(W.toFixed(2)),
      reactionY: Number(reactionY.toFixed(2)),
      reactionMoment: Number(reactionMoment.toFixed(2)),
    },
  }
}

/**
 * Main entry: parse ANY plain-English mechanics question into a full 3D diagram object.
 */
export function parseMechanicsQuestion(questionText) {
  const raw = String(questionText || '').trim()
  if (!raw) {
    throw new Error('Enter a mechanics question to generate its 3D diagram.')
  }
  const q = raw.toLowerCase()

  // 1. 3D Surface / Potential equation
  const eqMatch = raw.match(/z\s*=\s*([^\n,;]+)/i)
  if (eqMatch && /(?:surface|field|potential|plot|map|z\s*=)/i.test(raw)) {
    const expr = eqMatch[1].trim()
    return generate3DSurface(expr, 6, 30)
  }

  // 2. Rod / Bar / Shaft / Strut / Cantilever / Torsion mechanics
  if (/\b(rod|bar|shaft|strut|boom|cantilever|torsion|torque|axial|hinged|pivoted|suspended)\b/.test(q)) {
    const length = extractNumber(
      q,
      [
        /(\d+(?:\.\d+)?)\s*(?:m|meter|metre)s?\s*(?:long\s+)?(?:uniform\s+)?(?:hinged\s+|cantilever\s+|suspended\s+|axial\s+|torsion\s+)?(?:rod|bar|shaft|strut|boom)/,
        /(?:length|l)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)\s*(?:m|meter|metre)?/,
      ],
      4
    )
    const mass = extractNumber(q, [/(\d+(?:\.\d+)?)\s*kg/, /mass\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/], 12)
    const load = extractNumber(q, [/(\d+(?:\.\d+)?)\s*(?:n|newtons?)\b/], 80)
    const angleDeg = extractNumber(q, [/(\d+(?:\.\d+)?)\s*(?:°|deg|degrees?)/], 35)
    const diameterMm = extractNumber(q, [/(\d+(?:\.\d+)?)\s*mm/], 40)
    const torque = extractNumber(q, [/(\d+(?:\.\d+)?)\s*(?:n·?m|nm|n-m)/], 120)

    let rodType = 'cantilever'
    if (/\b(torsion|torque|twist|twisting|shaft)\b/.test(q)) rodType = 'torsion'
    else if (/\b(axial|elongation|stretch|tensile|compression|stress)\b/.test(q)) rodType = 'axial'
    else if (/\b(hinged|hinge|pivoted|pivot|cable|boom|strut|angled|inclined)\b/.test(q)) rodType = 'hinged_cable'
    else if (/\b(suspended|hanging|two\s+cables|two\s+strings|strings)\b/.test(q)) rodType = 'suspended'

    return solveRod({ rodType, length, mass, load, angleDeg, diameterMm, torque })
  }

  // 3. Simply Supported Beam
  if (/\b(beam|bridge|plank|span|support|reaction)\b/.test(q)) {
    const length = extractNumber(
      q,
      [
        /(\d+(?:\.\d+)?)\s*(?:m|meter|metre)s?\s*(?:long\s+)?(?:beam|span|plank|bridge)/,
        /(?:length|span|l)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)\s*(?:m|meter|metre)?/,
      ],
      6
    )

    const loads = []
    const loadRe = /(\d+(?:\.\d+)?)\s*(?:n|kn|newtons?)\s*(?:downward\s*)?(?:load|force|weight)?\s*(?:at|@)\s*(\d+(?:\.\d+)?)\s*(?:m|meter|metre)?/gi
    let m
    while ((m = loadRe.exec(raw)) !== null) {
      loads.push({ force: parseFloat(m[1]), pos: parseFloat(m[2]) })
    }
    if (loads.length === 0) {
      const f = extractNumber(q, [/(\d+(?:\.\d+)?)\s*(?:n|kn|newtons?)/], 100)
      loads.push({ force: f, pos: Number((length / 2).toFixed(2)) })
    }
    return solveBeam({ length, loads })
  }

  // 3. Inclined Plane / Ramp / Block Free-Body Diagram
  if (/\b(incline|inclined|ramp|slope|wedge|block|box|crate|friction)\b/.test(q)) {
    const mass = extractNumber(
      q,
      [
        /(\d+(?:\.\d+)?)\s*kg/,
        /mass\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/,
      ],
      10
    )
    const angleDeg = extractNumber(
      q,
      [
        /(\d+(?:\.\d+)?)\s*(?:°|deg|degrees?)/,
        /angle\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/,
      ],
      30
    )
    const mu = extractNumber(
      q,
      [
        /(?:mu|μ|friction(?:\s+coefficient)?|coefficient(?:\s+of\s+friction)?)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/,
        /(\d+(?:\.\d+)?)\s*(?:friction\s+coefficient)/,
      ],
      0.25
    )
    const appliedForce = extractNumber(
      q,
      [
        /(\d+(?:\.\d+)?)\s*(?:n|newtons?)\s*(?:pulling|pushing|applied|up|force)?/,
        /force\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)/,
      ],
      0
    )
    return solveInclinedPlane({ mass, angleDeg, mu, appliedForce })
  }

  // 4. Projectile / Launch / Trajectory
  if (/\b(projectile|launch|launched|throw|thrown|ball|cannon|fired|shot|trajectory|cliff|bullet|arrow)\b/.test(q)) {
    const v0 = extractNumber(
      q,
      [
        /(\d+(?:\.\d+)?)\s*m\/s/,
        /(?:speed|velocity|v0|v_0)\s*(?:=|of|is|at)?\s*(\d+(?:\.\d+)?)/,
      ],
      30
    )
    const elevationDeg = extractNumber(
      q,
      [
        /(?:elevation|angle|at)\s*(?:=|of|is)?\s*(\d+(?:\.\d+)?)\s*(?:°|deg|degrees?)/,
        /(\d+(?:\.\d+)?)\s*(?:°|deg|degrees?)/,
      ],
      45
    )
    const azimuthDeg = extractNumber(
      q,
      [/azimuth\s*(?:=|of|is)?\s*([+-]?\d+(?:\.\d+)?)/],
      20
    )
    const height0 = extractNumber(
      q,
      [
        /(?:cliff|tower|height|building|platform|from)\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*(?:m|meter|metre)s?/,
        /(\d+(?:\.\d+)?)\s*(?:m|meter|metre)s?\s*(?:high|tall|cliff|tower|height|above)/,
      ],
      0
    )
    const windZ = extractNumber(
      q,
      [
        /(?:wind|crosswind)\s*(?:=|of|is|at)?\s*([+-]?\d+(?:\.\d+)?)/,
        /([+-]?\d+(?:\.\d+)?)\s*m\/s\^?2\s*(?:crosswind|wind)/,
      ],
      0
    )
    const gravity = extractNumber(q, [/g\s*=\s*(\d+(?:\.\d+)?)/], 9.81)
    return generate3DProjectile({ v0, elevationDeg, azimuthDeg, height0, windZ, gravity })
  }

  // 5. 3D Force Vectors & Equilibrium
  const parsedVectors = parseVectorList(raw)
  if (parsedVectors.length > 0) {
    return generate3DVectors(parsedVectors, '3D Force Vector Diagram')
  }

  // Fallback: if user mentions force/vector without explicit numbers, create a clean 3D vector diagram
  if (/\b(force|vector|resultant|equilibrium|tension)\b/.test(q)) {
    return generate3DVectors(
      [
        { name: 'F1', fx: 40, fy: 25, fz: 10 },
        { name: 'F2', fx: -15, fy: 30, fz: 35 },
        { name: 'F3', fx: 10, fy: -20, fz: -15 },
      ],
      '3D Force Vector Diagram'
    )
  }

  throw new Error(
    'Try a mechanics question mentioning an inclined plane, projectile, beam with loads, 3D force vectors like F1=(40,20,-10), or a surface z = f(x,y).'
  )
}
