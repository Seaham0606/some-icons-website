import { useState, useEffect, useRef } from 'react'
import { IconPreview } from './IconPreview'
import { cn } from '@/lib/utils'
import type { Icon, IconStyle } from '@/types/icon'

interface LazyIconPreviewProps {
  icon: Icon
  style: IconStyle
  className?: string
}

/**
 * Lazy loads IconPreview only when it enters the viewport.
 * This significantly improves performance when rendering many icons.
 */
export function LazyIconPreview({ icon, style, className }: LazyIconPreviewProps) {
  const [isVisible, setIsVisible] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    // If IntersectionObserver is not supported, load immediately
    if (!('IntersectionObserver' in window)) {
      setIsVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true)
            // Once visible, we can stop observing
            observer.unobserve(entry.target)
          }
        })
      },
      {
        // Start loading when icon is 100px away from viewport
        rootMargin: '100px',
        threshold: 0.01,
      }
    )

    observer.observe(element)

    return () => {
      observer.disconnect()
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className={cn('flex h-full w-full items-center justify-center', className)}
    >
      {isVisible ? (
        <IconPreview icon={icon} style={style} className="icon-grid-preview" />
      ) : (
        <div
          className="icon-grid-preview"
          style={{ backgroundColor: 'var(--item-grid)' }}
          aria-hidden="true"
        />
      )}
    </div>
  )
}
