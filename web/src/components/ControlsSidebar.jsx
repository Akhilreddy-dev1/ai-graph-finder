import React, { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileCode,
  FileSpreadsheet,
} from 'lucide-react'
import DataInputPanel from './DataInputPanel'
import MechanicsPanel from './MechanicsPanel'

export default function ControlsSidebar({
  graphData,
  onPlotData,
  sidebarMode = 'mechanics',
  setSidebarMode,
  activeTab,
  chartType,
  setChartType,
  physicsOpts,
  setPhysicsOpts,
  onMoveCamera,
}) {
  const [expanded, setExpanded] = useState({
    display: false,
    export: false,
  })

  const toggle = (key) => setExpanded((p) => ({ ...p, [key]: !p[key] }))

  const dl = (content, name, mime) => {
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([content], { type: mime })),
      download: name,
    })
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const downloadCSV = () => {
    if (!graphData?.x?.length) return
    let csv = 'x,y' + (graphData.z ? ',z\n' : '\n')
    graphData.x.forEach((v, i) => {
      csv += `${v},${graphData.y[i]}` + (graphData.z ? `,${graphData.z[i]}\n` : '\n')
    })
    dl(csv, 'graph_data.csv', 'text/csv')
  }

  const downloadJSON = () => dl(JSON.stringify(graphData, null, 2), 'graph_data.json', 'application/json')

  const downloadPY = () => {
    const py = `import pandas as pd\nimport plotly.express as px\ndata = ${JSON.stringify(
      { label: graphData?.label, x: graphData?.x, y: graphData?.y, z: graphData?.z },
      null,
      2
    )}\ndf = pd.DataFrame({"X": data["x"], "Y": data["y"]})\nfig = px.line(df, x="X", y="Y", title=data["label"])\nfig.update_layout(template="plotly_dark")\nfig.show()\n`
    dl(py, 'graph.py', 'text/x-python')
  }

  return (
    <aside className="panel-enter-left w-80 shrink-0 h-full surface-panel border-r border-[var(--border)] flex flex-col overflow-hidden">
      {/* Primary Workbench Mode Switcher */}
      <div className="p-4 pb-3 border-b border-[var(--border)]">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--surface)] border border-[var(--border)]">
          <button
            onClick={() => setSidebarMode('data')}
            className={`h-8 rounded-md text-xs font-medium transition-colors ${
              sidebarMode === 'data'
                ? 'bg-[var(--surface-raised)] text-[var(--text-pri)]'
                : 'text-[var(--text-sec)] hover:text-[var(--text-pri)]'
            }`}
          >
            Plug in data
          </button>
          <button
            onClick={() => setSidebarMode('mechanics')}
            className={`h-8 rounded-md text-xs font-medium transition-colors ${
              sidebarMode === 'mechanics'
                ? 'bg-[var(--surface-raised)] text-[var(--text-pri)]'
                : 'text-[var(--text-sec)] hover:text-[var(--text-pri)]'
            }`}
          >
            3D mechanics
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {sidebarMode === 'data' ? (
          <DataInputPanel onPlotData={onPlotData} />
        ) : (
          <MechanicsPanel
            onPlot3D={(data) => onPlotData(data, 'studio_3d')}
            activeMechanics={graphData?.mechanics}
          />
        )}

        {/* Display & Camera Controls */}
        {(activeTab === 'studio_3d' || activeTab === 'studio_2d') && (
          <div className="border-t border-[var(--border)] pt-4">
            <button
              onClick={() => toggle('display')}
              className="w-full flex items-center justify-between text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-sec)] transition-colors"
            >
              <span>View options</span>
              {expanded.display ? (
                <ChevronDown className="w-4 h-4 stroke-[1.5]" />
              ) : (
                <ChevronRight className="w-4 h-4 stroke-[1.5]" />
              )}
            </button>

            {expanded.display && (
              <div className="mt-3 space-y-3">
                {activeTab === 'studio_2d' && (
                  <div className="flex gap-1.5">
                    {['line', 'bar', 'scatter'].map((t) => (
                      <button
                        key={t}
                        onClick={() => setChartType(t)}
                        className={`flex-1 h-7 rounded-md text-xs capitalize transition-colors ${
                          chartType === t
                            ? 'bg-[var(--surface-raised)] text-[var(--text-pri)] border border-[var(--border-strong)]'
                            : 'bg-[var(--surface)] text-[var(--text-sec)] border border-[var(--border)]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}

                {activeTab === 'studio_3d' && (
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      { label: 'Top', pos: { x: 0, y: 40, z: 0.1 } },
                      { label: 'Front', pos: { x: 0, y: 0, z: 40 } },
                      { label: 'Side', pos: { x: 40, y: 0, z: 0 } },
                      { label: 'Iso', pos: { x: 24, y: 18, z: 28 } },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        onClick={() => onMoveCamera && onMoveCamera({ position: preset.pos, target: { x: 0, y: 0, z: 0 } })}
                        className="h-7 rounded-md text-[11px] bg-[var(--surface)] hover:bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--text-sec)] hover:text-[var(--text-pri)] transition-colors"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-1">
                  {[
                    { key: 'autoRotate', label: 'Auto-rotate 3D', only3d: true },
                    { key: 'showStems', label: 'Drop stems', only3d: true },
                    { key: 'showCurve', label: 'Mesh / curve line', only3d: false },
                    { key: 'showGrid', label: 'Reference grid', only3d: false },
                  ]
                    .filter((o) => (activeTab === 'studio_3d' ? true : !o.only3d))
                    .map((opt) => (
                      <button
                        key={opt.key}
                        onClick={() => setPhysicsOpts((p) => ({ ...p, [opt.key]: !p[opt.key] }))}
                        className="w-full h-8 px-2 rounded-lg flex items-center justify-between hover:bg-[var(--surface)] transition-colors"
                      >
                        <span className="text-xs text-[var(--text-sec)]">{opt.label}</span>
                        <span
                          className={`w-7 h-4 rounded-full relative transition-colors ${
                            physicsOpts[opt.key] ? 'bg-[var(--accent)]' : 'bg-[var(--surface-raised)]'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full transition-transform ${
                              physicsOpts[opt.key]
                                ? 'translate-x-3 bg-[var(--bg)]'
                                : 'translate-x-0 bg-[var(--text-muted)]'
                            }`}
                          />
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Export */}
        <div className="border-t border-[var(--border)] pt-4">
          <button
            onClick={() => toggle('export')}
            className="w-full flex items-center justify-between text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-sec)] transition-colors"
          >
            <span>Export</span>
            {expanded.export ? (
              <ChevronDown className="w-4 h-4 stroke-[1.5]" />
            ) : (
              <ChevronRight className="w-4 h-4 stroke-[1.5]" />
            )}
          </button>

          {expanded.export && (
            <div className="mt-2 space-y-1">
              {[
                { label: 'Python script', icon: FileCode, fn: downloadPY },
                { label: 'CSV table', icon: FileSpreadsheet, fn: downloadCSV },
                { label: 'JSON data', icon: Download, fn: downloadJSON },
              ].map((btn) => {
                const Icon = btn.icon
                return (
                  <button
                    key={btn.label}
                    onClick={btn.fn}
                    className="w-full h-8 px-2 rounded-lg flex items-center gap-2.5 text-xs text-[var(--text-sec)] hover:bg-[var(--surface)] hover:text-[var(--text-pri)] transition-colors"
                  >
                    <Icon className="w-4 h-4 stroke-[1.5] text-[var(--text-muted)] shrink-0" />
                    <span>{btn.label}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}
