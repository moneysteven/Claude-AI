# Launch checklist

Work through this top to bottom. For each box, write who ticked it and when.

Items marked **(you)** need your accounts or your decision. Items marked **(attorney)** need the attorney. Everything else is already built and tested here.

## A. Demo online (fake data only)

- [ ] (you) Free Supabase project created and set up: `DEPLOY.md` step 1.
- [ ] (you) Website on Cloudflare Pages: `DEPLOY.md` step 2.
- [ ] (you) Website address added in Supabase: `DEPLOY.md` step 3.
- [ ] (you) `node scripts/check-deployment.mjs <address>` ends with **0 failed**.
- [ ] (you) Each demo role signed in once on a real phone: `DEPLOY.md` step 5.
- [ ] (you) Dependabot alerts switched on (`docs/stage-6/OWNER-ANSWERS.md`, section 5).
- [ ] (you) The GitHub checks are green on the branch that is online. To see them, open the repository and click **Actions**.
- [ ] Built and tested: the "Demo data - not real" banner shows on every screen while live mode is off.

## B. Before any real data: the gate

This is the same list as `BEFORE-REAL-DATA.md`. The database refuses to switch live mode on until all seven are recorded and no demo school or demo account is left.

- [ ] (attorney) Privacy notice, consent forms, terms and data processing agreement reviewed.
- [ ] (attorney) Data Protection Act requirements confirmed, including:
  - registration;
  - the data protection officer;
  - breach notification;
  - where the data may be stored.
- [ ] (you) Security review by someone independent; every Critical and High issue fixed. [Owner to fill in: reviewer and budget]
- [ ] Cross-role access tests pass: 539 database tests, 34 API tests and 43 browser tests here. Run them again on the final version.
- [ ] (you) Backups and restore tested **on the hosted project** (`BACKUPS.md`). The local drill already passes.
- [ ] (you) Demo logins removed from production. Run `supabase/seed/remove-demo.sql` in the SQL Editor.
- [ ] (you) The pilot school has signed the agreement, and parents have given consent in the app.

Also needed before real data. These are not database checks, but they are open:

- [ ] (attorney) Each "Attorney to confirm" item in `docs/stage-6/OWNER-ANSWERS.md` ("Still open").
- [ ] (you) Data-request reply deadline. [Owner to fill in, after the attorney]
- [ ] (you) The data protection officer's name and contact, entered for the school. Until then the Privacy screen shows "[Owner to fill in]".
- [ ] (you) An email sending service for invitations and password resets. The free built-in sender only reaches your own team. [Owner to fill in: provider and budget]
- [ ] (you) Data location confirmed by the attorney, and the Supabase region chosen to match.
- [ ] (you) Who helps staff who lose their authenticator phone. [Owner to fill in]
- [ ] (you) Each pilot school's grading scale and incident list entered in School settings.
- [ ] (you) The backup routine agreed: how often, how many copies, where kept (`BACKUPS.md`).
- [ ] (attorney) The Privacy Policy text (`app/src/legal/privacy-policy.json`), replacing the draft banner and the "[Owner to fill in]" placeholders. The store listings use `/legal/privacy-policy.html` on the hosted address (`docs/STORE-LISTING.md`).
- [ ] (attorney) The words in Delete my account about what the school keeps ("[Awaiting attorney]", `docs/CHANGES-2026-12-28-checkpoint7.md`).

## C. Switching live mode on (you only, by hand)

Only you do this. No developer and no AI assistant may do it.

1. Confirm every box in B is ticked, with evidence.
2. In Supabase **SQL Editor**, record each check in `go_live_checks`. The steps are in `BEFORE-REAL-DATA.md`.
3. Switch live mode on. The database refuses if anything is missing.
4. Run `node scripts/check-deployment.mjs <address>` again.

## D. First week with real data

- [ ] A backup on day 1, then on the agreed schedule.
- [ ] Each day, look at the audit log for anything unexpected. The admin's **Alerts** screen shows the main events.
- [ ] Collect problems from staff and parents in one place. [Owner to fill in: support contact (phone, WhatsApp or email) and hours]
- [ ] (attorney) The breach plan is written and the contacts are known before anything goes wrong. [Owner to fill in]

## E. Before more schools join

- [ ] (you) **A paid Supabase plan.** It adds the per-account sign-in lockout (already built, currently off) and daily backups. [Owner to fill in: budget]
- [ ] (you) A map tile provider and budget, or self-hosted map pictures. [Owner to fill in]
- [ ] Rate limits reviewed against what the pilot actually used. 120 changes a minute per person is a GUESS.
- [ ] The rollout plan's "ready for more schools" measures are met (`ROLLOUT-PLAN.md`).
