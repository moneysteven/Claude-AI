#!/usr/bin/env bash
# Puts the Sealand Foods CRM on a fresh Ubuntu 24.04 server (for example a
# VPS paid for a year at a time) and keeps it running:
#
#   - Node.js 22 from nodejs.org (checked against its published checksum)
#   - the CRM as a service that starts with the server and restarts itself
#   - Caddy in front, with a free, self-renewing https certificate
#   - a firewall that lets in only SSH and the web
#   - automatic Ubuntu security updates
#   - a full backup every night, the newest 30 kept on the server
#
# First time, from a copy of the code on the server:
#
#   sudo bash deploy/install.sh --domain crm.example.com \
#     --owner-email owner@example.com --owner-name "Owner Name" \
#     --provider Hostinger --billing-url https://hpanel.hostinger.com/billing
#
# The domain must already point at this server. The script prints the
# owner's temporary password once; the CRM asks them to change it.
#
# To update later: get the new code (git pull), then run
#
#   sudo bash deploy/install.sh
#
# Updates take a backup first, keep the data and settings, and go back to
# the previous version by themselves if the new one doesn't start.

set -euo pipefail

APP_NAME="sealand-crm"
BASE="/opt/${APP_NAME}"
APP_DIR="${BASE}/app"
DATA_DIR="/var/lib/${APP_NAME}"
BACKUP_DIR="/var/backups/${APP_NAME}"
ENV_DIR="/etc/${APP_NAME}"
ENV_FILE="${ENV_DIR}/crm.env"
SERVICE_USER="crm"
PORT=4000
NODE_MAJOR=22
NODE_MIN="22.12.0"

DOMAIN=""
OWNER_EMAIL=""
OWNER_NAME=""
PROVIDER=""
BILLING_URL=""
TERM_BILLED="yearly"
FIREWALL=1

say() { printf '\n==> %s\n' "$*"; }
fail() { printf '\nStopped: %s\n' "$*" >&2; exit 1; }

usage() {
  sed -n '2,27p' "$0" | sed 's/^# \{0,1\}//'
  exit "${1:-0}"
}

while [ $# -gt 0 ]; do
  case "$1" in
    --domain) DOMAIN="${2:-}"; shift 2 ;;
    --owner-email) OWNER_EMAIL="${2:-}"; shift 2 ;;
    --owner-name) OWNER_NAME="${2:-}"; shift 2 ;;
    --provider) PROVIDER="${2:-}"; shift 2 ;;
    --billing-url) BILLING_URL="${2:-}"; shift 2 ;;
    --billed) TERM_BILLED="${2:-}"; shift 2 ;;
    --no-firewall) FIREWALL=0; shift ;;
    -h|--help) usage 0 ;;
    *) printf 'Unknown option: %s\n\n' "$1" >&2; usage 1 ;;
  esac
done

# ---------- checks ----------

[ "$(id -u)" -eq 0 ] || fail "run it with sudo (as root)."
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ ! -f "${SRC}/server.js" ] || [ ! -f "${SRC}/package-lock.json" ]; then
  fail "run it from the CRM's code folder (the one with server.js)."
fi
command -v apt-get >/dev/null || fail "this script is for Ubuntu (it needs apt-get)."
if [ -r /etc/os-release ]; then
  . /etc/os-release
  [ "${ID:-}" = "ubuntu" ] && [ "${VERSION_ID:-}" = "24.04" ] || printf 'Note: made for Ubuntu 24.04; this is %s. Carrying on.\n' "${PRETTY_NAME:-unknown}"
fi
case "$TERM_BILLED" in yearly|monthly) ;; *) fail "--billed must be yearly or monthly." ;; esac

FIRST_TIME=1
[ -f "$ENV_FILE" ] && FIRST_TIME=0

if [ "$FIRST_TIME" -eq 1 ]; then
  [ -n "$DOMAIN" ] || fail "give the web address with --domain, e.g. --domain crm.example.com"
  [ -n "$OWNER_EMAIL" ] || fail "give the first owner's email with --owner-email"
fi
if [ -n "$DOMAIN" ]; then
  DOMAIN="${DOMAIN#https://}"; DOMAIN="${DOMAIN#http://}"; DOMAIN="${DOMAIN%%/*}"
  [[ "$DOMAIN" =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$ ]] || fail "\"$DOMAIN\" isn't a web address like crm.example.com"
fi
if [ -n "$OWNER_EMAIL" ]; then
  [[ "$OWNER_EMAIL" =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ ]] || fail "\"$OWNER_EMAIL\" isn't an email address."
fi
for v in "$OWNER_NAME" "$PROVIDER" "$BILLING_URL"; do
  case "$v" in *$'\n'*|*'"'*|*'$'*|*'`'*|*\\*) fail "names and links can't contain quotes, \$, \` or backslashes." ;; esac
done
if [ -n "$BILLING_URL" ]; then
  [[ "$BILLING_URL" =~ ^https?:// ]] || fail "--billing-url should start with https://"
fi

# ---------- system packages ----------

say "Installing system packages (Caddy, firewall, security updates)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q ca-certificates curl xz-utils openssl caddy ufw unattended-upgrades >/dev/null

cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF

# ---------- Node.js ----------

version_ok() { [ "$(printf '%s\n%s\n' "$NODE_MIN" "$1" | sort -V | head -n1)" = "$NODE_MIN" ]; }
CURRENT_NODE="$(/usr/local/bin/node -v 2>/dev/null | sed 's/^v//' || true)"
if [ -n "$CURRENT_NODE" ] && version_ok "$CURRENT_NODE" && [ "${CURRENT_NODE%%.*}" = "$NODE_MAJOR" ]; then
  say "Node.js ${CURRENT_NODE} is already installed"
else
  say "Installing Node.js ${NODE_MAJOR}"
  case "$(uname -m)" in
    x86_64) ARCH="x64" ;;
    aarch64|arm64) ARCH="arm64" ;;
    *) fail "unsupported processor: $(uname -m)" ;;
  esac
  DIST="https://nodejs.org/dist/latest-v${NODE_MAJOR}.x"
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  curl -fsSL "${DIST}/SHASUMS256.txt" -o "${TMP}/SHASUMS256.txt"
  TARBALL="$(grep -oE "node-v[0-9.]+-linux-${ARCH}\.tar\.xz" "${TMP}/SHASUMS256.txt" | head -n1)"
  [ -n "$TARBALL" ] || fail "couldn't find Node.js ${NODE_MAJOR} for ${ARCH} on nodejs.org"
  curl -fsSL "${DIST}/${TARBALL}" -o "${TMP}/${TARBALL}"
  (cd "$TMP" && grep " ${TARBALL}\$" SHASUMS256.txt | sha256sum -c --quiet -) || fail "the Node.js download didn't match its checksum"
  NODE_DIR="/usr/local/lib/nodejs/${TARBALL%.tar.xz}"
  mkdir -p /usr/local/lib/nodejs
  rm -rf "$NODE_DIR"
  tar -xJf "${TMP}/${TARBALL}" -C /usr/local/lib/nodejs
  for b in node npm npx; do ln -sfn "${NODE_DIR}/bin/${b}" "/usr/local/bin/${b}"; done
  rm -rf "$TMP"
  trap - EXIT
  say "Node.js $(/usr/local/bin/node -v) installed"
fi
export PATH="/usr/local/bin:${PATH}"

# ---------- user and folders ----------

id "$SERVICE_USER" >/dev/null 2>&1 || useradd --system --home-dir "$BASE" --shell /usr/sbin/nologin "$SERVICE_USER"
install -d -m 755 -o root -g root "$BASE"
install -d -m 700 -o "$SERVICE_USER" -g "$SERVICE_USER" "$DATA_DIR" "$BACKUP_DIR" "${BASE}/npm-cache"
install -d -m 750 -o root -g "$SERVICE_USER" "$ENV_DIR"

# ---------- settings file ----------

# Sets KEY=value in the settings file (adding it if missing), keeping the
# file's owner and permissions. Values are copied as they are, not parsed.
set_env() {
  KEY="$1" VAL="$2" awk 'BEGIN { k = ENVIRON["KEY"]; v = ENVIRON["VAL"]; done = 0 }
    index($0, k "=") == 1 { print k "=" v; done = 1; next }
    { print }
    END { if (!done) print k "=" v }' "$ENV_FILE" > "${ENV_FILE}.tmp"
  cat "${ENV_FILE}.tmp" > "$ENV_FILE"
  rm -f "${ENV_FILE}.tmp"
}

TEMP_PASSWORD=""
HAS_USERS=0
[ -f "${DATA_DIR}/users.json" ] && HAS_USERS=1
if [ "$FIRST_TIME" -eq 1 ]; then
  say "Writing the settings file ${ENV_FILE}"
  if [ "$HAS_USERS" -eq 0 ]; then
    TEMP_PASSWORD="$(openssl rand -base64 24 | tr -dc 'A-Za-z0-9' | head -c 20)"
  fi
  umask 027
  cat > "$ENV_FILE" <<CONF
# Sealand Foods CRM settings. After a change: sudo systemctl restart ${APP_NAME}
NODE_ENV=production
HOST=127.0.0.1
PORT=${PORT}
DATA_DIR=${DATA_DIR}
BACKUP_DIR=${BACKUP_DIR}
SESSION_SECRET=$(openssl rand -hex 32)
SITE_URL=https://${DOMAIN}
COMPANY_NAME="Sealand Foods International Co. Ltd."
CURRENCY=JMD
STORE_TIMEZONE=America/Jamaica

# Shown to the owners on Services & billing.
HOSTING_PROVIDER="${PROVIDER:-the hosting company}"
HOSTING_TERM=${TERM_BILLED}
HOSTING_BILLING_URL="${BILLING_URL}"

# The first owner. The password is removed from this file once the
# account exists; the CRM asks them to choose their own.
ADMIN_NAME="${OWNER_NAME:-Owner}"
ADMIN_EMAIL=${OWNER_EMAIL}
ADMIN_PASSWORD=${TEMP_PASSWORD}

# The AI assistant: an API key from the company's Claude Console account.
ANTHROPIC_API_KEY=

# Reminder emails (optional), e.g. a Gmail account with an app password.
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
REMINDER_FROM_EMAIL=
CONF
  umask 022
else
  say "Keeping the existing settings file ${ENV_FILE}"
  if [ -n "$DOMAIN" ]; then set_env SITE_URL "https://${DOMAIN}"; fi
  if [ -n "$PROVIDER" ]; then set_env HOSTING_PROVIDER "\"${PROVIDER}\""; fi
  if [ -n "$BILLING_URL" ]; then set_env HOSTING_BILLING_URL "\"${BILLING_URL}\""; fi
fi
chown root:"$SERVICE_USER" "$ENV_FILE"
chmod 640 "$ENV_FILE"
DOMAIN="$(sed -n 's|^SITE_URL=https://||p' "$ENV_FILE" | head -n1)"
[ -n "$DOMAIN" ] || fail "SITE_URL is missing from ${ENV_FILE}"

# ---------- the code ----------

say "Installing the CRM code"
NEW="${BASE}/app.new"
rm -rf "$NEW"
install -d -m 755 -o "$SERVICE_USER" -g "$SERVICE_USER" "$NEW"
tar -C "$SRC" --exclude=./node_modules --exclude=./data --exclude=./backups --exclude=./.env --exclude=./.git -cf - . \
  | tar -C "$NEW" --no-same-owner -xf -
chown -R "$SERVICE_USER":"$SERVICE_USER" "$NEW"
runuser -u "$SERVICE_USER" -- env HOME="$BASE" npm_config_cache="${BASE}/npm-cache" PATH="$PATH" \
  bash -c "cd '$NEW' && npm ci --omit=dev --no-audit --no-fund --no-update-notifier --loglevel=error"
# The service can read its code but not change it.
chown -R root:root "$NEW"
chmod -R go-w "$NEW"

UPDATING=0
if [ -d "$APP_DIR" ] && systemctl is-active --quiet "$APP_NAME"; then
  UPDATING=1
  say "Taking a backup before the update"
  systemctl start "${APP_NAME}-backup.service" || fail "the backup didn't work, so nothing was changed. See: journalctl -u ${APP_NAME}-backup"
fi
rm -rf "${BASE}/app.old"
[ -d "$APP_DIR" ] && mv "$APP_DIR" "${BASE}/app.old"
mv "$NEW" "$APP_DIR"

# ---------- services ----------

say "Setting up the CRM service and the nightly backup"
cat > "/etc/systemd/system/${APP_NAME}.service" <<UNIT
[Unit]
Description=Sealand Foods CRM
After=network-online.target
Wants=network-online.target

[Service]
User=${SERVICE_USER}
Group=${SERVICE_USER}
WorkingDirectory=${APP_DIR}
EnvironmentFile=${ENV_FILE}
ExecStart=/usr/local/bin/node server.js
Restart=always
RestartSec=5
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=${DATA_DIR}
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictSUIDSGID=true
LockPersonality=true

[Install]
WantedBy=multi-user.target
UNIT

cat > "/etc/systemd/system/${APP_NAME}-backup.service" <<UNIT
[Unit]
Description=Sealand Foods CRM nightly backup

[Service]
Type=oneshot
User=${SERVICE_USER}
Group=${SERVICE_USER}
WorkingDirectory=${APP_DIR}
EnvironmentFile=${ENV_FILE}
ExecStart=/usr/local/bin/node scripts/backup-now.js --keep 30
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=${BACKUP_DIR}
UNIT

cat > "/etc/systemd/system/${APP_NAME}-backup.timer" <<UNIT
[Unit]
Description=Sealand Foods CRM nightly backup

[Timer]
OnCalendar=*-*-* 02:30:00 America/Jamaica
Persistent=true

[Install]
WantedBy=timers.target
UNIT

systemctl daemon-reload
systemctl enable --quiet "${APP_NAME}" "${APP_NAME}-backup.timer"
systemctl restart "${APP_NAME}"
systemctl start "${APP_NAME}-backup.timer"

healthy() {
  for _ in $(seq 1 30); do
    [ "$(curl -fsS "http://127.0.0.1:${PORT}/healthz" 2>/dev/null || true)" = "ok" ] && return 0
    sleep 1
  done
  return 1
}

if ! healthy; then
  journalctl -u "${APP_NAME}" -n 30 --no-pager || true
  if [ "$UPDATING" -eq 1 ] && [ -d "${BASE}/app.old" ]; then
    say "The new version didn't start. Going back to the previous one."
    rm -rf "${BASE}/app.failed"
    mv "$APP_DIR" "${BASE}/app.failed"
    mv "${BASE}/app.old" "$APP_DIR"
    systemctl restart "${APP_NAME}"
    healthy && fail "the update was undone and the previous version is running again. The new code is in ${BASE}/app.failed."
  fi
  fail "the CRM didn't start. The messages above say why; the settings are in ${ENV_FILE}."
fi

rm -rf "${BASE}/app.failed"

# The owner account exists now, so the temporary password can go.
if [ -f "${DATA_DIR}/users.json" ] && grep -q '^ADMIN_PASSWORD=.' "$ENV_FILE"; then
  set_env ADMIN_PASSWORD ""
fi

# ---------- web server and firewall ----------

say "Setting up https for ${DOMAIN}"
if [ -f /etc/caddy/Caddyfile ] && ! grep -q "Sealand Foods CRM" /etc/caddy/Caddyfile; then
  cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.before-${APP_NAME}"
fi
cat > /etc/caddy/Caddyfile <<CADDY
# Sealand Foods CRM: https for ${DOMAIN}, passed to the CRM on this server.
${DOMAIN} {
	encode gzip
	reverse_proxy 127.0.0.1:${PORT}
}
CADDY
caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1 || fail "the web server settings didn't check out (caddy validate)."
systemctl enable --quiet caddy
systemctl reload caddy 2>/dev/null || systemctl restart caddy

if [ "$FIREWALL" -eq 1 ]; then
  say "Turning on the firewall (SSH, http and https only)"
  SSH_PORTS="$( (sshd -T 2>/dev/null || true) | awk '/^port /{print $2}' | sort -u)"
  [ -n "$SSH_PORTS" ] || SSH_PORTS=22
  for p in $SSH_PORTS; do ufw allow "${p}/tcp" >/dev/null; done
  ufw allow 80/tcp >/dev/null
  ufw allow 443/tcp >/dev/null
  ufw --force enable >/dev/null
fi

# ---------- done ----------

HTTPS_OK=0
for _ in $(seq 1 20); do
  if [ "$(curl -fsS --max-time 5 "https://${DOMAIN}/healthz" 2>/dev/null || true)" = "ok" ]; then HTTPS_OK=1; break; fi
  sleep 3
done

printf '\n'
printf '============================================================\n'
if [ "$UPDATING" -eq 1 ]; then
  printf ' The CRM is updated and running.\n'
else
  printf ' The CRM is running.\n'
fi
printf '   Address:  https://%s\n' "$DOMAIN"
if [ "$FIRST_TIME" -eq 1 ] && [ "$HAS_USERS" -eq 1 ]; then
  printf '   The data folder already had its team, so sign in as before.\n'
elif [ -n "$TEMP_PASSWORD" ]; then
  printf '   First owner:  %s\n' "$OWNER_EMAIL"
  printf '   Temporary password (shown only now):  %s\n' "$TEMP_PASSWORD"
  printf '   Sign in, choose a new password and set up the code app.\n'
fi
printf '   Settings file:  %s\n' "$ENV_FILE"
printf '   Nightly backups:  %s (newest 30 kept)\n' "$BACKUP_DIR"
if [ "$HTTPS_OK" -ne 1 ]; then
  printf '\n The https address doesn'"'"'t answer yet. Check that %s points at\n' "$DOMAIN"
  printf ' this server'"'"'s IP address; the certificate arrives a minute after it does.\n'
fi
printf '============================================================\n'
