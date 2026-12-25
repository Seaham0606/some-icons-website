#!/bin/sh
# Copies the corner-rounding geometry from the Icon Tool (some-tools/icon-tool/core) into
# src/lib/icon-core. Edit it there, never here. Usage: sh scripts/sync-icon-core.sh [core dir]
set -e
here=$(cd "$(dirname "$0")/.." && pwd)
from=${1:-"$here/../../../some-tools/icon-tool/core"}
for file in model parse write fillet corners heavy styles; do
  { printf '// Copied from some-tools/icon-tool/core/%s.ts by scripts/sync-icon-core.sh. Do not edit.\n' "$file"
    cat "$from/$file.ts"; } > "$here/src/lib/icon-core/$file.ts"
done
