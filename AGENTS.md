# Some Icons website: rules for people and agents

## Style names (permanent)

| Display name | Id and `index.json` key | Figma frame and CDN folder |
| --- | --- | --- |
| Line | `line` | `line` |
| Fill | `fill` | `fill` |
| Variable/Line | `variableLine` | `variable/line` |
| Variable/Fill | `variableFill` | `variable/fill` |
| Color | `color` | `color` |

- Figma is the source of truth. Do not use "Outline" or "Filled" as style names, and add no aliases.
- `apps/icons/src/lib/icon-core/styles.ts` is copied from `some-tools/icon-tool/core` by
  `apps/icons/scripts/sync-icon-core.sh`. Edit it there.
- `node scripts/check-names.mjs` fails on a retired name; CI runs it on every push.
- CSS `outline` and SVG `fill` are other things.
