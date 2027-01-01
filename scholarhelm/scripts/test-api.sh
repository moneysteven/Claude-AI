#!/usr/bin/env bash
# ScholarHelm JA - run the API-level security tests against the LOCAL
# Supabase stack. Reads the local stack's keys from `supabase status`
# (these are the standard local demo keys, never a real project's).
set -euo pipefail
cd "$(dirname "$0")/.."
SB="${SUPABASE_BIN:-npx supabase}"
eval "$($SB status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY|DB_URL|MAILPIT_URL)=')"
case "$API_URL" in
  http://127.0.0.1*|http://localhost*) ;;
  *) echo "Refusing to run: API tests only run against the local stack."; exit 2 ;;
esac
mkdir -p supabase/tests/results
# The Ministry role is switched off on the server (step 4); the Bus Driver
# role was removed in Checkpoint 4 (27 December 2026).
# The older API tests check how they work when switched on, so they are
# switched on for this run and off again at the end, whatever happens.
psql -X -q "$DB_URL" -c "update private.role_switches set enabled = true where role = 'ministry_viewer'" > /dev/null
trap 'psql -X -q "$DB_URL" -c "update private.role_switches set enabled = false where role = '"'"'ministry_viewer'"'"'" > /dev/null' EXIT
API_URL="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" \
  node scripts/api-security-test.mjs | tee supabase/tests/results/api-tests.txt
first="${PIPESTATUS[0]}"
# Step 3: password length, phone PIN, reset (now by link, see security v3), size, records watch,
# uploads. Needs the Edge Functions served and psql on PATH.
API_URL="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" DB_URL="${DB_URL:-}" MAILPIT_URL="${MAILPIT_URL:-}" \
  node scripts/api-step3-test.mjs | tee supabase/tests/results/api-step3-tests.txt
second="${PIPESTATUS[0]}"
# Sign-in v2: trusted devices, unlock (Edge Function unlock), Devices signed in.
API_URL="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" \
  node scripts/api-signin-test.mjs | tee supabase/tests/results/api-signin-tests.txt
third="${PIPESTATUS[0]}"
# Security v3 (owner, 15 December 2026): authenticator and backup codes,
# reset link, robot check, account lockout. Needs psql and the mail catcher.
API_URL="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" DB_URL="${DB_URL:-}" MAILPIT_URL="${MAILPIT_URL:-}" \
  node scripts/api-security-v3-test.mjs | tee supabase/tests/results/api-security-v3-tests.txt
fourth="${PIPESTATUS[0]}"
# Step 4 (16 December 2026): accounts with set-up codes (Edge Functions
# create_accounts and set-up), the people import, the picker. Needs psql.
API_URL="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" DB_URL="${DB_URL:-}" \
  node scripts/api-step4-test.mjs | tee supabase/tests/results/api-step4-tests.txt
fifth="${PIPESTATUS[0]}"
# Step 4c (16 December 2026): signed permission slips, and the rest of the
# owner's "whats not done yet" list. Needs psql.
API_URL="$API_URL" ANON_KEY="$ANON_KEY" SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY" DB_URL="${DB_URL:-}" \
  node scripts/api-step4c-test.mjs | tee supabase/tests/results/api-step4c-tests.txt
sixth="${PIPESTATUS[0]}"
# QR parent linking (28 December 2026): the parent code, the date of birth check,
# the same answer for a wrong code and a wrong date, Remove child. Needs psql.
API_URL="$API_URL" ANON_KEY="$ANON_KEY" DB_URL="${DB_URL:-}" \
  node scripts/api-qr-linking-test.mjs | tee supabase/tests/results/api-qr-linking-tests.txt
seventh="${PIPESTATUS[0]}"
# Bus admin (28 December 2026): buses, GPS trackers (secret once, speed, a bus_id
# never authority), and staff exports off. Needs psql and the Edge Functions served.
API_URL="$API_URL" ANON_KEY="$ANON_KEY" DB_URL="${DB_URL:-}" \
  node scripts/api-bus-admin-test.mjs | tee supabase/tests/results/api-bus-admin-tests.txt
eighth="${PIPESTATUS[0]}"
# Checkpoint 7 (28 December 2026): Delete my account (Edge Function delete-account) with a
# throwaway account made by the test, never a seeded demo login. Needs psql and the Edge Functions served.
API_URL="$API_URL" ANON_KEY="$ANON_KEY" DB_URL="${DB_URL:-}" \
  node scripts/api-ck7-delete-account-test.mjs | tee supabase/tests/results/api-ck7-delete-account-tests.txt
ninth="${PIPESTATUS[0]}"
# @Helm (29 December 2026): the school assistant (Edge Function helm) with the demo logins:
# RLS isolation, draft before send, the daily limit, the admin off switch, under 13. Needs psql
# and the Edge Functions served (HELM_URL can point at a separately served copy).
API_URL="$API_URL" ANON_KEY="$ANON_KEY" DB_URL="${DB_URL:-}" HELM_URL="${HELM_URL:-}" \
  node scripts/api-helm-test.mjs | tee supabase/tests/results/api-helm-tests.txt
tenth="${PIPESTATUS[0]}"
# Helm AI (Stage 3, Friday 1 January 2027): knowledge with sources, actions with confirm and receipt,
# "Not your child", guardrails, the router and the trace. Demo mode, no key. Same needs as above.
API_URL="$API_URL" ANON_KEY="$ANON_KEY" DB_URL="${DB_URL:-}" HELM_URL="${HELM_URL:-}" \
  node scripts/api-s3-helm-test.mjs | tee supabase/tests/results/api-s3-helm-tests.txt
eleventh="${PIPESTATUS[0]}"
# Helm AI Stage 4 (Friday 1 January 2027): Customise, watches, multi-step plans, reading a notice, drafts.
API_URL="$API_URL" ANON_KEY="$ANON_KEY" DB_URL="${DB_URL:-}" HELM_URL="${HELM_URL:-}" \
  node scripts/api-s4-helm-test.mjs | tee supabase/tests/results/api-s4-helm-tests.txt
twelfth="${PIPESTATUS[0]}"
[ "$first" = 0 ] && [ "$second" = 0 ] && [ "$third" = 0 ] && [ "$fourth" = 0 ] && [ "$fifth" = 0 ] && [ "$sixth" = 0 ] && [ "$seventh" = 0 ] && [ "$eighth" = 0 ] && [ "$ninth" = 0 ] && [ "$tenth" = 0 ] && [ "$eleventh" = 0 ] && [ "$twelfth" = 0 ]
