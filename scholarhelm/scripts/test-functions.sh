#!/usr/bin/env bash
# ScholarHelm JA - run the Edge Function tests (Deno). No server needed:
# the tests start their own fake push service and fake API.
#   push ›     send-push with a fake push service
#   upload ›   file checks (magic bytes, SVG, PDF active content, re-encoding)
#   pin ›      easy PINs, slow hash
#   packages › every import pinned to an exact version
# Needs Deno 2.1 (the version the Supabase Edge Runtime uses), on PATH or in $DENO.
set -euo pipefail
cd "$(dirname "$0")/../supabase/functions"
DENO="${DENO:-deno}"
exec "$DENO" test -A --no-check --config tests/deno.json tests/
