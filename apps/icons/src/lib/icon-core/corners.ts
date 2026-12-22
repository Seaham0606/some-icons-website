// Finds the corners that can take a radius and rounds them. Expects a normalized icon.
//
// A corner is where two straight lines meet at an angle: a bend in one path, or two paths
// ending on the same point. A shape keeps its own corner when other lines only end on it,
// as in Figma. Any other meeting of three or more branches is a junction and is never
// adjustable. Curve corners are not handled yet.

import { dist, isDot, samePoint, type Icon, type Pt, type Seg, type Shape, type Subpath } from "./model.ts";

export interface Corner extends Pt {
  /** unit directions from the corner along its two lines, sorted by angle */
  arms: [Pt, Pt];
  /** a shape's own corner that other lines end on */
  shared?: true;
}

export interface Points {
  corners: Corner[];
  junctions: Pt[];
  anchors: Pt[];
}

/** A corner to round, with its radius at full roundness. */
export interface Round extends Pt { radius: number }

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
interface End { shape: number; sub: number; seg: number; line: boolean; other: Pt }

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
  const nodes: { p: Pt; ends: End[] }[] = [];
  const node = (p: Pt) => {
    let n = nodes.find((n) => samePoint(n.p, p));
    if (!n) nodes.push((n = { p, ends: [] }));
    return n;
  };
  const segments: { from: Pt; seg: Seg }[] = [];
  const armsAt = (p: Pt, ends: End[]) => {
    const [a, b] = ends.map((e) => unit(p, e.other));
    const dot = a.x * b.x + a.y * b.y;
    if (Math.abs(dot) > Math.cos(Math.PI / 180)) return null; // straight on, or doubled back
    return [a, b].sort((m, n) => Math.atan2(m.y, m.x) - Math.atan2(n.y, n.x)) as [Pt, Pt];
  };
  /** The one bend that a single path makes here, if exactly one path bends. */
  const ownCorner = (ends: End[]) => {
    const bends: [End, End][] = [];
    for (const a of ends)
      for (const b of ends) {
        const sub = (icon.shapes[a.shape] as PathShape).subs[a.sub];
        if (a.shape === b.shape && a.sub === b.sub && follows(sub.segs.length, sub.closed, a.seg, b.seg)) bends.push([a, b]);
      }
    return bends.length === 1 && bends[0].every((e) => e.line) ? bends[0] : null;
  };

  icon.shapes.forEach((shape, s) => {
    if (shape.kind !== "path" || !shape.stroke) return;
    shape.subs.forEach((sub, j) => {
      if (isDot(sub)) return;
      let from = sub.start;
      sub.segs.forEach((seg, k) => {
        segments.push({ from, seg });
        const line = seg.type === "L";
        node(from).ends.push({ shape: s, sub: j, seg: k, line, other: seg.to });
        node(seg.to).ends.push({ shape: s, sub: j, seg: k, line, other: from });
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
      const own = through ? null : ownCorner(ends);
      const arms = own && armsAt(p, own);
      if (!arms) { out.junctions.push(p); continue; }
      out.anchors.push(p);
      out.corners.push({ x: p.x, y: p.y, arms, shared: true });
      continue;
    }
    out.anchors.push(p);
    if (branches !== 2 || !ends[0].line || !ends[1].line) continue;
    const arms = armsAt(p, ends);
    if (!arms) continue;
    // two separate paths can only be joined when they are plain strokes that look alike
    const [s, t] = ends.map((e) => icon.shapes[e.shape] as PathShape);
    if ((ends[0].shape !== ends[1].shape || ends[0].sub !== ends[1].sub) && (s.fill || t.fill || !sameExtra(s, t))) continue;
    out.corners.push({ x: p.x, y: p.y, arms });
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
      if (bends.length === 1) join(bends[0][0], bends[0][1]);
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

function roundSub(sub: Subpath, rounds: Round[], roundness: number, smoothing: number, capped: Capped[], curves: Curve[]): Subpath {
  const n = sub.segs.length;
  const anchors = [sub.start, ...sub.segs.map((g) => g.to)];
  // vertex i is where segment i starts; only closed paths have one at vertex 0
  const found = new Map<number, { tan: number; want: number; radius: number }>();
  for (let i = sub.closed ? 0 : 1; i < n; i++) {
    const before = (i - 1 + n) % n;
    if (sub.segs[before].type !== "L" || sub.segs[i].type !== "L") continue;
    const corner = rounds.find((c) => c.radius > 0 && samePoint(c, anchors[i]));
    if (!corner) continue;
    const a = unit(anchors[i], anchors[before]), b = unit(anchors[i], anchors[i + 1]);
    const tan = Math.tan(Math.acos(Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y))) / 2);
    found.set(i, { tan, want: corner.radius / tan, radius: corner.radius });
  }
  if (!found.size) return sub;

  const length = (seg: number) => dist(anchors[seg], anchors[seg + 1]);
  // fit at full roundness first, so that every corner then shrinks in the same proportion
  const room = (seg: number, mine: number, theirs: number) => {
    const other = found.get(theirs)?.want ?? 0;
    return mine + other <= length(seg) + 1e-9 ? mine : Math.min(mine, Math.max(length(seg) - other, other ? length(seg) / 2 : length(seg)));
  };
  const tangent = new Map<number, number>();
  for (const [i, { tan, want, radius }] of found) {
    const before = (i - 1 + n) % n;
    const t = Math.min(want, room(before, want, before), room(i, want, (i + 1) % n));
    if (t < want - 1e-6) capped.push({ x: anchors[i].x, y: anchors[i].y, radius: Math.round(t * tan * 10000) / 10000 });
    else if (t > want) throw new Error(`Radius ${radius} could not be fitted.`);
    tangent.set(i, t * roundness);
  }

  // smoothing takes what is left of each line; it gives way before the radius does
  const extra = (seg: number, mine: number, theirs: number) => {
    const t = tangent.get(mine)!, other = tangent.get(theirs) ?? 0;
    const want = smoothing * (t + other);
    const left = Math.max(0, length(seg) - t - other);
    return want <= left ? smoothing * t : (left * t) / (t + other);
  };
  const cut = new Map<number, Curve>();
  for (const [i, { tan }] of found) {
    const t = tangent.get(i)!;
    if (t < 1e-6) continue;
    const before = (i - 1 + n) % n;
    const more = smoothing ? Math.min(extra(before, i, before), extra(i, i, (i + 1) % n)) : 0;
    const c = curve(anchors[i], unit(anchors[before], anchors[i]), unit(anchors[i], anchors[i + 1]), t * tan, more / t);
    cut.set(i, c);
    curves.push(c);
  }

  const startOf = (i: number) => {
    const c = cut.get(i);
    return c ? { x: anchors[i].x + c.sides[1].x * c.reach, y: anchors[i].y + c.sides[1].y * c.reach } : anchors[i];
  };
  const segs: Seg[] = [];
  sub.segs.forEach((seg, i) => {
    const c = cut.get(sub.closed ? (i + 1) % n : i + 1);
    if (seg.type !== "L") return void segs.push(seg);
    const from = startOf(i);
    const to = c ? c.start : anchors[i + 1];
    if (dist(from, to) > 1e-6) segs.push({ type: "L", to });
    if (c) segs.push(...c.segs);
  });
  return { start: startOf(0), segs, closed: sub.closed };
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

  const curves: Curve[] = [];
  const before = chain(icon.shapes);
  const after = before.map((s): Shape =>
    s.kind === "path" && s.stroke ? { ...s, subs: s.subs.map((sub) => roundSub(sub, rounds, roundness, smoothing, capped, curves)) } : s);
  // copies, because re-seating edits them
  const editable = after.map((s): Shape => (s.kind === "path" ? { ...s, subs: s.subs.map((u) => ({ ...u, segs: u.segs.slice() })) } : s));
  // where the curves begin, change and end, plus the line ends moved onto them
  const points = curves.flatMap((c) => [c.start, ...c.segs.map((g) => g.to)]);
  reseat(before, editable, curves, problems, points);
  return { icon: { ...icon, shapes: editable }, capped, problems, points };
}

/**
 * Prepares an icon for mitred joins and square ends. Pieces that meet end to end become
 * one path, so that they get a real mitre. An end that lands on the middle of another
 * stroke is pulled back by half the width, so its square end doesn't stick out past it.
 */
export function prepareSharp(icon: Icon, width: number): Icon {
  const shapes = chain(icon.shapes);
  const near = 0.1; // an end this close already looks joined
  const landsOn = (p: Pt) =>
    shapes.some((s) => {
      if (!s.stroke) return false;
      if (s.kind === "circle") return Math.abs(dist(p, { x: s.cx, y: s.cy }) - s.r) <= near;
      return s.subs.some((sub) => !isDot(sub) && sub.segs.some((seg, i) => {
        const from = i ? sub.segs[i - 1].to : sub.start;
        if (seg.type === "L") return passesThrough(p, from, seg, near);
        if (samePoint(p, from) || samePoint(p, seg.to)) return false;
        const line = sample({ start: from, segs: [seg] } as unknown as Curve);
        return line.some((b, k) => k > 0 && distanceToLine(p, line[k - 1], b) <= near);
      }));
    });
  const pull = (end: Pt, other: Pt): Pt => {
    if (dist(end, other) <= width / 2 || !landsOn(end)) return end;
    const u = unit(end, other);
    return { x: end.x + (u.x * width) / 2, y: end.y + (u.y * width) / 2 };
  };
  return {
    ...icon,
    shapes: shapes.map((s): Shape => s.kind !== "path" || !s.stroke ? s : {
      ...s,
      subs: s.subs.map((sub) => {
        if (sub.closed || isDot(sub)) return sub;
        const segs = sub.segs.slice();
        let start = sub.start;
        if (segs[0].type === "L") start = pull(start, segs[0].to);
        const last = segs.length - 1;
        if (segs[last].type === "L") segs[last] = { type: "L", to: pull(segs[last].to, last ? segs[last - 1].to : start) };
        return { start, segs, closed: false };
      }),
    }),
  };
}
