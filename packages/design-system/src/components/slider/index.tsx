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
  /** Names the control. Not drawn: put a visible one above, as with `InputField`. */
  label: string
  value: number
  /** How the value reads out, drawn beside the thumb. @default the value */
  valueText?: string
  min: number
  max: number
  onValueChange: (value: number) => void
  /** Values a drag sticks to when it comes close; each shows as a faint bar. */
  marks?: readonly number[]
  /** How close (in value units) a drag has to come to a mark to stick to it. */
  snapWithin?: number
  /** Double-clicking the slider returns to this value. */
  resetValue?: number
}

/**
 * Slider — an input-shaped track, over a native range input. Values between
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
  const readout = React.useRef<HTMLSpanElement>(null)
  const position = (v: number) => ({ "--ds-slider-at": (v - min) / (max - min) }) as React.CSSProperties

  const at = (value - min) / (max - min)
  const snapped = marks?.includes(value) ?? false

  // The value sits left of the thumb, or right of it where the left has no room; a mark it
  // would cover is hidden. Measured again when the slider gets a width (a panel opening).
  React.useLayoutEffect(() => {
    const element = root.current
    const text = readout.current
    if (!element || !text) return
    const place = () => {
      const style = getComputedStyle(element)
      const inset = parseFloat(style.getPropertyValue("--ds-slider-inset"))
      const gap = parseFloat(style.getPropertyValue("--ds-slider-gap"))
      const track = element.clientWidth - 2 * inset
      const thumb = inset + at * track
      const left = thumb - gap - text.offsetWidth >= inset
      text.dataset.side = left ? "left" : "right"
      const start = left ? thumb - gap - text.offsetWidth : thumb + inset + 8
      element.querySelectorAll<HTMLElement>(".ds-slider__mark").forEach((mark) => {
        const x = inset + Number(mark.style.getPropertyValue("--ds-slider-at")) * track
        mark.style.visibility = x > start - gap && x < start + text.offsetWidth + gap ? "hidden" : ""
      })
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(element)
    return () => observer.disconnect()
  }, [at, valueText, marks])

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
      ease: snapped ? "back.out(1.1)" : "power2.out",
      overwrite: true,
    })
    const thumb = element.querySelector(".ds-slider__thumb")
    if (snapped && thumb) {
      gsap.fromTo(thumb, { scaleY: 1.08 }, { scaleY: 1, duration: 0.35, ease: "power2.out", overwrite: true })
    }
  }, [at, snapped])

  // The native input covers the whole track, so the cursor is told what is under it:
  // the handle (resize), a mark (pointer), or the bare track (the plain arrow).
  const pointAt = (e: React.PointerEvent<HTMLInputElement>) => {
    const element = root.current
    if (!element) return
    const distance = (part: Element) => {
      const box = part.getBoundingClientRect()
      return Math.abs(e.clientX - (box.left + box.width / 2))
    }
    const thumb = element.querySelector(".ds-slider__thumb")
    const onThumb = dragging.current || (thumb !== null && distance(thumb) <= 8)
    const onMark = Array.from(element.querySelectorAll(".ds-slider__mark")).some(
      (mark) => distance(mark) <= 6,
    )
    e.currentTarget.dataset.over = onThumb ? "thumb" : onMark ? "mark" : "track"
  }

  return (
    <div
      className={cn("ds-slider", disabled && "ds-slider--disabled", className)}
      data-component="slider"
      ref={root}
    >
      <span className="ds-slider__fill" aria-hidden />
      {marks
        ?.filter((mark) => mark >= min && mark <= max)
        .map((mark) => (
          <span key={mark} className="ds-slider__mark" style={position(mark)} aria-hidden />
        ))}
      <span ref={readout} className="ds-slider__value label-sm" aria-hidden>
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
        onPointerMove={pointAt}
        onPointerDown={(e) => {
          pointAt(e)
          dragging.current = true
        }}
        onPointerUp={(e) => {
          dragging.current = false
          pointAt(e)
        }}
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
