import { useDroppable } from '@dnd-kit/core'
import { Layout, X, Layers } from 'lucide-react'
import type { FigmaFrame, PageSection } from '../types'

interface DropZoneProps {
  section: PageSection
  placement?: FigmaFrame
  onRemove: () => void
}

export function DropZone({ section, placement, onRemove }: DropZoneProps) {
  const { isOver, setNodeRef } = useDroppable({
    id: section.id,
  })

  return (
    <div
      ref={setNodeRef}
      className={`
        drop-zone p-4 transition-all duration-200 min-h-[72px]
        ${isOver ? 'over' : ''}
        ${placement ? 'border-emerald-500/30 bg-emerald-500/[0.03]' : ''}
      `}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`
            w-8 h-8 rounded-lg flex items-center justify-center
            ${placement ? 'bg-emerald-500/20' : 'bg-white/[0.05]'}
          `}>
            <Layout size={14} className={placement ? 'text-emerald-400' : 'text-zinc-500'} />
          </div>
          <div>
            <p className="text-sm font-medium text-zinc-300">{section.name}</p>
            <p className="text-[11px] text-zinc-600 mt-0.5">
              &lt;{section.tag}&gt; · {section.rect.width}% width
            </p>
          </div>
        </div>

        {placement && (
          <button
            onClick={onRemove}
            className="w-6 h-6 rounded-md bg-white/[0.05] hover:bg-red-500/20 flex items-center justify-center transition-colors group"
          >
            <X size={12} className="text-zinc-500 group-hover:text-red-400" />
          </button>
        )}
      </div>

      {/* Placed frame indicator */}
      {placement && (
        <div className="mt-3 ml-11 flex items-center gap-2 px-3 py-2 rounded-lg bg-violet-500/[0.08] border border-violet-500/20">
          <Layers size={12} className="text-violet-400" />
          <span className="text-xs text-violet-300 font-medium">{placement.name}</span>
          <span className="text-[10px] text-zinc-500 ml-auto">
            {placement.width}×{placement.height}
          </span>
        </div>
      )}

      {/* Empty state */}
      {!placement && isOver && (
        <div className="mt-3 ml-11 text-xs text-blue-400 animate-pulse">
          释放以放置到此区域
        </div>
      )}
    </div>
  )
}
