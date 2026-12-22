export interface IconFile {
  outline?: string
  filled?: string
  color?: string
  /** Stroke-only drawing. */
  variable?: string
  /** `.round.json` from the Icon Tool: lets the outline drawing be reshaped. */
  round?: string
}

export interface Icon {
  id: string
  /** Permanent 4-digit number, for internal reference. */
  num?: string
  category: string
  tags?: string[]
  files: IconFile
  /** Only a variable drawing exists, so the React package has no component for it. */
  noReact?: boolean
}

export interface IconIndex {
  icons: Icon[]
}

export type IconStyle = 'outline' | 'filled' | 'color'
