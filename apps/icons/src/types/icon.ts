import type { StyleId } from '../lib/icon-core/styles'
export interface IconFile {
  line?: string
  fill?: string
  color?: string
  /** Stroke-only drawing. */
  variableLine?: string
  /** The variable drawing of the fill icon: black shapes, white cut-outs. */
  variableFill?: string
  /** `name.data.json` from the Icon Tool: corner radii for the Variable/Line drawing. */
  roundLine?: string
  /** The same for the Variable/Fill drawing. */
  roundFill?: string
}

export interface Icon {
  id: string
  category: string
  tags?: string[]
  files: IconFile
}

export interface IconIndex {
  icons: Icon[]
}

export type IconStyle = StyleId

export const isVariableStyle = (style: IconStyle) =>
  style === 'variableLine' || style === 'variableFill'

/**
 * The drawing a style shows. An icon with no Variable/Fill drawing shows its Variable/Line one
 * under Fill, as the Fill set does with the Line icons it has no drawing for.
 */
export const stylePath = ({ files }: Icon, style: IconStyle) =>
  style === 'variableFill' ? (files.variableFill ?? files.variableLine) : files[style]

/** The corner radii that go with a variable style's drawing, if the icon has any. */
export const cornerDataPath = ({ files }: Icon, style: IconStyle) => {
  if (!isVariableStyle(style)) return undefined
  return style === 'variableFill' && files.variableFill ? files.roundFill : files.roundLine
}
