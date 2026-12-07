#!/usr/bin/env bash
# Preact vs React: builds the app both ways, takes the same screens from
# each, and compares them pixel by pixel. Demo data only.
# Usage (from scholarhelm/): ./scripts/compare-builds.sh
set -euo pipefail
cd "$(dirname "$0")/../app"
OUT=${OUT:-$(mktemp -d)}
run() { # $1 = folder name, rest = env
  local name=$1; shift
  env "$@" npm run build >/dev/null
  npx vite preview --port 4173 --host 127.0.0.1 >/dev/null 2>&1 & local pid=$!
  for _ in $(seq 1 30); do curl -fs http://127.0.0.1:4173 >/dev/null && break; sleep 1; done
  mkdir -p "$OUT/$name"
  COMPARE="$OUT/$name" npx playwright test builds --trace off --reporter=line || { kill $pid; exit 1; }
  kill $pid; wait $pid 2>/dev/null || true
}
run react SCHOLARHELM_REACT=1
REACT_JS=$(du -cb dist/assets/*.js | tail -1 | cut -f1)
run preact SCHOLARHELM_REACT=0
PREACT_JS=$(du -cb dist/assets/*.js | tail -1 | cut -f1)
python3 - "$OUT" <<'PY'
import sys, os
from PIL import Image, ImageChops
out = sys.argv[1]
names = sorted(os.listdir(f"{out}/react"))
bad = 0
for n in names:
    a = Image.open(f"{out}/react/{n}").convert("RGB")
    p = f"{out}/preact/{n}"
    if not os.path.exists(p):
        print(f"MISSING  {n}"); bad += 1; continue
    b = Image.open(p).convert("RGB")
    if a.size != b.size:
        print(f"SIZE     {n}: react {a.size} preact {b.size}"); bad += 1; continue
    diff = ImageChops.difference(a, b)
    box = diff.getbbox()
    changed = 0 if box is None else sum(1 for px in diff.getdata() if px != (0, 0, 0))
    pct = 100 * changed / (a.size[0] * a.size[1])
    print(f"{'SAME' if changed == 0 else 'DIFF':8} {n}: {changed} pixels differ ({pct:.3f}%)")
    if changed: bad += 1; diff.point(lambda v: 255 if v else 0).save(f"{out}/diff-{n}")
print(f"\n{len(names)} screens compared, {bad} differ. Pictures in {out}")
sys.exit(1 if bad else 0)
PY
echo "JavaScript (all files, uncompressed): React $REACT_JS bytes, Preact $PREACT_JS bytes"
