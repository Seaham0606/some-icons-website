import { useQueries } from '@tanstack/react-query'
import { fetchSvg } from '@/lib/api'
import { isStrokeOnly, roundPathFor } from '@/lib/icon-shape'
import type { Icon, IconStyle } from '@/types/icon'

/** Enough to cover the preview stack, so selecting everything doesn't fetch everything. */
const PROBED = 5

/**
 * Which shape settings would change something in these icons: corners (round data) and
 * stroke width (round data, or a stroke-only SVG).
 */
export function useShapeSupport(icons: Icon[], style: IconStyle) {
  const corners = style !== 'color' && icons.some((ic) => roundPathFor(ic, style))
  const paths =
    style === 'color' || corners
      ? []
      : icons.slice(-PROBED).flatMap((ic) => ic.files[style] ?? [])
  const stroked = useQueries({
    queries: paths.map((path) => ({
      queryKey: ['svg', path],
      queryFn: () => fetchSvg(path),
      staleTime: Infinity,
      select: isStrokeOnly,
    })),
  }).some((q) => q.data)

  return { corners, width: corners || stroked }
}
