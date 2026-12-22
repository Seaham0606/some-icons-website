import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSvgFetch } from '@/hooks/useSvgFetch'
import { fetchRoundData, reweightSvg, shapeSvg } from '@/lib/icon-shape'
import { useShapeStore } from '@/stores/shapeStore'

/**
 * The SVG to show at the current shape settings: redrawn from `roundPath` when given,
 * otherwise re-weighted if it is stroke-only. `asIs` leaves it alone (color icons).
 */
export function useIconSvg(path: string | undefined, roundPath?: string, asIs = false) {
  const plain = useSvgFetch(path, !roundPath)
  const round = useQuery({
    queryKey: ['round', roundPath],
    queryFn: () => fetchRoundData(roundPath!),
    enabled: !!roundPath,
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
  })
  const roundness = useShapeStore((s) => s.roundness)
  const smoothing = useShapeStore((s) => s.smoothing)
  const weight = useShapeStore((s) => s.weight)

  const shaped = useMemo(
    () => (round.data ? shapeSvg(round.data, { roundness, smoothing, weight }) : undefined),
    [round.data, roundness, smoothing, weight],
  )

  const reweighted = useMemo(
    () => (plain.data && !asIs ? reweightSvg(plain.data, weight) : plain.data),
    [plain.data, asIs, weight],
  )

  if (!roundPath) return { data: reweighted, isLoading: plain.isLoading, error: plain.error }
  return { data: shaped, isLoading: round.isLoading, error: round.error }
}
