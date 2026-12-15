#!/usr/bin/env bash
# ScholarHelm JA - backup and restore drill, on the LOCAL copy with the
# demo school only. Proves the backup can actually be restored:
#   1. counts every row; 2. makes an encrypted backup with backup.sh;
#   3. wipes the local database back to empty tables; 4. restores with
#   restore.sh; 5. counts again and compares; 6. signs in as a demo
#   parent with the old password; 7. runs the full database and API tests.
# Usage (from the scholarhelm folder, local Supabase running):
#   ./scripts/backup-restore-drill.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB=postgresql://postgres:postgres@127.0.0.1:54322/postgres
SB="${SUPABASE_BIN:-npx --yes supabase@3.5.0}"
work=$(mktemp -d)
trap 'rm -rf "$work" backups/drill' EXIT

counts() {
  psql -X -qtA "$DB" -c "
    select string_agg(format('%s.%s=%s', n, t, c), E'\n' order by n, t) from (
      select table_schema n, table_name t,
             (xpath('/row/c/text()', query_to_xml(format('select count(*) c from %I.%I', table_schema, table_name), false, true, '')))[1]::text::int c
        from information_schema.tables
       where table_type = 'BASE TABLE' and table_schema in ('public', 'private', 'auth', 'storage')) x"
}

if [ "$(psql -X -qtA "$DB" -c 'select count(*) from public.schools where is_demo')" = "0" ]; then ./scripts/load-demo.sh > /dev/null; fi
counts > "$work/before.txt"
echo "1. Counted $(wc -l < "$work/before.txt") tables, $(awk -F= '{s+=$2} END {print s}' "$work/before.txt") rows."

openssl rand -hex 32 > "$work/pass"
BACKUP_DB_URL="$DB" BACKUP_PASSPHRASE_FILE="$work/pass" SUPABASE_BIN="$SB" ./scripts/backup.sh > "$work/backup.log" 2>&1
file=$(ls -t backups/scholarhelm-*.tar.gz.enc | head -1)
mkdir -p backups/drill && mv "$file" backups/drill/
file="backups/drill/$(basename "$file")"
if tar -tzf "$file" > /dev/null 2>&1; then echo "Backup is NOT encrypted"; exit 1; fi
if grep -aq 'demo.parent@demohigh.example' "$file"; then echo "Backup shows readable data"; exit 1; fi
echo "2. Encrypted backup made ($(du -h "$file" | cut -f1)); it cannot be read without the passphrase."

$SB db reset > "$work/reset.log" 2>&1
echo "3. Local database wiped: $(psql -X -qtA "$DB" -c 'select count(*) from public.students') students, $(psql -X -qtA "$DB" -c 'select count(*) from auth.users') accounts."

BACKUP_PASSPHRASE_FILE="$work/pass" ./scripts/restore.sh "$file" "$DB" > "$work/restore.log" 2>&1 || { cat "$work/restore.log"; exit 1; }
counts > "$work/after.txt"
if diff "$work/before.txt" "$work/after.txt" > "$work/diff.txt"; then
  echo "4-5. Restored: every one of $(wc -l < "$work/after.txt") tables has the same number of rows as before."
else
  echo "4-5. Restored, but these counts differ:"; cat "$work/diff.txt"; exit 1
fi

eval "$($SB status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY)=')"
code=$(curl -s -o "$work/token.json" -w '%{http_code}' "$API_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $ANON_KEY" -H 'Content-Type: application/json' \
  -d '{"email":"demo.parent@demohigh.example","password":"Demo-only-2027-JA"}')
[ "$code" = "200" ] && echo "6. A demo parent signs in with their old password after the restore." || { echo "6. Sign-in after restore FAILED ($code)"; exit 1; }

echo "7. Full database and API tests on the restored copy:"
./scripts/test-db.sh | tail -2
SUPABASE_BIN="$SB" ./scripts/test-api.sh | tail -1
echo "Drill passed."
