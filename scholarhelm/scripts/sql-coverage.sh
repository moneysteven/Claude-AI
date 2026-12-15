#!/usr/bin/env bash
# ScholarHelm JA - statement coverage of the server's PL/pgSQL functions,
# measured with the plpgsql_check profiler while the pgTAP tests run.
# LOCAL stack only (it creates the plpgsql_check extension for the run and
# drops it again, and it sets the demo school aside like test-db.sh does).
#
# "Core server code" here means every PL/pgSQL function in the schemas
# public, private, rls and api_guard. SQL-language functions have no
# statements the profiler can count, so for those the report says only
# whether a test calls them by name ("functions called"), never "coverage".
#
# Writes app/check-results/sql-coverage.json and prints a summary.
# Exit 0 when the measurement ran and every pgTAP file passed; whether the
# number reaches 90% is decided by app/checks/coverage.test.mjs.
set -uo pipefail
cd "$(dirname "$0")/.."

PORT_URL="${SCHOLARHELM_TEST_DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
case "$PORT_URL" in
  *127.0.0.1*|*localhost*) ;;
  *) echo "Refusing to run: coverage only runs against a local database."; exit 2 ;;
esac
# The profiler library can only be loaded by the local superuser; each
# session then switches to "postgres", so the tests run exactly as usual.
ADMIN_URL="${PORT_URL/postgres:postgres@/supabase_admin:postgres@}"
OUT_DIR=app/check-results
TMP="$(mktemp -d)"
mkdir -p "$OUT_DIR"
SCHEMAS="'public','private','rls','api_guard'"

psql -X -q -v ON_ERROR_STOP=1 "$ADMIN_URL" -c "create extension if not exists plpgsql_check with schema extensions" > /dev/null || exit 1

demo_loaded=$(psql -X -q -t -A "$PORT_URL" -c "select exists (select 1 from public.schools where is_demo)")
cleanup() {
  psql -X -q "$ADMIN_URL" -c "drop extension if exists plpgsql_check" > /dev/null 2>&1
  if [ "$demo_loaded" = "t" ]; then
    psql -X -q "$PORT_URL" -v ON_ERROR_STOP=1 -f supabase/seed/demo.sql > /dev/null 2>&1 && echo "Demo school loaded again."
  fi
  rm -rf "$TMP"
}
trap cleanup EXIT
if [ "$demo_loaded" = "t" ]; then
  psql -X -q "$PORT_URL" -v ON_ERROR_STOP=1 -f supabase/seed/remove-demo.sql > /dev/null 2>&1
fi

cat > "$TMP/prelude.sql" <<'SQL'
load 'plpgsql_check';
set plpgsql_check.profiler = on;
set session authorization postgres;
SQL
cat > "$TMP/dump.sql" <<SQL
reset role;
\\pset format unaligned
\\pset tuples_only on
\\o $TMP/stmts.csv
select p.oid::regprocedure, s.stmtid, s.exec_stmts
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  join pg_language l on l.oid = p.prolang
  cross join lateral extensions.plpgsql_profiler_function_statements_tb(p.oid) s
 where n.nspname in ($SCHEMAS) and l.lanname = 'plpgsql'
   and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e');
\\o
SQL

: > "$TMP/all.csv"
failed=0
for f in supabase/tests/database/*.test.sql; do
  name=$(basename "$f" .test.sql)
  rm -f "$TMP/stmts.csv"
  psql -X -q -t -A "$ADMIN_URL" -v ON_ERROR_STOP=1 -f "$TMP/prelude.sql" -f "$f" -f "$TMP/dump.sql" > "$TMP/$name.tap" 2>&1
  st=$?
  bad=$(grep -cE '^not ok [0-9]+' "$TMP/$name.tap")
  ok=$(grep -cE '^ok [0-9]+' "$TMP/$name.tap")
  if [ $st -ne 0 ] || [ "$bad" -ne 0 ] || [ ! -s "$TMP/stmts.csv" ]; then
    failed=1
    echo "$name: FAILED under the profiler (exit $st, $bad failed, $ok passed)"
    grep -E '^not ok|ERROR' "$TMP/$name.tap" | head -5 | sed 's/^/    /'
  else
    echo "$name: $ok passed"
  fi
  cat "$TMP/stmts.csv" >> "$TMP/all.csv" 2>/dev/null
done

# SQL-language functions: called by name in any test file?
psql -X -q -t -A -F '|' "$PORT_URL" -c "
  select p.oid::regprocedure, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang
   where n.nspname in ($SCHEMAS) and l.lanname = 'sql'
     and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')" > "$TMP/sqlfns.txt"

node - "$TMP/all.csv" "$TMP/sqlfns.txt" "$OUT_DIR/sql-coverage.json" "$failed" <<'NODE'
const fs = require('fs');
const [csv, sqlfns, out, failed] = process.argv.slice(2);
const stmts = new Map(); // "fn|stmtid" -> executed?
for (const line of fs.readFileSync(csv, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const parts = line.split('|');
  const count = Number(parts.pop());
  const id = parts.pop();
  const fn = parts.join('|');
  const key = `${fn}|${id}`;
  stmts.set(key, (stmts.get(key) || false) || count > 0);
}
const perFn = new Map();
for (const [key, hit] of stmts) {
  const fn = key.slice(0, key.lastIndexOf('|'));
  const f = perFn.get(fn) || { total: 0, covered: 0 };
  f.total++;
  if (hit) f.covered++;
  perFn.set(fn, f);
}
let total = 0, covered = 0;
for (const f of perFn.values()) { total += f.total; covered += f.covered; }
const tests = fs.readdirSync('supabase/tests/database').filter((n) => n.endsWith('.sql'))
  .map((n) => fs.readFileSync(`supabase/tests/database/${n}`, 'utf8')).join('\n');
const sqlFunctions = fs.readFileSync(sqlfns, 'utf8').split('\n').filter(Boolean).map((l) => {
  const [sig, name] = l.split('|');
  return { function: sig, calledByATest: new RegExp(`\\b${name}\\s*\\(`).test(tests) };
});
const functions = [...perFn].map(([fn, f]) => ({ function: fn, statements: f.total, covered: f.covered, percent: f.total ? Math.round((f.covered / f.total) * 1000) / 10 : 100 }))
  .sort((a, b) => a.percent - b.percent || b.statements - a.statements);
const result = {
  measuredAt: new Date().toISOString(),
  tool: 'plpgsql_check profiler (statement coverage)',
  allTestsPassed: failed === '0',
  plpgsql: { functions: functions.length, statements: total, covered, percent: total ? Math.round((covered / total) * 1000) / 10 : 0 },
  sqlLanguage: { functions: sqlFunctions.length, calledByATest: sqlFunctions.filter((f) => f.calledByATest).length, notCalled: sqlFunctions.filter((f) => !f.calledByATest).map((f) => f.function) },
  uncalledPlpgsql: functions.filter((f) => f.covered === 0).map((f) => f.function),
  functionsBelow90: functions.filter((f) => f.percent < 90),
};
fs.writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`PL/pgSQL statement coverage: ${result.plpgsql.percent}% (${covered} of ${total} statements, ${functions.length} functions)`);
console.log(`PL/pgSQL functions never run by a test: ${result.uncalledPlpgsql.length}`);
console.log(`SQL-language functions called by name in a test: ${result.sqlLanguage.calledByATest} of ${result.sqlLanguage.functions} (functions called, not coverage)`);
NODE
exit $failed
