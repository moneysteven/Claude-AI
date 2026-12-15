#!/usr/bin/env bash
# Secret scan of the whole repository and its git history with gitleaks,
# a free tool, pinned to one version and checked against its published
# SHA-256 before it runs. Settings: .gitleaks.toml (allows exactly the two
# public demo values). Exit 0 means no secrets were found.
#
#   ./scripts/secret-scan.sh            scan this repository
#   ./scripts/secret-scan.sh <folder>   scan another git folder (used by the
#                                       self-test, which plants a fake key)
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=8.21.2
SHA256=5bc41815076e6ed6ef8fbecc9d9b75bcae31f39029ceb55da08086315316e3ba  # gitleaks_8.21.2_linux_x64.tar.gz, from the release's checksums file
CACHE="${XDG_CACHE_HOME:-$HOME/.cache}/scholarhelm/gitleaks-$VERSION"
BIN="$CACHE/gitleaks"
if [ ! -x "$BIN" ]; then
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64) ;;
    *) echo "secret-scan: only linux x64 is set up; install gitleaks $VERSION yourself and put it at $BIN" >&2; exit 2 ;;
  esac
  mkdir -p "$CACHE"
  tmp="$(mktemp -d)"
  curl -sSfL -o "$tmp/gl.tar.gz" "https://github.com/gitleaks/gitleaks/releases/download/v$VERSION/gitleaks_${VERSION}_linux_x64.tar.gz"
  echo "$SHA256  $tmp/gl.tar.gz" | sha256sum -c --quiet
  tar -xzf "$tmp/gl.tar.gz" -C "$tmp" gitleaks
  mv "$tmp/gitleaks" "$BIN"
  rm -rf "$tmp"
fi
TARGET="${1:-$(git rev-parse --show-toplevel)}"
REPORT="${SECRET_SCAN_REPORT:-$(pwd)/app/test-results/secret-scan.json}"
mkdir -p "$(dirname "$REPORT")"
"$BIN" version
# "git" mode reads every commit in the history, not just the files on disk.
"$BIN" git --no-banner --redact --config .gitleaks.toml --report-format json --report-path "$REPORT" "$TARGET"
