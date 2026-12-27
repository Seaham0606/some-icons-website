import gsap from 'gsap'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Eases its height whenever the content's height changes (another tab, or code that loads late),
 * and fades the content in when `fadeKey` changes.
 */
export function SmoothHeight({ fadeKey, children }: { fadeKey: string; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const shownKey = useRef(fadeKey)

  useLayoutEffect(() => {
    const box = outer.current!
    const content = inner.current!
    let last = content.offsetHeight
    // fires after layout and before paint, so the new height is never shown unanimated
    const observer = new ResizeObserver(() => {
      const next = content.offsetHeight
      if (next === last) return
      const from = gsap.isTweening(box) ? box.offsetHeight : last
      last = next
      if (prefersReducedMotion()) return
      gsap.fromTo(
        box,
        { height: from, overflow: 'hidden' },
        { height: next, duration: 0.3, ease: 'power3.out', overwrite: true, clearProps: 'height,overflow' },
      )
    })
    observer.observe(content)
    return () => {
      observer.disconnect()
      gsap.killTweensOf(box)
    }
  }, [])

  useLayoutEffect(() => {
    if (shownKey.current === fadeKey) return
    shownKey.current = fadeKey
    if (prefersReducedMotion()) return
    gsap.fromTo(inner.current, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power1.out', clearProps: 'opacity' })
  }, [fadeKey])

  return (
    <div ref={outer} className="homepage-smoothHeight">
      <div ref={inner} className="homepage-smoothHeight__content">
        {children}
      </div>
    </div>
  )
}
