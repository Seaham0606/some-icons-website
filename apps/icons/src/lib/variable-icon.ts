// Draws a variable icon at the chosen roundness, corner smoothing and stroke width.

import { findPoints, roundCorners, roundRadius, type Corner } from './icon-core/corners'
import { heavyAt, moveIcon, movedPoint, type Move } from './icon-core/heavy'
import { parseSvg } from './icon-core/parse'
import { toMaskedSvg } from './icon-core/write'

export interface VariableSettings {
  /** 0 = sharp (no rounding, ends and joins as drawn), 100 = the icon's default radii, 200 = its round ones. */
  roundness: number
  /** Corner smoothing (squircle), 0 to 100. */
  smoothing: number
  /** Stroke width as a percentage of 1px at the 16px drawing size, 50 to 150. */
  stroke: number
}

/**
 * The corners in `name.data.json`, with the final radius of each rounded step as set in the Icon
 * Tool. Files saved before the tool wrote both lack `round` unless it was set by hand.
 */
type SavedCorner = Corner & { radius: number; round?: number }

export function renderVariableIcon(
  svg: string,
  dataJson: string | undefined,
  { roundness, smoothing, stroke }: VariableSettings,
): string {
  const data = dataJson
    ? (JSON.parse(dataJson) as { version: number; svg: string; corners: SavedCorner[]; heavy?: Move[] })
    : undefined
  // write.ts takes a font-like weight: 400 is 1px and each step of 1 is 0.0025px
  const weight = 400 + (stroke - 100) * 4
  // some icons move points apart as the stroke gets heavier
  const moves = data?.heavy ?? []
  const t = heavyAt(weight)
  const drawn = parseSvg(data?.svg ?? svg)
  // data saved before version 9 drew every stroke round, whatever Figma had
  if (data && data.version < 9)
    for (const shape of drawn.shapes) {
      delete shape.cap
      delete shape.join
    }
  const icon = moveIcon(drawn, moves, t)
  // without a data file there is no default rounding, only the round step
  const corners: SavedCorner[] =
    data?.corners ?? findPoints(drawn).corners.map((c) => ({ ...c, radius: 0 }))
  const at = roundness / 100
  const rounds = corners.map((c) => {
    const round = c.round ?? roundRadius(c.radius, c.arms)
    return {
      ...movedPoint(c, moves, t),
      radius: at <= 1 ? c.radius * at : c.radius + (round - c.radius) * (at - 1),
    }
  })
  const rounded = roundCorners(icon, rounds, { smoothing: smoothing / 100 })
  // what is white in a filled drawing comes out as a hole
  // only 0% keeps the drawn ends and joins; any rounding at all makes them round
  return toMaskedSvg(rounded.icon, weight, roundness === 0)
}
