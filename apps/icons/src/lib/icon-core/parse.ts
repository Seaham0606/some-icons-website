// Copied from some-tools/icon-tool/core/parse.ts by scripts/sync-icon-core.sh. Do not edit.
// Reads an SVG (as Figma exports it) into the icon model. Anything it can't keep
// faithfully is an error or a warning, never a silent guess.

import { dist, type Icon, type Paint, type Pt, type Seg, type Shape, type Subpath } from "./model.ts";

type Matrix = [number, number, number, number, number, number];
type Attrs = Record<string, string>;

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const KAPPA = 0.5522847498;

const multiply = (a: Matrix, b: Matrix): Matrix => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
];
const apply = (m: Matrix, p: Pt): Pt => ({ x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] });

function parseTransform(value: string): Matrix {
  let out = IDENTITY;
  for (const [, name, args] of value.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const n = args.split(/[\s,]+/).filter(Boolean).map(Number);
    let m: Matrix;
    if (name === "matrix") m = n as Matrix;
    else if (name === "translate") m = [1, 0, 0, 1, n[0], n[1] ?? 0];
    else if (name === "scale") m = [n[0], 0, 0, n[1] ?? n[0], 0, 0];
    else if (name === "rotate") {
      const a = (n[0] * Math.PI) / 180;
      const [cx, cy] = [n[1] ?? 0, n[2] ?? 0];
      m = multiply(multiply([1, 0, 0, 1, cx, cy], [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]), [1, 0, 0, 1, -cx, -cy]);
    } else throw new Error(`Unsupported transform "${name}".`);
    out = multiply(out, m);
  }
  return out;
}

/** Elliptical arc command as cubic curves (SVG endpoint to centre conversion). */
function arcToCubics(from: Pt, rx: number, ry: number, deg: number, large: number, sweep: number, to: Pt): Seg[] {
  if (!rx || !ry) return [{ type: "L", to }];
  const phi = (deg * Math.PI) / 180;
  const cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (from.x - to.x) / 2, dy = (from.y - to.y) / 2;
  const x1 = cos * dx + sin * dy, y1 = -sin * dx + cos * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const scale = Math.sqrt((x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry));
  if (scale > 1) { rx *= scale; ry *= scale; }
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den));
  const cx1 = (k * rx * y1) / ry, cy1 = (-k * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from.x + to.x) / 2;
  const cy = sin * cx1 + cos * cy1 + (from.y + to.y) / 2;
  const angle = (x: number, y: number) => Math.atan2(y, x);
  const start = angle((x1 - cx1) / rx, (y1 - cy1) / ry);
  let delta = angle((-x1 - cx1) / rx, (-y1 - cy1) / ry) - start;
  if (!sweep && delta > 0) delta -= 2 * Math.PI;
  if (sweep && delta < 0) delta += 2 * Math.PI;
  const count = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
  const step = delta / count;
  const handle = (4 / 3) * Math.tan(step / 4);
  const at = (a: number) => ({
    p: { x: cx + rx * Math.cos(a) * cos - ry * Math.sin(a) * sin, y: cy + rx * Math.cos(a) * sin + ry * Math.sin(a) * cos },
    d: { x: -rx * Math.sin(a) * cos - ry * Math.cos(a) * sin, y: -rx * Math.sin(a) * sin + ry * Math.cos(a) * cos },
  });
  return Array.from({ length: count }, (_, i): Seg => {
    const a = at(start + i * step), b = at(start + (i + 1) * step);
    return {
      type: "C",
      c1: { x: a.p.x + handle * a.d.x, y: a.p.y + handle * a.d.y },
      c2: { x: b.p.x - handle * b.d.x, y: b.p.y - handle * b.d.y },
      to: i === count - 1 ? to : b.p,
    };
  });
}

export function parsePath(d: string): Subpath[] {
  let i = 0;
  const skip = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; };
  const number = () => {
    skip();
    const m = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(d.slice(i));
    if (!m) throw new Error(`Bad path data near "${d.slice(i, i + 12)}".`);
    i += m[0].length;
    return Number(m[0]);
  };
  const flag = () => { skip(); return Number(d[i++]); }; // arc flags may be written without separators

  const subs: Subpath[] = [];
  let sub: Subpath | null = null;
  let cur: Pt = { x: 0, y: 0 };
  let start: Pt = cur;
  let lastCubic: Pt | null = null, lastQuad: Pt | null = null;
  let cmd = "";

  const push = (seg: Seg) => {
    if (!sub) { sub = { start: cur, segs: [], closed: false }; subs.push(sub); }
    sub.segs.push(seg);
    cur = seg.to;
  };

  for (skip(); i < d.length; skip()) {
    if (/[A-Za-z]/.test(d[i])) cmd = d[i++];
    else if (cmd === "M") cmd = "L";
    else if (cmd === "m") cmd = "l";
    else if (!cmd || cmd.toUpperCase() === "Z") throw new Error("Bad path data.");
    const C = cmd.toUpperCase();
    const rel = cmd !== C;
    const point = (): Pt => {
      const x = number(), y = number();
      return rel ? { x: cur.x + x, y: cur.y + y } : { x, y };
    };
    const mirror = (p: Pt | null) => (p ? { x: 2 * cur.x - p.x, y: 2 * cur.y - p.y } : cur);
    let cubic: Pt | null = null, quad: Pt | null = null;

    if (C === "M") { cur = point(); start = cur; sub = null; }
    else if (C === "L") push({ type: "L", to: point() });
    else if (C === "H") { const x = number(); push({ type: "L", to: { x: rel ? cur.x + x : x, y: cur.y } }); }
    else if (C === "V") { const y = number(); push({ type: "L", to: { x: cur.x, y: rel ? cur.y + y : y } }); }
    else if (C === "C" || C === "S") {
      const c1 = C === "C" ? point() : mirror(lastCubic);
      const c2 = point(), to = point();
      cubic = c2;
      push({ type: "C", c1, c2, to });
    } else if (C === "Q" || C === "T") {
      const c: Pt = C === "Q" ? point() : mirror(lastQuad);
      const to = point();
      quad = c;
      const third = (a: Pt): Pt => ({ x: a.x + (2 / 3) * (c.x - a.x), y: a.y + (2 / 3) * (c.y - a.y) });
      push({ type: "C", c1: third(cur), c2: third(to), to });
    } else if (C === "A") {
      const rx = number(), ry = number(), rot = number(), large = flag(), sweep = flag(), to = point();
      for (const seg of arcToCubics(cur, rx, ry, rot, large, sweep, to)) push(seg);
    } else if (C === "Z") {
      const s = sub as Subpath | null;
      if (s) {
        const end = s.segs[s.segs.length - 1].to;
        if (dist(end, start) > 1e-4) s.segs.push({ type: "L", to: start });
        else s.segs[s.segs.length - 1].to = start;
        s.closed = true;
      }
      cur = start;
      sub = null;
    } else throw new Error(`Unsupported path command "${cmd}".`);
    lastCubic = cubic;
    lastQuad = quad;
  }
  // a straight piece of no length draws nothing and hides a corner; alone, it is a dot
  for (const s of subs) {
    const kept = s.segs.filter((g, i) => !(g.type === "L" && dist(i ? s.segs[i - 1].to : s.start, g.to) < 1e-6));
    if (kept.length) s.segs = kept;
  }
  return subs;
}

function polygon(points: Pt[], closed: boolean): Subpath {
  const segs: Seg[] = points.slice(1).map((to) => ({ type: "L", to }));
  if (closed) segs.push({ type: "L", to: points[0] });
  return { start: points[0], segs, closed };
}

function ellipse(cx: number, cy: number, rx: number, ry: number): Subpath {
  const p = (x: number, y: number) => ({ x: cx + x * rx, y: cy + y * ry });
  const k = KAPPA;
  const quarter = (a: number[], b: number[], c: number[]): Seg => ({ type: "C", c1: p(a[0], a[1]), c2: p(b[0], b[1]), to: p(c[0], c[1]) });
  return {
    start: p(1, 0), closed: true,
    segs: [
      quarter([1, k], [k, 1], [0, 1]), quarter([-k, 1], [-1, k], [-1, 0]),
      quarter([-1, -k], [-k, -1], [0, -1]), quarter([k, -1], [1, -k], [1, 0]),
    ],
  };
}

function roundedRect(x: number, y: number, w: number, h: number, rx: number, ry: number): Subpath {
  const P = (px: number, py: number) => ({ x: px, y: py });
  const ox = rx * KAPPA, oy = ry * KAPPA;
  const [r, b] = [x + w, y + h];
  return {
    start: P(x + rx, y), closed: true,
    segs: [
      { type: "L", to: P(r - rx, y) }, { type: "C", c1: P(r - rx + ox, y), c2: P(r, y + ry - oy), to: P(r, y + ry) },
      { type: "L", to: P(r, b - ry) }, { type: "C", c1: P(r, b - ry + oy), c2: P(r - rx + ox, b), to: P(r - rx, b) },
      { type: "L", to: P(x + rx, b) }, { type: "C", c1: P(x + rx - ox, b), c2: P(x, b - ry + oy), to: P(x, b - ry) },
      { type: "L", to: P(x, y + ry) }, { type: "C", c1: P(x, y + ry - oy), c2: P(x + rx - ox, y), to: P(x + rx, y) },
    ],
  };
}

const transformSub = (s: Subpath, m: Matrix): Subpath => ({
  closed: s.closed,
  start: apply(m, s.start),
  segs: s.segs.map((g): Seg =>
    g.type === "C" ? { type: "C", c1: apply(m, g.c1), c2: apply(m, g.c2), to: apply(m, g.to) } : { ...g, to: apply(m, g.to) }),
});

const attrs = (raw: string): Attrs => {
  const out: Attrs = {};
  for (const m of raw.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) out[m[1]] = m[2] ?? m[3];
  for (const rule of (out.style ?? "").split(";")) {
    const [k, v] = rule.split(":").map((s) => s?.trim());
    if (k && v) out[k] = v;
  }
  return out;
};

const INHERITED = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "fill-rule", "fill-opacity", "stroke-opacity", "stroke-dasharray"];
const KEPT = ["fill-rule", "clip-rule", "opacity", "fill-opacity", "stroke-opacity", "stroke-dasharray"];
const DRAWABLE = ["path", "rect", "circle", "ellipse", "line", "polyline", "polygon"];
const HIDDEN = ["defs", "clipPath", "mask", "title", "desc", "metadata", "style"];

export const white = (v: string | undefined) => ["white", "#fff", "#ffffff"].includes(v?.trim().toLowerCase() ?? "");

/** A shape painted white cuts out. One with a black fill and a white stroke is drawn, then cut. */
function split(shape: Shape, a: Attrs): Shape[] {
  const fill = shape.fill && white(a.fill), stroke = shape.stroke && white(a.stroke);
  if (!fill && !stroke) return [shape];
  if ((fill || !shape.fill) && (stroke || !shape.stroke)) return [{ ...shape, cut: true }];
  return [{ ...shape, fill: !fill, stroke: !stroke }, { ...shape, fill, stroke, cut: true }];
}

export function parseSvg(text: string): Icon {
  const source = text.replace(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>/gi, "");
  const tags = source.matchAll(/<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g);
  const shapes: Shape[] = [];
  const warnings = new Set<string>();
  const stack: { tag: string; attrs: Attrs; matrix: Matrix; opacity: number; hidden: boolean }[] = [];
  let root: Attrs | null = null;

  for (const [, closing, tag, raw, selfClosing] of tags) {
    if (closing) {
      while (stack.length && stack.pop()!.tag !== tag);
      continue;
    }
    const own = attrs(raw);
    const parent = stack[stack.length - 1];
    if (tag === "svg") root ??= own;
    const inherited: Attrs = {};
    for (const k of INHERITED) {
      const v = own[k] ?? parent?.attrs[k];
      if (v !== undefined) inherited[k] = v;
    }
    const matrix = multiply(parent?.matrix ?? IDENTITY, own.transform ? parseTransform(own.transform) : IDENTITY);
    const opacity = (parent?.opacity ?? 1) * Number(own.opacity ?? 1);
    const hidden = !!parent?.hidden || HIDDEN.includes(tag);
    if (!selfClosing) stack.push({ tag, attrs: inherited, matrix, opacity, hidden });
    if (hidden) continue;
    if (own.mask) throw new Error("Uses a mask (usually an inside or outside stroke). Make the stroke centred in Figma.");
    if (own.display === "none" || own.visibility === "hidden") continue;
    if (tag === "svg" || tag === "g") continue;
    if (!DRAWABLE.includes(tag)) throw new Error(`Unsupported element <${tag}>.`);

    const n = (k: string) => Number(own[k] ?? 0);
    const a = { ...inherited, ...own };
    const paint: Paint = {
      fill: (a.fill ?? "black") !== "none",
      stroke: (a.stroke ?? "none") !== "none",
      extra: {},
    };
    for (const k of KEPT) if (a[k] !== undefined && k !== "opacity") paint.extra[k] = a[k];
    if (opacity < 1) paint.extra.opacity = String(opacity);
    if (!paint.fill) { delete paint.extra["fill-rule"]; delete paint.extra["clip-rule"]; }
    if (!paint.fill && !paint.stroke) continue;
    const cap = a["stroke-linecap"], join = a["stroke-linejoin"];
    if (paint.stroke && (cap === "round" || cap === "square")) paint.cap = cap;
    if (paint.stroke && (join === "round" || join === "bevel")) paint.join = join;
    if (paint.stroke && Number(a["stroke-width"] ?? 1) !== 1)
      warnings.add(`A stroke is ${a["stroke-width"]} wide. Export replaces it with the chosen width.`);
    if ([a.fill, a.stroke].some((v) => v?.startsWith("url("))) throw new Error("Gradients and patterns are not supported.");

    let subs: Subpath[];
    if (tag === "path") subs = parsePath(own.d ?? "");
    else if (tag === "line") subs = [polygon([{ x: n("x1"), y: n("y1") }, { x: n("x2"), y: n("y2") }], false)];
    else if (tag === "polyline" || tag === "polygon") {
      const v = (own.points ?? "").split(/[\s,]+/).filter(Boolean).map(Number);
      const points = Array.from({ length: Math.floor(v.length / 2) }, (_, i) => ({ x: v[2 * i], y: v[2 * i + 1] }));
      subs = points.length > 1 ? [polygon(points, tag === "polygon")] : [];
    } else if (tag === "rect") {
      const [x, y, w, h] = [n("x"), n("y"), n("width"), n("height")];
      const rx = Math.min(Number(own.rx ?? own.ry ?? 0), w / 2);
      const ry = Math.min(Number(own.ry ?? own.rx ?? 0), h / 2);
      if (rx > 0) warnings.add("A rectangle already has a corner radius. It is kept as drawn.");
      subs = [rx > 0
        ? roundedRect(x, y, w, h, rx, ry)
        : polygon([{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], true)];
    } else {
      const [cx, cy] = [n("cx"), n("cy")];
      const rx = tag === "circle" ? n("r") : n("rx");
      const ry = tag === "circle" ? n("r") : n("ry");
      // a circle stays a circle unless the transform squashes or skews it
      const sx = Math.hypot(matrix[0], matrix[1]), sy = Math.hypot(matrix[2], matrix[3]);
      const similar = Math.abs(sx - sy) < 1e-6 && Math.abs(matrix[0] * matrix[2] + matrix[1] * matrix[3]) < 1e-6;
      if (rx === ry && similar) {
        const c = apply(matrix, { x: cx, y: cy });
        shapes.push(...split({ kind: "circle", cx: c.x, cy: c.y, r: rx * sx, ...paint }, a));
        continue;
      }
      subs = [ellipse(cx, cy, rx, ry)];
    }

    if (subs.length) shapes.push(...split({ kind: "path", subs: subs.map((s) => transformSub(s, matrix)), ...paint }, a));
  }

  if (!root) throw new Error("Not an SVG file.");
  const width = parseFloat(root.width ?? "16"), height = parseFloat(root.height ?? "16");
  const box = root.viewBox?.split(/[\s,]+/).map(Number);
  if (!shapes.length) throw new Error("Nothing to draw in this file.");
  return { width, height, viewBox: (box?.length === 4 ? box : [0, 0, width, height]) as Icon["viewBox"], shapes, warnings: [...warnings] };
}
