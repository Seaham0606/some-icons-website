// Copied from some-tools/icon-tool/core/styles.ts by scripts/sync-icon-core.sh. Do not edit.
// The five Some Icons styles: the one list of their ids, names and folders. Figma's frames carry
// the folder names. The website copies this file (apps/icons/scripts/sync-icon-core.sh).

export const STYLES = {
  variableLine: { name: "Variable/Line", folder: "variable/line" },
  variableFill: { name: "Variable/Fill", folder: "variable/fill" },
  line: { name: "Line", folder: "line" },
  fill: { name: "Fill", folder: "fill" },
  color: { name: "Color", folder: "color" },
} as const;

export type StyleId = keyof typeof STYLES;

/** In the order they are shown: the variable drawings, which the others are made from, first. */
export const STYLE_IDS = Object.keys(STYLES) as StyleId[];

/** The style a file is drawn in, by its path inside the icon folder. */
export const styleOf = (rel: string): StyleId | undefined =>
  STYLE_IDS.find((id) => rel.startsWith(`${STYLES[id].folder}/`));
