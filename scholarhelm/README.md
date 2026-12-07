# ScholarHelm JA (rebuild)

ScholarHelm JA is a school app for Jamaican schools, by Steven Scale Solutions. It covers students, parents and guardians, teachers, school admins and principals, bus drivers, and a Ministry view that shows statistics only.

This folder is the **real app**, rebuilt with a proper backend. The older claude.ai artifact is a clickable demo only: it keeps everything in the visitor's browser, cannot be made secure, and must never hold real data. Its handover and the Stage 1 audit are in `../scholarhelm-handover/`.

**Status:** Stage 3 of 7 done (read rules, server functions, security tests: 325 passed, 0 failed). There are no app screens yet. Demo data only; see `BEFORE-REAL-DATA.md`.

## Stages

| Stage | Contents | Status |
|---|---|---|
| 1 | Audit of the old demo | Done: `../scholarhelm-handover/docs/STAGE-1-AUDIT.md` |
| 2 | Architecture, schema, role and permission matrix, design guide | Done: `docs/stage-2/` and `supabase/migrations/` |
| 3 | Read rules (RLS policies), server functions, security test suite | Done: `docs/stage-3/` and `supabase/tests/` |
| 4 | App shell, sign-in, onboarding, navigation, home screens | Next |
| 5 | Features, one group at a time | |
| 6 | Offline, low data, accessibility, performance, end-to-end tests | |
| 7 | Demo seed, final README, launch checklist, rollout plan | |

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

Last result (saved in `supabase/tests/results/`): 26 schema checks, 273 database tests and 26 API tests, all passed. What they cover, and what they do not, is in `docs/stage-3/SECURITY-REVIEW.md`.

To put the database on your own free Supabase project, follow `docs/stage-3/SET-UP-YOUR-SUPABASE-PROJECT.md`.

## Still to come

The following are added in later stages, as the brief requires:
- how to run the app;
- deploying it for free;
- demo logins (one per role, labelled DEMO, in a separate seed only);
- the security design summary;
- known limits.
