import { useEffect, useRef } from 'react'
import { User, Bot, AlertCircle, Info } from 'lucide-react'
import type { Message } from '../types'

interface TerminalProps {
  messages: Message[]
}

export function Terminal({ messages }: TerminalProps) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      {messages.map(msg => (
        <MessageBubble key={msg.id} message={msg} />
      ))}
      <div ref={bottomRef} />
    </div>
  )
}

function MessageBubble({ message }: { message: Message }) {
  const { type, content, timestamp } = message

  const config = {
    user: {
      icon: <User size={14} />,
      iconBg: 'bg-blue-500/20 text-blue-400',
      bubble: 'bg-blue-500/[0.08] border-blue-500/20',
      label: 'You',
    },
    ai: {
      icon: <Bot size={14} />,
      iconBg: 'bg-emerald-500/20 text-emerald-400',
      bubble: 'bg-white/[0.02] border-white/[0.06]',
      label: 'Agent',
    },
    system: {
      icon: <Info size={14} />,
      iconBg: 'bg-zinc-500/20 text-zinc-400',
      bubble: 'bg-white/[0.02] border-white/[0.04]',
      label: 'System',
    },
    error: {
      icon: <AlertCircle size={14} />,
      iconBg: 'bg-red-500/20 text-red-400',
      bubble: 'bg-red-500/[0.05] border-red-500/20',
      label: 'Error',
    },
  }[type]

  const time = new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <div className="animate-fade-in">
      <div className="flex items-center gap-2 mb-1.5">
        <div className={`w-5 h-5 rounded-md flex items-center justify-center ${config.iconBg}`}>
          {config.icon}
        </div>
        <span className="text-xs font-medium text-zinc-500">{config.label}</span>
        <span className="text-[10px] text-zinc-700">{time}</span>
      </div>
      <div className={`
        ml-7 px-4 py-3 rounded-xl border text-sm leading-relaxed whitespace-pre-wrap
        ${config.bubble}
      `}>
        {content}
      </div>
    </div>
  )
}
