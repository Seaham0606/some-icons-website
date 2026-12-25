// Copied from some-tools/icon-tool/core/corners.ts by scripts/sync-icon-core.sh. Do not edit.
// Finds the corners that can take a radius and rounds them. Expects a normalized icon.
//
// A corner is where two lines or curves meet at an angle: a bend in one path, or two paths
// ending on the same point. A shape keeps its own corner when other lines only end on it,
// as in Figma. Any other meeting of three or more branches is a junction and is never
// adjustable. A shape's own corner that others end on must be two straight lines. Where separate
// paths each bend on the same point and nothing else meets there, they are one corner and round
// together.

import { between, fit, heading, lengthTo, pointAt, type Fit, type Side } from "./fillet.ts";
import { layers, dist, isDot, samePoint, type Icon, type Pt, type Seg, type Shape, type Subpath } from "./model.ts";

export interface Corner extends Pt {
  /** unit directions from the corner along its two lines, sorted by angle */
  arms: [Pt, Pt];
  /** a shape's own corner that other lines end on */
  shared?: true;
  /** several paths bend here; one radius rounds them all */
  stacked?: true;
  /** one side or both is a curve */
  curved?: true;
}

export interface Points {
  corners: Corner[];
  junctions: Pt[];
  anchors: Pt[];
}

/** A corner to round, with its radius at full roundness. */
export interface Round extends Pt { radius: number }

/**
 * The radius a corner gets when none is chosen, by the angle between its sides: 0.5 when sharp
 * (around 45°), 1 around 90°, 1.25 when open (120° and up).
 */
export function presetRadius([a, b]: [Pt, Pt]): number {
  const angle = (Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y))) * 180) / Math.PI;
  // arms read back from a data file are rounded, so 120° may come out a shade under
  return angle < 67.5 ? 0.5 : angle < 119.9 ? 1 : 1.25;
}

/** A corner's radius in the "round" step: the one set by hand, or else the preset, never less than its default. */
export const roundRadius = (radius: number, arms: [Pt, Pt], byHand?: number) => byHand ?? Math.max(radius, presetRadius(arms));

export interface Capped extends Pt { radius: number }

/** Something that lands on a rounded corner and could not be moved onto the curve. */
export interface Problem extends Pt { reason: string }

export interface Options {
  /** 1 = the radii as given (round), 0 = sharp. All corners shrink in proportion. */
  roundness?: number;
  /** Corner smoothing (squircle), 0 to 1. Figma's "iOS" setting is 0.6. */
  smoothing?: number;
}

export const IOS_SMOOTHING = 0.6;

type PathShape = Extract<Shape, { kind: "path" }>;
/** `toward` is a point along the direction the segment leaves this end in. */
interface End { shape: number; sub: number; seg: number; line: boolean; toward: Pt }

const unit = (from: Pt, to: Pt): Pt => {
  const d = dist(from, to) || 1;
  return { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
};

const bezier = (a: Pt, s: Extract<Seg, { type: "C" }>, t: number): Pt => {
  const u = 1 - t;
  const f = (k: "x" | "y") => u * u * u * a[k] + 3 * u * u * t * s.c1[k] + 3 * u * t * t * s.c2[k] + t * t * t * s.to[k];
  return { x: f("x"), y: f("y") };
};

function distanceToLine(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
}

/** Does the segment run through p somewhere other than at its own ends? */
function passesThrough(p: Pt, from: Pt, seg: Seg, tolerance = 0.002): boolean {
  if (samePoint(p, from) || samePoint(p, seg.to)) return false;
  if (seg.type !== "C") return distanceToLine(p, from, seg.to) <= tolerance;
  let prev = from;
  for (let i = 1; i <= 64; i++) {
    const next = bezier(from, seg, i / 64);
    if (distanceToLine(p, prev, next) <= tolerance + 0.001) return true;
    prev = next;
  }
  return false;
}

const sameExtra = (a: Shape, b: Shape) => JSON.stringify(a.extra) === JSON.stringify(b.extra);

/** Are these two segments of one subpath, the second carrying on where the first stops? */
const follows = (count: number, closed: boolean, a: number, b: number) => b === a + 1 || (closed && a === count - 1 && b === 0);

export function findPoints(icon: Icon): Points {
  // cut-outs are apart from what they cut: a white line meeting an edge there is no junction
  const out: Points = { corners: [], junctions: [], anchors: [] };
  for (const shapes of layers(icon.shapes)) {
    const found = pointsOf({ ...icon, shapes });
    out.corners.push(...found.corners.filter((c) => !out.corners.some((o) => samePoint(o, c))));
    out.junctions.push(...found.junctions);
    out.anchors.push(...found.anchors.filter((p) => !out.anchors.some((o) => samePoint(o, p))));
  }
  return out;
}

function pointsOf(icon: Icon): Points {
  const nodes: { p: Pt; ends: End[] }[] = [];
  const node = (p: Pt) => {
    let n = nodes.find((n) => samePoint(n.p, p));
    if (!n) nodes.push((n = { p, ends: [] }));
    return n;
  };
  const segments: { from: Pt; seg: Seg }[] = [];
  const armsAt = (p: Pt, ends: End[]) => {
    const [a, b] = ends.map((e) => unit(p, e.toward));
    const dot = a.x * b.x + a.y * b.y;
    // straight on, or doubled back. Curves get more slack: a smooth join is often a little out
    const slack = ends.every((e) => e.line) ? 1 : 5;
    if (Math.abs(dot) > Math.cos((slack * Math.PI) / 180)) return null;
    return [a, b].sort((m, n) => Math.atan2(m.y, m.x) - Math.atan2(n.y, n.x)) as [Pt, Pt];
  };
  /** The places here where one path comes in and carries on. */
  const bendsAt = (ends: End[]) => {
    const bends: [End, End][] = [];
    for (const a of ends)
      for (const b of ends) {
        const sub = (icon.shapes[a.shape] as PathShape).subs[a.sub];
        if (a.shape === b.shape && a.sub === b.sub && follows(sub.segs.length, sub.closed, a.seg, b.seg)) bends.push([a, b]);
      }
    return bends;
  };
  /** The arms of one of the bends, when separate paths each bend here and nothing else arrives. */
  const stackedArms = (p: Pt, bends: [End, End][], ends: End[]) => {
    if (bends.length < 2 || new Set(bends.flat()).size !== ends.length || bends.length * 2 !== ends.length) return null;
    if (new Set(bends.map(([a]) => `${a.shape}:${a.sub}`)).size !== bends.length) return null;
    const all = bends.map((b) => armsAt(p, b));
    if (all.some((a) => !a)) return null;
    // the same one however the shapes are ordered, so that saved radii still match
    const key = (a: [Pt, Pt]) => a.map((u) => Math.atan2(u.y, u.x).toFixed(3)).join();
    return (all as [Pt, Pt][]).sort((a, b) => key(a).localeCompare(key(b)))[0];
  };

  icon.shapes.forEach((shape, s) => {
    if (shape.kind !== "path" || !(shape.stroke || shape.fill)) return;
    shape.subs.forEach((sub, j) => {
      if (isDot(sub)) return;
      let from = sub.start;
      sub.segs.forEach((seg, k) => {
        segments.push({ from, seg });
        const line = seg.type === "L";
        // a handle of no length gives no direction, so the next point along is used
        const along = seg.type === "C" ? [seg.c1, seg.c2, seg.to] : [seg.to];
        const back = seg.type === "C" ? [seg.c2, seg.c1, from] : [from];
        const out = along.find((q) => !samePoint(q, from)) ?? seg.to;
        const into = back.find((q) => !samePoint(q, seg.to)) ?? from;
        node(from).ends.push({ shape: s, sub: j, seg: k, line, toward: out });
        node(seg.to).ends.push({ shape: s, sub: j, seg: k, line, toward: into });
        from = seg.to;
      });
    });
  });

  const out: Points = { corners: [], junctions: [], anchors: [] };
  for (const { p, ends } of nodes) {
    let through = segments.filter(({ from, seg }) => passesThrough(p, from, seg)).length;
    through += icon.shapes.filter((c) => c.kind === "circle" && c.stroke && Math.abs(dist(p, { x: c.cx, y: c.cy }) - c.r) <= 0.002).length;
    const branches = ends.length + 2 * through;
    if (branches >= 3) {
      const bends = through ? [] : bendsAt(ends);
      const own = bends.length === 1 && bends[0].every((e) => e.line) ? bends[0] : null;
      const arms = own ? armsAt(p, own) : stackedArms(p, bends, ends);
      if (!arms) { out.junctions.push(p); continue; }
      out.anchors.push(p);
      out.corners.push({
        x: p.x, y: p.y, arms,
        ...(own ? { shared: true as const } : { stacked: true as const }),
        ...(!ends.every((e) => e.line) && !own && { curved: true as const }),
      });
      continue;
    }
    out.anchors.push(p);
    if (branches !== 2) continue;
    const arms = armsAt(p, ends);
    if (!arms) continue;
    // two separate paths can only be joined when they are plain strokes that look alike
    const [s, t] = ends.map((e) => icon.shapes[e.shape] as PathShape);
    if ((ends[0].shape !== ends[1].shape || ends[0].sub !== ends[1].sub) && (s.fill || t.fill || !sameExtra(s, t))) continue;
    out.corners.push({ x: p.x, y: p.y, arms, ...(!(ends[0].line && ends[1].line) && { curved: true as const }) });
  }
  return out;
}

function reverse(from: Pt, seg: Seg): { from: Pt; seg: Seg } {
  return { from: seg.to, seg: seg.type === "C" ? { type: "C", c1: seg.c2, c2: seg.c1, to: from } : { ...seg, to: from } };
}

const straightOn = (a: Pt, b: Pt, c: Pt) => {
  const u = unit(a, b), v = unit(b, c);
  return u.x * v.x + u.y * v.y > 0.99999;
};

/** Makes one segment of two straight lines that continue each other. */
function mergeStraight(sub: Subpath): Subpath {
  let { start, segs } = sub;
  segs = segs.slice();
  for (let i = 0; i + 1 < segs.length; ) {
    const from = i ? segs[i - 1].to : start;
    if (segs[i].type === "L" && segs[i + 1].type === "L" && straightOn(from, segs[i].to, segs[i + 1].to)) segs.splice(i, 1);
    else i++;
  }
  const last = segs.length - 1;
  if (sub.closed && last > 1 && segs[0].type === "L" && segs[last].type === "L" && straightOn(segs[last - 1].to, start, segs[0].to)) {
    start = segs[last - 1].to;
    segs.pop();
  }
  return { start, segs, closed: sub.closed };
}

/**
 * Re-chains plain strokes that share a look, so that a corner or a side drawn as
 * separate pieces is one path: two ends on a point are joined, and at a junction only
 * the two that run straight on. With round caps and joins this looks the same.
 */
function chain(shapes: Shape[]): Shape[] {
  const plain = (s: Shape): s is PathShape => s.kind === "path" && s.stroke && !s.fill;
  const groups = new Map<string, PathShape[]>();
  for (const s of shapes.filter(plain)) {
    const key = JSON.stringify(s.extra);
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const replaced = new Map<Shape, PathShape | null>();

  for (const group of groups.values()) {
    const dots: Subpath[] = [];
    const closedSubs: Subpath[] = [];
    const list: { from: Pt; seg: Seg; sub: number; index: number }[] = [];
    group.flatMap((s) => s.subs).forEach((sub, k) => {
      if (isDot(sub)) return void dots.push(sub);
      if (sub.closed) return void closedSubs.push(mergeStraight(sub));
      sub.segs.forEach((seg, index) => list.push({ from: index ? sub.segs[index - 1].to : sub.start, seg, sub: k, index }));
    });
    // end 2k is where segment k starts, 2k+1 where it ends
    const at = (e: number) => (e % 2 ? list[e >> 1].seg.to : list[e >> 1].from);
    const away = (e: number) => unit(at(e), at(e ^ 1));
    const nodes: number[][] = [];
    for (let e = 0; e < list.length * 2; e++) {
      const n = nodes.find((n) => samePoint(at(n[0]), at(e)));
      if (n) n.push(e);
      else nodes.push([e]);
    }
    const partner = new Map<number, number>();
    const join = (a: number, b: number) => { partner.set(a, b); partner.set(b, a); };
    for (const ends of nodes) {
      if (ends.length === 2) { join(ends[0], ends[1]); continue; }
      const bends = ends.flatMap((a) => ends.filter((b) => {
        const s = list[a >> 1], t = list[b >> 1];
        return a % 2 === 1 && b % 2 === 0 && s.sub === t.sub && t.index === s.index + 1;
      }).map((b) => [a, b]));
      // one bend is kept, and so are several that account for every end here
      if (bends.length === 1 || bends.length * 2 === ends.length) for (const [a, b] of bends) join(a, b);
      for (const a of ends)
        for (const b of ends) {
          if (a >= b || partner.has(a) || partner.has(b) || list[a >> 1].seg.type !== "L" || list[b >> 1].seg.type !== "L") continue;
          const u = away(a), v = away(b);
          if (u.x * v.x + u.y * v.y < -0.99999) join(a, b);
        }
    }

    const used = new Set<number>();
    const subs: Subpath[] = [];
    const walk = (first: number, closed: boolean) => {
      const segs: Seg[] = [];
      let e: number | undefined = first;
      while (e !== undefined && !used.has(e >> 1)) {
        used.add(e >> 1);
        const piece = list[e >> 1];
        segs.push(e % 2 ? reverse(piece.from, piece.seg).seg : piece.seg);
        e = partner.get(e ^ 1);
      }
      subs.push(mergeStraight({ start: at(first), segs, closed }));
    };
    for (let e = 0; e < list.length * 2; e++) if (!partner.has(e) && !used.has(e >> 1)) walk(e, false);
    for (let k = 0; k < list.length; k++) if (!used.has(k)) walk(2 * k, true);

    group.forEach((s, i) => replaced.set(s, i ? null : { ...s, subs: [...closedSubs, ...subs, ...dots] }));
  }
  return shapes.flatMap((s) => (replaced.has(s) ? (replaced.get(s) ? [replaced.get(s)!] : []) : [s]));
}

/** One corner as it will be drawn. */
interface Curve {
  at: Pt;
  /** unit directions from the corner back along the incoming line and on along the outgoing one */
  sides: [Pt, Pt];
  /** how far the curve reaches along each line */
  reach: number;
  start: Pt;
  segs: Seg[];
}

/**
 * The curve for a corner: a circular arc, or with smoothing the same construction Figma
 * uses (a curve easing into a shorter arc), worked out for any angle.
 */
function curve(at: Pt, d1: Pt, d2: Pt, r: number, smoothing: number): Curve {
  const move = (p: Pt, u: Pt, d: number): Pt => ({ x: p.x + u.x * d, y: p.y + u.y * d });
  const turn = Math.acos(Math.max(-1, Math.min(1, d1.x * d2.x + d1.y * d2.y)));
  const sweep = d1.x * d2.y - d1.y * d2.x > 0 ? 1 : 0;
  const q = r * Math.tan(turn / 2); // where a plain arc would touch each line
  const reach = (1 + smoothing) * q;
  const back = { x: -d1.x, y: -d1.y };
  const start = move(at, back, reach);
  const end = move(at, d2, reach);
  const segs: Seg[] = [];
  if (smoothing < 1e-6) segs.push({ type: "A", r, sweep, to: end });
  else {
    const beta = (turn * smoothing) / 2;
    const h = r * Math.tan(beta / 2);
    const m = reach - q + h;
    const inward = (d: Pt): Pt => (sweep ? { x: -d.y, y: d.x } : { x: d.y, y: -d.x });
    const onArc = (touch: Pt, d: Pt, along: number) =>
      move(move(touch, d, along * r * Math.sin(beta)), inward(d), r * (1 - Math.cos(beta)));
    const a = onArc(move(at, back, q), d1, 1);
    const b = onArc(move(at, d2, q), d2, -1);
    segs.push({ type: "C", c1: move(start, d1, (2 / 3) * m), c2: move(start, d1, m), to: a });
    if (turn * (1 - smoothing) > 1e-4) segs.push({ type: "A", r, sweep, to: b });
    segs.push({ type: "C", c1: move(end, d2, -m), c2: move(end, d2, -(2 / 3) * m), to: end });
  }
  return { at, sides: [back, d2], reach, start, segs };
}

/** The outline of a box with every corner rounded and smoothed, as path data. */
export function boxPath(x: number, y: number, w: number, h: number, r: number, smoothing = IOS_SMOOTHING): string {
  if (r <= 0) return `M${x} ${y}h${w}v${h}h${-w}Z`;
  const east = { x: 1, y: 0 }, south = { x: 0, y: 1 }, west = { x: -1, y: 0 }, north = { x: 0, y: -1 };
  const n = (v: number) => Math.round(v * 10000) / 10000;
  const p = (at: Pt) => `${n(at.x)} ${n(at.y)}`;
  const corners = [
    curve({ x: x + w, y }, east, south, r, smoothing), curve({ x: x + w, y: y + h }, south, west, r, smoothing),
    curve({ x, y: y + h }, west, north, r, smoothing), curve({ x, y }, north, east, r, smoothing),
  ];
  return corners.map((c, i) => `${i ? "L" : "M"}${p(c.start)}` + c.segs.map((s) =>
    s.type === "C" ? `C${p(s.c1)} ${p(s.c2)} ${p(s.to)}` : s.type === "A" ? `A${n(s.r)} ${n(s.r)} 0 0 ${s.sweep} ${p(s.to)}` : `L${p(s.to)}`,
  ).join("")).join("") + "Z";
}

/** One corner of a subpath that is to be rounded. */
interface Want {
  radius: number;
  /** the sides, both running away from the corner: back along the incoming one, on along the outgoing */
  sides: [Side, Side];
  sweep: 0 | 1;
  /** set when a side is a curve; otherwise the tangent of half the turn */
  tan: number | null;
}

/** How far along each side a radius reaches, or null when it can't be drawn. */
function reach(w: Want, r: number): [number, number] | null {
  if (w.tan !== null) return [r * w.tan, r * w.tan];
  const f = fit(w.sides[0], w.sides[1], r, w.sweep);
  return f && [lengthTo(w.sides[0], f.ta), lengthTo(w.sides[1], f.tb)];
}

/** The largest radius up to `radius` whose reach stays within both rooms. */
function largest(w: Want, rooms: [number, number]): number {
  const fits = (r: number) => {
    const t = reach(w, r);
    return !!t && t[0] <= rooms[0] + 1e-6 && t[1] <= rooms[1] + 1e-6;
  };
  if (w.tan !== null) return Math.min(w.radius, rooms[0] / w.tan, rooms[1] / w.tan);
  if (fits(w.radius)) return w.radius;
  let low = 0, high = w.radius;
  for (let i = 0; i < 20; i++) {
    const mid = (low + high) / 2;
    if (fits(mid)) low = mid;
    else high = mid;
  }
  return low;
}

function roundSub(
  sub: Subpath, rounds: Round[], roundness: number, smoothing: number, capped: Capped[], curves: Curve[], bends: Bend[],
): Subpath {
  const n = sub.segs.length;
  const anchors = [sub.start, ...sub.segs.map((g) => g.to)];
  // vertex i is where segment i starts; only closed paths have one at vertex 0
  const found = new Map<number, Want>();
  for (let i = sub.closed ? 0 : 1; i < n; i++) {
    const before = (i - 1 + n) % n;
    const s = sub.segs[before], t = sub.segs[i];
    if (s.type === "A" || t.type === "A") continue;
    const corner = rounds.find((c) => c.radius > 0 && samePoint(c, anchors[i]));
    if (!corner) continue;
    const back = reverse(anchors[before], s);
    const sides: [Side, Side] = [{ from: anchors[i], seg: back.seg }, { from: anchors[i], seg: t }];
    const a = heading(sides[0], 0), b = heading(sides[1], 0);
    const turn = Math.acos(Math.max(-1, Math.min(1, -(a.x * b.x + a.y * b.y))));
    if (turn < 1e-3 || turn > Math.PI - 1e-3) continue;
    // travelling in is the opposite of a
    const sweep = -a.x * b.y + a.y * b.x > 0 ? 1 : 0;
    const straight = s.type === "L" && t.type === "L";
    found.set(i, { radius: corner.radius, sides, sweep, tan: straight ? Math.tan(turn / 2) : null });
  }
  if (!found.size) return sub;

  const length = (seg: number) => {
    const g = sub.segs[seg];
    return g.type === "L" ? dist(anchors[seg], anchors[seg + 1]) : lengthTo({ from: anchors[seg], seg: g }, 1);
  };
  // what each corner would take of its two sides if it had them to itself
  const alone = new Map<number, [number, number]>();
  for (const [i, w] of found) {
    const rooms: [number, number] = [length((i - 1 + n) % n), length(i)];
    alone.set(i, (w.tan !== null ? reach(w, w.radius) : reach(w, largest(w, rooms))) ?? [0, 0]);
  }
  // fit at full roundness first, so that every corner then shrinks in the same proportion.
  // `side` 0 is a corner's incoming side, 1 its outgoing one.
  const room = (seg: number, mine: number, theirs: number, side: 0 | 1) => {
    const total = length(seg);
    const want = alone.get(mine)![side], other = alone.get(theirs)?.[1 - side] ?? 0;
    if (want + other <= total + 1e-9) return total - other;
    return Math.max(total - other, other ? total / 2 : total);
  };
  const radius = new Map<number, number>();
  const used = new Map<number, [number, number]>();
  for (const [i, w] of found) {
    const before = (i - 1 + n) % n;
    const r = largest(w, [room(before, i, before, 0), room(i, i, (i + 1) % n, 1)]);
    if (r < w.radius - 1e-6) capped.push({ x: anchors[i].x, y: anchors[i].y, radius: Math.round(r * 10000) / 10000 });
    radius.set(i, r * roundness);
    used.set(i, reach(w, r * roundness) ?? [0, 0]);
  }

  // smoothing takes what is left of each line; it gives way before the radius does.
  // Corners with a curve are always a plain arc.
  const extra = (seg: number, mine: number, theirs: number, side: 0 | 1) => {
    const t = used.get(mine)![side], other = used.get(theirs)?.[1 - side] ?? 0;
    const want = smoothing * (t + other);
    const left = Math.max(0, length(seg) - t - other);
    return want <= left ? smoothing * t : (left * t) / (t + other);
  };
  /** Where each rounded corner starts and ends, what is drawn there, and how much of a curve it takes. */
  const cut = new Map<number, { start: Pt; end: Pt; segs: Seg[]; ta: number; tb: number }>();
  for (const [i, w] of found) {
    const r = radius.get(i)!;
    if (r < 1e-6 || used.get(i)![0] < 1e-6) continue;
    const before = (i - 1 + n) % n;
    if (w.tan !== null) {
      const t = r * w.tan;
      const more = smoothing ? Math.min(extra(before, i, before, 0), extra(i, i, (i + 1) % n, 1)) : 0;
      const c = curve(anchors[i], unit(anchors[before], anchors[i]), unit(anchors[i], anchors[i + 1]), r, more / t);
      cut.set(i, { start: c.start, end: c.segs[c.segs.length - 1].to, segs: c.segs, ta: 0, tb: 0 });
      curves.push(c);
    } else {
      const f = fit(w.sides[0], w.sides[1], r, w.sweep) as Fit;
      cut.set(i, { start: f.a, end: f.b, segs: [{ type: "A", r, sweep: w.sweep, to: f.b }], ta: f.ta, tb: f.tb });
      bends.push({ at: anchors[i], sides: w.sides, to: [f.ta, f.tb], points: [f.a, f.b] });
    }
  }

  const startOf = (i: number) => cut.get(i)?.end ?? anchors[i];
  const segs: Seg[] = [];
  sub.segs.forEach((seg, i) => {
    const near = cut.get(i), c = cut.get(sub.closed ? (i + 1) % n : i + 1);
    const from = startOf(i);
    const to = c ? c.start : anchors[i + 1];
    if (seg.type === "L") {
      if (dist(from, to) > 1e-6) segs.push({ type: "L", to });
    } else if (seg.type === "C" && (near || c)) {
      const t0 = near?.tb ?? 0, t1 = 1 - (c?.ta ?? 0);
      if (t1 - t0 > 1e-6) segs.push(between(anchors[i], seg, t0, t1).seg);
    } else segs.push(seg);
    if (c) segs.push(...c.segs);
  });
  return { start: startOf(0), segs, closed: sub.closed };
}

/** A rounded corner with a curve in it: the stretches that are gone and where the arc touches. */
interface Bend { at: Pt; sides: [Side, Side]; to: [number, number]; points: [Pt, Pt] }

/** Nothing is moved onto a curved corner, so anything ending on the part removed is reported. */
function stranded(shapes: Shape[], bends: Bend[], problems: Problem[]) {
  for (const b of bends) {
    const gone = b.sides.map((side, k) => Array.from({ length: 65 }, (_, i) => pointAt(side, (b.to[k] * i) / 64)));
    for (const s of shapes) {
      if (s.kind !== "path" || !s.stroke) continue;
      for (const sub of s.subs) {
        if (isDot(sub) || sub.closed) continue;
        for (const p of [sub.start, sub.segs[sub.segs.length - 1].to]) {
          if (samePoint(p, b.at)) continue;
          const on = gone.some((line) => line.some((q, k) => k > 0 && distanceToLine(p, line[k - 1], q) <= 0.003));
          if (on) problems.push({ x: p.x, y: p.y, reason: "A line ends on the part of a curve that was rounded away." });
        }
      }
    }
  }
}

/** The curve as a fine polyline, for finding where a line meets it. */
function sample(c: Curve): Pt[] {
  const points = [c.start];
  let from = c.start;
  for (const seg of c.segs) {
    for (let i = 1; i <= 200; i++) {
      if (seg.type === "C") points.push(bezier(from, seg, i / 200));
      else if (seg.type === "A") {
        // centre of the arc: off the chord's midpoint, on the side the arc turns around
        const dx = seg.to.x - from.x, dy = seg.to.y - from.y, chord = Math.hypot(dx, dy);
        const h = Math.sqrt(Math.max(0, seg.r * seg.r - (chord * chord) / 4)) * (seg.sweep ? 1 : -1);
        const cx = from.x + dx / 2 - (dy / chord) * h, cy = from.y + dy / 2 + (dx / chord) * h;
        const a = Math.atan2(from.y - cy, from.x - cx);
        let span = Math.atan2(seg.to.y - cy, seg.to.x - cx) - a;
        if (seg.sweep && span < 0) span += 2 * Math.PI;
        if (!seg.sweep && span > 0) span -= 2 * Math.PI;
        points.push({ x: cx + seg.r * Math.cos(a + (span * i) / 200), y: cy + seg.r * Math.sin(a + (span * i) / 200) });
      }
    }
    from = seg.to;
  }
  return points;
}

/** Where the line from `from` towards `end` meets the curve, nearest to where it ended before. */
function meet(from: Pt, end: Pt, c: Curve): Pt | null {
  const u = unit(from, end), was = dist(from, end);
  const points = sample(c);
  let best: number | null = null;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], ex = points[i].x - a.x, ey = points[i].y - a.y;
    const den = u.x * ey - u.y * ex;
    if (Math.abs(den) < 1e-12) continue;
    const along = ((a.x - from.x) * ey - (a.y - from.y) * ex) / den;
    const on = ((a.x - from.x) * u.y - (a.y - from.y) * u.x) / den;
    if (on < -1e-6 || on > 1 + 1e-6 || along < 0.05) continue;
    if (best === null || Math.abs(along - was) < Math.abs(best - was)) best = along;
  }
  return best === null ? null : { x: from.x + u.x * best, y: from.y + u.y * best };
}

/** The rounded-away stretch of a side that p sits on, if any. */
const cutOff = (p: Pt, curves: Curve[]) =>
  curves.find((c) => c.sides.some((u) => {
    const k = (p.x - c.at.x) * u.x + (p.y - c.at.y) * u.y;
    return k > -0.001 && k < c.reach - 0.001 && dist(p, { x: c.at.x + u.x * k, y: c.at.y + u.y * k }) <= 0.002;
  }));

/** Lines that ended on a part of a side that is now curved are shortened or lengthened to the curve. */
function reseat(before: Shape[], after: Shape[], curves: Curve[], problems: Problem[], points: Pt[]): void {
  const fail = (p: Pt, reason: string) => problems.push({ x: p.x, y: p.y, reason });
  before.forEach((shape, s) => {
    if (shape.kind === "circle") {
      for (const c of curves)
        for (const u of c.sides) {
          const tip = { x: c.at.x + u.x * c.reach, y: c.at.y + u.y * c.reach };
          if (shape.stroke && Math.abs(distanceToLine({ x: shape.cx, y: shape.cy }, c.at, tip) - shape.r) <= 0.002)
            fail(c.at, "A circle touches this corner.");
        }
      return;
    }
    if (!shape.stroke) return;
    shape.subs.forEach((sub, j) => {
      if (isDot(sub)) return;
      const anchors = [sub.start, ...sub.segs.map((g) => g.to)];
      anchors.forEach((p, i) => {
        if (sub.closed && i === anchors.length - 1) return;
        const c = cutOff(p, curves);
        if (!c) return;
        const isStart = !sub.closed && i === 0, isEnd = !sub.closed && i === anchors.length - 1;
        // a bend on the corner point is the rounded corner itself
        if (!isStart && !isEnd) return void (samePoint(p, c.at) || fail(p, "A bend in a line lands on a rounded corner."));
        const out = (after[s] as PathShape).subs[j];
        const last = out.segs.length - 1;
        const terminal = out.segs[isStart ? 0 : last];
        if (terminal?.type !== "L") return void fail(p, "A curve lands on a rounded corner.");
        const other = isStart ? terminal.to : last ? out.segs[last - 1].to : out.start;
        // a line in line with one side runs on to where that side starts to curve
        const along = unit(other, p);
        const off = (u: Pt, v: Pt) => Math.abs(u.x * v.y - u.y * v.x);
        const side = c.sides.find((u) => off(u, along) < 1e-3 && off(u, { x: p.x - c.at.x, y: p.y - c.at.y }) <= 0.002);
        const to = side ? { x: c.at.x + side.x * c.reach, y: c.at.y + side.y * c.reach } : meet(other, p, c);
        if (!to) return void fail(p, "A line here can't reach the new curve.");
        points.push(to);
        if (isStart) out.start = to;
        else out.segs[last] = { type: "L", to };
      });
    });
  });
}

/**
 * Rounds corners, each with its own radius (any number). Where a line is too short the
 * radius of that corner is reduced, and the corner is listed in `capped`.
 */
export function roundCorners(
  icon: Icon,
  rounds: Round[],
  options: Options = {},
): { icon: Icon; capped: Capped[]; problems: Problem[]; points: Pt[] } {
  const roundness = Math.max(0, options.roundness ?? 1);
  const smoothing = Math.max(0, Math.min(1, options.smoothing ?? 0));
  const capped: Capped[] = [], problems: Problem[] = [];
  if (!roundness || !rounds.some((c) => c.radius > 0)) return { icon, capped, problems, points: [] };

  const shapes: Shape[] = [], points: Pt[] = [];
  for (const run of layers(icon.shapes)) {
    const out = roundLayer(run, rounds, roundness, smoothing, capped, problems);
    shapes.push(...out.shapes);
    points.push(...out.points);
  }
  return { icon: { ...icon, shapes }, capped, problems, points };
}

/** One run of shapes: its lines are re-seated among themselves only. */
function roundLayer(
  shapes: Shape[], rounds: Round[], roundness: number, smoothing: number, capped: Capped[], problems: Problem[],
): { shapes: Shape[]; points: Pt[] } {
  const curves: Curve[] = [];
  const bends: Bend[] = [];
  const before = chain(shapes);
  const after = before.map((s): Shape =>
    s.kind === "path" && (s.stroke || s.fill) ? { ...s, subs: s.subs.map((sub) => roundSub(sub, rounds, roundness, smoothing, capped, curves, bends)) } : s);
  // copies, because re-seating edits them
  const editable = after.map((s): Shape => (s.kind === "path" ? { ...s, subs: s.subs.map((u) => ({ ...u, segs: u.segs.slice() })) } : s));
  // where the curves begin, change and end, plus the line ends moved onto them
  const points = curves.flatMap((c) => [c.start, ...c.segs.map((g) => g.to)]);
  reseat(before, editable, curves, problems, points);
  stranded(before, bends, problems);
  points.push(...bends.flatMap((b) => b.points));
  return { shapes: editable, points };
}
