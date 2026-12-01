#!/usr/bin/env bash
# LOCAL DEV ONLY: creates the foundation test users in the local Supabase (supabase start).
# Uses the local service-role key from `supabase status`; never run against production.
set -euo pipefail
cd "$(dirname "$0")/../.."
SK=${SUPABASE_SERVICE_ROLE_KEY:-}
for _ in 1 2 3; do
  [ -n "$SK" ] && break
  SK=$( (supabase status -o env 2>/dev/null || true) | grep '^SERVICE_ROLE_KEY=' | cut -d'"' -f2 || true)
done
[ -n "$SK" ] || { echo "Could not read the local service-role key (is 'supabase start' running?)"; exit 1; }
A=${SUPABASE_URL:-http://127.0.0.1:54321}
H=(-H "apikey: $SK" -H "Authorization: Bearer $SK" -H "Content-Type: application/json")
branch() { curl -s "$A/rest/v1/branches?select=id&slug=eq.$1" "${H[@]}" | python3 -c "import json,sys;print(json.load(sys.stdin)[0]['id'])"; }
mk() { # email name role(or empty) branch-slug(or empty)
  local id
  id=$(curl -s -X POST "$A/auth/v1/admin/users" "${H[@]}" -d "{\"email\":\"$1\",\"password\":\"Foundation-Test-2026\",\"email_confirm\":true,\"user_metadata\":{\"name\":\"$2\"}}" \
       | python3 -c "import json,sys;d=json.load(sys.stdin);print(d.get('id',''))")
  if [ -z "$id" ]; then id=$(curl -s "$A/rest/v1/staff?select=id&email=eq.$1" "${H[@]}" | python3 -c "import json,sys;print(json.load(sys.stdin)[0]['id'])"); fi
  if [ -n "$3" ]; then
    curl -s -o /dev/null -X PATCH "$A/rest/v1/staff?id=eq.$id" "${H[@]}" -d "{\"role\":\"$3\",\"active\":true,\"branch_id\":\"$(branch "$4")\"}"
  fi
  echo "$1 -> ${3:-waiting}"
}
mk foundation-owner@test.local "Foundation Test Owner" owner negril
mk foundation-waiting@test.local "Foundation Test Waiting" "" ""
mk foundation-installer@test.local "Foundation Test Installer" installer mobay
mk foundation-rep@test.local "Foundation Test Rep" sales_rep mobay
