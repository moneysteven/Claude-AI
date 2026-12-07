#!/usr/bin/env bash
# ScholarHelm JA - run every database test against the LOCAL Supabase
# stack (started with `npx supabase start`). Never point this at a
# real project: the tests create and roll back fake data.
#
# Runs:
#   1. supabase/checks/stage2_schema_checks.sql  (schema safety checks)
#   2. supabase/tests/database/*.test.sql         (pgTAP security tests)
# Prints a summary and exits non-zero if anything fails.
set -uo pipefail
cd "$(dirname "$0")/.."

DB_URL="${SCHOLARHELM_TEST_DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
case "$DB_URL" in
  *127.0.0.1*|*localhost*) ;;
  *) echo "Refusing to run: tests only run against a local database."; exit 2 ;;
esac

# The tests need a database with no demo school (they create their own
# fake schools and count everything they can see). If the demo is loaded,
# set it aside and load it back at the end. Local only, so this is safe.
demo_loaded=$(psql -X -q -t -A "$DB_URL" -c "select exists (select 1 from public.schools where is_demo)")
if [ "$demo_loaded" = "t" ]; then
  echo "Demo school is loaded: removing it for the tests, it will be loaded again afterwards."
  psql -X -q "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/seed/remove-demo.sql > /dev/null 2>&1
  trap 'psql -X -q "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/seed/demo.sql > /dev/null 2>&1 && echo "Demo school loaded again."' EXIT
fi

out_dir="supabase/tests/results"
mkdir -p "$out_dir"
total_ok=0; total_fail=0; status=0

echo "== Schema safety checks =="
if psql -X -q "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/checks/stage2_schema_checks.sql > "$out_dir/schema-checks.txt" 2>&1; then
  grep -E "^Passed" "$out_dir/schema-checks.txt"
else
  echo "FAILED (see $out_dir/schema-checks.txt)"; grep -E "FAIL|ERROR|Passed" "$out_dir/schema-checks.txt" | head -20; status=1
fi

echo
echo "== pgTAP security tests =="
for f in supabase/tests/database/*.test.sql; do
  name=$(basename "$f" .test.sql)
  psql -X -q -t -A "$DB_URL" -v ON_ERROR_STOP=1 -f "$f" > "$out_dir/$name.tap" 2>&1
  psql_status=$?
  ok=$(grep -cE '^ok [0-9]+' "$out_dir/$name.tap")
  fail=$(grep -cE '^not ok [0-9]+' "$out_dir/$name.tap")
  plan_bad=$(grep -c 'Looks like you planned' "$out_dir/$name.tap")
  total_ok=$((total_ok + ok)); total_fail=$((total_fail + fail))
  if [ "$psql_status" -ne 0 ] || [ "$fail" -ne 0 ] || [ "$plan_bad" -ne 0 ]; then
    status=1
    printf '%-40s %4d passed  %4d FAILED%s\n' "$name" "$ok" "$fail" "$([ $psql_status -ne 0 ] && echo '  (script error)')"
    grep -E '^not ok|ERROR|# +(Failed|caught|wanted|have|want|got|expected)' "$out_dir/$name.tap" | head -30 | sed 's/^/    /'
  else
    printf '%-40s %4d passed\n' "$name" "$ok"
  fi
done

echo
echo "pgTAP total: $total_ok passed, $total_fail failed"
exit $status
