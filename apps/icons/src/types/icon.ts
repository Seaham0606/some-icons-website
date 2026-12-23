export interface IconFile {
  outline?: string
  filled?: string
  color?: string
  /** Stroke-only drawing. */
  variable?: string
  /** `name.data.json` from the Icon Tool: corner radii for the variable drawing. */
  round?: string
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

export type IconStyle = 'outline' | 'filled' | 'color' | 'variable'
