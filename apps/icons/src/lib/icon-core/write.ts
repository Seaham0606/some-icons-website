// Copied from some-tools/icon-tool/core/write.ts by scripts/sync-icon-core.sh. Do not edit.
// Writes the finished SVG: currentColor only and one stroke width. Rounded drawings have round caps
// and joins. A sharp one (0% roundness, which is also how a source is drawn) keeps each shape's ends
// and joins as drawn in Figma.

import { dist, fmt, isDot, layers, samePoint, type Icon, type Pt, type Shape, type Subpath } from "./model.ts";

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

/** The caps and joins a shape is drawn with; undefined is SVG's own, flat and miter. */
export function strokeEnds(shape: Shape, sharp: boolean): { cap?: "round" | "square"; join?: "round" | "bevel" } {
  if (!sharp) return { cap: "round", join: "round" };
  // a dot is nothing but its caps
  const dot = shape.kind === "path" && shape.subs.some(isDot);
  return { cap: shape.cap ?? (dot ? "round" : undefined), join: shape.join };
}

function element(shape: Shape, width: string, color: string, sharp: boolean) {
  const attrs: string[] = shape.kind === "path"
    ? [`d="${pathData(shape.subs)}"`]
    : [`cx="${fmt(shape.cx)}"`, `cy="${fmt(shape.cy)}"`, `r="${fmt(shape.r)}"`];
  if (shape.fill) attrs.push(`fill="${color}"`);
  if (shape.stroke) {
    attrs.push(`stroke="${color}"`, `stroke-width="${width}"`);
    const { cap, join } = strokeEnds(shape, sharp);
    if (cap) attrs.push(`stroke-linecap="${cap}"`);
    if (join) attrs.push(`stroke-linejoin="${join}"`);
  }
  for (const [k, v] of Object.entries(shape.extra)) attrs.push(`${k}="${v.replace(/[<>"&]/g, "")}"`);
  return `<${shape.kind} ${attrs.join(" ")}/>`;
}

const svgOf = (icon: Icon, body: string) =>
  `<svg width="${fmt(icon.width)}" height="${fmt(icon.height)}" viewBox="${icon.viewBox.map(fmt).join(" ")}" fill="none" xmlns="http://www.w3.org/2000/svg">\n${body}\n</svg>\n`;

/** The drawing as SVG: cut-outs stay white, so it reads back as it was. A source is written `sharp`. */
export function toSvg(icon: Icon, weight = 400, sharp = false): string {
  const width = fmt(weightToPx(weight));
  return svgOf(icon, icon.shapes.map((s) => element(s, width, s.cut ? "white" : "currentColor", sharp)).join("\n"));
}

/** The drawing as it is shown, in one colour: what is white in the source is a hole, by SVG masks. */
export function toMaskedSvg(icon: Icon, weight = 400, sharp = false): string {
  if (!icon.shapes.some((s) => s.cut)) return toSvg(icon, weight, sharp);
  const width = fmt(weightToPx(weight));
  // several icons on one page share their ids, so an id is made from the drawing
  let hash = 0x811c9dc5;
  for (const c of toSvg(icon, weight, sharp)) hash = Math.imul(hash ^ c.charCodeAt(0), 0x01000193);
  const [x, y, w, h] = icon.viewBox.map(fmt);
  const box = `x="${x}" y="${y}" width="${w}" height="${h}"`;
  const masks: string[] = [];
  let body = "";
  for (const run of layers(icon.shapes)) {
    if (!run[0].cut) body += run.map((s) => element(s, width, "currentColor", sharp)).join("\n");
    else if (body) {
      const id = `cut-${(hash >>> 0).toString(36)}-${masks.length}`;
      masks.push(`<mask id="${id}" maskUnits="userSpaceOnUse" ${box}>\n<rect ${box} fill="white"/>\n${run.map((s) => element(s, width, "black", sharp)).join("\n")}\n</mask>`);
      body = `<g mask="url(#${id})">\n${body}\n</g>`;
    }
  }
  return svgOf(icon, [...masks, body].join("\n"));
}
