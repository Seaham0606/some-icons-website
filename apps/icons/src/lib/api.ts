import { CDN_BASE_URL } from './constants'
import type { Icon, IconIndex } from '@/types/icon'
import type { ChangelogIndex } from '@/types/changelog'

export async function fetchIconIndex(): Promise<IconIndex> {
  const response = await fetch(`${CDN_BASE_URL}index.json`)
  if (!response.ok) {
    throw new Error('Failed to fetch icon index')
  }
  const index: IconIndex = await response.json()
  return { ...index, icons: index.icons.map(withVariable) }
}

/**
 * A variable drawing is the stroke source of the outline one, so it takes the outline
 * style's place (and filled's, where that has no drawing of its own).
 */
function withVariable(icon: Icon): Icon {
  const { variable, outline, filled } = icon.files
  if (!variable) return icon
  return {
    ...icon,
    noReact: !outline && !filled,
    files: {
      ...icon.files,
      outline: variable,
      filled: !filled || filled === outline ? variable : filled,
    },
  }
}

export async function fetchSvg(path: string): Promise<string> {
  const response = await fetch(`${CDN_BASE_URL}${path}`)
  if (!response.ok) {
    throw new Error(`Failed to fetch SVG: ${path}`)
  }
  return response.text()
}

export async function fetchChangelogIndex(): Promise<ChangelogIndex> {
  const response = await fetch('/assets/js/changelog-index.json', { cache: 'no-store' })
  if (!response.ok) {
    throw new Error('Failed to fetch changelog')
  }
  return response.json()
}
