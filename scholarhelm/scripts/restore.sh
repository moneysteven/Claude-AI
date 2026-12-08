#!/usr/bin/env bash
# ScholarHelm JA - put a backup made by backup.sh into a NEW, EMPTY
# Supabase project (or the local copy for the drill). It refuses to touch
# a database that already holds any school, so it cannot overwrite live
# data by mistake.
#
# Usage, from the scholarhelm folder:
#   1. Create a new free project and set it up with `npx supabase db push`
#      (docs/stage-7/DEPLOY.md, steps 1 and 2). That creates the empty tables.
#   2. ./scripts/restore.sh backups/scholarhelm-<date>.tar.gz.enc "<connection string>"
#      Copy the connection string from Supabase > Connect > "Session pooler";
#      it contains the database password, so type it in your own terminal
#      only, never in a chat.
set -euo pipefail
cd "$(dirname "$0")/.."
file="${1:?Give the backup file}"
DB="${2:?Give the connection string of the NEW project}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
if [ -n "${BACKUP_PASSPHRASE_FILE:-}" ]; then pass=( -pass "file:$BACKUP_PASSPHRASE_FILE" ); else pass=(); fi
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 "${pass[@]}" -in "$file" | tar -C "$work" -xzf -

schools=$(psql -X -qtA "$DB" -c "select count(*) from public.schools")
if [ "$schools" != "0" ]; then
  echo "Refusing: this database already has $schools school(s). Restore only into a new, empty project."; exit 2
fi
# The new project's setup files put a few starting rows in some tables
# (settings, limits). Empty those of the backup's tables that have rows, then load
# the backup, all in one go: if anything fails, nothing is changed.
# Leave out tables that are empty in the backup (some are Supabase's own
# internal tables, which cannot be written to and need nothing restored).
awk '/^COPY / { held = $0; next }
     held != "" && /^\\\.$/ { held = ""; next }
     held != "" { print held; held = "" }
     { print }' "$work/data.sql" > "$work/data-nonempty.sql"
mv "$work/data-nonempty.sql" "$work/data.sql"
tables=$(grep -oE '^COPY "[a-z_]+"\."[a-z_0-9]+"' "$work/data.sql" | sed 's/^COPY //' | sort -u | sed "s/.*/'&'/" | paste -sd, -)
{
  echo "set session_replication_role = replica;"
  echo "do \$\$ declare t text; n int; begin"
  echo "  foreach t in array array[$tables] loop"
  echo "    execute format('select count(*) from %s', t) into n;"
  echo "    if n > 0 then execute format('delete from %s', t); end if;"
  echo "  end loop;"
  echo "end \$\$;"
  cat "$work/data.sql"
} > "$work/restore.sql"
psql -X -q "$DB" --single-transaction -v ON_ERROR_STOP=1 -f "$work/restore.sql"
echo "Restored. Now run the checks in BACKUPS.md, step 'After a restore'."
