"use client"

/**
 * DropdownMenu — vertical stack wrapper for {@link Button} rows used as dropdown options.
 *
 * **Not the floating shell:** with `variant="overlay"`, {@link Dropdown} already portals
 * `.ds-dropdown__menuOverlay`. Place `DropdownMenu` inside `panelSlot`, then full-width
 * `variant="transparent"` buttons with {@link dropdownMenuOptionClassName}.
 *
 * For rows with a leading icon, label, and optional trailing control (e.g. checkbox),
 * use `DropdownOption` from the same package export surface as `Dropdown`.
 */

import * as React from "react"
import { cn } from "../../utils"
import { useSlidingThumb } from "../use-sliding-thumb"

export interface DropdownMenuProps extends React.HTMLAttributes<HTMLDivElement> {
  /** A block behind the selected `DropdownOption` that slides to the next one. */
  slidingSelection?: boolean
}

export function DropdownMenu({
  className,
  slidingSelection = false,
  children,
  ...rest
}: DropdownMenuProps) {
  return (
    <div
      className={cn("ds-dropdownMenu", className)}
      data-component="dropdown-menu"
      {...rest}
    >
      {slidingSelection ? <SlidingTrack>{children}</SlidingTrack> : children}
    </div>
  )
}

function SlidingTrack({ children }: { children: React.ReactNode }) {
  const root = React.useRef<HTMLDivElement>(null)
  const thumb = React.useRef<HTMLSpanElement>(null)
  useSlidingThumb(root, thumb, '[data-dropdown-option-selected="true"]')

  return (
    <div ref={root} className="ds-dropdownMenu__track">
      <span ref={thumb} className="ds-dropdownMenu__thumb" aria-hidden />
      {children}
    </div>
  )
}

export interface DropdownMenuDividerProps
  extends React.HTMLAttributes<HTMLDivElement> {}

export function DropdownMenuDivider({ className, ...rest }: DropdownMenuDividerProps) {
  return (
    <div
      className={cn("ds-dropdownMenu__divider", className)}
      aria-hidden
      {...rest}
    />
  )
}

/** Full-width transparent {@link Button} row inside {@link DropdownMenu} (layout + selected surface). */
export const dropdownMenuOptionClassName = "ds-dropdownMenu__option" as const
