"use client"

import * as React from "react"
import { cn } from "../../utils"

export interface SwitchProps
  extends Omit<React.ComponentPropsWithoutRef<"input">, "type" | "className" | "children"> {
  className?: string
}

/**
 * Switch — a pill track with a round thumb, for a setting that takes effect at once.
 * The colour of the on state is `--ds-switch-on`, the accent intent unless set.
 */
export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(function Switch(
  { className, disabled, ...inputProps },
  ref,
) {
  return (
    <label
      className={cn("ds-switch", disabled && "ds-switch--disabled", className)}
      data-component="switch"
    >
      <input
        ref={ref}
        type="checkbox"
        role="switch"
        className="ds-switch__input"
        disabled={disabled}
        {...inputProps}
      />
      <span className="ds-switch__track" aria-hidden>
        <span className="ds-switch__thumb" />
      </span>
    </label>
  )
})
