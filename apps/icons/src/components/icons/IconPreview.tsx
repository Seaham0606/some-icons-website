import { useIconSvg } from '@/hooks/useIconSvg'
import { cn } from '@/lib/utils'

interface IconPreviewProps {
  path: string | undefined
  /** Round data; when set, the preview follows the shape settings. */
  roundPath?: string
  className?: string
  /** Explicit tint colour for this preview. Defaults to the secondary text colour. */
  tintColor?: string
  /** When true, renders the SVG directly without color normalization (for multi-color icons). */
  isColor?: boolean
}

export function IconPreview({ path, roundPath, className, tintColor, isColor }: IconPreviewProps) {
  const { data: svg, isLoading, error } = useIconSvg(path, roundPath, isColor)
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

  if (isColor) {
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

  // Normalize SVG for mask usage (ensure it works as a mask)
  const normalizedSvg = svg
    // "none" stays: painting it would fill in the shapes of a stroked icon
    .replace(/fill="(?!none")[^"]*"/gi, 'fill="white"')
    .replace(/stroke="(?!none")[^"]*"/gi, 'stroke="white"')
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
