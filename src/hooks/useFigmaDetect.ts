import { useCallback } from 'react'

const FIGMA_URL_PATTERN = /https?:\/\/([\w.-]+\.)?figma\.com\/(file|design|proto|board)\/[\w-]+/i

export function useFigmaDetect() {
  const isFigmaUrl = useCallback((input: string): boolean => {
    return FIGMA_URL_PATTERN.test(input.trim())
  }, [])

  const parseFigmaUrl = useCallback((url: string) => {
    const match = url.match(/figma\.com\/(file|design)\/([a-zA-Z0-9]+)/)
    if (!match) return null
    return {
      type: match[1],
      fileKey: match[2],
    }
  }, [])

  return { isFigmaUrl, parseFigmaUrl }
}
