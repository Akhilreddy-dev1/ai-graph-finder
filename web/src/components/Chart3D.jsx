import React, { useEffect, useRef } from 'react'
import * as THREE from 'three'
import SpriteText from 'three-spritetext'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { normalizeGraphToScene } from '../utils/math'

function disposeObject3D(root) {
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose()
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => {
          if (m.map) m.map.dispose()
          m.dispose()
        })
      } else {
        if (obj.material.map) obj.material.map.dispose()
        obj.material.dispose()
      }
    }
  })
}

function makeLabel(text, position, color = '#ffffff', size = 0.72) {
  const sprite = new SpriteText(text, size, color)
  sprite.fontFace = 'IBM Plex Mono, monospace'
  sprite.backgroundColor = 'rgba(0, 0, 0, 0.78)'
  sprite.borderColor = 'rgba(255, 255, 255, 0.16)'
  sprite.borderWidth = 0.5
  sprite.borderRadius = 4
  sprite.padding = [2, 5]
  sprite.position.copy(position)
  return sprite
}

function addAxes(group, size = 11, baseY = -8) {
  const origin = new THREE.Vector3(0, baseY, 0)
  const xArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), origin, size, 0xe5484d, 0.7, 0.35)
  const yArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), origin, size, 0x4cc38a, 0.7, 0.35)
  const zArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), origin, size, 0x38bdf8, 0.7, 0.35)
  group.add(xArrow, yArrow, zArrow)
}

export default function Chart3D({
  data,
  physicsOpts = { autoRotate: false, showStems: true, showCurve: true, showGrid: true },
  selectedIndex = null,
  onNodeClick,
  cameraCoords = null,
  onCameraChange,
}) {
  const mountRef = useRef(null)
  const clickHandlerRef = useRef(onNodeClick)
  clickHandlerRef.current = onNodeClick

  const onCameraChangeRef = useRef(onCameraChange)
  onCameraChangeRef.current = onCameraChange

  const autoRotateRef = useRef(Boolean(physicsOpts?.autoRotate))
  autoRotateRef.current = Boolean(physicsOpts?.autoRotate)

  const sceneRef = useRef(null)
  const cameraRef = useRef(null)
  const controlsRef = useRef(null)
  const plotGroupRef = useRef(null)
  const gridRef = useRef(null)
  const sphereMeshesRef = useRef([])
  const selectionRingRef = useRef(null)
  const targetCamPosRef = useRef(null)
  const targetCamLookAtRef = useRef(null)

  useEffect(() => {
    if (!cameraCoords) return
    if (cameraCoords.position) {
      targetCamPosRef.current = new THREE.Vector3(
        cameraCoords.position.x,
        cameraCoords.position.y,
        cameraCoords.position.z
      )
    }
    if (cameraCoords.target) {
      targetCamLookAtRef.current = new THREE.Vector3(
        cameraCoords.target.x,
        cameraCoords.target.y,
        cameraCoords.target.z
      )
    }
  }, [cameraCoords])

  // Initialize Three.js once
  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const width = mount.clientWidth || 640
    const height = mount.clientHeight || 480

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x090a0c)
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000)
    camera.position.set(22, 16, 26)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(width, height)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    mount.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.maxDistance = 140
    controls.minDistance = 5
    controls.target.set(0, 0, 0)
    controls.update()
    controlsRef.current = controls

    scene.add(new THREE.AmbientLight(0xffffff, 0.72))

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15)
    keyLight.position.set(24, 38, 20)
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0x38bdf8, 0.45)
    fillLight.position.set(-20, -10, -20)
    scene.add(fillLight)

    const gridHelper = new THREE.GridHelper(32, 16, 0x26282e, 0x16181d)
    gridHelper.position.y = -8
    scene.add(gridHelper)
    gridRef.current = gridHelper

    const plotGroup = new THREE.Group()
    scene.add(plotGroup)
    plotGroupRef.current = plotGroup

    const raycaster = new THREE.Raycaster()
    const mouse = new THREE.Vector2()
    let mouseDownPos = { x: 0, y: 0 }

    const onPointerDown = (e) => {
      mouseDownPos = { x: e.clientX, y: e.clientY }
    }

    const onPointerUp = (e) => {
      const dist = Math.hypot(e.clientX - mouseDownPos.x, e.clientY - mouseDownPos.y)
      if (dist < 5) {
        const rect = renderer.domElement.getBoundingClientRect()
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(mouse, camera)
        const intersects = raycaster.intersectObjects(sphereMeshesRef.current, false)
        if (intersects.length > 0 && clickHandlerRef.current) {
          clickHandlerRef.current(intersects[0].object.userData.index)
        }
      }
    }

    const dom = renderer.domElement
    dom.addEventListener('pointerdown', onPointerDown)
    dom.addEventListener('pointerup', onPointerUp)

    let lastReportTime = 0
    const onControlsChange = () => {
      const now = performance.now()
      if (onCameraChangeRef.current && now - lastReportTime > 90) {
        lastReportTime = now
        onCameraChangeRef.current({
          position: {
            x: Number(camera.position.x.toFixed(2)),
            y: Number(camera.position.y.toFixed(2)),
            z: Number(camera.position.z.toFixed(2)),
          },
          target: {
            x: Number(controls.target.x.toFixed(2)),
            y: Number(controls.target.y.toFixed(2)),
            z: Number(controls.target.z.toFixed(2)),
          },
        })
      }
    }
    controls.addEventListener('change', onControlsChange)

    const resize = () => {
      if (!mount) return
      const w = mount.clientWidth
      const h = mount.clientHeight
      if (w === 0 || h === 0) return
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(mount)

    let animId
    const animate = () => {
      animId = requestAnimationFrame(animate)

      if (targetCamPosRef.current) {
        camera.position.lerp(targetCamPosRef.current, 0.09)
        if (camera.position.distanceTo(targetCamPosRef.current) < 0.05) {
          camera.position.copy(targetCamPosRef.current)
          targetCamPosRef.current = null
        }
      }

      if (targetCamLookAtRef.current) {
        controls.target.lerp(targetCamLookAtRef.current, 0.09)
        if (controls.target.distanceTo(targetCamLookAtRef.current) < 0.05) {
          controls.target.copy(targetCamLookAtRef.current)
          targetCamLookAtRef.current = null
        }
      }

      if (autoRotateRef.current && !targetCamPosRef.current && plotGroupRef.current) {
        plotGroupRef.current.rotation.y += 0.0022
      }

      if (selectionRingRef.current) {
        selectionRingRef.current.lookAt(camera.position)
      }

      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(animId)
      resizeObserver.disconnect()
      dom.removeEventListener('pointerdown', onPointerDown)
      dom.removeEventListener('pointerup', onPointerUp)
      controls.removeEventListener('change', onControlsChange)
      controls.dispose()
      disposeObject3D(scene)
      if (mount.contains(dom)) mount.removeChild(dom)
      renderer.dispose()
    }
  }, [])

  useEffect(() => {
    if (gridRef.current) {
      gridRef.current.visible = physicsOpts?.showGrid !== false
    }
  }, [physicsOpts?.showGrid])

  // Rebuild 3D geometry for all modes
  useEffect(() => {
    const plotGroup = plotGroupRef.current
    if (!plotGroup) return

    while (plotGroup.children.length > 0) {
      const child = plotGroup.children[0]
      plotGroup.remove(child)
      disposeObject3D(child)
    }
    plotGroup.rotation.set(0, 0, 0)
    sphereMeshesRef.current = []
    selectionRingRef.current = null

    if (!data) return

    // ── MODE 0: 3D ROD MECHANICS (Cantilever, Hinged+Cable, Suspended, Axial, Torsion) ──
    if (data.mode === 'rod' && data.mechanics) {
      const m = data.mechanics
      const rodLen = 14
      const rodMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.55 })
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.85, metalness: 0.1 })

      const addWall = (xPos, height = 11) => {
        const wGeo = new THREE.BoxGeometry(1.4, height, 6)
        const wall = new THREE.Mesh(wGeo, wallMat)
        wall.position.set(xPos, 0, 0)
        plotGroup.add(wall)
        plotGroup.add(
          new THREE.LineSegments(
            new THREE.EdgesGeometry(wGeo),
            new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18 })
          )
        )
        const wallEdge = new THREE.Mesh(wGeo, wallMat)
        wallEdge.visible = false
        return wall
      }

      if (m.rodType === 'hinged_cable') {
        const theta = (Math.max(10, Math.min(80, m.angleDeg)) * Math.PI) / 180
        const wallX = -7
        const hingePos = new THREE.Vector3(wallX + 0.7, -3.5, 0)
        addWall(wallX, 13)

        // Hinge pin
        const pinGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.8, 20)
        pinGeo.rotateX(Math.PI / 2)
        const pin = new THREE.Mesh(pinGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }))
        pin.position.copy(hingePos)
        plotGroup.add(pin)

        // Angled cylindrical rod
        const tipPos = new THREE.Vector3(
          hingePos.x + rodLen * Math.cos(theta),
          hingePos.y + rodLen * Math.sin(theta),
          0
        )
        const midPos = hingePos.clone().add(tipPos).multiplyScalar(0.5)
        const rodGeo = new THREE.CylinderGeometry(0.36, 0.36, rodLen, 24)
        const rod = new THREE.Mesh(rodGeo, rodMat)
        rod.position.copy(midPos)
        rod.rotation.z = theta - Math.PI / 2
        plotGroup.add(rod)

        // Horizontal taut cable from wall to rod tip
        const wallAnchor = new THREE.Vector3(wallX + 0.7, tipPos.y, 0)
        const cableGeo = new THREE.BufferGeometry().setFromPoints([wallAnchor, tipPos])
        plotGroup.add(new THREE.Line(cableGeo, new THREE.LineBasicMaterial({ color: 0xffffff })))

        // Tension arrow along cable toward wall
        plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), tipPos, 4.2, 0xffffff, 0.75, 0.35))
        plotGroup.add(makeLabel(`T = ${m.tension} N`, tipPos.clone().add(new THREE.Vector3(-3.5, 1.1, 0)), '#ffffff', 0.62))

        // Weight mg at center of mass
        plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), midPos, 3.8, 0xe5484d, 0.7, 0.34))
        plotGroup.add(makeLabel(`mg = ${m.weight} N`, midPos.clone().add(new THREE.Vector3(0, -4.5, 0)), '#f29b9e', 0.6))

        // Tip load P
        if (m.load > 0) {
          plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), tipPos, 4.2, 0xd9a036, 0.7, 0.34))
          plotGroup.add(makeLabel(`P = ${m.load} N`, tipPos.clone().add(new THREE.Vector3(0.4, -4.9, 0)), '#f2b84b', 0.62))
        }

        // Hinge reaction arrow
        const hDir = new THREE.Vector3(m.hx, m.hy, 0).normalize()
        plotGroup.add(new THREE.ArrowHelper(hDir, hingePos, 3.6, 0x4cc38a, 0.7, 0.34))
        plotGroup.add(makeLabel(`H = ${m.hingeReaction} N`, hingePos.clone().add(new THREE.Vector3(1.8, -1.3, 0)), '#4cc38a', 0.6))
        return
      }

      if (m.rodType === 'suspended') {
        // Overhead ceiling bar
        const ceilGeo = new THREE.BoxGeometry(18, 0.8, 4)
        const ceil = new THREE.Mesh(ceilGeo, wallMat)
        ceil.position.set(0, 5.8, 0)
        plotGroup.add(ceil)

        // Horizontal cylindrical rod
        const rodY = -1.2
        const rodGeo = new THREE.CylinderGeometry(0.4, 0.4, rodLen, 24)
        rodGeo.rotateZ(Math.PI / 2)
        const rod = new THREE.Mesh(rodGeo, rodMat)
        rod.position.set(0, rodY, 0)
        plotGroup.add(rod)

        // Two vertical suspension cables
        const leftX = -rodLen / 2 + 0.5
        const rightX = rodLen / 2 - 0.5
        const cableMat = new THREE.LineBasicMaterial({ color: 0xffffff })
        plotGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(leftX, rodY, 0), new THREE.Vector3(leftX, 5.4, 0)]),
            cableMat
          ),
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(rightX, rodY, 0), new THREE.Vector3(rightX, 5.4, 0)]),
            cableMat
          )
        )

        // Tension arrows upward
        plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(leftX, rodY + 0.4, 0), 3.4, 0x4cc38a, 0.7, 0.34))
        plotGroup.add(makeLabel(`T1 = ${m.t1} N`, new THREE.Vector3(leftX, rodY + 4.3, 0), '#4cc38a', 0.62))

        plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(rightX, rodY + 0.4, 0), 3.4, 0x4cc38a, 0.7, 0.34))
        plotGroup.add(makeLabel(`T2 = ${m.t2} N`, new THREE.Vector3(rightX, rodY + 4.3, 0), '#4cc38a', 0.62))

        // Weight mg at center
        plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, rodY - 0.4, 0), 3.4, 0xe5484d, 0.7, 0.34))
        plotGroup.add(makeLabel(`mg = ${m.weight} N`, new THREE.Vector3(0, rodY - 4.4, 0), '#f29b9e', 0.6))

        // Hanging load P
        if (m.load > 0) {
          const loadX = ((m.loadPos / Math.max(0.1, m.length)) - 0.5) * rodLen
          plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(loadX, rodY - 0.4, 0), 3.8, 0xd9a036, 0.7, 0.34))
          plotGroup.add(makeLabel(`P = ${m.load} N`, new THREE.Vector3(loadX, rodY - 4.8, 0), '#f2b84b', 0.62))
        }
        return
      }

      if (m.rodType === 'axial') {
        const wallX = -7
        addWall(wallX, 10)
        const rodGeo = new THREE.CylinderGeometry(0.65, 0.65, rodLen, 28)
        rodGeo.rotateZ(Math.PI / 2)
        const rod = new THREE.Mesh(rodGeo, rodMat)
        rod.position.set(wallX + 0.7 + rodLen / 2, 0, 0)
        plotGroup.add(rod)

        const freeEnd = new THREE.Vector3(wallX + 0.7 + rodLen, 0, 0)
        plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), freeEnd, 4.5, 0xffffff, 0.85, 0.4))
        plotGroup.add(makeLabel(`F = ${m.load} N`, freeEnd.clone().add(new THREE.Vector3(2.8, 1.4, 0)), '#ffffff', 0.65))
        plotGroup.add(makeLabel(`σ = ${m.stressMPa} MPa`, new THREE.Vector3(0, 1.8, 0), '#38bdf8', 0.62))
        plotGroup.add(makeLabel(`ΔL = ${m.elongationMm} mm`, new THREE.Vector3(0, -1.8, 0), '#a1a1a6', 0.6))
        return
      }

      if (m.rodType === 'torsion') {
        const wallX = -7
        addWall(wallX, 10)
        const rodGeo = new THREE.CylinderGeometry(0.75, 0.75, rodLen, 28)
        rodGeo.rotateZ(Math.PI / 2)
        const rod = new THREE.Mesh(rodGeo, rodMat)
        rod.position.set(wallX + 0.7 + rodLen / 2, 0, 0)
        plotGroup.add(rod)

        // Helical twist reference line along the shaft surface
        const helixPts = []
        for (let i = 0; i <= 40; i++) {
          const frac = i / 40
          const ang = frac * Math.PI * 1.4
          helixPts.push(new THREE.Vector3(wallX + 0.7 + frac * rodLen, Math.sin(ang) * 0.82, Math.cos(ang) * 0.82))
        }
        plotGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(helixPts), new THREE.LineBasicMaterial({ color: 0xffffff })))

        // Torque ring at free end
        const freeX = wallX + 0.7 + rodLen
        const ringGeo = new THREE.TorusGeometry(1.9, 0.09, 10, 32, Math.PI * 1.55)
        ringGeo.rotateY(Math.PI / 2)
        const torqueRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }))
        torqueRing.position.set(freeX, 0, 0)
        plotGroup.add(torqueRing)

        plotGroup.add(makeLabel(`T = ${m.torque} N·m`, new THREE.Vector3(freeX, 2.9, 0), '#ffffff', 0.65))
        plotGroup.add(makeLabel(`τmax = ${m.maxShearMPa} MPa · φ = ${m.twistDeg}°`, new THREE.Vector3(0, 2.3, 0), '#38bdf8', 0.62))
        return
      }

      // Default: Cantilever Rod (fixed at wall, free end deflecting slightly under load)
      const wallX = -7
      addWall(wallX, 11)
      const curvePts = []
      for (let i = 0; i <= 24; i++) {
        const frac = i / 24
        const x = wallX + 0.7 + frac * rodLen
        const deflectY = -1.1 * Math.pow(frac, 2.2)
        curvePts.push(new THREE.Vector3(x, deflectY, 0))
      }
      const rodCurve = new THREE.CatmullRomCurve3(curvePts)
      const tubeGeo = new THREE.TubeGeometry(rodCurve, 40, 0.42, 16, false)
      plotGroup.add(new THREE.Mesh(tubeGeo, rodMat))

      const tipPt = curvePts[curvePts.length - 1]
      const midPt = curvePts[Math.floor(curvePts.length / 2)]

      if (m.load > 0) {
        const pStart = tipPt.clone().add(new THREE.Vector3(0, 4.4, 0))
        plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), pStart, 4.0, 0xe5484d, 0.75, 0.36))
        plotGroup.add(makeLabel(`P = ${m.load} N`, pStart.clone().add(new THREE.Vector3(0, 0.9, 0)), '#ffffff', 0.65))
      }

      plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), midPt, 3.2, 0xd9a036, 0.65, 0.32))
      plotGroup.add(makeLabel(`mg = ${m.weight} N`, midPt.clone().add(new THREE.Vector3(0, -3.9, 0)), '#f2b84b', 0.6))

      const rootPt = new THREE.Vector3(wallX + 0.9, 0, 0)
      plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), rootPt.clone().add(new THREE.Vector3(0, -3.8, 0)), 3.5, 0x4cc38a, 0.7, 0.34))
      plotGroup.add(makeLabel(`RA = ${m.reactionY} N · MA = ${m.reactionMoment} N·m`, rootPt.clone().add(new THREE.Vector3(2.8, 2.2, 0)), '#4cc38a', 0.62))
      return
    }

    // ── MODE A: 3D INCLINED PLANE FREE-BODY DIAGRAM ──
    if (data.mode === 'inclined_plane' && data.mechanics) {
      const m = data.mechanics
      const theta = (Math.max(5, Math.min(75, m.angleDeg)) * Math.PI) / 180
      const baseLen = 16
      const height = Math.tan(theta) * baseLen
      const clampedH = Math.min(13, height)
      const actualBase = clampedH / Math.tan(theta)
      const depth = 6
      const floorY = -6

      // Extrude triangular wedge
      const shape = new THREE.Shape()
      shape.moveTo(-actualBase / 2, 0)
      shape.lineTo(actualBase / 2, 0)
      shape.lineTo(actualBase / 2, clampedH)
      shape.closePath()

      const wedgeGeo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
      wedgeGeo.translate(0, floorY, -depth / 2)
      const wedgeMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.75, metalness: 0.15 })
      const wedge = new THREE.Mesh(wedgeGeo, wedgeMat)
      plotGroup.add(wedge)

      const wedgeEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(wedgeGeo),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 })
      )
      plotGroup.add(wedgeEdges)

      // Angle label at base corner
      plotGroup.add(
        makeLabel(`θ = ${m.angleDeg}°`, new THREE.Vector3(-actualBase / 2 + 2.2, floorY + 0.9, depth / 2 + 0.6), '#a1a1a6', 0.62)
      )

      // 3D Block sitting flush at midpoint of incline
      const midX = 0
      const midY = floorY + clampedH / 2
      const blockSize = 2.6
      const normalDir = new THREE.Vector3(-Math.sin(theta), Math.cos(theta), 0).normalize()
      const upSlopeDir = new THREE.Vector3(Math.cos(theta), Math.sin(theta), 0).normalize()
      const blockCenter = new THREE.Vector3(midX, midY, 0).addScaledVector(normalDir, blockSize / 2)

      const blockGeo = new THREE.BoxGeometry(blockSize, blockSize, blockSize)
      const blockMat = new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.4, metalness: 0.25 })
      const block = new THREE.Mesh(blockGeo, blockMat)
      block.position.copy(blockCenter)
      block.rotation.z = theta
      plotGroup.add(block)

      const blockEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(blockGeo),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 })
      )
      blockEdges.position.copy(blockCenter)
      blockEdges.rotation.z = theta
      plotGroup.add(blockEdges)

      plotGroup.add(
        makeLabel(`${m.mass} kg`, blockCenter.clone().add(new THREE.Vector3(0, 0, blockSize / 2 + 0.7)), '#ffffff', 0.65)
      )

      // Scale force vectors relative to max force
      const maxF = Math.max(m.weight, m.normal, Math.abs(m.friction), m.appliedForce, 1)
      const fScale = 6.5 / maxF

      const addForce = (dir, mag, colorHex, labelText, labelColor) => {
        if (Math.abs(mag) < 0.01) return
        const len = Math.max(1.8, Math.abs(mag) * fScale)
        const d = dir.clone().normalize()
        const arrow = new THREE.ArrowHelper(d, blockCenter, len, colorHex, 0.75, 0.36)
        plotGroup.add(arrow)
        const tipPos = blockCenter.clone().addScaledVector(d, len + 0.9)
        plotGroup.add(makeLabel(labelText, tipPos, labelColor, 0.62))
      }

      // Weight mg (down)
      addForce(new THREE.Vector3(0, -1, 0), m.weight, 0xe5484d, `mg = ${m.weight} N`, '#f29b9e')
      // Normal force N (perpendicular to incline)
      addForce(normalDir, m.normal, 0x38bdf8, `N = ${m.normal} N`, '#38bdf8')
      // Friction f (along slope)
      if (Math.abs(m.friction) > 0.01) {
        const fDir = m.friction >= 0 ? upSlopeDir : upSlopeDir.clone().negate()
        addForce(fDir, Math.abs(m.friction), 0xd9a036, `f = ${Math.abs(m.friction)} N`, '#f2b84b')
      }
      // Applied force F (up slope)
      if (m.appliedForce > 0.01) {
        addForce(upSlopeDir, m.appliedForce, 0xffffff, `F = ${m.appliedForce} N`, '#ffffff')
      }
      return
    }

    // ── MODE B: 3D SIMPLY SUPPORTED BEAM DIAGRAM ──
    if (data.mode === 'beam' && data.mechanics) {
      const m = data.mechanics
      const beamSpan = 18
      const beamY = 0

      // Beam body
      const beamGeo = new THREE.BoxGeometry(beamSpan, 1.1, 2.0)
      const beamMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.4, metalness: 0.35 })
      const beamMesh = new THREE.Mesh(beamGeo, beamMat)
      beamMesh.position.set(0, beamY, 0)
      plotGroup.add(beamMesh)

      const beamEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(beamGeo),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 })
      )
      plotGroup.add(beamEdges)

      // Pin support at left (A)
      const pinGeo = new THREE.ConeGeometry(1.0, 2.0, 4)
      const supMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 })
      const pinA = new THREE.Mesh(pinGeo, supMat)
      pinA.position.set(-beamSpan / 2 + 0.5, beamY - 1.55, 0)
      plotGroup.add(pinA)

      // Roller support at right (B)
      const rollerGeo = new THREE.CylinderGeometry(0.85, 0.85, 1.8, 20)
      rollerGeo.rotateX(Math.PI / 2)
      const rollerB = new THREE.Mesh(rollerGeo, supMat)
      rollerB.position.set(beamSpan / 2 - 0.5, beamY - 1.4, 0)
      plotGroup.add(rollerB)

      const maxF = Math.max(m.ra, m.rb, ...m.loads.map((l) => l.force), 1)
      const fScale = 6.0 / maxF

      // Reaction arrows upward
      const raLen = Math.max(2.0, m.ra * fScale)
      const raOrigin = new THREE.Vector3(-beamSpan / 2 + 0.5, beamY - 2.6 - raLen, 0)
      plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), raOrigin, raLen, 0x4cc38a, 0.75, 0.38))
      plotGroup.add(makeLabel(`RA = ${m.ra} N`, raOrigin.clone().add(new THREE.Vector3(0, -0.9, 0)), '#4cc38a', 0.65))

      const rbLen = Math.max(2.0, m.rb * fScale)
      const rbOrigin = new THREE.Vector3(beamSpan / 2 - 0.5, beamY - 2.6 - rbLen, 0)
      plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), rbOrigin, rbLen, 0x4cc38a, 0.75, 0.38))
      plotGroup.add(makeLabel(`RB = ${m.rb} N`, rbOrigin.clone().add(new THREE.Vector3(0, -0.9, 0)), '#4cc38a', 0.65))

      // Downward point loads
      m.loads.forEach((load, idx) => {
        const px = (load.pos / Math.max(0.01, m.length) - 0.5) * beamSpan
        const len = Math.max(2.0, load.force * fScale)
        const start = new THREE.Vector3(px, beamY + 0.6 + len, 0)
        plotGroup.add(new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), start, len, 0xe5484d, 0.75, 0.38))
        plotGroup.add(
          makeLabel(`P${idx + 1} = ${load.force} N @ ${load.pos}m`, start.clone().add(new THREE.Vector3(0, 0.9, 0)), '#ffffff', 0.62)
        )
      })
      return
    }

    // ── MODE C: 3D SURFACE MAP z = f(x, y) ──
    if (data.mode === 'surface' && data.surface?.grid?.length) {
      addAxes(plotGroup, 12, -8)

      const { grid, range, minZ, maxZ } = data.surface
      const rows = grid.length
      const cols = grid[0].length
      const zSpan = Math.max(0.0001, maxZ - minZ)

      const positions = []
      const colors = []
      const indices = []

      const lowColor = new THREE.Color(0x0c1929)
      const midColor = new THREE.Color(0x38bdf8)
      const highColor = new THREE.Color(0xffffff)
      const tmpColor = new THREE.Color()

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cell = grid[r][c]
          const sx = (cell.x / Math.max(range, 0.001)) * 10
          const sz = (cell.y / Math.max(range, 0.001)) * 10
          const normZ = (cell.z - minZ) / zSpan
          const sy = (normZ - 0.5) * 11
          positions.push(sx, sy, sz)

          if (normZ < 0.7) {
            tmpColor.copy(lowColor).lerp(midColor, normZ / 0.7)
          } else {
            tmpColor.copy(midColor).lerp(highColor, (normZ - 0.7) / 0.3)
          }
          colors.push(tmpColor.r, tmpColor.g, tmpColor.b)
        }
      }

      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const a = r * cols + c
          const b = a + 1
          const d = (r + 1) * cols + c
          const e = d + 1
          indices.push(a, d, b, b, d, e)
        }
      }

      const surfGeo = new THREE.BufferGeometry()
      surfGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
      surfGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      surfGeo.setIndex(indices)
      surfGeo.computeVertexNormals()

      const surfMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.4,
        metalness: 0.12,
        side: THREE.DoubleSide,
      })
      plotGroup.add(new THREE.Mesh(surfGeo, surfMat))

      if (physicsOpts?.showCurve !== false) {
        const wireMat = new THREE.MeshBasicMaterial({
          color: 0x000000,
          wireframe: true,
          transparent: true,
          opacity: 0.25,
        })
        plotGroup.add(new THREE.Mesh(surfGeo.clone(), wireMat))
      }
      return
    }

    // ── MODE D: 3D MECHANICS FORCE VECTORS ──
    if (data.mode === 'vectors' && data.mechanics?.vectors) {
      addAxes(plotGroup, 11, 0)

      const { vectors, resultant } = data.mechanics
      const allMags = [
        ...vectors.map((v) => Math.hypot(v.fx, v.fy, v.fz)),
        resultant?.magnitude || 0,
        1,
      ]
      const maxMag = Math.max(...allMags)
      const scaleFactor = 10 / maxMag

      const origin = new THREE.Vector3(0, 0, 0)
      plotGroup.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.35, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
        )
      )

      const tipGeo = new THREE.SphereGeometry(0.34, 16, 16)

      vectors.forEach((v, idx) => {
        const vec = new THREE.Vector3(v.fx * scaleFactor, v.fy * scaleFactor, v.fz * scaleFactor)
        const len = vec.length()
        if (len > 0.001) {
          const dir = vec.clone().normalize()
          const arrow = new THREE.ArrowHelper(dir, origin, len, 0x38bdf8, Math.min(1.1, len * 0.22), 0.4)
          plotGroup.add(arrow)

          const tip = new THREE.Mesh(tipGeo, new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 }))
          tip.position.copy(vec)
          tip.userData = { index: idx + 1 }
          plotGroup.add(tip)
          sphereMeshesRef.current.push(tip)

          plotGroup.add(
            makeLabel(`${v.name} (${v.fx},${v.fy},${v.fz})`, vec.clone().addScaledVector(dir, 0.9), '#38bdf8', 0.58)
          )
        }
      })

      if (resultant && resultant.magnitude > 0.001) {
        const rVec = new THREE.Vector3(
          resultant.fx * scaleFactor,
          resultant.fy * scaleFactor,
          resultant.fz * scaleFactor
        )
        const rLen = rVec.length()
        const rDir = rVec.clone().normalize()
        plotGroup.add(
          new THREE.ArrowHelper(rDir, origin, rLen, 0xffffff, Math.min(1.3, rLen * 0.24), 0.48)
        )

        const rTip = new THREE.Mesh(tipGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }))
        rTip.position.copy(rVec)
        rTip.userData = { index: vectors.length + 1 }
        plotGroup.add(rTip)
        sphereMeshesRef.current.push(rTip)

        plotGroup.add(
          makeLabel(`R = ${resultant.magnitude} N`, rVec.clone().addScaledVector(rDir, 1.0), '#ffffff', 0.66)
        )
      }
      return
    }

    // ── MODE E: 3D PROJECTILE / SERIES / NODE GRAPH ──
    addAxes(plotGroup, 11, -8)

    const { count, xVals, yVals, zVals, scenePoints, nodeGraph, graphNodes } = normalizeGraphToScene(data)
    if (count === 0) return

    const points3D = []
    const sphereGeo = new THREE.SphereGeometry(data.mode === 'projectile' ? 0.32 : 0.44, 18, 18)
    let peakIdx = 0
    for (let i = 1; i < yVals.length; i++) {
      if (yVals[i] > yVals[peakIdx]) peakIdx = i
    }

    for (let i = 0; i < count; i++) {
      const sp = scenePoints[i]
      const vec = new THREE.Vector3(sp.x, sp.y, sp.z)
      points3D.push(vec)

      const isPeakProjectile = data.mode === 'projectile' && i === peakIdx
      const sphereMat = new THREE.MeshStandardMaterial({
        color: isPeakProjectile ? 0xffffff : 0x38bdf8,
        roughness: 0.35,
        metalness: 0.15,
      })
      const sphere = new THREE.Mesh(sphereGeo, sphereMat)
      sphere.position.copy(vec)
      sphere.userData = { index: i, rawX: xVals[i], rawY: yVals[i], rawZ: zVals[i] }
      plotGroup.add(sphere)
      sphereMeshesRef.current.push(sphere)

      if (physicsOpts?.showStems !== false && (data.mode !== 'projectile' || i % 4 === 0 || i === peakIdx || i === count - 1)) {
        const stemGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(sp.x, sp.y, sp.z),
          new THREE.Vector3(sp.x, -8, sp.z),
        ])
        const stemMat = new THREE.LineBasicMaterial({
          color: 0x3f3f46,
          transparent: true,
          opacity: 0.5,
        })
        plotGroup.add(new THREE.Line(stemGeo, stemMat))
      }
    }

    if (data.mode === 'projectile' && points3D.length > 2) {
      const startPt = points3D[0]
      const peakPt = points3D[peakIdx]
      const endPt = points3D[points3D.length - 1]
      const launchDir = points3D[1].clone().sub(startPt).normalize()
      plotGroup.add(new THREE.ArrowHelper(launchDir, startPt, 4.2, 0xffffff, 0.75, 0.35))
      plotGroup.add(makeLabel('Launch v₀', startPt.clone().add(new THREE.Vector3(0, 1.4, 0)), '#ffffff', 0.6))
      plotGroup.add(
        makeLabel(`Peak H = ${data.mechanics?.maxHeight ?? yVals[peakIdx]} m`, peakPt.clone().add(new THREE.Vector3(0, 1.3, 0)), '#38bdf8', 0.62)
      )
      plotGroup.add(
        makeLabel(`Range = ${data.mechanics?.range ?? ''} m`, endPt.clone().add(new THREE.Vector3(0, 1.2, 0)), '#ffffff', 0.6)
      )
    }

    if (nodeGraph && Array.isArray(data?.links)) {
      const pointById = new Map(graphNodes.map((node, index) => [String(node.id), points3D[index]]))
      const linkMaterial = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 })
      data.links.forEach((link) => {
        const source = pointById.get(String(link.source))
        const target = pointById.get(String(link.target))
        if (!source || !target) return
        const geometry = new THREE.BufferGeometry().setFromPoints([source, target])
        plotGroup.add(new THREE.Line(geometry, linkMaterial))
      })
    }

    if (physicsOpts?.showCurve !== false && points3D.length > 1) {
      const curve = new THREE.CatmullRomCurve3(points3D)
      const tubeGeo = new THREE.TubeGeometry(curve, Math.max(48, count * 6), 0.11, 8, false)
      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.35,
        metalness: 0.1,
      })
      plotGroup.add(new THREE.Mesh(tubeGeo, tubeMat))
    }

    const ringGeo = new THREE.RingGeometry(0.75, 0.94, 28)
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.visible = false
    plotGroup.add(ring)
    selectionRingRef.current = ring
  }, [data, physicsOpts?.showStems, physicsOpts?.showCurve])

  useEffect(() => {
    const spheres = sphereMeshesRef.current
    const ring = selectionRingRef.current
    spheres.forEach((sphere) => {
      const idx = sphere.userData?.index
      const isSelected = selectedIndex === idx
      if (data?.mode !== 'vectors') {
        sphere.material.color.setHex(isSelected ? 0xffffff : 0x38bdf8)
      }
      sphere.scale.setScalar(isSelected ? 1.3 : 1)
    })

    if (ring) {
      const match = spheres.find((s) => s.userData?.index === selectedIndex)
      if (selectedIndex !== null && match) {
        ring.position.copy(match.position)
        ring.visible = true
      } else {
        ring.visible = false
      }
    }
  }, [selectedIndex, data])

  return (
    <div className="w-full h-full relative" style={{ cursor: 'grab' }}>
      <div ref={mountRef} className="w-full h-full absolute inset-0" />
      <div className="absolute bottom-4 left-4 pointer-events-none flex items-center gap-4 px-3 py-1.5 rounded-lg bg-black/85 border border-[var(--border)] mono text-[11px] text-[var(--text-muted)]">
        <span><span className="text-[#e5484d]">X</span> red</span>
        <span><span className="text-[#4cc38a]">Y</span> green</span>
        <span><span className="text-[#38bdf8]">Z</span> blue</span>
        <span className="hidden sm:inline">Drag to orbit · Scroll to zoom</span>
      </div>
    </div>
  )
}
