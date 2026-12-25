"use client"

import * as React from "react"
import { cn } from "../../utils"
import { SomeIcon } from "../some-icon"

/** One tone for now; more states will each take their own accent. */
export type AlertVariant = "neutral"

export interface AlertProps {
  className?: string
  variant?: AlertVariant
  /** CDN icon id shown left of the message. */
  iconName?: string
  cdnBaseUrl?: string
  children: React.ReactNode
}

/** Alert — a boxed message with an optional icon to its left. */
export function Alert({
  className,
  variant = "neutral",
  iconName = "information-circle",
  cdnBaseUrl,
  children,
}: AlertProps) {
  return (
    <div className={cn("ds-alert", className)} data-variant={variant} data-component="alert" role="note">
      <span className="ds-alert__iconSlot" aria-hidden>
        <SomeIcon iconName={iconName} cdnBaseUrl={cdnBaseUrl} iconSize="xs" />
      </span>
      <p className="ds-alert__message">{children}</p>
    </div>
  )
}
