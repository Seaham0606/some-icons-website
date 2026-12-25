// The five styles are line, fill, variable/line, variable/fill and color. This fails when a retired
// style name comes back in source or docs. CSS outline and SVG fill are other things.
// Changelogs are history and keep their wording.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const RETIRED = [
  /variable[\/-](outline|filled)\b/i,
  /\b(variable|round)(Outline|Filled)\b/,
  /["'`\/](outline|filled)["'`\/]/i,
  /\bfiles\??\.(outline|filled)\b/,
  />\s*(Outline|Filled)\s*</,
];

const found = execFileSync("git", ["ls-files", "-z", "apps", "packages", "README.md"], { encoding: "utf8" }).split("\0")
  .filter((f) => /\.(ts|tsx|html|md|json)$/.test(f) && !/changelog|\/dist\/|storybook-static|\.tsbuildinfo/.test(f))
  .flatMap((f) => readFileSync(f, "utf8").split("\n").flatMap((line, i) =>
    RETIRED.some((r) => r.test(line)) ? [`${f}:${i + 1}: ${line.trim().slice(0, 160)}`] : []));

if (found.length) {
  console.error(`Retired style names:\n${found.join("\n")}`);
  process.exit(1);
}
console.log("Style names are fine.");
