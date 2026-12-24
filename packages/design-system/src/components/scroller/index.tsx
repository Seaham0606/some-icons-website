"use client"

import * as React from "react"
import { cn } from "../../utils"
import { SomeIcon } from "../some-icon"

export interface ScrollerProps {
  className?: string
  /** What pressing it does, for screen readers. */
  label?: string
  iconName?: string
  cdnBaseUrl?: string
  /** Faded out and out of the tab order when false. */
  visible?: boolean
  onClick: () => void
}

/** Scroller — a short, low button that says there is more below and takes you there. */
export function Scroller({
  className,
  label = "Scroll to the end",
  iconName = "arrow-down-chevron",
  cdnBaseUrl,
  visible = true,
  onClick,
}: ScrollerProps) {
  return (
    <button
      type="button"
      className={cn("ds-scroller", visible && "ds-scroller--visible", className)}
      data-component="scroller"
      aria-label={label}
      aria-hidden={!visible || undefined}
      tabIndex={visible ? undefined : -1}
      onClick={onClick}
    >
      <SomeIcon iconName={iconName} iconStyle="outline" cdnBaseUrl={cdnBaseUrl} iconSize="sm" />
    </button>
  )
}
