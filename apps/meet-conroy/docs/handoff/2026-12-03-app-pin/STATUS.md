# App PIN: done (8 Dec 2026)

Paused on 3 Dec at the owner's request; resumed and finished on 8 Dec.

## What was built
- Owner request: a PIN when entering the app, plus "Forgot PIN?" that changes the PIN through their email.
- Spec: `pin-spec.md` here; the built version is `docs/CHANGES-2026-12-03.md` §0.11.
- `js/pin.js`: PBKDF2 hash, tries and waits, the email reset code. `js/lock.js`: the PIN pad lock, Forgot PIN, the
  Preview inbox. The Welcome PIN step and Account › Security › App PIN.
- All 30 review findings (`verify-findings.json`) were fixed: 27 as suggested, SEC-4/F6 and SEC-8 another way (see
  §0.11), L13 by the dictionary rebuild.
- The new strings are translated into the 19 other languages (3,363 strings each).

## Checks that passed (8 Dec)
- `node tools/qa.js` (full): "QA: no problems found", 1282 ✓. Tab-to-tab speed: median 47 ms @375, 69 ms @1440
  (the earlier 170 ms reading was machine load).
- `node tools/build_dict.js --all --check`: all 19 OK, 3363/3363.
- `node tools/extract_strings.js --check`: round-trip PASS. The crawl now runs on a fixed clock (Thu 3 Dec 2026,
  10:30 Jamaica), so the list no longer changes with the day it is made.
- `node tools/unlock_test.js`: all checks passed.
- Walks of every PIN screen in Patois and Arabic at 375×812.

## Known limits
- Plurals: one line covers "After 5 minutes" and "After 15 minutes", so Arabic shows "5 دقيقة" where it should say
  "5 دقائق". Needs plural support in `js/i18n.js`.
- Prototype only: no email is sent (the Preview inbox shows it), and the PIN is checked on the device. Server-side
  Argon2id, send rate limits, signing out other devices and the app-switcher cover are for the real app.

## Owner questions still open
- The cut-off message ("…and also when rem…").
- Whop's processing fee and payout schedule.
- How long chats are kept.
- Keep or remove "Made with Meet Conroy".
- The chat lede "Ask in plain words or Patois".
- PIN length (6 digits, or 4?) and whether the PIN can be switched off.
- Owner files: a transparent logo, the Privacy Notice link, and the two videos.
