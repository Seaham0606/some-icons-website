"use client"

import * as React from "react"
import { cn } from "../../utils"
import { Button } from "../button"
import { useSlidingThumb } from "../use-sliding-thumb"
import { SomeIcon, type SomeIconStyle } from "../some-icon"

export interface SegmentedControlOption<T extends string | number> {
  readonly value: T
  /** Shown as the segment’s `Button` label (string or custom node from the app). */
  readonly label: React.ReactNode
  readonly leadingIcon?: string
  readonly trailingIcon?: string
}

export interface SegmentedControlProps<T extends string | number> {
  /** Accepts both mutable arrays and `as const` tuples (use `ReadonlyArray` for assignability). */
  options: ReadonlyArray<SegmentedControlOption<T>>
  value: T | null
  onChange: (value: T) => void
  className?: string
  hasError?: boolean
  /**
   * Only used when an option sets `leadingIcon` / `trailingIcon` (passed to `SomeIcon`).
   * Omit to use the design-system package default CDN base.
   */
  cdnBaseUrl?: string
  /**
   * Only used with `leadingIcon` / `trailingIcon` on options (`SomeIcon` style).
   * @default "outline"
   */
  segmentIconStyle?: SomeIconStyle
}

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  className,
  hasError = false,
  cdnBaseUrl,
  segmentIconStyle = "outline",
}: SegmentedControlProps<T>) {
  const root = React.useRef<HTMLDivElement>(null)
  const thumb = React.useRef<HTMLSpanElement>(null)


  // blocks slide behind the segments; the labels stay put
  useSlidingThumb(root, thumb, '[data-segment-selected="true"]')

  return (
    <div
      ref={root}
      className={cn("ds-segmentedControl", className)}
      data-component="segmented-control"
      data-has-error={hasError ? "true" : "false"}
      role="group"
    >
      <span ref={thumb} className="ds-segmentedControl__thumb" aria-hidden />
      {options.map((option, index) => {
        const isSelected = value === option.value
        const showLeadingSlot = Boolean(option.leadingIcon)
        const showTrailingSlot = Boolean(option.trailingIcon)

        return (
          <React.Fragment key={String(option.value)}>
            {index > 0 ? (
              <div
                className="ds-segmentedControl__dividerWrap"
                aria-hidden
              >
                <div className="ds-segmentedControl__divider" />
              </div>
            ) : null}
            <Button
              type="button"
              variant="transparent"
              size="md"
              radius="md"
              fullWidth={false}
              data-segment-selected={isSelected ? "true" : "false"}
              className="ds-segmentedControl__segment"
              onClick={() => onChange(option.value)}
              leadingSlot={
                showLeadingSlot ? (
                  <SomeIcon
                    iconName={option.leadingIcon!}
                    iconStyle={segmentIconStyle}
                    cdnBaseUrl={cdnBaseUrl}
                    iconSize="sm"
                    padding="050"
                  />
                ) : undefined
              }
              trailingSlot={
                showTrailingSlot ? (
                  <SomeIcon
                    iconName={option.trailingIcon!}
                    iconStyle={segmentIconStyle}
                    cdnBaseUrl={cdnBaseUrl}
                    iconSize="sm"
                    padding="050"
                  />
                ) : undefined
              }
            >
              {option.label}
            </Button>
          </React.Fragment>
        )
      })}
    </div>
  )
}
