#!/usr/bin/env bash
# ScholarHelm JA - time the database on a large FAKE school (loopholes
# round, 15 December 2026). LOCAL stack only, and only one you can reset:
# the fake school stays loaded afterwards (about 300,000 rows with the log);
# run `supabase db reset` when you are done.
#
#   SCHOLARHELM_TEST_DB_URL=postgresql://postgres:postgres@127.0.0.1:55322/postgres ./scripts/perf/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB_URL="${SCHOLARHELM_TEST_DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
case "$DB_URL" in
  *@127.0.0.1:*|*@localhost:*) ;;
  *) echo "Refusing: the timing school is only loaded into a local database."; exit 2 ;;
esac
loaded=$(psql -X -q -t -A "$DB_URL" -c "select exists (select 1 from public.schools where short_code = 'PHS' and is_demo)")
if [ "$loaded" != "t" ]; then
  echo "Loading the large fake school (about 30 s)..."
  psql -X -q "$DB_URL" -f scripts/perf/big-school.sql
fi
psql -X -q "$DB_URL" -f scripts/perf/time-functions.sql | grep -v '^ *$'
