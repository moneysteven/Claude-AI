#!/bin/sh
# Runs the test suites on Node 24 (the deploy target; PHASE-1-BRIEF.md §9: every test passes on Node 22 and 24).
# Node 24 is downloaded from nodejs.org once (newest 24.x, checked against its published SHA-256) into NODE24_DIR,
# outside the repository, and reused after that.
#   sh tools/test-node24.sh                  unit, api and rls suites
#   sh tools/test-node24.sh e2e              the end-to-end suite
#   NODE24_DIR=/some/dir sh tools/test-node24.sh unit api rls e2e
set -eu

here=$(cd "$(dirname "$0")/.." && pwd)
dir=${NODE24_DIR:-${TMPDIR:-/tmp}/conroy-crm-node24}
case "$dir" in "$here"|"$here"/*) echo "NODE24_DIR must be outside the repository" >&2; exit 2 ;; esac

case "$(uname -m)" in
  x86_64|amd64) arch=x64 ;;
  aarch64|arm64) arch=arm64 ;;
  *) echo "unsupported machine: $(uname -m)" >&2; exit 2 ;;
esac
case "$(uname -s)" in
  Linux) os=linux ;;
  Darwin) os=darwin ;;
  *) echo "unsupported system: $(uname -s)" >&2; exit 2 ;;
esac

node24=$(ls -d "$dir"/node-v24.*-"$os"-"$arch" 2>/dev/null | sort -V | tail -n 1 || true)
if [ -z "$node24" ] || [ ! -x "$node24/bin/node" ]; then
  mkdir -p "$dir"
  version=$(curl -fsSL https://nodejs.org/dist/index.json | node -e '
    let s = ""; process.stdin.on("data", (d) => { s += d; }).on("end", () => {
      const v = JSON.parse(s).map((r) => r.version).filter((x) => /^v24\.\d+\.\d+$/.test(x));
      if (!v.length) process.exit(1);
      process.stdout.write(v[0]);
    });')
  name="node-$version-$os-$arch"
  echo "Downloading $name"
  curl -fsSL -o "$dir/$name.tar.gz" "https://nodejs.org/dist/$version/$name.tar.gz"
  curl -fsSL -o "$dir/SHASUMS256.txt" "https://nodejs.org/dist/$version/SHASUMS256.txt"
  want=$(grep " $name.tar.gz\$" "$dir/SHASUMS256.txt" | cut -d' ' -f1)
  if command -v sha256sum >/dev/null 2>&1; then got=$(sha256sum "$dir/$name.tar.gz" | cut -d' ' -f1)
  else got=$(shasum -a 256 "$dir/$name.tar.gz" | cut -d' ' -f1); fi
  if [ -z "$want" ] || [ "$want" != "$got" ]; then echo "checksum mismatch for $name" >&2; rm -f "$dir/$name.tar.gz"; exit 1; fi
  tar -xzf "$dir/$name.tar.gz" -C "$dir"
  rm -f "$dir/$name.tar.gz" "$dir/SHASUMS256.txt"
  node24="$dir/$name"
fi

echo "Using $("$node24/bin/node" --version) from $node24"
cd "$here"
if [ "$#" -eq 0 ]; then set -- unit api rls; fi
PATH="$node24/bin:$PATH" exec "$node24/bin/node" tools/run-tests.mjs "$@"
