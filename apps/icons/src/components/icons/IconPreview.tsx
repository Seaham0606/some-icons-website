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

  if (style === 'color') {
    // Render SVG directly — strip fixed dimensions so the container controls the size
    const displaySvg = svg.replace(/<svg\b([^>]*)>/i, (_, attrs: string) =>
      `<svg${attrs.replace(/\s+(?:width|height)="[^"]*"/gi, '')} width="100%" height="100%">`,
    )
    return (
      <div
        className={cn(className)}
        dangerouslySetInnerHTML={{ __html: displaySvg }}
      />
    )
  }

  // Normalize SVG for mask usage (ensure it works as a mask). A drawing with cut-outs has its own
  // SVG mask, whose black and white must stay as they are.
  const painted = svg.includes('<mask ')
    ? svg
    : svg
        // "none" stays: painting it would fill in the shapes of a stroked (variable) icon
        .replace(/fill="(?!none")[^"]*"/gi, 'fill="white"')
        .replace(/stroke="(?!none")[^"]*"/gi, 'stroke="white"')
  const normalizedSvg = painted.replace(/currentColor/gi, 'white')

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
