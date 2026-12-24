// Copied from some-tools/icon-tool/core/heavy.ts by scripts/sync-icon-core.sh. Do not edit.
// Anchor positions for heavy strokes. An icon can move some of its points at weight 600 so that
// lines which crowd there get room. Between 400 and 600 each point travels in proportion, and at
// 400 and below the drawing is as drawn. Expects a normalized icon that is not rounded yet.

import { samePoint, type Icon, type Pt } from "./model.ts";

/** The point drawn at (x, y) sits at `to` at weight 600. */
export interface Move extends Pt { to: Pt }

/** How far along the moves a weight is: 0 at 400 and below, 1 at 600. */
export const heavyAt = (weight: number) => Math.min(1, Math.max(0, (weight - 400) / 200));

export function movedPoint(p: Pt, moves: Move[], t: number): Pt {
  const move = moves.find((m) => samePoint(m, p));
  return move ? { x: p.x + (move.to.x - move.x) * t, y: p.y + (move.to.y - move.y) * t } : { x: p.x, y: p.y };
}

/** Moves every line end that sits on a moved point, and its curve handle with it. */
export function moveIcon(icon: Icon, moves: Move[], t: number): Icon {
  if (!t || !moves.length) return icon;
  const at = (p: Pt) => movedPoint(p, moves, t);
  /** a curve handle follows the anchor it belongs to */
  const carry = (handle: Pt, anchor: Pt) => {
    const to = at(anchor);
    return { x: handle.x + to.x - anchor.x, y: handle.y + to.y - anchor.y };
  };
  return {
    ...icon,
    shapes: icon.shapes.map((shape) => shape.kind !== "path" ? shape : {
      ...shape,
      subs: shape.subs.map((sub) => {
        let from = sub.start;
        return {
          ...sub,
          start: at(sub.start),
          segs: sub.segs.map((seg) => {
            const start = from;
            from = seg.to;
            if (seg.type === "C") return { ...seg, c1: carry(seg.c1, start), c2: carry(seg.c2, seg.to), to: at(seg.to) };
            return { ...seg, to: at(seg.to) };
          }),
        };
      }),
    }),
  };
}
