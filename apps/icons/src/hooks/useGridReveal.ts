import gsap from 'gsap'
import { EASE_OUT, MOTION_S } from '@/lib/motion'
import { useLayoutEffect, type RefObject } from 'react'

/** The longest the last card waits to start, however many are on screen. */
const MAX_STAGGER_S = 0.48
const STAGGER_S = 0.008

/** Cards in the window. The rest are not seen arriving, and too many to tween cheaply. */
function visibleCards(grid: HTMLElement) {
  return Array.from(grid.children).filter((card) => {
    const { top, bottom } = card.getBoundingClientRect()
    return bottom > 0 && top < window.innerHeight
  })
}

/**
 * Light staggered fade-up for grid cards. Plays when `revealKey` changes (e.g. category or style)
 * and when the grid first has something to show. Skipped under `prefers-reduced-motion`.
 */
export function useGridReveal(
  gridRef: RefObject<HTMLElement | null>,
  revealKey: string,
  ready: boolean,
) {
  useLayoutEffect(() => {
    const grid = gridRef.current
    if (!ready || !grid) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const cards = visibleCards(grid)
    if (cards.length === 0) return

    const tween = gsap.fromTo(
      cards,
      { opacity: 0, y: 8 },
      {
        opacity: 1,
        y: 0,
        duration: MOTION_S.base,
        ease: EASE_OUT,
        stagger: { amount: Math.min(MAX_STAGGER_S, (cards.length - 1) * STAGGER_S) },
        clearProps: 'opacity,transform',
      },
    )
    return () => {
      tween.kill()
      gsap.set(cards, { clearProps: 'opacity,transform' })
    }
  }, [gridRef, revealKey, ready])
}
