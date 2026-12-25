import { fetchSvg } from '@/lib/api'
import { renderVariableIcon } from '@/lib/variable-icon'
import { useVariableStore } from '@/stores/variableStore'
import { cornerDataPath, isVariableStyle, stylePath, type Icon, type IconStyle } from '@/types/icon'

/** The SVG to copy or download for one icon; variable icons use the current settings. */
export async function fetchIconSvg(icon: Icon, style: IconStyle): Promise<string> {
  const path = stylePath(icon, style)
  if (!path) throw new Error(`No ${style} variant for ${icon.id}`)
  if (!isVariableStyle(style)) return fetchSvg(path)
  const dataPath = cornerDataPath(icon, style)
  const [svg, data] = await Promise.all([fetchSvg(path), dataPath ? fetchSvg(dataPath) : undefined])
  return renderVariableIcon(svg, data, useVariableStore.getState())
}
