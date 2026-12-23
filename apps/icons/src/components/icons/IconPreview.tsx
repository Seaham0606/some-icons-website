import { useIconSvg } from '@/hooks/useIconSvg'
import { cn } from '@/lib/utils'
import type { Icon, IconStyle } from '@/types/icon'

interface IconPreviewProps {
  icon: Icon
  style: IconStyle
  className?: string
  /** Explicit tint colour for this preview. Defaults to the secondary text colour. */
  tintColor?: string
}

export function IconPreview({ icon, style, className, tintColor }: IconPreviewProps) {
  const { svg, isLoading, error } = useIconSvg(icon, style)
  const resolvedTint = tintColor ?? 'var(--color-main-secondary)'

  if (isLoading) {
    return (
      <div
        // Use the same grid color as real icon previews so the UI isn't "white on white".
        className={cn('animate-pulse bg-[var(--item-grid)] rounded', className)}
      />
    )
  }

  if (error || !svg) {
    return (
      <div
        className={cn('flex items-center justify-center text-[var(--color-main-tertiary)]', className)}
      >
        ?
      </div>
    )
  }

  // Colour icons keep their own colours. Variable icons are strokes over fill="none", which the
  // mask below would fill in, so both are placed directly.
  if (style === 'color' || style === 'variable') {
    // Render SVG directly — strip fixed dimensions so the container controls the size
    const displaySvg = svg.replace(/<svg\b([^>]*)>/i, (_, attrs: string) =>
      `<svg${attrs.replace(/\s+(?:width|height)="[^"]*"/gi, '')} width="100%" height="100%">`,
    )
    return (
      <div
        className={cn(className)}
        style={style === 'variable' ? { color: resolvedTint } : undefined}
        dangerouslySetInnerHTML={{ __html: displaySvg }}
      />
    )
  }

  // Normalize SVG for mask usage (ensure it works as a mask)
  const normalizedSvg = svg
    .replace(/fill="[^"]*"/gi, 'fill="white"')
    .replace(/stroke="[^"]*"/gi, 'stroke="white"')
    .replace(/currentColor/gi, 'white')

  const encoded = encodeURIComponent(normalizedSvg)
    .replace(/'/g, '%27')
    .replace(/"/g, '%22')

  const maskUrl = `url("data:image/svg+xml,${encoded}")`

  return (
    <div
      className={cn('transition-colors', className)}
      style={{
        backgroundColor: resolvedTint,
        WebkitMaskImage: maskUrl,
        WebkitMaskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskImage: maskUrl,
        maskSize: 'contain',
        maskRepeat: 'no-repeat',
        maskPosition: 'center',
      }}
    />
  )
}
