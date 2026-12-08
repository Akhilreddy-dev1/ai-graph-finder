import React, { useEffect, useState } from 'react'
import {
  PanelLeftClose,
  PanelLeft,
  Box,
  LineChart,
  Camera,
  Terminal,
  Table2,
  X,
  BrainCircuit,
  Briefcase,
} from 'lucide-react'
import Chart2D from './components/Chart2D'
import Chart3D from './components/Chart3D'
import ControlsSidebar from './components/ControlsSidebar'
import NodeDetailsPanel from './components/NodeDetailsPanel'
import ScannerStudio from './components/ScannerStudio'
import AIAssistant from './components/AIAssistant'
import DataGrid from './components/DataGrid'
import LandingPage3D from './components/LandingPage3D'
import { MachineLearningSection, BusinessAnalyticsSection } from './components/DomainSections'
import { healthCheck } from './api'
import { generate3DSurface } from './utils/dataParser'

const INITIAL_GRAPH = generate3DSurface('sin(sqrt(x^2 + y^2)) * 3', 6, 30)

export default function App() {
  const [activeTab, setActiveTab] = useState('studio_3d')
  const [sidebarMode, setSidebarMode] = useState('mechanics')
  const [chartType, setChartType] = useState('line')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [selectedNode, setSelectedNode] = useState(null)
  const [showTableModal, setShowTableModal] = useState(false)
  const [backendOk, setBackendOk] = useState(null)
  const [cameraCoords, setCameraCoords] = useState(null)

  const [physicsOpts, setPhysicsOpts] = useState({
    autoRotate: true,
    showStems: true,
    showCurve: true,
    showGrid: true,
  })

  const [showLanding, setShowLanding] = useState(true)

  const handleEnterApp = (targetTab, targetSidebarMode) => {
    if (typeof targetTab === 'string') {
      setActiveTab(targetTab)
    }
    if (typeof targetSidebarMode === 'string') {
      setSidebarMode(targetSidebarMode)
    }
    setShowLanding(false)
  }

  const [graphData, setGraphData] = useState(INITIAL_GRAPH)

  useEffect(() => {
    if (selectedNode !== null && (!graphData?.x || selectedNode >= graphData.x.length)) {
      setSelectedNode(null)
    }
  }, [graphData, selectedNode])

  useEffect(() => {
    let mounted = true
    healthCheck()
      .then((res) => {
        if (mounted) setBackendOk(res?.status === 'ok')
      })
      .catch(() => {
        if (mounted) setBackendOk(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const handlePlotData = (newData, targetTab) => {
    setGraphData(newData)
    setSelectedNode(null)
    if (newData.chart_type === 'bar' || newData.chart_type === 'scatter' || newData.chart_type === 'line') {
      setChartType(newData.chart_type)
    }
    if (targetTab) {
      setActiveTab(targetTab)
    }
  }

  const handleScannerExtracted = (scannedData) => {
    setGraphData({ ...scannedData, mode: 'series' })
    setSelectedNode(null)
    if (scannedData.chart_type === 'bar' || scannedData.chart_type === 'scatter' || scannedData.chart_type === 'line') {
      setChartType(scannedData.chart_type)
    }
  }

  const handleNavigateFromScanner = (targetMode) => {
    if (targetMode === '3d') {
      if (!graphData.z || graphData.chart_type !== '3d') {
        const synZ = graphData.y.map((v, i) => Number((v * 0.4 + i * 2.5).toFixed(1)))
        setGraphData({ ...graphData, z: synZ, chart_type: '3d', mode: 'series' })
      }
      setActiveTab('studio_3d')
    } else {
      setActiveTab('studio_2d')
    }
  }

  const nPoints = graphData?.x?.length || 0
  const yVals = graphData?.y || []
  const yMax = yVals.length ? Math.max(...yVals).toFixed(2) : '0.00'
  const yMean = yVals.length ? (yVals.reduce((a, b) => a + b, 0) / yVals.length).toFixed(2) : '0.00'

  const coreNav = [
    { id: 'studio_3d', icon: Box, label: '3D map' },
    { id: 'studio_2d', icon: LineChart, label: '2D graph' },
    { id: 'scanner', icon: Camera, label: 'Digitizer' },
    { id: 'chat', icon: Terminal, label: 'Console' },
  ]

  const domainNav = [
    { id: 'ml', icon: BrainCircuit, label: 'ML' },
    { id: 'business', icon: Briefcase, label: 'Business' },
  ]

  return (
    <>
      {showLanding && <LandingPage3D onEnter={handleEnterApp} />}

      <div className="w-screen h-screen flex flex-col overflow-hidden bg-[var(--bg)] text-[var(--text-pri)]">
        {/* Top bar */}
        <header className="h-14 shrink-0 bg-[var(--bg-deep)] border-b border-[var(--border)] px-4 flex items-center justify-between gap-3 z-40">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-pri)] hover:bg-[var(--surface-raised)] transition-colors"
              title={sidebarOpen ? 'Hide input panel' : 'Show input panel'}
              aria-label={sidebarOpen ? 'Hide input panel' : 'Show input panel'}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4 stroke-[1.5]" />
              ) : (
                <PanelLeft className="w-4 h-4 stroke-[1.5]" />
              )}
            </button>

            <button
              onClick={() => setShowLanding(true)}
              className="flex items-center gap-2 text-base font-medium tracking-tight text-[var(--text-pri)] hover:opacity-85 transition-opacity shrink-0"
            >
              <span className="w-2 h-2 rounded-sm bg-[var(--accent)]" />
              <span>AI Graph Finder</span>
            </button>

            <div className="hidden xl:flex items-center gap-2 pl-3 border-l border-[var(--border)] min-w-0">
              <span className="mono text-xs text-[var(--text-sec)] truncate max-w-[200px]">
                {graphData?.label || 'Active graph'}
              </span>
            </div>
          </div>

          {/* Core views + separate ML & Business sections */}
          <nav aria-label="Workspace views" className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
              {coreNav.map((item) => {
                const Icon = item.icon
                const active = activeTab === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`h-8 px-2.5 rounded-md flex items-center gap-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--surface-raised)] text-[var(--text-pri)]'
                        : 'text-[var(--text-sec)] hover:text-[var(--text-pri)]'
                    }`}
                    style={active ? { boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)' } : undefined}
                  >
                    <Icon className="w-4 h-4 stroke-[1.5] text-[var(--text-muted)]" />
                    <span className="hidden md:inline">{item.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="h-5 w-px bg-[var(--border)] hidden sm:block" />

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
              {domainNav.map((item) => {
                const Icon = item.icon
                const active = activeTab === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`h-8 px-2.5 rounded-md flex items-center gap-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--surface-raised)] text-[var(--text-pri)]'
                        : 'text-[var(--text-sec)] hover:text-[var(--text-pri)]'
                    }`}
                    style={active ? { boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)' } : undefined}
                  >
                    <Icon className="w-4 h-4 stroke-[1.5] text-[var(--text-muted)]" />
                    <span className="hidden sm:inline">{item.label}</span>
                  </button>
                )
              })}
            </div>
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden 2xl:flex items-center gap-4 mono text-xs text-[var(--text-sec)] pr-3 border-r border-[var(--border)]">
              <span>
                <span className="text-[var(--text-muted)] mr-1">n</span>
                {nPoints}
              </span>
              <span>
                <span className="text-[var(--text-muted)] mr-1">max</span>
                {yMax}
              </span>
              <span>
                <span className="text-[var(--text-muted)] mr-1">mean</span>
                {yMean}
              </span>
            </div>

            <button
              onClick={() => setShowTableModal(true)}
              className="btn-secondary h-8 px-3 inline-flex items-center gap-2 text-xs"
            >
              <Table2 className="w-4 h-4 stroke-[1.5] text-[var(--text-muted)]" />
              <span className="hidden lg:inline">Table</span>
            </button>
          </div>
        </header>

        {/* Main workspace row */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {sidebarOpen && (
            <ControlsSidebar
              graphData={graphData}
              onPlotData={handlePlotData}
              sidebarMode={sidebarMode}
              setSidebarMode={setSidebarMode}
              activeTab={activeTab}
              chartType={chartType}
              setChartType={setChartType}
              physicsOpts={physicsOpts}
              setPhysicsOpts={setPhysicsOpts}
              onMoveCamera={setCameraCoords}
            />
          )}

          <main className="flex-1 min-w-0 h-full relative overflow-hidden bg-[var(--bg)]">
            {activeTab === 'studio_3d' && (
              <Chart3D
                data={graphData}
                physicsOpts={physicsOpts}
                selectedIndex={selectedNode}
                onNodeClick={(idx) => setSelectedNode(idx)}
                cameraCoords={cameraCoords}
              />
            )}

            {activeTab === 'studio_2d' && (
              <div className="w-full h-full p-6 flex items-center justify-center">
                <div className="w-full h-full max-w-6xl">
                  <Chart2D
                    data={graphData}
                    chartType={chartType}
                    physicsOpts={physicsOpts}
                    selectedIndex={selectedNode}
                    onNodeClick={(idx) => setSelectedNode(idx)}
                  />
                </div>
              </div>
            )}

            {activeTab === 'scanner' && (
              <div className="w-full h-full overflow-y-auto p-6">
                <ScannerStudio
                  onDataExtracted={handleScannerExtracted}
                  onNavigateToStudio={handleNavigateFromScanner}
                />
              </div>
            )}

            {activeTab === 'chat' && (
              <div className="w-full h-full p-6 flex justify-center">
                <div className="w-full max-w-3xl h-full surface-card overflow-hidden">
                  <AIAssistant graphData={graphData} />
                </div>
              </div>
            )}

            {activeTab === 'ml' && (
              <div className="w-full h-full overflow-y-auto p-8">
                <MachineLearningSection onLoadGraph={handlePlotData} />
              </div>
            )}

            {activeTab === 'business' && (
              <div className="w-full h-full overflow-y-auto p-8">
                <BusinessAnalyticsSection onLoadGraph={handlePlotData} />
              </div>
            )}
          </main>

          {selectedNode !== null && (
            <NodeDetailsPanel
              node={selectedNode}
              graphData={graphData}
              onUpdateData={setGraphData}
              onSelectNode={setSelectedNode}
              onClose={() => setSelectedNode(null)}
              onMoveCamera={setCameraCoords}
            />
          )}
        </div>

        {/* Coordinate table modal */}
        {showTableModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowTableModal(false)
            }}
          >
            <div className="w-full max-w-2xl max-h-[85vh] flex flex-col surface-card overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
                <div>
                  <h2 className="text-sm font-medium text-[var(--text-pri)]">
                    {graphData?.label || 'Coordinate table'}
                  </h2>
                  <p className="mono text-xs text-[var(--text-muted)] mt-0.5">{nPoints} points</p>
                </div>
                <button
                  onClick={() => setShowTableModal(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-pri)] hover:bg-[var(--surface-raised)] transition-colors"
                  aria-label="Close coordinate table"
                >
                  <X className="w-4 h-4 stroke-[1.5]" />
                </button>
              </div>
              <div className="p-5 overflow-y-auto">
                <DataGrid
                  data={graphData}
                  onUpdateData={setGraphData}
                  onResetData={() => setGraphData(INITIAL_GRAPH)}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
