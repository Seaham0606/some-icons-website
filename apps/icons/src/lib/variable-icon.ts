// Draws a variable icon at the chosen roundness, corner smoothing and stroke width.

import { findPoints, roundCorners, roundRadius, type Corner } from './icon-core/corners'
import { heavyAt, moveIcon, movedPoint, type Move } from './icon-core/heavy'
import { parseSvg } from './icon-core/parse'
import { toSvg } from './icon-core/write'

export interface VariableSettings {
  /** 0 = no radius, 100 = the icon's default radii, 200 = every corner rounded. */
  roundness: number
  /** Whether corners are smoothed at all. */
  squircle: boolean
  /** Corner smoothing (squircle), 0 to 100. */
  smoothing: number
  /** Stroke width as a percentage of 1px at the 16px drawing size, 75 to 150. */
  stroke: number
}

/** The corners in `name.data.json`. */
type SavedCorner = Corner & { radius: number; round?: number }

export function renderVariableIcon(
  svg: string,
  dataJson: string | undefined,
  { roundness, squircle, smoothing, stroke }: VariableSettings,
): string {
  const data = dataJson
    ? (JSON.parse(dataJson) as { svg: string; corners: SavedCorner[]; heavy?: Move[] })
    : undefined
  // write.ts takes a font-like weight: 400 is 1px and each step of 1 is 0.0025px
  const weight = 400 + (stroke - 100) * 4
  // some icons move points apart as the stroke gets heavier
  const moves = data?.heavy ?? []
  const t = heavyAt(weight)
  const drawn = parseSvg(data?.svg ?? svg)
  const icon = moveIcon(drawn, moves, t)
  // without a data file there is no default rounding, only the round step
  const corners: SavedCorner[] =
    data?.corners ?? findPoints(drawn).corners.map((c) => ({ ...c, radius: 0 }))
  const at = roundness / 100
  const rounds = corners.map((c) => ({
    ...movedPoint(c, moves, t),
    radius:
      at <= 1
        ? c.radius * at
        : c.radius + (roundRadius(c.radius, c.round) - c.radius) * (at - 1),
  }))
  const rounded = roundCorners(icon, rounds, { smoothing: squircle ? smoothing / 100 : 0 })
  return toSvg(rounded.icon, weight)
}
