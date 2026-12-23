"use client"

import * as React from "react"
import { cn } from "../../utils"

export interface SliderMark {
  value: number
  label: React.ReactNode
}

export interface SliderProps
  extends Omit<
    React.ComponentPropsWithoutRef<"input">,
    "type" | "className" | "children" | "value" | "min" | "max" | "onChange"
  > {
  className?: string
  value: number
  min: number
  max: number
  onValueChange: (value: number) => void
  /** Labelled positions under the track: click to jump there; dragging close sticks to them. */
  marks?: readonly SliderMark[]
  /** How close (in value units) a drag has to come to a mark to stick to it. */
  snapWithin?: number
}

/**
 * Slider — a range input with optional snap marks. Values between marks stay selectable,
 * and the keyboard never snaps, so arrow keys can step off a mark.
 */
export const Slider = React.forwardRef<HTMLInputElement, SliderProps>(function Slider(
  { className, value, min, max, onValueChange, marks, snapWithin = 0, disabled, ...inputProps },
  ref,
) {
  const dragging = React.useRef(false)
  const position = (v: number) => ({ "--ds-slider-at": (v - min) / (max - min) }) as React.CSSProperties

  return (
    <div className={cn("ds-slider", disabled && "ds-slider--disabled", className)} data-component="slider">
      <input
        step={1}
        {...inputProps}
        ref={ref}
        type="range"
        className="ds-slider__input"
        style={position(value)}
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onPointerDown={() => (dragging.current = true)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        onKeyDown={() => (dragging.current = false)}
        onChange={(e) => {
          const next = Number(e.target.value)
          const snap = dragging.current
            ? marks?.find((mark) => Math.abs(mark.value - next) <= snapWithin)
            : undefined
          onValueChange(snap ? snap.value : next)
        }}
      />
      {marks ? (
        <div className="ds-slider__marks">
          {marks.map((mark) => (
            <button
              key={mark.value}
              type="button"
              className="ds-slider__mark label-xs"
              style={position(mark.value)}
              disabled={disabled}
              onClick={() => onValueChange(mark.value)}
            >
              {mark.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
})
