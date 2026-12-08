import React, { useRef, useState, useEffect, useCallback } from 'react'
import { Camera, Upload, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react'
import { analyzeImage } from '../api'

export default function ScannerStudio({ onDataExtracted, onNavigateToStudio }) {
  const [activeSource, setActiveSource] = useState('upload')
  const [loading, setLoading] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [lastScanned, setLastScanned] = useState(null)
  const [cameraActive, setCameraActive] = useState(false)

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const fileInputRef = useRef(null)

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setCameraActive(false)
  }, [])

  const startCamera = useCallback(async () => {
    setErrorMsg('')
    try {
      stopCamera()
      let stream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        })
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true })
      }

      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch(() => {})
        }
      }
      setCameraActive(true)
    } catch {
      setCameraActive(false)
      setErrorMsg('Camera access is unavailable. Check browser permissions or upload an image file.')
    }
  }, [stopCamera])

  const processFile = useCallback(
    async (file) => {
      if (!file) return
      setLoading(true)
      setErrorMsg('')
      setStatusMsg('Extracting coordinate series from image')

      try {
        const result = await analyzeImage(file)
        if (result && Array.isArray(result.x) && Array.isArray(result.y) && result.x.length > 0) {
          setStatusMsg('Coordinates digitized')
          setLastScanned(result)
          onDataExtracted(result)
        } else {
          throw new Error('Could not identify coordinate markers in this image.')
        }
      } catch (err) {
        setErrorMsg(err.message || 'Image processing failed. Try a higher-contrast chart image.')
      } finally {
        setLoading(false)
      }
    },
    [onDataExtracted]
  )

  useEffect(() => {
    const handlePaste = (e) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const blob = items[i].getAsFile()
          if (blob) processFile(blob)
          break
        }
      }
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [processFile])

  useEffect(() => {
    if (activeSource === 'camera') {
      startCamera()
    } else {
      stopCamera()
      setErrorMsg('')
    }
    return () => stopCamera()
  }, [activeSource, startCamera, stopCamera])

  const handleCapturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return
    const video = videoRef.current
    const canvas = canvasRef.current
    canvas.width = video.videoWidth || 640
    canvas.height = video.videoHeight || 480
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], 'camera_capture.jpg', { type: 'image/jpeg' })
          processFile(file)
        }
      },
      'image/jpeg',
      0.9
    )
  }

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {/* Header */}
      <div className="p-5 surface-card flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-medium text-[var(--text-pri)]">Chart digitizer</h2>
          <p className="text-sm text-[var(--text-sec)] mt-1">
            Upload a chart image, capture from camera, or paste with{' '}
            <kbd className="keycap">Ctrl</kbd> + <kbd className="keycap">V</kbd>
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-deep)] border border-[var(--border)]">
          <button
            onClick={() => setActiveSource('upload')}
            className={`h-8 px-3 rounded-md inline-flex items-center gap-2 text-xs font-medium transition-colors ${
              activeSource === 'upload'
                ? 'bg-[var(--surface-raised)] text-[var(--text-pri)]'
                : 'text-[var(--text-sec)] hover:text-[var(--text-pri)]'
            }`}
          >
            <Upload className="w-4 h-4 stroke-[1.5] text-[var(--text-muted)]" />
            <span>Upload</span>
          </button>
          <button
            onClick={() => setActiveSource('camera')}
            className={`h-8 px-3 rounded-md inline-flex items-center gap-2 text-xs font-medium transition-colors ${
              activeSource === 'camera'
                ? 'bg-[var(--surface-raised)] text-[var(--text-pri)]'
                : 'text-[var(--text-sec)] hover:text-[var(--text-pri)]'
            }`}
          >
            <Camera className="w-4 h-4 stroke-[1.5] text-[var(--text-muted)]" />
            <span>Camera</span>
          </button>
        </div>
      </div>

      {/* Main stage */}
      <div className="surface-card p-6">
        {activeSource === 'camera' ? (
          <div className="space-y-4">
            <div className="relative rounded-lg overflow-hidden bg-[var(--bg-deep)] border border-[var(--border)] aspect-video flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
              {!cameraActive && (
                <div className="text-center p-6 space-y-3">
                  <Camera className="w-6 h-6 stroke-[1.5] text-[var(--text-muted)] mx-auto" />
                  <p className="text-sm text-[var(--text-sec)]">Camera is not active</p>
                  <button onClick={startCamera} className="btn-secondary h-9 px-4 text-xs">
                    Start camera
                  </button>
                </div>
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>

            {cameraActive && (
              <div className="flex justify-center">
                <button
                  onClick={handleCapturePhoto}
                  disabled={loading}
                  className="btn-primary h-10 px-5 text-sm inline-flex items-center gap-2 disabled:opacity-40"
                >
                  <Camera className="w-4 h-4 stroke-[1.5]" />
                  <span>Capture and digitize</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              if (e.dataTransfer.files?.[0]) processFile(e.dataTransfer.files[0])
            }}
            className={`border border-dashed rounded-lg p-10 text-center transition-colors ${
              dragOver
                ? 'border-[var(--accent)] bg-[var(--accent-muted)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-deep)]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) processFile(e.target.files[0])
                e.target.value = ''
              }}
            />
            <Upload className="w-6 h-6 stroke-[1.5] text-[var(--text-muted)] mx-auto mb-3" />
            <p className="text-sm text-[var(--text-pri)]">
              Drop a chart image here, or{' '}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-[var(--accent)] hover:underline"
              >
                browse files
              </button>
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">PNG, JPG, or WEBP up to 12 MB</p>
          </div>
        )}

        {loading && (
          <div className="mt-4 p-3 rounded-lg bg-[var(--bg-deep)] border border-[var(--border)] flex items-center gap-2.5 text-xs text-[var(--text-sec)]">
            <RefreshCw className="w-4 h-4 stroke-[1.5] animate-spin text-[var(--accent)] shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 p-3 rounded-lg bg-[#241617] border border-[var(--danger)]/30 flex items-center gap-2.5 text-xs text-[#f29b9e]">
            <AlertCircle className="w-4 h-4 stroke-[1.5] shrink-0 text-[var(--danger)]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {lastScanned && !loading && (
          <div className="mt-4 p-4 rounded-lg bg-[var(--bg-deep)] border border-[var(--border)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-pri)]">
                <CheckCircle2 className="w-4 h-4 stroke-[1.5] text-[var(--success)]" />
                <span>Extracted {lastScanned.x?.length || 0} coordinates</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onNavigateToStudio('2d')}
                  className="btn-secondary h-8 px-3 text-xs"
                >
                  Open in 2D
                </button>
                <button
                  onClick={() => onNavigateToStudio('3d')}
                  className="btn-primary h-8 px-3 text-xs"
                >
                  Open in 3D
                </button>
              </div>
            </div>
            <div className="mono text-xs text-[var(--text-muted)] truncate">
              x: [{lastScanned.x.slice(0, 8).join(', ')}
              {lastScanned.x.length > 8 ? ', ...' : ''}]
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
