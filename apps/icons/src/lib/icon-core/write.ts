// Writes the finished SVG: currentColor only, one stroke width, round caps and joins.

import { fmt, type Icon, type Pt, type Subpath } from "./model.ts";
import { prepareSharp } from "./corners.ts";

export const weightToPx = (weight: number) => 1 + (weight - 400) * 0.0025;

export function pathData(subs: Subpath[]): string {
  const p = (pt: Pt) => `${fmt(pt.x)} ${fmt(pt.y)}`;
  return subs.map((s) => {
    // Z draws the last straight line back to the start by itself
    const last = s.segs[s.segs.length - 1];
    const segs = s.closed && last?.type === "L" ? s.segs.slice(0, -1) : s.segs;
    const body = segs.map((g) =>
      g.type === "L" ? `L${p(g.to)}` :
      g.type === "C" ? `C${p(g.c1)} ${p(g.c2)} ${p(g.to)}` :
      `A${fmt(g.r)} ${fmt(g.r)} 0 0 ${g.sweep} ${p(g.to)}`).join("");
    return `M${p(s.start)}${body}${s.closed ? "Z" : ""}`;
  }).join("");
}

/** `sharp` gives mitred joins and square ends in place of round ones. */
export function toSvg(drawing: Icon, weight = 400, sharp = false): string {
  const icon = sharp ? prepareSharp(drawing, weightToPx(weight)) : drawing;
  const width = fmt(weightToPx(weight));
  const elements = icon.shapes.map((shape) => {
    const attrs: string[] = shape.kind === "path"
      ? [`d="${pathData(shape.subs)}"`]
      : [`cx="${fmt(shape.cx)}"`, `cy="${fmt(shape.cy)}"`, `r="${fmt(shape.r)}"`];
    if (shape.fill) attrs.push(`fill="currentColor"`);
    if (shape.stroke) attrs.push(`stroke="currentColor"`, `stroke-width="${width}"`, `stroke-linecap="${sharp ? "square" : "round"}"`, `stroke-linejoin="${sharp ? "miter" : "round"}"`);
    for (const [k, v] of Object.entries(shape.extra)) attrs.push(`${k}="${v.replace(/[<>"&]/g, "")}"`);
    return `<${shape.kind} ${attrs.join(" ")}/>`;
  });
  return `<svg width="${fmt(icon.width)}" height="${fmt(icon.height)}" viewBox="${icon.viewBox.map(fmt).join(" ")}" fill="none" xmlns="http://www.w3.org/2000/svg">\n${elements.join("\n")}\n</svg>\n`;
}

/**
 * What the website needs to redraw an icon at any roundness: the sharp drawing and the
 * radius of each rounded corner. Read it with parseSvg, then call roundCorners.
 */
export function roundData(sharp: Icon, rounds: (Pt & { radius: number })[]): string {
  const corners = rounds.filter((c) => c.radius > 0).map(({ x, y, radius }) => ({ x, y, radius }));
  return JSON.stringify({ version: 1, svg: toSvg(sharp), corners }) + "\n";
}
