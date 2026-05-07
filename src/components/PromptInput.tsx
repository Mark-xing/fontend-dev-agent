import { useState, useRef, useCallback, useEffect } from 'react'
import { Send, PenTool, Terminal } from 'lucide-react'

interface PromptInputProps {
  onSubmit: (input: string) => void
  disabled?: boolean
}

const FIGMA_PATTERN = /https?:\/\/([\w.-]+\.)?figma\.com\/(file|design|proto|board)\/[\w-]+/i

export function PromptInput({ onSubmit, disabled }: PromptInputProps) {
  const [value, setValue] = useState('')
  const [isFigma, setIsFigma] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setIsFigma(FIGMA_PATTERN.test(value))
  }, [value])

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim()
    if (!trimmed) return
    onSubmit(trimmed)
    setValue('')
  }, [value, onSubmit])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }, [handleSubmit])

  return (
    <div className={`
      relative flex items-end gap-3 p-4 rounded-2xl transition-all duration-300
      ${isFigma
        ? 'bg-violet-500/[0.06] border border-violet-500/20 shadow-[0_0_30px_rgba(139,92,246,0.1)]'
        : 'bg-white/[0.03] border border-white/[0.06] hover:border-white/[0.1]'
      }
    `}>
      {/* Mode indicator */}
      <div className={`
        flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-300
        ${isFigma
          ? 'bg-violet-500/20 text-violet-400'
          : 'bg-white/[0.05] text-zinc-500'
        }
      `}>
        {isFigma ? <PenTool size={18} /> : <Terminal size={18} />}
      </div>

      {/* Input */}
      <textarea
        ref={inputRef}
        value={value}
        onChange={e => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={isFigma
          ? '检测到 Figma 链接，按 Enter 进入可视化编排...'
          : '输入 prompt 操作项目，或粘贴 Figma 链接...'
        }
        disabled={disabled}
        rows={1}
        className="
          flex-1 bg-transparent border-none outline-none resize-none
          text-sm text-zinc-200 placeholder:text-zinc-600
          min-h-[36px] max-h-[120px] py-2
          disabled:opacity-50 disabled:cursor-not-allowed
        "
        style={{ fieldSizing: 'content' } as React.CSSProperties}
      />

      {/* Submit button */}
      <button
        onClick={handleSubmit}
        disabled={disabled || !value.trim()}
        className={`
          flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-200
          disabled:opacity-30 disabled:cursor-not-allowed
          ${isFigma
            ? 'bg-violet-500 hover:bg-violet-400 text-white shadow-lg shadow-violet-500/25'
            : 'bg-blue-500 hover:bg-blue-400 text-white shadow-lg shadow-blue-500/25'
          }
          ${value.trim() ? 'scale-100' : 'scale-90 opacity-50'}
        `}
      >
        <Send size={16} />
      </button>

      {/* Figma mode badge */}
      {isFigma && (
        <div className="absolute -top-2.5 left-4 px-2 py-0.5 rounded-md bg-violet-500/20 border border-violet-500/30">
          <span className="text-[10px] font-medium text-violet-400 uppercase tracking-wider">
            Figma Design Mode
          </span>
        </div>
      )}
    </div>
  )
}
