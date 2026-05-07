import { useState, useCallback } from 'react'
import { Terminal } from './components/Terminal'
import { PromptInput } from './components/PromptInput'
import { FigmaOverlay } from './components/FigmaOverlay'
import { StatusBar } from './components/StatusBar'
import { useCLIConnection } from './hooks/useCLIConnection'
import { useFigmaDetect } from './hooks/useFigmaDetect'
import type { FigmaFrame } from './types'

function App() {
  const [showOverlay, setShowOverlay] = useState(false)
  const [figmaUrl, setFigmaUrl] = useState<string | null>(null)
  const [figmaFrames, setFigmaFrames] = useState<FigmaFrame[]>([])
  const [loading, setLoading] = useState(false)
  const { connected, messages, sendCommand, parseFigma } = useCLIConnection()
  const { isFigmaUrl } = useFigmaDetect()

  const handleSubmit = useCallback(async (input: string) => {
    if (isFigmaUrl(input)) {
      setFigmaUrl(input)
      setLoading(true)

      if (connected) {
        try {
          const result = await parseFigma(input)
          setFigmaFrames(result.frames)
          setShowOverlay(true)
        } catch {
          // 失败时用 mock 数据
          setFigmaFrames([])
          setShowOverlay(true)
        }
      } else {
        // 未连接后端，直接打开浮层（使用 mock 数据）
        setShowOverlay(true)
      }
      setLoading(false)
    } else {
      sendCommand(input)
    }
  }, [isFigmaUrl, sendCommand, connected, parseFigma])

  const handleOverlayClose = useCallback(() => {
    setShowOverlay(false)
    setFigmaUrl(null)
    setFigmaFrames([])
  }, [])

  const handlePlacement = useCallback((instruction: string) => {
    sendCommand(instruction)
    setShowOverlay(false)
    setFigmaUrl(null)
    setFigmaFrames([])
  }, [sendCommand])

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-5 py-3 border-b border-white/[0.06]">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center">
            <span className="text-sm font-bold">F</span>
          </div>
          <h1 className="text-sm font-medium text-zinc-300">Frontend Dev Agent</h1>
        </div>
        <StatusBar connected={connected} />
      </header>

      {/* Terminal Area */}
      <div className="flex-1 overflow-hidden">
        <Terminal messages={messages} />
      </div>

      {/* Loading indicator */}
      {loading && (
        <div className="px-5 py-2 text-xs text-violet-400 animate-pulse">
          🔍 正在解析 Figma 文件...
        </div>
      )}

      {/* Prompt Input */}
      <div className="p-4 border-t border-white/[0.06]">
        <PromptInput onSubmit={handleSubmit} disabled={loading} />
      </div>

      {/* Figma Overlay */}
      {showOverlay && figmaUrl && (
        <FigmaOverlay
          figmaUrl={figmaUrl}
          frames={figmaFrames}
          onClose={handleOverlayClose}
          onPlacement={handlePlacement}
        />
      )}
    </div>
  )
}

export default App
