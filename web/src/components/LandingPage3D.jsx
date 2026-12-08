import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

function disposeTree(root) {
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose()
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose())
      else obj.material.dispose()
    }
  })
}

/*
  3-Color Hero 3D Scene:
  - Color 1: Pure Black (#000000) studio backdrop + sculpted matte obsidian blocks
  - Color 2: Crisp White (#ffffff) specular rim highlights, wireframe & frame edges
  - Color 3: Optical Blue (#38bdf8) live breathing 3D wave surface & vector arrows
*/
function BreathingGraphStage() {
  const mountRef = useRef(null)

  useEffect(() => {
    const el = mountRef.current
    if (!el) return

    const W = el.clientWidth || window.innerWidth
    const H = el.clientHeight || 520

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x000000)
    scene.fog = new THREE.Fog(0x000000, 18, 48)

    const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 120)
    camera.position.set(0, 5.2, 18.5)
    camera.lookAt(0, -0.6, 0)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(W, H)
    el.appendChild(renderer.domElement)

    // Studio three-point lighting for crisp monochrome + blue depth
    scene.add(new THREE.AmbientLight(0xffffff, 0.32))

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45)
    keyLight.position.set(8, 16, 12)
    scene.add(keyLight)

    const blueRim = new THREE.DirectionalLight(0x38bdf8, 1.35)
    blueRim.position.set(-10, 6, 8)
    scene.add(blueRim)

    const backLight = new THREE.DirectionalLight(0xffffff, 0.6)
    backLight.position.set(4, 8, -12)
    scene.add(backLight)

    const stage = new THREE.Group()
    stage.position.set(0, -1.1, 0)
    scene.add(stage)

    // ── Center tilted 3D glass-slate frame holding a live breathing 3D graph ──
    const frameGroup = new THREE.Group()
    frameGroup.rotation.z = -0.22
    frameGroup.rotation.x = 0.24
    frameGroup.rotation.y = -0.14
    stage.add(frameGroup)

    // Outer sleek dark slate body
    const bodyGeo = new THREE.BoxGeometry(8.6, 5.6, 0.42)
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0b0c0e,
      roughness: 0.35,
      metalness: 0.65,
    })
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat)
    frameGroup.add(bodyMesh)

    // Crisp white metallic rim outline
    const edgesGeo = new THREE.EdgesGeometry(bodyGeo)
    const edgesMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 })
    frameGroup.add(new THREE.LineSegments(edgesGeo, edgesMat))

    // Recessed inner dark screen plane
    const screenGeo = new THREE.PlaneGeometry(8.0, 5.0)
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x03060a,
      roughness: 0.25,
      metalness: 0.2,
    })
    const screenMesh = new THREE.Mesh(screenGeo, screenMat)
    screenMesh.position.z = 0.22
    frameGroup.add(screenMesh)

    // Live breathing 3D wave surface rising right out of the tilted slate
    const SEG_X = 34
    const SEG_Y = 22
    const waveGeo = new THREE.PlaneGeometry(7.2, 4.2, SEG_X, SEG_Y)
    const posAttr = waveGeo.attributes.position
    const vertCount = posAttr.count
    const colorArr = new Float32Array(vertCount * 3)
    waveGeo.setAttribute('color', new THREE.BufferAttribute(colorArr, 3))

    const darkBlue = new THREE.Color(0x0a1929)
    const midBlue = new THREE.Color(0x38bdf8)
    const pureWhite = new THREE.Color(0xffffff)
    const tmpCol = new THREE.Color()

    const waveMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.32,
      metalness: 0.15,
      side: THREE.DoubleSide,
    })
    const waveMesh = new THREE.Mesh(waveGeo, waveMat)
    waveMesh.position.z = 0.55
    frameGroup.add(waveMesh)

    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.14,
    })
    const wireMesh = new THREE.Mesh(waveGeo, wireMat)
    wireMesh.position.z = 0.56
    frameGroup.add(wireMesh)

    // Floating 3D mechanics vector arrow rising from the surface
    const vectorArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0.35, 0.45, 0.82).normalize(),
      new THREE.Vector3(0, 0, 0.9),
      2.3,
      0xffffff,
      0.42,
      0.22
    )
    frameGroup.add(vectorArrow)

    // ── Sculpted matte dark obsidian monoliths flanking the centerpiece (like reference) ──
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x101216,
      roughness: 0.92,
      metalness: 0.08,
      flatShading: true,
    })

    const leftRockGeo = new THREE.DodecahedronGeometry(3.2, 1)
    const lPos = leftRockGeo.attributes.position
    for (let i = 0; i < lPos.count; i++) {
      const vx = lPos.getX(i)
      const vy = lPos.getY(i)
      const vz = lPos.getZ(i)
      const n = 1 + 0.14 * Math.sin(vx * 2.1 + vy * 1.7) * Math.cos(vz * 1.9)
      lPos.setXYZ(i, vx * n * 1.15, vy * n * 0.85, vz * n)
    }
    leftRockGeo.computeVertexNormals()
    const leftRock = new THREE.Mesh(leftRockGeo, rockMat)
    leftRock.position.set(-6.4, -3.2, 1.4)
    leftRock.rotation.set(0.4, 0.8, 0.2)
    stage.add(leftRock)

    const rightRockGeo = new THREE.DodecahedronGeometry(2.8, 1)
    const rPos = rightRockGeo.attributes.position
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i)
      const vy = rPos.getY(i)
      const vz = rPos.getZ(i)
      const n = 1 + 0.16 * Math.cos(vx * 1.9 - vz * 2.3)
      rPos.setXYZ(i, vx * n, vy * n * 1.15, vz * n * 0.9)
    }
    rightRockGeo.computeVertexNormals()
    const rightRock = new THREE.Mesh(rightRockGeo, rockMat)
    rightRock.position.set(6.8, 1.8, -1.8)
    rightRock.rotation.set(-0.5, 0.4, 0.7)
    stage.add(rightRock)

    // Smooth mouse parallax
    const mouse = { x: 0, y: 0 }
    const onMouseMove = (e) => {
      mouse.x = (e.clientX / window.innerWidth - 0.5) * 2
      mouse.y = (e.clientY / window.innerHeight - 0.5) * 2
    }
    window.addEventListener('mousemove', onMouseMove)

    const onResize = () => {
      if (!el) return
      const w = el.clientWidth || window.innerWidth
      const h = el.clientHeight || 520
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    window.addEventListener('resize', onResize)

    let t = 0
    let animId
    const animate = () => {
      animId = requestAnimationFrame(animate)
      t += 0.018

      // Breathe the 3D surface wave smoothly
      for (let i = 0; i < vertCount; i++) {
        const x = posAttr.getX(i)
        const y = posAttr.getY(i)
        const r = Math.hypot(x * 0.85, y * 1.05)
        const z =
          Math.sin(r * 1.15 - t * 1.5) * 0.78 * Math.exp(-r * 0.12) +
          Math.cos(x * 0.75 + t * 0.7) * 0.28
        posAttr.setZ(i, z)

        const norm = Math.max(0, Math.min(1, (z + 0.9) / 1.85))
        if (norm < 0.7) {
          tmpCol.copy(darkBlue).lerp(midBlue, norm / 0.7)
        } else {
          tmpCol.copy(midBlue).lerp(pureWhite, (norm - 0.7) / 0.3)
        }
        colorArr[i * 3] = tmpCol.r
        colorArr[i * 3 + 1] = tmpCol.g
        colorArr[i * 3 + 2] = tmpCol.b
      }
      posAttr.needsUpdate = true
      waveGeo.attributes.color.needsUpdate = true
      waveGeo.computeVertexNormals()

      // Gentle breathing float + cursor tilt
      frameGroup.position.y = Math.sin(t * 0.9) * 0.18
      const targetRotY = -0.14 + mouse.x * 0.24
      const targetRotX = 0.24 + mouse.y * 0.14
      frameGroup.rotation.y += (targetRotY - frameGroup.rotation.y) * 0.05
      frameGroup.rotation.x += (targetRotX - frameGroup.rotation.x) * 0.05

      leftRock.rotation.y += 0.0008
      rightRock.rotation.y -= 0.0007

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('resize', onResize)
      disposeTree(scene)
      renderer.dispose()
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement)
    }
  }, [])

  return <div ref={mountRef} className="w-full h-full" />
}

export default function LandingPage3D({ onEnter }) {
  const [exiting, setExiting] = useState(false)

  const enterWithTab = (tab, sidebarMode) => {
    setExiting(true)
    setTimeout(() => onEnter(tab, sidebarMode), 200)
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black text-white"
      style={{
        opacity: exiting ? 0 : 1,
        transition: 'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      {/* Ultra-minimal Top Navigation Bar (matches reference) */}
      <header className="sticky top-0 z-30 w-full h-14 px-6 bg-black/90 backdrop-blur-sm border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-7">
          {/* Minimal 4-point geometric mark */}
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2 text-white hover:opacity-80 transition-opacity"
            aria-label="AI Graph Finder home"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M8 1L9.5 6.5L15 8L9.5 9.5L8 15L6.5 9.5L1 8L6.5 6.5L8 1Z"
                fill="#ffffff"
              />
            </svg>
          </button>

          <nav className="hidden sm:flex items-center gap-6 text-[13px] text-[#a1a1a6]">
            <button
              onClick={() => enterWithTab('studio_2d', 'data')}
              className="hover:text-white transition-colors"
            >
              Plotter
            </button>
            <button
              onClick={() => enterWithTab('studio_3d', 'mechanics')}
              className="hover:text-white transition-colors"
            >
              3D Mechanics
            </button>
            <button
              onClick={() => enterWithTab('ml', 'data')}
              className="hover:text-white transition-colors"
            >
              Machine Learning
            </button>
            <button
              onClick={() => enterWithTab('business', 'data')}
              className="hover:text-white transition-colors"
            >
              Business
            </button>
          </nav>
        </div>

        <button
          onClick={() => enterWithTab('studio_3d')}
          className="h-8 px-4 rounded-lg bg-white text-black text-xs font-medium hover:bg-white/90 transition-colors"
        >
          Start plotting
        </button>
      </header>

      {/* Hero Section — Centered Monumental Type + Breathing 3D Stage Below */}
      <section className="relative w-full min-h-[calc(100vh-56px)] flex flex-col items-center justify-between pt-14 sm:pt-20 overflow-hidden bg-black">
        {/* Top Centered Typography & Actions */}
        <div className="relative z-20 flex flex-col items-center text-center px-6 max-w-3xl">
          <h1 className="text-5xl sm:text-7xl md:text-[84px] font-medium tracking-[-0.04em] leading-[0.98] text-white">
            Graphs
            <br />
            That Move
          </h1>

          <p className="mt-6 text-sm sm:text-base text-[#8a8a91] max-w-md leading-relaxed">
            Plug in CSV, equations, or 3D mechanics forces and explore live interactive plots
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => enterWithTab('studio_3d')}
              className="h-10 px-5 rounded-lg bg-white text-black text-sm font-medium hover:bg-white/90 active:scale-[0.98] transition-[background-color,transform] duration-150"
            >
              Start for free
            </button>
            <button
              onClick={() => enterWithTab('studio_2d')}
              className="h-10 px-5 rounded-lg bg-black text-white text-sm font-medium border border-white/15 hover:border-white/35 active:scale-[0.98] transition-[border-color,transform] duration-150"
            >
              Explore 2D & 3D
            </button>
          </div>

          <p className="mt-5 text-xs text-[#6e6e75]">
            by <span className="text-white font-medium">AI Graph Finder</span>
          </p>
        </div>

        {/* Lower 3D Breathing Stage */}
        <div className="relative z-10 w-full h-[380px] sm:h-[460px] md:h-[520px] -mt-4">
          <BreathingGraphStage />
        </div>
      </section>

      {/* Clean 3-Color Workspace Directory Below Fold */}
      <section className="w-full max-w-5xl mx-auto px-6 py-20 border-t border-white/[0.08]">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              title: 'Plug in Data',
              desc: 'Paste CSV, JSON, or equations y = f(x) and z = f(x, y) for instant graphs.',
              tab: 'studio_2d',
            },
            {
              title: '3D Mechanics',
              desc: 'Map 3D force vectors, resultants, projectile trajectories, and potential fields.',
              tab: 'studio_3d',
            },
            {
              title: 'Machine Learning',
              desc: 'Separate workspace for 3D loss surfaces, activations, and distributions.',
              tab: 'ml',
            },
            {
              title: 'Business Analytics',
              desc: 'Isolated section for revenue, market trends, and growth series.',
              tab: 'business',
            },
          ].map((item) => (
            <button
              key={item.title}
              onClick={() => enterWithTab(item.tab)}
              className="text-left p-5 rounded-xl bg-black border border-white/[0.1] hover:border-[#38bdf8]/60 transition-colors space-y-2"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-white">{item.title}</h3>
                <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8]" />
              </div>
              <p className="text-xs text-[#8a8a91] leading-relaxed">{item.desc}</p>
            </button>
          ))}
        </div>

        <footer className="mt-16 pt-8 border-t border-white/[0.08] flex items-center justify-between text-xs text-[#6e6e75]">
          <span>AI Graph Finder</span>
          <a
            href="https://github.com/Akhilreddy-dev1/ai-graph-finder"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition-colors"
          >
            GitHub
          </a>
        </footer>
      </section>
    </div>
  )
}
