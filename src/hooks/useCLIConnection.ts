import { useState, useEffect, useCallback, useRef } from 'react'
import type { Message, FigmaFrame } from '../types'

const WS_URL = 'ws://127.0.0.1:3101'

export interface FigmaParseResult {
  fileKey: string
  fileName: string
  frames: FigmaFrame[]
}

export function useCLIConnection() {
  const [connected, setConnected] = useState(false)
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      type: 'system',
      content: '🚀 Frontend Dev Agent 已启动\n\n输入任意 prompt 操作项目文件，或粘贴 Figma 链接进入可视化编排模式。',
      timestamp: Date.now(),
    }
  ])
  const [figmaData, setFigmaData] = useState<FigmaParseResult | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>()
  const figmaResolveRef = useRef<((data: FigmaParseResult) => void) | null>(null)

  const connect = useCallback(() => {
    try {
      const ws = new WebSocket(WS_URL)

      ws.onopen = () => {
        setConnected(true)
        setMessages(prev => [...prev, {
          id: `sys-${Date.now()}`,
          type: 'system',
          content: '✅ CLI 后端已连接',
          timestamp: Date.now(),
        }])
      }

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)

          if (data.type === 'figma:parsed') {
            // Figma 解析结果
            setFigmaData(data.data)
            if (figmaResolveRef.current) {
              figmaResolveRef.current(data.data)
              figmaResolveRef.current = null
            }
            return
          }

          if (data.type === 'figma:detail') {
            // Frame 详情 - 暂存
            return
          }

          // 普通消息
          setMessages(prev => [...prev, {
            id: `msg-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            type: data.type || 'ai',
            content: data.content || data.data || '',
            timestamp: Date.now(),
          }])
        } catch {
          setMessages(prev => [...prev, {
            id: `raw-${Date.now()}`,
            type: 'ai',
            content: event.data,
            timestamp: Date.now(),
          }])
        }
      }

      ws.onclose = () => {
        setConnected(false)
        wsRef.current = null
        reconnectTimer.current = setTimeout(connect, 3000)
      }

      ws.onerror = () => {
        ws.close()
      }

      wsRef.current = ws
    } catch {
      reconnectTimer.current = setTimeout(connect, 3000)
    }
  }, [])

  useEffect(() => {
    connect()
    return () => {
      clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
    }
  }, [connect])

  const sendCommand = useCallback((command: string) => {
    setMessages(prev => [...prev, {
      id: `user-${Date.now()}`,
      type: 'user',
      content: command,
      timestamp: Date.now(),
    }])

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'command', content: command }))
    } else {
      setTimeout(() => {
        setMessages(prev => [...prev, {
          id: `demo-${Date.now()}`,
          type: 'ai',
          content: `[Demo] 收到指令: "${command}"\n\n后端未连接，启动后端: node server/index.js`,
          timestamp: Date.now(),
        }])
      }, 500)
    }
  }, [])

  /**
   * 发送 Figma URL 到后端解析，返回 Promise<FigmaParseResult>
   */
  const parseFigma = useCallback((url: string): Promise<FigmaParseResult> => {
    return new Promise((resolve, reject) => {
      if (wsRef.current?.readyState !== WebSocket.OPEN) {
        reject(new Error('后端未连接'))
        return
      }

      figmaResolveRef.current = resolve
      wsRef.current.send(JSON.stringify({ type: 'figma:parse', url }))

      // 超时 30s
      setTimeout(() => {
        if (figmaResolveRef.current) {
          figmaResolveRef.current = null
          reject(new Error('Figma 解析超时'))
        }
      }, 30000)
    })
  }, [])

  return { connected, messages, sendCommand, parseFigma, figmaData }
}
