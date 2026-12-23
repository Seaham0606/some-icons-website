"use client"

import * as React from "react"
import gsap from "gsap"
import { cn } from "../../utils"

export interface SliderProps
  extends Omit<
    React.ComponentPropsWithoutRef<"input">,
    "type" | "className" | "children" | "value" | "min" | "max" | "onChange"
  > {
  className?: string
  /** Shown inside the track, on the left. Also names the control. */
  label: string
  value: number
  /** Shown inside the track, on the right. @default the value */
  valueText?: string
  min: number
  max: number
  onValueChange: (value: number) => void
  /** Values a drag sticks to when it comes close; those inside the range show as dots. */
  marks?: readonly number[]
  /** How close (in value units) a drag has to come to a mark to stick to it. */
  snapWithin?: number
  /** Double-clicking the slider returns to this value. */
  resetValue?: number
}

/**
 * Slider — an input-shaped track with its label and value inside, over a native range input. Values between
 * marks stay selectable, and the keyboard never snaps, so arrow keys can step off a mark.
 */
export const Slider = React.forwardRef<HTMLInputElement, SliderProps>(function Slider(
  {
    className,
    label,
    value,
    valueText = String(value),
    min,
    max,
    onValueChange,
    marks,
    snapWithin = 0,
    resetValue,
    disabled,
    ...inputProps
  },
  ref,
) {
  const dragging = React.useRef(false)
  const root = React.useRef<HTMLDivElement>(null)
  const placed = React.useRef(false)
  const position = (v: number) => ({ "--ds-slider-at": (v - min) / (max - min) }) as React.CSSProperties

  const at = (value - min) / (max - min)
  const snapped = marks?.includes(value) ?? false

  // GSAP owns --ds-slider-at on the root: it eases after the pointer, and springs onto a mark
  React.useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!placed.current || still) {
      placed.current = true
      gsap.set(element, { "--ds-slider-at": at })
      return
    }
    gsap.to(element, {
      "--ds-slider-at": at,
      duration: snapped ? 0.35 : 0.15,
      ease: snapped ? "back.out(2.5)" : "power2.out",
      overwrite: true,
    })
    const thumb = element.querySelector(".ds-slider__thumb")
    if (snapped && thumb) {
      gsap.fromTo(thumb, { scaleY: 1.35 }, { scaleY: 1, duration: 0.35, ease: "power2.out", overwrite: true })
    }
  }, [at, snapped])

  return (
    <div
      className={cn("ds-slider", disabled && "ds-slider--disabled", className)}
      data-component="slider"
      data-snapped={snapped || undefined}
      ref={root}
    >
      <span className="ds-slider__fill" aria-hidden />
      {marks
        ?.filter((mark) => mark > min && mark < max)
        .map((mark) => (
          <span key={mark} className="ds-slider__dot" style={position(mark)} aria-hidden />
        ))}
      <span className="ds-slider__label label-sm" aria-hidden>
        {label}
      </span>
      <span className="ds-slider__value label-sm" aria-hidden>
        {valueText}
      </span>
      <span className="ds-slider__thumb" aria-hidden />
      <input
        step={1}
        aria-label={label}
        aria-valuetext={valueText}
        {...inputProps}
        ref={ref}
        type="range"
        className="ds-slider__input"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onPointerDown={() => (dragging.current = true)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        onKeyDown={() => (dragging.current = false)}
        onDoubleClick={() => {
          if (resetValue !== undefined) onValueChange(resetValue)
        }}
        onChange={(e) => {
          const next = Number(e.target.value)
          const snap = dragging.current
            ? marks?.find((mark) => Math.abs(mark - next) <= snapWithin)
            : undefined
          onValueChange(snap ?? next)
        }}
      />
    </div>
  )
})
