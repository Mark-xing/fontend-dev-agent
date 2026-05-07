import { useDraggable } from '@dnd-kit/core'
import { Layers, GripVertical, Check } from 'lucide-react'
import type { FigmaFrame } from '../types'

interface DraggableFrameProps {
  frame: FigmaFrame
  isPlaced: boolean
}

export function DraggableFrame({ frame, isPlaced }: DraggableFrameProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: frame.id,
  })

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={`
        draggable-frame glass-panel-sm p-3 select-none
        ${isDragging ? 'dragging' : ''}
        ${isPlaced ? 'opacity-40 pointer-events-none' : ''}
      `}
    >
      {/* Thumbnail */}
      {frame.thumbnailUrl && (
        <div className="mb-2 rounded-lg overflow-hidden bg-zinc-900 border border-white/[0.04]">
          <img
            src={frame.thumbnailUrl}
            alt={frame.name}
            className="w-full h-24 object-cover object-top"
            loading="lazy"
          />
        </div>
      )}

      <div className="flex items-center gap-3">
        <div className="text-zinc-600">
          <GripVertical size={14} />
        </div>
        <div className={`
          w-8 h-8 rounded-lg flex items-center justify-center shrink-0
          ${isPlaced
            ? 'bg-emerald-500/20'
            : 'bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20'
          }
        `}>
          {isPlaced
            ? <Check size={14} className="text-emerald-400" />
            : <Layers size={14} className="text-violet-400" />
          }
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-zinc-200 truncate">{frame.name}</p>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            {frame.width} × {frame.height}
          </p>
        </div>
        {isPlaced && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-medium">
            已放置
          </span>
        )}
      </div>
    </div>
  )
}
