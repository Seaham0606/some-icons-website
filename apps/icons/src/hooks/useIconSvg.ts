import { useDeferredValue, useMemo } from 'react'
import { useSvgFetch } from '@/hooks/useSvgFetch'
import { renderVariableIcon } from '@/lib/variable-icon'
import { useVariableStore } from '@/stores/variableStore'
import type { Icon, IconStyle } from '@/types/icon'

/** `fetchIconSvg` for rendering: follows the variable settings as they change. */
export function useIconSvg(icon: Icon, style: IconStyle) {
  const isVariable = style === 'variable'
  const dataPath = isVariable ? icon.files.round : undefined
  const file = useSvgFetch(icon.files[style])
  const data = useSvgFetch(dataPath)
  // settings only matter to variable icons, so others don't re-render with the sliders
  // deferred, so redrawing a grid of icons never holds up the slider being dragged
  const roundness = useDeferredValue(useVariableStore((s) => (isVariable ? s.roundness : 0)))
  const squircle = useDeferredValue(useVariableStore((s) => isVariable && s.squircle))
  const smoothing = useDeferredValue(useVariableStore((s) => (isVariable ? s.smoothing : 0)))
  const stroke = useDeferredValue(useVariableStore((s) => (isVariable ? s.stroke : 0)))
  const waiting = dataPath != null && data.data == null

  const rendered = useMemo(() => {
    if (!file.data || waiting) return { svg: undefined }
    if (!isVariable) return { svg: file.data }
    try {
      return { svg: renderVariableIcon(file.data, data.data, { roundness, squircle, smoothing, stroke }) }
    } catch (error) {
      console.error(`Could not draw ${icon.id}:`, error)
      return { svg: undefined, error }
    }
  }, [file.data, data.data, waiting, isVariable, roundness, squircle, smoothing, stroke, icon.id])

  return {
    svg: rendered.svg,
    isLoading: file.isLoading || data.isLoading,
    error: file.error ?? data.error ?? rendered.error,
  }
}
