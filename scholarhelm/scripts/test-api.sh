#!/usr/bin/env bash
# ScholarHelm JA - run the API-level security tests against the LOCAL
# Supabase stack. Reads the local stack's keys from `supabase status`
# (these are the standard local demo keys, never a real project's).
set -euo pipefail
cd "$(dirname "$0")/.."
SB="${SUPABASE_BIN:-npx supabase}"
eval "$($SB status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=')"
case "$API_URL" in
  http://127.0.0.1*|http://localhost*) ;;
  *) echo "Refusing to run: API tests only run against the local stack."; exit 2 ;;
esac
mkdir -p supabase/tests/results
API_URL="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" \
  node scripts/api-security-test.mjs | tee supabase/tests/results/api-tests.txt
exit "${PIPESTATUS[0]}"
