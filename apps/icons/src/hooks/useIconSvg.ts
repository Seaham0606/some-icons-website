import { useDeferredValue, useMemo } from 'react'
import { useSvgFetch } from '@/hooks/useSvgFetch'
import { renderVariableIcon } from '@/lib/variable-icon'
import { useVariableStore } from '@/stores/variableStore'
import { cornerDataPath, isVariableStyle, stylePath, type Icon, type IconStyle } from '@/types/icon'

/** `fetchIconSvg` for rendering: follows the variable settings as they change. */
export function useIconSvg(icon: Icon, style: IconStyle) {
  const isVariable = isVariableStyle(style)
  const dataPath = cornerDataPath(icon, style)
  const file = useSvgFetch(stylePath(icon, style))
  const data = useSvgFetch(dataPath)
  // settings only matter to variable icons, so others don't re-render with the sliders
  // deferred, so redrawing a grid of icons never holds up the slider being dragged
  const roundness = useDeferredValue(useVariableStore((s) => (isVariable ? s.roundness : 0)))
  const smoothing = useDeferredValue(useVariableStore((s) => (isVariable ? s.smoothing : 0)))
  const stroke = useDeferredValue(useVariableStore((s) => (isVariable ? s.stroke : 0)))
  const waiting = dataPath != null && data.data == null

  const rendered = useMemo(() => {
    if (!file.data || waiting) return { svg: undefined }
    if (!isVariable) return { svg: file.data }
    try {
      return { svg: renderVariableIcon(file.data, data.data, { roundness, smoothing, stroke }) }
    } catch (error) {
      console.error(`Could not draw ${icon.id}:`, error)
      return { svg: undefined, error }
    }
  }, [file.data, data.data, waiting, isVariable, roundness, smoothing, stroke, icon.id])

  return {
    svg: rendered.svg,
    isLoading: file.isLoading || data.isLoading,
    error: file.error ?? data.error ?? rendered.error,
  }
}
