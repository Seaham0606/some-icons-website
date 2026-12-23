// Copied from some-tools/icon-tool/core/write.ts by scripts/sync-icon-core.sh. Do not edit.
// Writes the finished SVG: currentColor only, one stroke width, round caps and joins.

import { dist, fmt, samePoint, type Icon, type Pt, type Subpath } from "./model.ts";

export const weightToPx = (weight: number) => 1 + (weight - 400) * 0.0025;

// A curve handle sitting on its own anchor makes WebKit draw a hairline through the round join
// there. Pulling it 0.01 towards the other handle looks the same and draws clean.
function handle(h: Pt, anchor: Pt, toward: Pt, other: Pt): Pt {
  if (!samePoint(h, anchor)) return h;
  const to = samePoint(toward, anchor) ? other : toward;
  const length = dist(anchor, to);
  if (!length) return h;
  return { x: anchor.x + ((to.x - anchor.x) / length) * 0.01, y: anchor.y + ((to.y - anchor.y) / length) * 0.01 };
}

export function pathData(subs: Subpath[]): string {
  const p = (pt: Pt) => `${fmt(pt.x)} ${fmt(pt.y)}`;
  return subs.map((s) => {
    // Z draws the last straight line back to the start by itself
    const last = s.segs[s.segs.length - 1];
    const segs = s.closed && last?.type === "L" ? s.segs.slice(0, -1) : s.segs;
    let from = s.start;
    const body = segs.map((g) => {
      const at = from;
      from = g.to;
      if (g.type === "L") return `L${p(g.to)}`;
      if (g.type === "A") return `A${fmt(g.r)} ${fmt(g.r)} 0 0 ${g.sweep} ${p(g.to)}`;
      return `C${p(handle(g.c1, at, g.c2, g.to))} ${p(handle(g.c2, g.to, g.c1, at))} ${p(g.to)}`;
    }).join("");
    return `M${p(s.start)}${body}${s.closed ? "Z" : ""}`;
  }).join("");
}

export function toSvg(icon: Icon, weight = 400): string {
  const width = fmt(weightToPx(weight));
  const elements = icon.shapes.map((shape) => {
    const attrs: string[] = shape.kind === "path"
      ? [`d="${pathData(shape.subs)}"`]
      : [`cx="${fmt(shape.cx)}"`, `cy="${fmt(shape.cy)}"`, `r="${fmt(shape.r)}"`];
    if (shape.fill) attrs.push(`fill="currentColor"`);
    if (shape.stroke) attrs.push(`stroke="currentColor"`, `stroke-width="${width}"`, `stroke-linecap="round"`, `stroke-linejoin="round"`);
    for (const [k, v] of Object.entries(shape.extra)) attrs.push(`${k}="${v.replace(/[<>"&]/g, "")}"`);
    return `<${shape.kind} ${attrs.join(" ")}/>`;
  });
  return `<svg width="${fmt(icon.width)}" height="${fmt(icon.height)}" viewBox="${icon.viewBox.map(fmt).join(" ")}" fill="none" xmlns="http://www.w3.org/2000/svg">\n${elements.join("\n")}\n</svg>\n`;
}
