# ScholarHelm JA (rebuild)

ScholarHelm JA is a school app for Jamaican schools, by Steven Scale Solutions. It covers students, parents and guardians, teachers, school admins and principals, bus drivers, and a Ministry view that shows statistics only.

This folder is the **real app**, rebuilt with a proper backend. The older claude.ai artifact is a clickable demo only: it keeps everything in the visitor's browser, cannot be made secure, and must never hold real data. Its handover and the Stage 1 audit are in `../scholarhelm-handover/`.

**Status:** all 7 stages done, demo data only. Ready for you to put the demo online for free (`docs/stage-7/DEPLOY.md`). Real data only after `BEFORE-REAL-DATA.md`. Stage 7 added free automatic checks on GitHub, a deployment checker, encrypted backups with a tested restore, the launch checklist and the rollout plan. Stage 6: the app opens offline, the first download is 86 KB, and accessibility checks pass on every role. Your decisions of 7 December are built: marks wait for release, a live bus map for parents, letter grades and incident types set in School settings, encrypted saved copies, and absence photos built but switched off. Stage 5 delivered the features. Every tab works for every role: attendance, marks, homework, timetable, notices, messages, the school bus, welfare, fees (recorded at the office; online payment off), the admin's Alerts, emergency broadcast and People. Demo data only; see `BEFORE-REAL-DATA.md`.

## Stages

| Stage | Contents | Status |
|---|---|---|
| 1 | Audit of the old demo | Done: `../scholarhelm-handover/docs/STAGE-1-AUDIT.md` |
| 2 | Architecture, schema, role and permission matrix, design guide | Done: `docs/stage-2/` and `supabase/migrations/` |
| 3 | Read rules (RLS policies), server functions, security test suite | Done: `docs/stage-3/` and `supabase/tests/` |
| 4 | App shell, sign-in, onboarding, navigation, home screens | Done: `docs/stage-4/` and `app/` |
| 5 | Features, one group at a time | Done: `docs/stage-5/` |
| 6 | Offline, low data, accessibility, performance, end-to-end tests; then the owner's decisions (marks release, live bus map, letter grades, school settings, encrypted saved copies) | Done: `docs/stage-6/`, including `OWNER-DECISIONS.md` and `OWNER-ANSWERS.md` (round 2: required authenticator codes, remembered driver phones, our own rate limits, photo switch, WhatsApp links, lock-screen alerts built and off) |
| 7 | Free deployment guide, automatic checks, deployment checker, backups and restore drill, launch checklist, rollout plan | Done: `docs/stage-7/` |

## Architecture in one paragraph

The app is built with these parts:
- **App:** React, Vite, TypeScript and Tailwind, made installable as a PWA, with Lucide icons.
- **Backend:** Supabase, free tier, using Auth, Postgres, Realtime, Storage and Edge Functions.
- **Hosting:** Cloudflare Pages, free plan.

Every table carries `school_id`, and Row Level Security is switched on for all of them. The browser holds no write rights at all: every change goes through a server function that checks the caller's role and ownership, validates the input and records the change in an append-only audit log. Details: `docs/stage-2/ARCHITECTURE.md`.

## Run the security tests yourself

You need Docker and Node.js. The tests run on a local copy of Supabase, and refuse to run against any other database.

```bash
cd scholarhelm
```

```bash
npx supabase start
```

```bash
./scripts/test-db.sh
```

```bash
./scripts/test-api.sh
```

Last result (saved in `supabase/tests/results/`): 26 schema checks, 539 database tests and 34 API tests, all passed. The same tests, plus 43 browser and accessibility tests, run on GitHub on every push (`.github/workflows/scholarhelm.yml`). What they cover, and what they do not, is in `docs/stage-3/SECURITY-REVIEW.md`.

To put the database on your own free Supabase project, follow `docs/stage-3/SET-UP-YOUR-SUPABASE-PROJECT.md`.

## Run the app on your computer (demo data only)

With the local Supabase running (see above):

```bash
./scripts/load-demo.sh
```

```bash
cd app && npm install
```

Make a file `app/.env.local` with two lines: `VITE_SUPABASE_URL=http://127.0.0.1:54321` and `VITE_SUPABASE_PUBLISHABLE_KEY=` followed by the "anon key" that `npx supabase status` prints. This is the public key; never put the service_role key here.

```bash
npm run dev
```

Open http://localhost:5173. Checks: `npm run typecheck`, `npm test` (unit tests), `npm run e2e` (each role signs in, in a real browser).

### Demo logins (fake people at the fake "Demo High School")

All use the password `Demo-only-2027-JA`. The sign-in page has DEMO buttons that fill these in while live mode is off.

| Role | Sign in with |
|---|---|
| Parent | demo.parent@demohigh.example |
| Second parent (QR linking, 28 Dec 2026) | demo.coparent@demohigh.example: linked to Kemar with the parent code, with a waiting unlink request |
| Student | Student tab: school code `DHS`, student number `DHS-0001` |
| Teacher | demo.teacher@demohigh.example, then the code |
| School admin | demo.admin@demohigh.example, then the code from an authenticator app set up with the DEMO key `JBSWY3DPEHPK3PXP` (the same DEMO key for teachers, drivers and the Ministry) |
| Bus driver | demo.driver@demohigh.example, then the code (once per phone) |
| Ministry | demo.ministry@ministry-demo.example, same DEMO authenticator key |

Remove all demo data with `./scripts/load-demo.sh --remove`.

## Next steps for you

1. Put the demo online: `docs/stage-7/DEPLOY.md`.
2. Work through `docs/stage-7/LAUNCH-CHECKLIST.md` and `docs/stage-7/ROLLOUT-PLAN.md`.
3. The open decisions and attorney items are at the end of `docs/stage-6/OWNER-ANSWERS.md`.
4. The iPhone and Android apps (Checkpoint 8): `docs/APP-STORES.md`, step by step on your Mac.

## Other scripts

- `./scripts/backup-restore-drill.sh`: the backup and restore drill, on the local copy.
- `./scripts/compare-builds.sh`: the Preact vs React picture check.
- `node scripts/check-deployment.mjs <address>`: checks a deployed copy from the outside.
