#!/usr/bin/env bash
# ScholarHelm JA - build a throwaway local database, apply every
# migration in order, then run the Stage 2 schema checks.
# Needs PostgreSQL 15 or 16 running locally and psql on the PATH.
# Usage: scripts/local-db/run-stage2-checks.sh   (from the scholarhelm folder)
set -euo pipefail

cd "$(dirname "$0")/../.."
DB="${SCHOLARHELM_TEST_DB:-scholarhelm_stage2_test}"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 -d "$DB")

dropdb --if-exists "$DB"
createdb "$DB"

echo "Applying local Supabase shim"
"${PSQL[@]}" -f scripts/local-db/supabase-shim.sql

for f in supabase/migrations/*.sql; do
  echo "Applying $f"
  "${PSQL[@]}" -f "$f"
done

echo
echo "Tables created: $("${PSQL[@]}" -tA -c "select count(*) from pg_tables where schemaname='public'")"
echo
set +e
"${PSQL[@]}" -f supabase/tests/stage2_schema_checks.sql
status=$?
set -e

dropdb "$DB"
exit $status
