"use client"

import * as React from "react"
import { gsap } from "gsap"

/** Where the item sits in its list, and a key that changes only when that does. */
function measure(item: HTMLElement) {
  const box = {
    x: item.offsetLeft,
    y: item.offsetTop,
    width: item.offsetWidth,
    height: item.offsetHeight,
  }
  return { box, key: `${box.x},${box.y},${box.width},${box.height}` }
}

/** Stay on one GPU layer: switching between 3D and 2D repaints the labels above, which flickers. */
function move(block: HTMLElement, to: gsap.TweenVars, slide: boolean) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  gsap.to(block, {
    ...to,
    force3D: true,
    duration: slide && !still ? 0.28 : 0,
    ease: "power3.out",
    overwrite: true,
  })
}

/**
 * One block behind the selected item of a list, sliding to the next when the selection changes.
 * Hovering does not move it. `root` must be the positioned box that holds the items and the block.
 */
export function useSlidingThumb(
  root: React.RefObject<HTMLElement | null>,
  thumb: React.RefObject<HTMLElement | null>,
  selector: string
) {
  // where the block was last sent; null while it has nothing to sit behind
  const sent = React.useRef<string | null>(null)

  const place = React.useCallback(() => {
    const block = thumb.current
    if (!block) return
    const chosen = root.current?.querySelector<HTMLElement>(selector)
    // not laid out yet counts as nothing selected
    if (!chosen || chosen.offsetWidth === 0) {
      sent.current = null
      gsap.set(block, { opacity: 0 })
      return
    }
    const { box, key } = measure(chosen)
    if (sent.current === key) return
    // the first placement must not slide in from nowhere
    move(block, { ...box, opacity: 1 }, sent.current !== null)
    sent.current = key
  }, [root, thumb, selector])

  // after every render, and whenever an item is resized by layout alone
  React.useLayoutEffect(() => {
    place()
    const element = root.current
    if (!element) return
    const observer = new ResizeObserver(place)
    observer.observe(element)
    element.querySelectorAll("button, [role=option]").forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  })
}
