#!/usr/bin/env bash
# ScholarHelm JA - CAPTCHA (robot check) tests against the LOCAL stack.
#
# CAPTCHA (Cloudflare Turnstile) is off in supabase/config.jsonc by default,
# because Supabase Auth must reach challenges.cloudflare.com to check an
# answer. This script switches it on (with Cloudflare's published TEST
# secret, already in the config), restarts the local stack, runs the
# checks, then switches it off again and restarts. Never a real key.
#
#   captcha › sign-in without token refused when on
#   captcha › reset without token refused when on
#   captcha › test answer works (only when Cloudflare can be reached)
# (Security v3 gave the first two new names; their step 3 names,
# "lockout › sign-in needs captcha" and "lockout › reset needs captcha",
# stay in brackets so docs/PHASES.md still finds them.) The widget
# itself is tested in the app with `npm run e2e:captcha`.
set -euo pipefail
cd "$(dirname "$0")/.."
SB="${SUPABASE_BIN:-npx supabase}"
cfg=supabase/config.jsonc
backup=$(mktemp)
cp "$cfg" "$backup"
restore() {
  cp "$backup" "$cfg"; rm -f "$backup"
  echo "CAPTCHA switched off again; restarting the local stack."
  $SB stop >/dev/null && $SB start >/dev/null
}
trap restore EXIT

# Only the "enabled" line inside the captcha block.
node -e '
  const fs = require("fs"); const f = process.argv[1]; let s = fs.readFileSync(f, "utf8");
  const i = s.indexOf("\"captcha\": {"); if (i < 0) { console.error("no captcha block"); process.exit(2); }
  const j = s.indexOf("\"enabled\": false", i); if (j < 0 || j - i > 400) { console.error("captcha enabled line not found"); process.exit(2); }
  fs.writeFileSync(f, s.slice(0, j) + "\"enabled\": true" + s.slice(j + "\"enabled\": false".length));' "$cfg"
$SB stop >/dev/null && $SB start >/dev/null
eval "$($SB status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY)=')"
case "$API_URL" in http://127.0.0.1*|http://localhost*) ;; *) echo "Refusing: local stack only."; exit 2 ;; esac

API_URL="$API_URL" ANON_KEY="$ANON_KEY" node --input-type=module -e '
  const API = process.env.API_URL, ANON = process.env.ANON_KEY;
  let passed = 0, failed = 0;
  const check = (ok, name, detail) => { ok ? passed++ : failed++; console.log(`${ok ? "ok" : "not ok"} - ${name}${ok ? "" : `\n    # ${detail}`}`); };
  const post = async (path, body) => { const r = await fetch(API + path, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, text: await r.text() }; };
  const email = "captcha-test@example.test", password = "Fake-captcha-pass-2027";
  let r = await post("/auth/v1/token?grant_type=password", { email, password });
  check(r.status >= 400 && /captcha/i.test(r.text), "captcha › sign-in without token refused when on (lockout › sign-in needs captcha)", `${r.status} ${r.text}`);
  r = await post("/auth/v1/otp", { email, create_user: false });
  check(r.status >= 400 && /captcha/i.test(r.text), "captcha › sign-in link request without token refused when on", `${r.status} ${r.text}`);
  r = await post("/auth/v1/recover", { email });
  check(r.status >= 400 && /captcha/i.test(r.text), "captcha › reset without token refused when on (lockout › reset needs captcha)", `${r.status} ${r.text}`);
  // Cloudflare test secret: any answer passes, but Supabase Auth must reach Cloudflare to ask.
  r = await post("/auth/v1/token?grant_type=password", { email, password, gotrue_meta_security: { captcha_token: "XXXX.DUMMY.TOKEN.XXXX" } });
  if (/captcha/i.test(r.text) && /verif|request|reach|fail/i.test(r.text) && r.status >= 500) {
    console.log(`# Cloudflare could not be reached from this computer: the test answer was not checked (${r.status})`);
  } else {
    check(!/captcha/i.test(r.text), "captcha › test answer works (then the wrong password is refused as usual)", `${r.status} ${r.text}`);
  }
  console.log(`\nCAPTCHA tests: ${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);'
