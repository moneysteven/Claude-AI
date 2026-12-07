# ScholarHelm JA (rebuild)

ScholarHelm JA is a school app for Jamaican schools, by Steven Scale Solutions. It covers students, parents and guardians, teachers, school admins and principals, bus drivers, and a Ministry view that shows statistics only.

This folder is the **real app**, rebuilt with a proper backend. The older claude.ai artifact is a clickable demo only: it keeps everything in the visitor's browser, cannot be made secure, and must never hold real data. Its handover and the Stage 1 audit are in `../scholarhelm-handover/`.

**Status:** Stage 2 of 7 (architecture, database schema, permissions, design guide). There are no app screens yet. Demo data only; see `BEFORE-REAL-DATA.md`.

## Stages

| Stage | Contents | Status |
|---|---|---|
| 1 | Audit of the old demo | Done: `../scholarhelm-handover/docs/STAGE-1-AUDIT.md` |
| 2 | Architecture, schema, role and permission matrix, design guide | Done: `docs/stage-2/` and `supabase/migrations/` |
| 3 | Read rules (RLS policies), server functions, security test suite on a real Supabase project | Next |
| 4 | App shell, sign-in, onboarding, navigation, home screens | |
| 5 | Features, one group at a time | |
| 6 | Offline, low data, accessibility, performance, end-to-end tests | |
| 7 | Demo seed, final README, launch checklist, rollout plan | |

## Architecture in one paragraph

The app is built with these parts:
- **App:** React, Vite, TypeScript and Tailwind, made installable as a PWA, with Lucide icons.
- **Backend:** Supabase, free tier, using Auth, Postgres, Realtime, Storage and Edge Functions.
- **Hosting:** Cloudflare Pages, free plan.

Every table carries `school_id`, and Row Level Security is switched on for all of them. The browser holds no write rights at all: every change goes through a server function that checks the caller's role and ownership, validates the input and records the change in an append-only audit log. Details: `docs/stage-2/ARCHITECTURE.md`.

## Run the database checks yourself

You need PostgreSQL 15 or 16 installed locally.

```bash
cd scholarhelm
scripts/local-db/run-stage2-checks.sh
```

This builds a throwaway database, applies every migration, runs 23 safety checks and deletes the database. The last result is in `supabase/tests/stage2_schema_checks.RESULT.txt`: 23 passed, 0 failed.

## Still to come

The following are added in later stages, as the brief requires:
- how to run the app;
- deploying it for free;
- demo logins (one per role, labelled DEMO, in a separate seed only);
- the security design summary;
- known limits.
