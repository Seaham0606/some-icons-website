import { fetchSvg } from '@/lib/api'
import { renderVariableIcon } from '@/lib/variable-icon'
import { useVariableStore } from '@/stores/variableStore'
import type { Icon, IconStyle } from '@/types/icon'

/** The SVG to copy or download for one icon; variable icons use the current settings. */
export async function fetchIconSvg(icon: Icon, style: IconStyle): Promise<string> {
  const path = icon.files[style]
  if (!path) throw new Error(`No ${style} variant for ${icon.id}`)
  if (style !== 'variable') return fetchSvg(path)
  const [svg, data] = await Promise.all([
    fetchSvg(path),
    icon.files.round ? fetchSvg(icon.files.round) : undefined,
  ])
  return renderVariableIcon(svg, data, useVariableStore.getState())
}
