import React, { useState, useRef, useEffect } from 'react'
import { Send, Trash2, Copy, Check, ChevronRight, Square, RefreshCw, KeyRound } from 'lucide-react'
import { chatWithAI, clientSideAnalyzeGraph, getGroqKey, setGroqKey } from '../api'

export default function AIAssistant({ graphData }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: `Active workspace: ${graphData?.label || 'Untitled'}\n\nAsk about the active graph, 3D mechanics forces/reactions, slopes (dy/dx), regressions, or add your Groq API key for full Llama 3.3 70B AI responses.`,
      engine: getGroqKey() ? 'groq_ready' : 'local_math',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [copiedIdx, setCopiedIdx] = useState(null)
  const [statusNote, setStatusNote] = useState(null)
  const [showKeyBox, setShowKeyBox] = useState(false)
  const [apiKeyInput, setApiKeyInput] = useState(() => getGroqKey())
  const [hasKey, setHasKey] = useState(() => Boolean(getGroqKey()))

  const scrollRef = useRef(null)
  const inputRef = useRef(null)
  const abortControllerRef = useRef(null)

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const handleSaveKey = (e) => {
    e.preventDefault()
    setGroqKey(apiKeyInput)
    const active = Boolean(apiKeyInput.trim())
    setHasKey(active)
    setShowKeyBox(false)
    setStatusNote(active ? 'Groq API key saved — using Llama 3.3 70B' : 'Groq API key cleared — using local math engine')
  }

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setLoading(false)
  }

  const sendMessage = async (textToSend) => {
    const text = (textToSend || input).trim()
    if (!text || loading) return

    setStatusNote(null)
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const userMessage = { role: 'user', content: text, timestamp }
    const updatedMessages = [...messages, userMessage]

    setMessages(updatedMessages)
    if (!textToSend) setInput('')
    setLoading(true)

    const controller = new AbortController()
    abortControllerRef.current = controller

    try {
      const response = await chatWithAI(text, graphData, getGroqKey(), controller.signal)
      if (controller.signal.aborted) return
      const replyContent = response?.reply || clientSideAnalyzeGraph(graphData, text)
      if (response?.warning) {
        setStatusNote(response.warning)
      }
      setMessages([
        ...updatedMessages,
        {
          role: 'assistant',
          content: replyContent,
          engine: response?.engine || 'local_math',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
    } catch (err) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        setStatusNote('Request cancelled')
        return
      }
      const fallbackContent = clientSideAnalyzeGraph(graphData, text)
      setMessages([
        ...updatedMessages,
        {
          role: 'assistant',
          content: fallbackContent || `Calculation error: ${err.message || 'Unable to evaluate query.'}`,
          engine: 'local_math',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ])
      setStatusNote('Evaluated with local math engine')
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      setLoading(false)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }

  const handleCopy = (content, idx) => {
    navigator.clipboard.writeText(content)
    setCopiedIdx(idx)
    setTimeout(() => setCopiedIdx(null), 1800)
  }

  const commands = [
    { cmd: 'explain', prompt: 'Explain the active graph or 3D mechanics diagram step by step' },
    { cmd: 'slope', prompt: 'Calculate the slope at point 2' },
    { cmd: 'trend', prompt: 'What is the overall trend and R² value?' },
    { cmd: 'extrema', prompt: 'Find the peak maximum and minimum coordinates' },
    { cmd: 'regression', prompt: 'Calculate the linear regression equation' },
    { cmd: 'forecast', prompt: 'Extrapolate the next 3 points' },
  ]

  return (
    <div className="flex flex-col h-full overflow-hidden text-[var(--text-pri)] bg-[var(--surface)]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-deep)] gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-sm font-medium text-[var(--text-pri)] shrink-0">AI Console</h2>
          <span className="mono text-xs text-[var(--text-muted)] truncate">
            {graphData?.label || 'Active graph'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowKeyBox((v) => !v)}
            className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs border transition-colors ${
              hasKey
                ? 'bg-[var(--surface-raised)] border-[var(--accent)]/50 text-[var(--accent)]'
                : 'bg-[var(--surface)] border-[var(--border)] text-[var(--text-sec)] hover:text-[var(--text-pri)]'
            }`}
            title="Configure Groq API Key for Llama 3.3 70B"
          >
            <KeyRound className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>{hasKey ? 'Groq AI' : 'Add API key'}</span>
          </button>

          <button
            onClick={() =>
              setMessages([
                {
                  role: 'assistant',
                  content: `Cleared history for ${graphData?.label || 'active workspace'}. Enter a query below.`,
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
              ])
            }
            className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-pri)] hover:bg-[var(--surface-raised)] transition-colors"
            title="Clear history"
            aria-label="Clear history"
          >
            <Trash2 className="w-4 h-4 stroke-[1.5]" />
          </button>
        </div>
      </div>

      {/* Collapsible Groq API Key Bar */}
      {showKeyBox && (
        <form
          onSubmit={handleSaveKey}
          className="px-4 py-2.5 border-b border-[var(--border)] bg-[var(--bg-deep)] flex flex-wrap items-center gap-2"
        >
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="Paste Groq API key (gsk_...) from console.groq.com"
            className="mono flex-1 min-w-[200px] h-8 px-2.5 text-xs rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--text-pri)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--border-strong)]"
          />
          <button type="submit" className="btn-primary h-8 px-3 text-xs">
            Save key
          </button>
          {hasKey && (
            <button
              type="button"
              onClick={() => {
                setApiKeyInput('')
                setGroqKey('')
                setHasKey(false)
                setShowKeyBox(false)
                setStatusNote('Switched to local math engine')
              }}
              className="btn-secondary h-8 px-3 text-xs"
            >
              Remove
            </button>
          )}
        </form>
      )}

      {/* Quick command bar */}
      <div className="px-4 py-2 border-b border-[var(--border)] flex gap-1.5 overflow-x-auto bg-[var(--bg-deep)]">
        {commands.map((c) => (
          <button
            key={c.cmd}
            onClick={() => sendMessage(c.prompt)}
            disabled={loading}
            className="mono h-7 px-2.5 rounded-md text-xs bg-[var(--surface)] border border-[var(--border)] text-[var(--text-sec)] hover:text-[var(--text-pri)] hover:border-[var(--border-strong)] transition-colors shrink-0 disabled:opacity-40"
            title={c.prompt}
          >
            {c.cmd}
          </button>
        ))}
      </div>

      {/* Message feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div className="flex items-center gap-2 mb-1 px-1">
              <span className="text-xs text-[var(--text-muted)]">
                {m.role === 'user' ? 'You' : m.engine === 'groq_llama_3.3' ? 'Groq Llama 3.3' : 'Math Engine'}
              </span>
              {m.timestamp && <span className="mono text-[11px] text-[var(--text-muted)]">{m.timestamp}</span>}
            </div>
            <div
              className={`relative group max-w-[90%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed border ${
                m.role === 'user'
                  ? 'bg-[var(--surface-raised)] border-[var(--border-strong)] text-[var(--text-pri)]'
                  : 'bg-[var(--bg-deep)] border-[var(--border)] text-[var(--text-sec)]'
              }`}
            >
              <div className="whitespace-pre-wrap mono text-xs leading-relaxed">{m.content}</div>

              {m.role === 'assistant' && (
                <button
                  onClick={() => handleCopy(m.content, idx)}
                  className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity w-7 h-7 rounded-md flex items-center justify-center bg-[var(--surface-raised)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-pri)]"
                  title="Copy response"
                  aria-label="Copy response"
                >
                  {copiedIdx === idx ? (
                    <Check className="w-3.5 h-3.5 stroke-[1.5] text-[var(--success)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 stroke-[1.5]" />
                  )}
                </button>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-[var(--bg-deep)] border border-[var(--border)] text-xs text-[var(--text-muted)] mono">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 stroke-[1.5] animate-spin text-[var(--accent)]" />
              <span>Evaluating query</span>
            </div>
            <button
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--danger)] hover:opacity-80 transition-opacity"
            >
              <Square className="w-3 h-3 stroke-[1.5]" />
              <span>Stop</span>
            </button>
          </div>
        )}
        <div ref={scrollRef} />
      </div>

      {statusNote && (
        <div className="px-4 py-1.5 bg-[var(--bg-deep)] border-t border-[var(--border)] text-xs text-[var(--warn)] mono">
          {statusNote}
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          sendMessage()
        }}
        className="p-3 border-t border-[var(--border)] bg-[var(--bg-deep)] flex gap-2"
      >
        <div className="flex-1 flex items-center gap-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg px-3 h-10 focus-within:border-[var(--border-strong)] transition-colors">
          <ChevronRight className="w-4 h-4 stroke-[1.5] text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about forces, slopes, regressions, or this diagram"
            className="mono flex-1 bg-transparent text-xs text-[var(--text-pri)] placeholder-[var(--text-muted)] outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="btn-primary h-10 px-4 text-xs inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Send className="w-3.5 h-3.5 stroke-[1.5]" />
          <span>Run</span>
        </button>
      </form>
    </div>
  )
}
