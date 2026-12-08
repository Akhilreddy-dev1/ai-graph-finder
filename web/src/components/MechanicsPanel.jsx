import React, { useState } from 'react'
import { Play, ClipboardPaste } from 'lucide-react'
import { parseMechanicsQuestion } from '../utils/mechanicsParser'

const SAMPLE_QUESTIONS = [
  {
    label: 'Hinged rod',
    text: 'A 4 m uniform hinged rod of mass 12 kg is inclined at 35 degrees to a wall and held by a horizontal cable with a 60 N load at the tip.',
  },
  {
    label: 'Cantilever rod',
    text: 'A 3.5 m cantilever rod of mass 10 kg carries a 90 N downward load at its free end. Find wall reaction and bending moment.',
  },
  {
    label: 'Suspended rod',
    text: 'A 5 m uniform rod of mass 15 kg is suspended horizontally by two cables with an 80 N hanging load.',
  },
  {
    label: 'Torsion shaft',
    text: 'A 2 m steel shaft of diameter 40 mm is fixed at one end and subjected to a twisting torque of 150 Nm.',
  },
  {
    label: 'Inclined plane',
    text: 'A 10 kg block rests on a 30 degree inclined plane with friction coefficient 0.25 and a 65 N pulling force up the incline.',
  },
  {
    label: '3D forces',
    text: 'Three forces act on a particle: F1 = (40, 25, 10) N, F2 = (-15, 30, 35) N, and F3 = (10, -20, -15) N. Find the resultant.',
  },
  {
    label: 'Projectile',
    text: 'A ball is launched at 32 m/s at an angle of 45 degrees from a 10 m cliff with 1.5 m/s^2 crosswind.',
  },
  {
    label: 'Beam loads',
    text: 'A 6 m simply supported beam has a 120 N downward load at 2 m and a 80 N load at 4.5 m. Find reactions.',
  },
]

function getSortedCategory(mechanics) {
  if (!mechanics) return null
  if (mechanics.kind === 'rod') {
    const map = {
      cantilever: 'Cantilever Rod',
      hinged_cable: 'Hinged Rod with Cable',
      suspended: 'Suspended Rod (Two Cables)',
      axial: 'Axial Tension Rod',
      torsion: 'Torsion Rod / Shaft',
    }
    return map[mechanics.rodType] || '3D Rod'
  }
  const kindMap = {
    inclined_plane: 'Inclined Plane Free-Body Diagram',
    beam: 'Simply Supported Beam',
    vectors: '3D Force Vector Equilibrium',
    projectile: '3D Projectile Trajectory',
  }
  return kindMap[mechanics.kind] || '3D Surface Map'
}

export default function MechanicsPanel({ onPlot3D, activeMechanics }) {
  const [question, setQuestion] = useState('')
  const [error, setError] = useState('')

  const handleSolveQuestion = (e, overrideText) => {
    e?.preventDefault()
    setError('')
    try {
      const diagram = parseMechanicsQuestion(overrideText ?? question)
      onPlot3D(diagram)
    } catch (err) {
      setError(err.message || 'Could not classify or parse this mechanics question.')
    }
  }

  const sortedLabel = getSortedCategory(activeMechanics)

  return (
    <div className="space-y-4">
      {/* Single Question Input — Auto-sorts into the right 3D diagram */}
      <form onSubmit={handleSolveQuestion} className="space-y-3">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-[var(--text-muted)]">Paste any mechanics question</span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const clip = await navigator.clipboard.readText()
                    if (clip) {
                      setQuestion(clip)
                      handleSolveQuestion(null, clip)
                    }
                  } catch {
                    setError('Press Ctrl+V inside the box to paste your question.')
                  }
                }}
                className="text-xs text-[var(--accent)] hover:underline inline-flex items-center gap-1"
              >
                <ClipboardPaste className="w-3 h-3 stroke-[1.5]" />
                <span>Paste</span>
              </button>
              {question && (
                <button
                  type="button"
                  onClick={() => {
                    setQuestion('')
                    setError('')
                  }}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-pri)]"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <textarea
            rows={5}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Paste a rod, beam, inclined plane, 3D force vector, projectile, or surface question — it will automatically sort and build the 3D diagram."
            className="w-full p-2.5 text-xs leading-relaxed rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text-pri)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--border-strong)] resize-y"
          />
        </div>

        <button type="submit" className="btn-primary w-full h-9 text-xs inline-flex items-center justify-center gap-2">
          <Play className="w-3.5 h-3.5 stroke-[1.5]" />
          <span>Sort & plot 3D diagram</span>
        </button>
      </form>

      {error && <p className="text-xs text-[var(--danger)]">{error}</p>}

      {/* Auto-sorted Physics Readout */}
      {activeMechanics && (
        <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] space-y-1.5 mono text-xs">
          <div className="flex items-center justify-between gap-2 pb-1.5 mb-1 border-b border-[var(--border)]">
            <span className="text-[11px] text-[var(--text-muted)]">Sorted as</span>
            <span className="text-[11px] text-[var(--accent)] font-medium text-right">{sortedLabel}</span>
          </div>

          {activeMechanics.kind === 'rod' && (
            <>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Length L</span><span>{activeMechanics.length} m</span></div>
              {activeMechanics.reactionY !== undefined && (
                <>
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">Wall reaction RA</span><span className="text-[var(--success)]">{activeMechanics.reactionY} N</span></div>
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">Fixed moment MA</span><span className="text-[var(--accent)]">{activeMechanics.reactionMoment} N·m</span></div>
                </>
              )}
              {activeMechanics.tension !== undefined && (
                <>
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">Cable tension T</span><span className="text-[var(--accent)]">{activeMechanics.tension} N</span></div>
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">Hinge reaction |H|</span><span className="text-[var(--success)]">{activeMechanics.hingeReaction} N</span></div>
                </>
              )}
              {activeMechanics.t1 !== undefined && (
                <>
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">Left cable T1</span><span className="text-[var(--success)]">{activeMechanics.t1} N</span></div>
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">Right cable T2</span><span className="text-[var(--success)]">{activeMechanics.t2} N</span></div>
                </>
              )}
              {activeMechanics.stressMPa !== undefined && (
                <>
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">Normal stress σ</span><span className="text-[var(--accent)]">{activeMechanics.stressMPa} MPa</span></div>
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">Elongation ΔL</span><span>{activeMechanics.elongationMm} mm</span></div>
                </>
              )}
              {activeMechanics.maxShearMPa !== undefined && (
                <>
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">Max shear τ</span><span className="text-[var(--accent)]">{activeMechanics.maxShearMPa} MPa</span></div>
                  <div className="flex justify-between"><span className="text-[var(--text-muted)]">Angle of twist φ</span><span>{activeMechanics.twistDeg}°</span></div>
                </>
              )}
            </>
          )}

          {activeMechanics.kind === 'inclined_plane' && (
            <>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Weight mg</span><span>{activeMechanics.weight} N</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Normal N</span><span>{activeMechanics.normal} N</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Friction f</span><span>{Math.abs(activeMechanics.friction)} N</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Net force</span><span>{activeMechanics.netForce} N</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Acceleration</span><span>{activeMechanics.acceleration} m/s²</span></div>
              <div className="text-[11px] text-[var(--text-sec)] pt-1 border-t border-[var(--border)]">{activeMechanics.state}</div>
            </>
          )}

          {activeMechanics.kind === 'beam' && (
            <>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Span L</span><span>{activeMechanics.length} m</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Reaction RA</span><span className="text-[var(--success)]">{activeMechanics.ra} N</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Reaction RB</span><span className="text-[var(--success)]">{activeMechanics.rb} N</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Total load</span><span>{activeMechanics.totalLoad} N</span></div>
            </>
          )}

          {activeMechanics.kind === 'vectors' && activeMechanics.resultant && (
            <>
              <div className="text-[var(--text-pri)]">
                R = ({activeMechanics.resultant.fx}, {activeMechanics.resultant.fy}, {activeMechanics.resultant.fz}) N
              </div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Magnitude |R|</span><span>{activeMechanics.resultant.magnitude} N</span></div>
              <div className="text-[11px] text-[var(--text-muted)]">
                α={activeMechanics.resultant.alphaDeg}° · β={activeMechanics.resultant.betaDeg}° · γ={activeMechanics.resultant.gammaDeg}°
              </div>
            </>
          )}

          {activeMechanics.kind === 'projectile' && (
            <>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Flight time</span><span>{activeMechanics.flightTime} s</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Max height</span><span>{activeMechanics.maxHeight} m</span></div>
              <div className="flex justify-between"><span className="text-[var(--text-muted)]">Total range</span><span className="text-[var(--accent)]">{activeMechanics.range} m</span></div>
            </>
          )}
        </div>
      )}

      {/* Quick sample questions */}
      <div className="pt-2 border-t border-[var(--border)] space-y-2">
        <span className="text-[11px] text-[var(--text-muted)] block">Try an example question</span>
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_QUESTIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                setQuestion(item.text)
                handleSolveQuestion(null, item.text)
              }}
              className="h-6 px-2 rounded text-[11px] bg-[var(--surface)] border border-[var(--border)] text-[var(--text-sec)] hover:text-[var(--text-pri)] hover:border-[var(--border-strong)] transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
