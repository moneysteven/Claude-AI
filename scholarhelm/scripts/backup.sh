#!/usr/bin/env bash
# ScholarHelm JA - make an encrypted backup of the hosted database, on
# your own computer. Free: uses the Supabase command-line tool (it needs
# Docker Desktop running) and openssl, which Mac and Linux have built in
# (on Windows, use Git Bash).
#
# Usage, from the scholarhelm folder, after `npx supabase link` (see
# docs/stage-7/DEPLOY.md):
#   ./scripts/backup.sh
# It asks for the database password (typed, never shown or saved) and for
# a passphrase that locks the backup file. Keep the passphrase in your
# password manager: without it the backup cannot be opened, by anyone.
#
# What is NOT in it: stored files (absence-note photos, switched off) and
# the dashboard settings (sign-in settings, secrets). See BACKUPS.md.
set -euo pipefail
cd "$(dirname "$0")/.."
SB="${SUPABASE_BIN:-npx --yes supabase@3.5.0}"
DB="${BACKUP_DB_URL:-}"   # only for the local drill; normally empty = the linked project
stamp=$(date -u +%Y-%m-%dT%H%MZ)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
target=( --linked ); [ -n "$DB" ] && target=( --db-url "$DB" )

echo "Backing up the database (structure and data)..."
$SB db dump "${target[@]}" -f "$work/roles.sql" --role-only
$SB db dump "${target[@]}" -f "$work/schema.sql"
$SB db dump "${target[@]}" -f "$work/data.sql" --use-copy --data-only
git rev-parse HEAD > "$work/app-version.txt" 2>/dev/null || true

mkdir -p backups
out="backups/scholarhelm-$stamp.tar.gz.enc"
if [ -n "${BACKUP_PASSPHRASE_FILE:-}" ]; then pass=( -pass "file:$BACKUP_PASSPHRASE_FILE" ); else pass=(); fi
tar -C "$work" -czf - . | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt "${pass[@]}" -out "$out"
chmod 600 "$out"
echo "Encrypted backup saved: $out"
echo "Copy it to a second place you control (for example an encrypted USB drive). Attorney to confirm where backups may be kept."
