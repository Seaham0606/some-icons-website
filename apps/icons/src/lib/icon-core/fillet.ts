// Copied from some-tools/icon-tool/core/fillet.ts by scripts/sync-icon-core.sh. Do not edit.
// The geometry for rounding a corner that has a curve on one side or both: a true arc that
// touches both sides, found numerically. Corners of two straight lines don't come here.

import { dist, type Pt, type Seg } from "./model.ts";

/** One side of a corner, running away from it: t = 0 is the corner. */
export interface Side { from: Pt; seg: Seg }

const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** The two halves of a segment cut at t. Only lines and curves are cut. */
function split(from: Pt, seg: Seg, t: number): [Seg, Seg, Pt] {
  if (seg.type !== "C") {
    const m = lerp(from, seg.to, t);
    return [{ type: "L", to: m }, { type: "L", to: seg.to }, m];
  }
  const a = lerp(from, seg.c1, t), b = lerp(seg.c1, seg.c2, t), c = lerp(seg.c2, seg.to, t);
  const d = lerp(a, b, t), e = lerp(b, c, t), m = lerp(d, e, t);
  return [{ type: "C", c1: a, c2: d, to: m }, { type: "C", c1: e, c2: c, to: seg.to }, m];
}

export const pointAt = ({ from, seg }: Side, t: number): Pt => split(from, seg, t)[2];

/** The piece of a segment between two of its own parameters. */
export function between(from: Pt, seg: Seg, t0: number, t1: number): { from: Pt; seg: Seg } {
  const [head] = split(from, seg, t1);
  if (t0 <= 0) return { from, seg: head };
  const [, tail, m] = split(from, head, t0 / t1);
  return { from: m, seg: tail };
}

/** Unit direction of travel at t. A handle of no length is stepped over. */
export function heading(side: Side, t: number): Pt {
  for (const h of [1e-6, 1e-4, 1e-2]) {
    const a = pointAt(side, Math.max(0, t - h)), b = pointAt(side, Math.min(1, t + h));
    const d = dist(a, b);
    if (d > 1e-9) return { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
  }
  return { x: 0, y: 0 };
}

export function lengthTo(side: Side, t: number): number {
  let sum = 0, prev = side.from;
  for (let i = 1; i <= 64; i++) {
    const next = pointAt(side, (t * i) / 64);
    sum += dist(prev, next);
    prev = next;
  }
  return sum;
}

export interface Fit { ta: number; tb: number; a: Pt; b: Pt }

/**
 * Where an arc of radius r touches both sides. `sweep` is the arc's direction, going in along
 * side a and out along side b. The centre is where the two sides, each moved r into the
 * corner, cross. Null when the sides are too short for this radius.
 */
export function fit(a: Side, b: Side, r: number, sweep: 0 | 1): Fit | null {
  // a runs away from the corner but is travelled towards it, so its direction is turned round
  const centre = (side: Side, t: number, way: 1 | -1): Pt => {
    const p = pointAt(side, t), d = heading(side, t);
    const n = sweep ? { x: -d.y, y: d.x } : { x: d.y, y: -d.x };
    return { x: p.x + n.x * r * way, y: p.y + n.y * r * way };
  };
  const ca = (t: number) => centre(a, t, -1), cb = (t: number) => centre(b, t, 1);

  const N = 96;
  const pa = Array.from({ length: N + 1 }, (_, i) => ca(i / N));
  const pb = Array.from({ length: N + 1 }, (_, i) => cb(i / N));
  let best: [number, number] | null = null;
  for (let i = 0; i < N; i++) {
    const p = pa[i], ex = pa[i + 1].x - p.x, ey = pa[i + 1].y - p.y;
    for (let j = 0; j < N; j++) {
      const q = pb[j], fx = pb[j + 1].x - q.x, fy = pb[j + 1].y - q.y;
      const den = ex * fy - ey * fx;
      if (Math.abs(den) < 1e-12) continue;
      const s = ((q.x - p.x) * fy - (q.y - p.y) * fx) / den;
      const u = ((q.x - p.x) * ey - (q.y - p.y) * ex) / den;
      if (s < -1e-9 || s > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) continue;
      const found: [number, number] = [(i + s) / N, (j + u) / N];
      // the crossing nearest the corner
      if (!best || found[0] + found[1] < best[0] + best[1]) best = found;
    }
  }
  if (!best) return null;

  // the samples are close; Newton's method finishes the job
  let [ta, tb] = best;
  const clamp = (t: number) => Math.max(0, Math.min(1, t));
  for (let k = 0; k < 8; k++) {
    const p = ca(ta), q = cb(tb), ex = p.x - q.x, ey = p.y - q.y;
    if (Math.hypot(ex, ey) < 1e-9) break;
    const h = 1e-5;
    const p1 = ca(clamp(ta + h)), p0 = ca(clamp(ta - h)), q1 = cb(clamp(tb + h)), q0 = cb(clamp(tb - h));
    const wa = clamp(ta + h) - clamp(ta - h), wb = clamp(tb + h) - clamp(tb - h);
    const j11 = (p1.x - p0.x) / wa, j21 = (p1.y - p0.y) / wa;
    const j12 = -(q1.x - q0.x) / wb, j22 = -(q1.y - q0.y) / wb;
    const det = j11 * j22 - j12 * j21;
    if (Math.abs(det) < 1e-12) break;
    ta = clamp(ta - (ex * j22 - ey * j12) / det);
    tb = clamp(tb - (ey * j11 - ex * j21) / det);
  }
  if (dist(ca(ta), cb(tb)) > 1e-3) return null;
  return { ta, tb, a: pointAt(a, ta), b: pointAt(b, tb) };
}
