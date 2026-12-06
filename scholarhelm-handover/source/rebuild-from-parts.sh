#!/usr/bin/env bash
# Rebuilds ScholarHelm-JA.html from the numbered parts and checks it matches the original byte for byte.
set -euo pipefail
cd "$(dirname "$0")"
cat parts/* > ScholarHelm-JA.rebuilt.html
if cmp -s ScholarHelm-JA.rebuilt.html ScholarHelm-JA.html; then echo "OK: rebuilt file is identical to ScholarHelm-JA.html"; else echo "MISMATCH"; exit 1; fi
sha256sum -c SHA256SUMS
