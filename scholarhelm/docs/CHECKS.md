# How to read the check results

Written Tuesday 15 December 2026 for step 1 of `docs/PHASES.md`.

The check results are in **`docs/checks/latest.md`**. It is written again every round, so it always shows the last run.

## What the page shows

1. **audit-all, in each of the six projects.** The check script opens every screen of the app as every demo role (student, parent, teacher, school admin, driver, Ministry, and the primary school parent, teacher and admin). It does this six times: small phone (375 px), phone (390 px) and computer (1440 px), each in Day and in Night. Each row is one check. "pass" means every screen passed that check in that project. "FAIL" means at least one screen did not; the screens are listed further down.
2. **The other step 1 tests.** Using the app with only the keyboard (sign in and take the register; a parent reading marks), the size of the message Report button, the coverage figures and the secret scan.
3. **Coverage.** How much of the app's code and the server's code the tests run. The server figure for SQL-language functions says "functions called", not "coverage", because nothing can count their statements.
4. **Small check scripts.** Syntax, colours outside the design tokens, and words written straight into screens. The last two only report until step 2.
5. **Every screen.** One row per screen and role, one column per project. "pass" or "FAIL", and how long the screen took to open (on a slowed-down phone: CPU 4 times slower and a "Fast 3G" connection). The limit is 1.5 seconds.
6. **Faults found this round**, screen by screen.
7. **Not checked, and why.** Anything the checks could not look at is listed here, never hidden.
8. **Fixes made in step 1**, with the screen each was on.

## What each check means

| Check | Passes when |
|---|---|
| every screen | Every screen opened, showed its content, used the right Day or Night colours, and every route in the app was opened by at least one role |
| no console errors | The browser logged no error on the screen |
| no sideways scroll | The page is no wider than the screen |
| tap targets 44px | Every button, link and box is at least 44 by 44 pixels (a link inside a sentence may be smaller) |
| input text 16px | Text typed into a box is at least 16 pixels, so phones do not zoom in |
| contrast AA | Text is at least 4.5 times darker or lighter than its background (checked by axe) |
| keyboard focus visible | Pressing Tab moves to every control in turn, and each one shows a clear outline |
| every button and link has a name | A screen reader can read out what every button and link does |
| demo label on every screen | "Demo data - not real" is on screen |
| open time under 1.5s | The screen shows its content within 1.5 seconds on the slowed-down phone |

## How to run the checks

From `app/`, with the local Supabase stack running and the demo loaded:

```
npm run audit:screens      # the six projects (about 7 minutes each)
npm run checks:journeys    # keyboard journeys and the Report button
npm run checks:node        # coverage and secret scan
npm run checks:report      # writes docs/checks/latest.md
```

The check script adds one demo conversation, one demo school alert and starts the demo driver's route for today, so the detail screens have something to open. Load the demo again afterwards (`./scripts/load-demo.sh --remove && ./scripts/load-demo.sh`) before running the other browser tests.

The audit results are copied to `app/check-results/audit/` when the run ends, so a later browser test run does not wipe them before the report is written.

Screenshots of every screen are made with `AUDIT_SHOTS=1 npm run audit:screens`. They are kept with the run results (`app/check-results/audit/shots/`), not in the repository.

To run against a second local stack (for example while someone else uses the first one), set `SCHOLARHELM_TEST_DB_URL` and `SCHOLARHELM_DB_URL` to its database address and `E2E_PORT` to a free port for the app. Both addresses must be on this computer; the coverage and test scripts refuse any other.

A third stack works the same way. Copy the repository to its own folder (a git worktree), and in that copy only change `supabase/config.jsonc`: a different `project_id` (for example `scholarhelm-s4`) and different ports (for example 55420 to 55429 instead of 54320 to 54329, and a different inspector port). Do not commit that change (`git update-index --skip-worktree supabase/config.jsonc` keeps it out of commits). Start it with `npx supabase start` from that folder, point `app/.env.local` at its API port, and stop it from the same folder with `npx supabase stop`, which leaves the other stacks running. The Edge Function and API tests read the addresses from `supabase status`, so they follow the folder they are run from.

## Security v3 checks (15 December 2026)

Run with the local stack and the demo loaded:

```
./scripts/test-db.sh                                  # pgTAP, includes 22_security_v3
SUPABASE_BIN=... ./scripts/test-api.sh                # API, includes scripts/api-security-v3-test.mjs (mfa ›, reset ›, lockout ›)
cd app && E2E_PORT=4183 npx playwright test e2e/security-v3.spec.ts --project=phone
cd app && npm run e2e:captcha                         # captcha › widget shown on sign-in and forgot password
SUPABASE_BIN=... ./scripts/test-captcha.sh            # captcha › sign-in without token refused when on (restarts the stack twice)
```

`npm run e2e:captcha` builds the app with Cloudflare's published TEST site key (`1x00000000000000000000AA`) on its own port (`CAPTCHA_PORT`, default 4184). Where `challenges.cloudflare.com` cannot be reached, add `TURNSTILE_STAND_IN=1`: a small stand-in is served at the real script address, so the app, its security policy and Trusted Types are tested, but Cloudflare's own script is not. The reset tests read the local mail catcher (Mailpit, `MAILPIT_URL`). Screenshots: `SECURITY_SHOTS=1 npx playwright test e2e/security-v3-shots.spec.ts --project=phone` into `docs/design/security-v3/`.

## Step 4c checks (16 December 2026)

Run with the local stack and the demo loaded:
```
./scripts/test-db.sh                                  # pgTAP, includes 25_step4c (slips, import, report, codes, phone, pin_remove, unlock_remove)
SUPABASE_BIN=... ./scripts/test-api.sh                # API, includes scripts/api-step4c-test.mjs (slips ›, import ›, report ›, codes ›)
cd app && E2E_PORT=4200 npx playwright test e2e/step4c.spec.ts --project=phone
cd app && STEP4C_SHOTS=1 npx playwright test e2e/step4c-shots.spec.ts --project=phone   # pictures into docs/design/step4c/
```
The new Edge Function `send-setup-code` must be served by the local edge runtime (`npx supabase start` serves it; a runtime started before it existed needs a restart). Email stays off locally because no Resend key is set; the tests check exactly that.
