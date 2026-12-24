import { GradientOverlay } from '@/components/overlay/GradientOverlay'
import { Scroller } from 'design-system'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * Put inside a scrolling InputSection: blurs and fades its bottom edge while there is more below,
 * and clears once the end is reached.
 */
export function ScrollEdge() {
  const marker = useRef<HTMLSpanElement>(null)
  const [section, setSection] = useState<HTMLElement | null>(null)
  const [more, setMore] = useState(false)

  useLayoutEffect(() => {
    const scroller = marker.current?.closest<HTMLElement>('.ds-inputSection__content')
    const host = scroller?.closest<HTMLElement>('.ds-inputSection')
    if (!scroller || !host) return
    setSection(host)
    host.classList.add('homepage-scrollEdgeHost')

    const update = () => setMore(scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop > 1)
    // the content can grow without the scroller resizing, so its children are watched too
    const resize = new ResizeObserver(update)
    const watch = () => {
      resize.disconnect()
      resize.observe(scroller)
      for (const child of scroller.children) resize.observe(child)
      update()
    }
    const mutation = new MutationObserver(watch)
    mutation.observe(scroller, { childList: true, subtree: true })
    scroller.addEventListener('scroll', update, { passive: true })
    watch()
    return () => {
      mutation.disconnect()
      resize.disconnect()
      scroller.removeEventListener('scroll', update)
      host.classList.remove('homepage-scrollEdgeHost')
    }
  }, [])

  // the edge sits beside the list, not in it, so hand the wheel over it back to the list
  useEffect(() => {
    const scroller = marker.current?.closest<HTMLElement>('.ds-inputSection__content')
    if (!section || !scroller) return
    const forward = (e: WheelEvent) => {
      if (!scroller.contains(e.target as Node)) scroller.scrollTop += e.deltaY
    }
    section.addEventListener('wheel', forward, { passive: true })
    return () => section.removeEventListener('wheel', forward)
  }, [section])

  const scrollToEnd = () => {
    const scroller = marker.current?.closest<HTMLElement>('.ds-inputSection__content')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scroller?.scrollTo({ top: scroller.scrollHeight, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <>
      <span ref={marker} hidden />
      {section &&
        createPortal(
          <>
            <GradientOverlay
              visible={more}
              fullWidth
              className="homepage-scrollEdge"
              progressiveBlur
              progressiveBlurIntensity={56}
              progressiveBlurPosition="bottom"
            >
              <div className="homepage-scrollEdge__fade" />
            </GradientOverlay>
            <Scroller className="homepage-scrollEdge__scroller" visible={more} onClick={scrollToEnd} />
          </>,
          section,
        )}
    </>
  )
}
