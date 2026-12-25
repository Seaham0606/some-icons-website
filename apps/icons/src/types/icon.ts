export interface IconFile {
  outline?: string
  filled?: string
  color?: string
  /** Stroke-only drawing. */
  variable?: string
  /** The variable drawing of the filled icon: black shapes, white cut-outs. */
  variableFilled?: string
  /** `name.data.json` from the Icon Tool: corner radii for the variable drawing. */
  round?: string
  /** The same for the filled drawing. */
  roundFilled?: string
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

export type IconStyle = 'outline' | 'filled' | 'color' | 'variable' | 'variableFilled'

export const isVariableStyle = (style: IconStyle) =>
  style === 'variable' || style === 'variableFilled'

/** The corner radii that go with a variable style's drawing, if the icon has any. */
export const cornerDataPath = (icon: Icon, style: IconStyle) =>
  style === 'variable' ? icon.files.round : style === 'variableFilled' ? icon.files.roundFilled : undefined
