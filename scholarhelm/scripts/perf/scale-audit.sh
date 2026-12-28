#!/usr/bin/env bash
# ScholarHelm JA - the scale audit's timings (28 December 2026). LOCAL
# stack only. Loads the large fake school (big-school.sql) and 49 more
# fake schools (many-schools.sql, about 2 million register marks), then
# times the reads (time-functions.sql). Use a database you can throw away:
# a copy of the local database (as in docs/SCALE-AUDIT-2026-12-28.md), or
# a local stack you reset afterwards with `supabase db reset`.
#
# many-schools.sql skips the audit triggers for its bulk rows, which needs
# the local superuser (supabase_admin); give its address separately:
#
#   SCHOLARHELM_TEST_DB_URL=postgresql://postgres:postgres@127.0.0.1:54322/scaleaudit \
#   SCHOLARHELM_ADMIN_DB_URL=postgresql://supabase_admin:postgres@127.0.0.1:54322/scaleaudit \
#   ./scripts/perf/scale-audit.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB_URL="${SCHOLARHELM_TEST_DB_URL:?set SCHOLARHELM_TEST_DB_URL to a local database you can throw away}"
ADMIN_URL="${SCHOLARHELM_ADMIN_DB_URL:?set SCHOLARHELM_ADMIN_DB_URL to the same database as supabase_admin}"
for u in "$DB_URL" "$ADMIN_URL"; do
  case "$u" in
    *@127.0.0.1:*|*@localhost:*) ;;
    *) echo "Refusing: the fake schools are only loaded into a local database."; exit 2 ;;
  esac
done
if [ "$(psql -X -q -t -A "$DB_URL" -c "select exists (select 1 from public.schools where short_code = 'PHS' and is_demo)")" != "t" ]; then
  echo "Loading the large fake school (about 30 s)..."
  psql -X -q "$DB_URL" -f scripts/perf/big-school.sql
fi
if [ "$(psql -X -q -t -A "$DB_URL" -c "select count(*) >= 49 from public.schools where name like 'Load Test School%'")" != "t" ]; then
  echo "Loading 49 more fake schools (a few minutes)..."
  psql -X -q "$ADMIN_URL" -f scripts/perf/many-schools.sql
  psql -X -q "$ADMIN_URL" -c "vacuum analyze"
fi
psql -X -q "$DB_URL" -f scripts/perf/time-functions.sql | grep -v '^ *$'
