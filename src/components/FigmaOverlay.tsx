import { useState, useCallback } from 'react'
import {
  DndContext,
  DragOverlay,
  pointerWithin,
} from '@dnd-kit/core'
import type {
  DragEndEvent,
  DragStartEvent,
} from '@dnd-kit/core'
import { X, Layers, MousePointerClick, Sparkles } from 'lucide-react'
import { DraggableFrame } from './DraggableFrame'
import { DropZone } from './DropZone'
import type { FigmaFrame, PageSection } from '../types'

interface FigmaOverlayProps {
  figmaUrl: string
  frames?: FigmaFrame[]
  onClose: () => void
  onPlacement: (instruction: string) => void
}

// Demo fallback data
const MOCK_FRAMES: FigmaFrame[] = [
  { id: 'frame-1', name: 'Hero Section', thumbnailUrl: '', width: 1440, height: 680 },
  { id: 'frame-2', name: 'Features Grid', thumbnailUrl: '', width: 1440, height: 520 },
  { id: 'frame-3', name: 'Pricing Table', thumbnailUrl: '', width: 1440, height: 600 },
  { id: 'frame-4', name: 'Testimonials', thumbnailUrl: '', width: 1440, height: 400 },
  { id: 'frame-5', name: 'CTA Banner', thumbnailUrl: '', width: 1440, height: 300 },
  { id: 'frame-6', name: 'Footer', thumbnailUrl: '', width: 1440, height: 320 },
]

// 页面版块（实际中从截图 + AI 分析获取）
const MOCK_SECTIONS: PageSection[] = [
  { id: 'sec-header', name: 'Header / Navigation', rect: { x: 0, y: 0, width: 100, height: 8 }, tag: 'header' },
  { id: 'sec-hero', name: 'Hero Area', rect: { x: 0, y: 8, width: 100, height: 30 }, tag: 'section' },
  { id: 'sec-main', name: 'Main Content', rect: { x: 0, y: 38, width: 100, height: 35 }, tag: 'main' },
  { id: 'sec-sidebar', name: 'Sidebar', rect: { x: 75, y: 38, width: 25, height: 35 }, tag: 'aside' },
  { id: 'sec-footer', name: 'Footer', rect: { x: 0, y: 73, width: 100, height: 15 }, tag: 'footer' },
]

export function FigmaOverlay({ figmaUrl, frames, onClose, onPlacement }: FigmaOverlayProps) {
  const actualFrames = frames && frames.length > 0 ? frames : MOCK_FRAMES
  const [activeFrame, setActiveFrame] = useState<FigmaFrame | null>(null)
  const [placements, setPlacements] = useState<Record<string, FigmaFrame>>({})
  const [generating, setGenerating] = useState(false)

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const frame = actualFrames.find(f => f.id === event.active.id)
    if (frame) setActiveFrame(frame)
  }, [actualFrames])

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    setActiveFrame(null)
    const { active, over } = event
    if (!over) return

    const frame = actualFrames.find(f => f.id === active.id)
    if (frame) {
      setPlacements(prev => ({ ...prev, [over.id as string]: frame }))
    }
  }, [actualFrames])

  const handleGenerate = useCallback(() => {
    if (Object.keys(placements).length === 0) return

    setGenerating(true)

    const instructions = Object.entries(placements).map(([sectionId, frame]) => {
      const section = MOCK_SECTIONS.find(s => s.id === sectionId)
      return `将 Figma "${frame.name}" (${frame.width}x${frame.height}) 放置到页面 "${section?.name}" 区域`
    }).join('\n')

    const fullInstruction = `基于 Figma 文件 ${figmaUrl}，执行以下布局操作：\n${instructions}\n\n请根据 Figma 设计元素生成对应的 React 组件代码。`

    setTimeout(() => {
      onPlacement(fullInstruction)
      setGenerating(false)
    }, 800)
  }, [placements, figmaUrl, onPlacement])

  const removePlacement = useCallback((sectionId: string) => {
    setPlacements(prev => {
      const next = { ...prev }
      delete next[sectionId]
      return next
    })
  }, [])

  return (
    <div className="overlay-backdrop flex items-center justify-center p-8">
      <div className="glass-panel w-full max-w-[1200px] h-[85vh] flex flex-col animate-slide-up overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center">
              <Layers size={16} className="text-violet-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-200">可视化编排</h2>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                {frames && frames.length > 0
                  ? `已加载 ${frames.length} 个 Figma 版块 · 拖拽到目标位置`
                  : '拖拽 Figma 版块到页面目标位置 (Demo 数据)'
                }
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {Object.keys(placements).length > 0 && (
              <button
                onClick={handleGenerate}
                disabled={generating}
                className="
                  flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium
                  bg-gradient-to-r from-blue-500 to-violet-500 text-white
                  hover:from-blue-400 hover:to-violet-400
                  shadow-lg shadow-blue-500/20 transition-all
                  disabled:opacity-50 disabled:cursor-not-allowed
                "
              >
                <Sparkles size={14} />
                {generating ? '生成中...' : `生成代码 (${Object.keys(placements).length})`}
              </button>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] flex items-center justify-center transition-colors"
            >
              <X size={16} className="text-zinc-400" />
            </button>
          </div>
        </div>

        {/* Content */}
        <DndContext
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          collisionDetection={pointerWithin}
        >
          <div className="flex-1 flex overflow-hidden">
            {/* Left: Page sections (drop zones) */}
            <div className="flex-1 p-6 overflow-y-auto border-r border-white/[0.06]">
              <div className="flex items-center gap-2 mb-4">
                <MousePointerClick size={14} className="text-zinc-500" />
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  页面版块 · 放置目标
                </span>
              </div>
              <div className="space-y-3">
                {MOCK_SECTIONS.map(section => (
                  <DropZone
                    key={section.id}
                    section={section}
                    placement={placements[section.id]}
                    onRemove={() => removePlacement(section.id)}
                  />
                ))}
              </div>
            </div>

            {/* Right: Figma frames (draggable) */}
            <div className="w-[380px] p-6 overflow-y-auto">
              <div className="flex items-center gap-2 mb-4">
                <Layers size={14} className="text-violet-400" />
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">
                  Figma 版块 · 可拖拽
                </span>
              </div>
              <div className="space-y-3">
                {actualFrames.map(frame => (
                  <DraggableFrame
                    key={frame.id}
                    frame={frame}
                    isPlaced={Object.values(placements).some(p => p.id === frame.id)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Drag overlay */}
          <DragOverlay>
            {activeFrame && (
              <div className="glass-panel-sm px-4 py-3 w-[300px] opacity-90 rotate-2 scale-105">
                <div className="flex items-center gap-3">
                  {activeFrame.thumbnailUrl ? (
                    <img
                      src={activeFrame.thumbnailUrl}
                      alt={activeFrame.name}
                      className="w-12 h-12 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30 flex items-center justify-center">
                      <Layers size={16} className="text-violet-300" />
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-medium text-zinc-200">{activeFrame.name}</p>
                    <p className="text-[11px] text-zinc-500">{activeFrame.width} × {activeFrame.height}</p>
                  </div>
                </div>
              </div>
            )}
          </DragOverlay>
        </DndContext>
      </div>
    </div>
  )
}
