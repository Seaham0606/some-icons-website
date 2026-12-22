/**
 * Redraws an icon at the visitor's roundness, squircle and stroke width.
 *
 * Roundness and squircle need the `.round.json` the Icon Tool exports: the sharp stroked
 * SVG plus a radius per corner. The radii are set in the tool; here they can only be
 * scaled between 0 and as drawn. Stroke width also works on any stroke-only SVG.
 */
import { fetchSvg } from '@/lib/api'
import { IOS_SMOOTHING, roundCorners, type Round } from '@/lib/icon-core/corners'
import { parseSvg } from '@/lib/icon-core/parse'
import { toSvg } from '@/lib/icon-core/write'
import type { Icon, IconStyle } from '@/types/icon'

export interface IconShape {
  /** 0 = no radius (round joins and caps), 1 = the radii as designed. */
  roundness: number
  /** Squircle corner smoothing, 0 to 1. */
  smoothing: number
  /** Stroke weight, named like a font weight. */
  weight: number
}

export const DEFAULT_ICON_SHAPE: IconShape = { roundness: 1, smoothing: 0, weight: 400 }
export const SMOOTHING_SNAP = IOS_SMOOTHING
export const STROKE_WEIGHTS = [300, 400, 500, 600] as const

export interface RoundData {
  version: 1
  svg: string
  corners: Round[]
}

/**
 * Round data redraws the outline drawing. It also covers "filled" for icons that have no
 * filled drawing of their own (the CDN index points both styles at the outline file).
 */
export function roundPathFor(icon: Icon, style: IconStyle): string | undefined {
  return icon.files[style] === icon.files.outline ? icon.files.round : undefined
}

export async function fetchRoundData(path: string): Promise<RoundData> {
  const data = JSON.parse(await fetchSvg(path)) as RoundData
  if (data.version !== 1) throw new Error(`Unsupported round data: ${path}`)
  return data
}

export function shapeSvg(data: RoundData, shape: IconShape): string {
  const { icon } = roundCorners(parseSvg(data.svg), data.corners, shape)
  return toSvg(icon, shape.weight)
}

function parseStrokeOnly(svg: string) {
  if (!/stroke="(?!none")/.test(svg)) return null
  try {
    const icon = parseSvg(svg)
    return icon.shapes.every((s) => s.stroke && !s.fill) ? icon : null
  } catch {
    return null
  }
}

export const isStrokeOnly = (svg: string) => parseStrokeOnly(svg) !== null

/** A plain SVG at another stroke weight. Anything with a fill is returned as it is. */
export function reweightSvg(svg: string, weight: number): string {
  if (weight === DEFAULT_ICON_SHAPE.weight) return svg
  const icon = parseStrokeOnly(svg)
  return icon ? toSvg(icon, weight) : svg
}

/** The SVG to export for an icon in a style, at the current shape settings. */
export async function fetchShapedSvg(
  icon: Icon,
  style: IconStyle,
  shape: IconShape,
): Promise<string> {
  const roundPath = roundPathFor(icon, style)
  if (roundPath) return shapeSvg(await fetchRoundData(roundPath), shape)
  const svg = await fetchSvg(icon.files[style]!)
  // color icons keep their own paint and widths
  return style === 'color' ? svg : reweightSvg(svg, shape.weight)
}
