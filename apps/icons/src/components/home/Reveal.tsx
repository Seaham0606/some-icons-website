import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { gsap } from 'gsap'

/**
 * Opens and closes its content by height, so what is below slides rather than jumps.
 * The content stays mounted until it has finished closing.
 */
export function Reveal({ open, children }: { open: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(open)
  const box = useRef<HTMLDivElement>(null)
  // what is on screen now: content that is open from the start does not animate in
  const shown = useRef(open)

  if (open && !mounted) setMounted(true)

  useLayoutEffect(() => {
    const element = box.current
    if (!element || shown.current === open) return
    shown.current = open

    // the parent's gap would otherwise appear and vanish at once around an empty box
    const parent = element.parentElement
    const gap = parent
      ? parseFloat(getComputedStyle(parent).rowGap) ||
        parseFloat(getComputedStyle(parent.parentElement ?? parent).rowGap) ||
        0
      : 0
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const closed = { height: 0, opacity: 0, marginTop: -gap }
    const motion = { duration: still ? 0 : 0.25, ease: 'power3.out', overwrite: true }

    // clipped only while moving, so focus rings and slider thumbs are whole at rest
    gsap.set(element, { overflow: 'hidden' })
    if (open) {
      gsap.fromTo(element, closed, {
        ...motion,
        height: 'auto',
        opacity: 1,
        marginTop: 0,
        clearProps: 'height,opacity,marginTop,overflow',
      })
    } else {
      gsap.to(element, { ...motion, ...closed, onComplete: () => setMounted(false) })
    }
  }, [open, mounted])

  return mounted ? (
    <div ref={box} className="homepage-reveal">
      {children}
    </div>
  ) : null
}
