// Copied from some-tools/icon-tool/core/model.ts by scripts/sync-icon-core.sh. Do not edit.
// The icon model shared by the parser, the geometry and the writer. No DOM, no app code.

export interface Pt { x: number; y: number }

export type Seg =
  | { type: "L"; to: Pt }
  | { type: "C"; c1: Pt; c2: Pt; to: Pt }
  | { type: "A"; r: number; sweep: 0 | 1; to: Pt }; // only made by rounding

/** A closed subpath always has an explicit last segment back to `start`. */
export interface Subpath { start: Pt; segs: Seg[]; closed: boolean }

export interface Paint {
  fill: boolean;
  stroke: boolean;
  /** the stroke's ends and joins as drawn in Figma, where not SVG's own (flat and miter).
   * Only a sharp drawing shows them: any rounding makes both round. */
  cap?: "round" | "square";
  join?: "round" | "bevel";
  /** painted white in Figma: it takes away from what is under it */
  cut?: boolean;
  /** attributes carried through untouched, e.g. opacity or fill-rule */
  extra: Record<string, string>;
}

export type Shape =
  | ({ kind: "path"; subs: Subpath[] } & Paint)
  | ({ kind: "circle"; cx: number; cy: number; r: number } & Paint);

export interface Icon {
  width: number;
  height: number;
  viewBox: [number, number, number, number];
  shapes: Shape[];
  warnings: string[];
}

/** The shapes in runs that are all drawn or all cut out, in paint order. */
export function layers(shapes: Shape[]): Shape[][] {
  const out: Shape[][] = [];
  for (const s of shapes) {
    const run = out[out.length - 1];
    if (run && !!run[0].cut === !!s.cut) run.push(s);
    else out.push([s]);
  }
  return out;
}

export const fmt = (v: number) => String(Math.round(v * 10000) / 10000);
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const samePoint = (a: Pt, b: Pt, tolerance = 0.001) => dist(a, b) <= tolerance;

/** A dot is a tiny round-capped line. It is deliberately off grid and has no corners. */
export const isDot = (s: Subpath) =>
  s.segs.length === 1 && s.segs[0].type === "L" && dist(s.start, s.segs[0].to) <= 0.1;
