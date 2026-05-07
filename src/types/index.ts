export interface Message {
  id: string
  type: 'user' | 'system' | 'ai' | 'error'
  content: string
  timestamp: number
}

export interface FigmaFrame {
  id: string
  name: string
  thumbnailUrl: string
  width: number
  height: number
}

export interface PageSection {
  id: string
  name: string
  rect: { x: number; y: number; width: number; height: number }
  tag: string
}

export interface PlacementInstruction {
  figmaFrame: FigmaFrame
  targetSection: PageSection
  action: 'replace' | 'insert-before' | 'insert-after' | 'insert-inside'
}
