#!/usr/bin/env bash
# ScholarHelm JA - load (or remove) the FAKE demo school.
#
#   ./scripts/load-demo.sh            load into the local Supabase copy
#   ./scripts/load-demo.sh --remove   remove it from the local copy
#
# To load it into your own hosted DEMO project, set DEMO_DB_URL to that
# project's connection string (Dashboard > Connect > "Session pooler") and
# add --hosted-demo. Never do this on a project that holds real data: the
# script refuses if live mode is on, and the database refuses too.
set -euo pipefail
cd "$(dirname "$0")/.."

action=load; hosted=no
for a in "$@"; do
  case "$a" in
    --remove) action=remove ;;
    --hosted-demo) hosted=yes ;;
    *) echo "Unknown option: $a"; exit 2 ;;
  esac
done

if [ "$hosted" = yes ]; then
  DB_URL="${DEMO_DB_URL:?Set DEMO_DB_URL to your demo project connection string}"
else
  # A second local stack (docs/CHECKS.md) sets SCHOLARHELM_TEST_DB_URL.
  DB_URL="${SCHOLARHELM_TEST_DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
  case "$DB_URL" in
    *@127.0.0.1:*|*@localhost:*) ;;
    *) echo "Refusing: SCHOLARHELM_TEST_DB_URL must be a local database."; exit 2 ;;
  esac
fi

live=$(psql -X -q -t -A "$DB_URL" -c "select live_mode from public.app_settings where id")
if [ "$live" = "t" ]; then
  echo "Live mode is ON. Refusing to touch demo data on a live system."; exit 3
fi

if [ "$action" = load ]; then
  psql -X -q "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/seed/demo.sql
  echo "Demo school loaded. All demo logins use the password Demo-only-2027-JA (see README)."
else
  psql -X -q "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/seed/remove-demo.sql
  echo "Demo school removed."
fi
