import { Wifi, WifiOff } from 'lucide-react'

interface StatusBarProps {
  connected: boolean
}

export function StatusBar({ connected }: StatusBarProps) {
  return (
    <div className="flex items-center gap-2">
      <div className={`
        flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all
        ${connected
          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
          : 'bg-zinc-800 text-zinc-500 border border-zinc-700'
        }
      `}>
        <div className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-600'}`} />
        {connected
          ? <><Wifi size={12} /> CLI 已连接</>
          : <><WifiOff size={12} /> 演示模式</>
        }
      </div>
    </div>
  )
}
