# Conroy CRM: phase 1 build brief

Design, 12 December 2026. This is the exact brief for phase 1 only: **sign-up, branding, and keeping each business's
data separate** (spec part A §1, and the build order "make sure each part works before starting the next"). It
assumes the design review changes in [ARCHITECTURE.md](ARCHITECTURE.md) §16.

Read first, in this order: [SPEC.md](SPEC.md) (part A is followed exactly), this brief, [ARCHITECTURE.md](ARCHITECTURE.md)
§1–§4, §6.1, §8, §10–§11, [API.md](API.md) §0–§2 and §8, [UI.md](UI.md) §0–§3, §14 (Business and branding), §17–§20,
[THREAT-MODEL.md](THREAT-MODEL.md), [schema.sql](schema.sql) PARTs 0–6, 11, 11b, 11d, 12–14, and
[rls-proof.js](rls-proof.js). If two documents disagree, the order of authority is: SPEC.md part A, then this brief,
then schema.sql, then the other documents. Report any disagreement instead of guessing.

Ground rules:
- Build in `apps/conroy-crm/` only. Do not edit `apps/meet-conroy` or `apps/meet-conroy-server`. Do not commit or push
  unless the owner asks.
- Node.js 22 LTS for development and CI (CI also runs Node 24, the deploy target), `node:http`, built-in `crypto` and
  `zlib`. PostgreSQL 16 or later: the host's major version, which the tests use too. Front end: vanilla ES modules,
  no build step.
- One runtime dependency in phase 1: `pg@8.23.1` (exact pin, `npm ci --ignore-scripts`). Playwright is preinstalled
  and used only by the tests (`require('playwright')`, `chromium.launch()`).
- Product name from `APP_NAME` (default "Conroy CRM"), shown only in small text on the sign-up page and in email
  footers. Never the word "free". Nothing secret in the browser.

---

## 1. What phase 1 delivers

1. **Sign-up** (UI.md §2): business name, owner's name, email, password, country, currency, time zone → a 6-digit
   code emailed to confirm the email (step 1b) → "Add your logo" (PNG, JPG or SVG up to 2 MB, fitted automatically, or
   initials in a colour the owner picks) → accent colour picked from the logo, changeable → "You're all set" (with the
   branded sign-in link). "Try with sample data" is hidden until phase 2.
2. **Branding everywhere it exists in phase 1**, as soon as it is saved: menu header, branded sign-in page
   (`/s/<link>`), tab title, favicon and home-screen icons, web manifest, and emails (password reset, codes once the
   logo exists, security notices). Exports arrive in phase 2 and reuse the same brand code.
3. **Settings › Business and branding**: change name, logo (upload, initials, remove), colour, sign-in link (make a new
   one), country, currency, time zone. Changes show straight away for everyone signed in to that business (live
   events, no reload).
4. **Keeping data separate**: every request's business comes from the session that the database itself looks up;
   row-level security on every table; composite foreign keys; per-business file prefixes; per-business live events;
   identical 404s for "missing" and "not yours".
5. **Sign-in and account**: neutral and branded sign-in pages, "Your accounts on this device", **Open another
   account**, forgot password, sign-out, sign-out after the idle time (30 minutes in phase 1; the owner's choice
   arrives with Security settings in phase 3) and after 12 hours, My account (name, phone, password, email change,
   signed-in devices).
6. **Security foundation** (§7) that later phases build on, including the security log written from the first
   sign-up, anchored outside the database every minute, and checked by a tripwire that reports a switched-off log
   protection (critic #4).
7. **Help page** with the phase-1 guide sections and a search that needs no AI.
8. **Staging** deployed (ARCHITECTURE.md §15, PREVIEW.md).

Not in phase 1 (do not build yet): customers, leads, deals, follow-ups, dashboard cards, sample data, downloads (the
grant mechanism exists in the database and is tested there), team and staff, access-level screens, two-step sign-in
routes (the database functions exist and stay unused), the security log screen, QuickBooks, the assistant, payments.

---

## 2. How a request works (the part that must be right first)

Every signed-in request runs in **one database transaction** that starts with
`SELECT * FROM crm.begin_request($cookie, 'active'|'passive')` (ARCHITECTURE.md §2, step 7). The database hashes the
cookie, finds the session, checks the business and person are active, the 12-hour and idle limits, computes the
permissions and scope, and seals that context into the transaction. The server never sends a business id, a person
id or a permission to the database, and cannot change the sealed context (`set_config` does nothing; a copied or
edited context reads as "no context", so no rows).

Requests without a session use entry points that take a **statement signed by the server**
(`server/db/assert.js`): `HMAC-SHA256(CRM_DB_ASSERT_KEY, purpose|payload|backend pid|unix minute)`, sent as bind
parameters, accepted for ±2 minutes on that one connection only.

| Entry point (schema PART 11b) | Used by (phase 1) | Statement purpose and payload |
|---|---|---|
| `crm.begin_request(token, mode)` | every signed-in request, `/api/events` re-checks | none (the cookie is the proof) |
| `crm.begin_signup(tenant, minute, mac)` | `POST /api/signup` | `signup` · `<new business id>` |
| `crm.create_session(...)` | sign-up, sign-in, verify-email, password change | `session` · `<hex token hash>|<person id>|<restriction or ->|<two_step_ok>|<settings_fresh>|<hex device hash or ->`. For a person with two-step on, the database also requires the caller's own sealed session for that person to have passed the code (or to predate two-step being switched on), so a password alone never makes a session (critic #3) |
| `crm.signin_lookup(email_norm, minute, mac)` | sign-in, forgot password, sign-up with an existing email | `signin` · `<normalised email>` (seals a pre-sign-in context: log `authn.*` rows and queue that business's emails only) |
| `crm.note_signin_failure(user, minute, mac)` | wrong password | `signin_failure` · `<person id>` |
| `crm.request_password_reset(...)` / `crm.redeem_password_reset(token, password_enc)` | forgot / reset | `reset` · `<email>|<hex token hash>` / the raw link token |
| `crm.set_credentials(user, fields, minute, mac)` | confirm email, change password | `credentials` · `<person id>|<hex sha256 of fields>` |
| `crm.grant_step_up(purpose, route, filter_hash, minute, mac)` | `POST /api/auth/step-up` | `step_up` · `<session ref>|<purpose>|<route or ->|<hex filter hash or ->` |
| `crm.end_access(user, keep)` | "Sign out all other devices" | none (sealed context). Also deletes every half-finished sign-in, every unused reset and email-change link, and every remembered device except the one the kept session uses (critic #5) |
| `crm.request_email_change(...)` / `crm.redeem_email_token(token)` | My account email change | `email_change` · `<new email>|<hex token hash>` / the raw link token |
| `crm.public_brand(link)` | branded sign-in page | none (the unguessable link) |
| `crm.begin_job(tenant, job, minute, mac)` | jobs (as `crm_jobs`) | `job` · `<business id>|<job name>` |

The pool must keep one backend per client for the whole checkout (direct connection or a **session-mode** pooler,
never transaction mode), because statements are bound to the backend pid. At boot the server refuses to start unless:
its login is not superuser or `BYPASSRLS` and owns no table; it cannot create temporary tables; `crm_auth` and
`crm_log_owner` have no login and no members with SET or INHERIT; and `crm_log.check_assertion` accepts a test
statement (the database holds the same assert key, loaded by the deploy with `crm_log.set_assert_key`).

---

## 3. Files to create

```
apps/conroy-crm/
  package.json            "type": "module"; engines node >= 22.12; dependencies {"pg": "8.23.1"}; scripts: start,
                          migrate, test (unit+api+rls), test:e2e, test:all; no install scripts
  package-lock.json       committed
  .env.example            names only (ARCHITECTURE.md §11)
  README.md               run locally, run the tests, where the design lives
  server/
    index.js              boot: config, role and key checks, migrations check, http, events, jobs
    config.js             reads env once, validates (lengths, formats, origins), freezes, deletes secrets from process.env;
                          refuses the dev mail outbox and disk anchor store when NODE_ENV=production
    crypto/keyring.js     AES-256-GCM seal/open, key ids, HKDF-SHA256 subkeys per purpose (pwhash, mail), AAD
    crypto/hmac.js        HMAC helpers, timingSafeEqual wrappers
    http/server.js        node:http with limits (headers 16 KB, headersTimeout 15 s, requestTimeout 30 s, keepAlive 5 s),
                          request id, error boundary, structured log line
    http/routes.js        THE route table: method, path, auth (public | session | restricted:<kind> | passive),
                          perm, stepUp (none | settings | download), body type and cap, input and output schema,
                          rate bucket, audit event. Every route listed in §5; nothing else answers.
    http/router.js        exact match on method + path params; identical JSON 404 for anything unknown
    http/headers.js       security headers on every response; per-response CSP nonce; HTML shell with the nonce
    http/csrf.js          origin gate (Sec-Fetch-Site / Origin) and the X-CRM-CSRF token check
    http/ratelimit.js     Postgres counters (crm.rate_counters) keyed by HMAC; fail closed
    http/body.js          streaming reader with per-route caps; JSON parse refusing __proto__/constructor/prototype
    http/schema.js        uses shared/validate.js; unknown fields refused
    http/errors.js        HttpError, the error body {error, message, fields?, requestId}
    http/cookies.js       __Host- cookie writer and parser
    http/static.js        /v/<build>/* immutable files, the HTML shell for in-app paths, /healthz
    auth/passwords.js     NFC, length, blocklist, breach check, scrypt, seal/open, verify, upgrade
    auth/common-passwords.txt   the blocklist (top 100,000 from a public list; source and licence in a header line)
    auth/sessions.js      token and device cookie creation, create_session, sign-out, rotation
    auth/codes.js         6-digit emailed codes: make, HMAC, store, check, attempts, send limits
    auth/stepup.js        send-code and step-up routes, grant_step_up, grant use for downloads (phase 2 routes)
    auth/context.js       freezes what begin_request returned into ctx
    db/pool.js            two pools: crm_app (web) and crm_jobs (jobs), TLS verify-full, application_name; LISTEN
                          client. Timeouts are the roles' own (schema.sql PART 0); the pools do not override them
    db/tx.js              withRequest(cookie, mode, fn), withSigned(purpose, payload, fn) for public entry points,
                          withJob(tenantId, job, fn)
    db/assert.js          assertion(client, purpose, payload) → [minute, mac]
    db/migrate.js         migration runner (schema_migrations; one transaction per file)
    db/migrations/0001_phase1.sql   cut from docs/schema.sql by tools/cut-migrations.mjs (§4) and committed. What
                          must match is the catalogue it produces, not the text (`migrations.phase1_matches_schema`)
    services/signup.js    sign-up, verify-email, resend, duplicate-email path
    services/brand.js     brand read/update, logo upload/remove, sign-in link rotate, manifest, public brand
    services/png.js       PNG reader (signature, chunks, CRC, IHDR rules), inflate with output cap, box-filter resize,
                          encoder (IHDR, IDAT, IEND only)
    services/slug.js      slug from the name; sign-in link = slug + "-" + 10 random chars (Crockford base32)
    services/settings.js  business settings (country, currency, time zone)
    services/me.js        own profile, password change, email change, sessions
    services/help.js      parses help/guide.md into sections; plain search
    audit/log.js          audit(client, ctx, event, target, detail): one INSERT into crm_log.security_log
    audit/anchor.js       heads_for_anchor → anchor store → record_anchor
    events/listen.js      LISTEN crm_events on a dedicated connection; routes payloads by business id
    events/sse.js         per-business fan-out; 25 s heartbeats; begin_request(cookie,'passive') every 60 s and on
                          signed_out; closes ended streams
    jobs/scheduler.js     advisory-lock leader; runs each job per business in its own transaction (withJob)
    jobs/mail-sender.js   every 30 s: queued emails → mailer port; retries with backoff; suppression list
    jobs/anchors.js       every minute: heads that moved go to the write-once anchor store; then
                          crm_log.integrity_check() (any row → platform alert to the platform owner)
    jobs/cleanup.js       hourly: expired sessions, codes, grants, reset and email tokens, rate counters,
                          logo files no longer current (after 24 h). The 13-month log purge is not here: it runs
                          monthly in the Cron Job service as crm_maint (MAINT_DATABASE_URL), never as crm_jobs
    mail/render.js        header-safe subjects (no CR/LF, RFC 2047), HTML escaping, text part, footer with APP_NAME
    mail/templates.js     email_code, password_reset, signup_attempt, security_notice (new device, password changed,
                          email change requested), each with the business's logo, name and accent colour
    ports/mailer/{index,outbox,postmark}.js     outbox = dev and tests (JSON files in MAIL_OUTBOX_DIR)
    ports/store/{index,disk,s3}.js              keys t/<tenant>/...; refuses any key outside ctx's prefix
    ports/anchors/{index,disk,s3-object-lock}.js
    ports/breach/{hibp,fake}.js                  k-anonymity range query, 2 s timeout, fails open with a platform log
    ports/clock.js, ports/ids.js
  public/
    index.html            shell only: <meta>, nonce'd module script, no data
    css/tokens.css, css/base.css, css/components.css    neutral palette + --accent/--on-accent/--accent-tint
    js/main.js            boot: GET /api/session, route, brand
    js/router.js          pushState router; screens export render(root, params) and dispose()
    js/api.js             fetch wrapper: CSRF header, X-CRM-Passive, 401/403/409/413/423/429 handling, code panel retry
    js/dom.js             element builders with textContent only; Trusted Types: no HTML sinks used
    js/brand.js           applies accent variables, header logo, title, favicon links, manifest link
                          (crossorigin="use-credentials", so the browser sends the cookie for
                          /api/brand/manifest.webmanifest)
    js/events.js          EventSource('/api/events'); brand → refetch /api/brand; signed_out → sign-in page
    js/idle.js            idle warning at limit − 60 s; "Stay signed in" sends one active call
    js/codepanel.js       "We sent a 6-digit code to a•••@…"; one-time-code input; send again
    js/logo-fit.js        file checks (magic bytes, ≤ 2 MB), SVG/JPG/PNG → canvas → fitted PNG (≤ 1024 px, transparent edges)
    js/accent-pick.js     uses shared/accent.js on the fitted canvas
    js/accounts-on-device.js   localStorage list of {link, name, logoUrl}; clear button
    js/views/signup.js, signin.js, reset.js, email-change.js, home.js, settings-business.js, account.js,
             help.js, signed-out.js, paused.js, not-found.js
  shared/
    accent.js             dominant-hue pick, contrast fix to 4.5:1, on-accent colour, tint
    money.js, dates.js    minor units; Intl formatting; business-time "today" across DST
    countries.js          ISO country → currency and default time zone; names from Intl.DisplayNames
    validate.js           the JSON-schema subset (types, lengths, enums, patterns, required, no extra keys)
    password-rules.js     the rules shown live in the browser and enforced on the server
    plain-words.js        UI strings (wording tests scan this, the views, mail templates and the guide)
  help/guide.md           Getting started, Signing in, Your sign-in link, Changing your name, logo and colour, Your
                          account and password, Opening another account
  test/
    helpers/cluster.js    starts a throwaway PostgreSQL of the host's major version (16 or later) as the postgres
                          OS user (postgres refuses root) on a private port, loads migrations as the admin role,
                          loads the assert key as crm_migrator, removes it after
    helpers/app.js        starts the server in-process with fakes (outbox mailer, disk store, disk anchors, fake HIBP)
    helpers/sign.js       the same assertion() as the server, for database tests
    helpers/outbox.js     reads emails from the outbox directory (codes, links)
    helpers/browser.js    Playwright contexts: phone 390×844 (isMobile, hasTouch, scale 3) and desktop 1440×900
    fakes/hibp.js, fakes/mail-provider.js
    fixtures/             logo.png (800×300), logo.jpg (about 1.9 MB photo-style), logo.svg (contains a <script>
                          and an external entity), too-big.png (2.1 MB), wrong-magic.png, polyglot.png (PNG + HTML
                          after IEND), bomb.png (small file, huge IDAT inflate), bad-crc.png, huge-dimensions.png
    unit/*.test.js, api/*.test.js, rls/*.test.js, e2e/*.test.js   (node:test; e2e drives Playwright)
  tools/
    pg-test-cluster.js    the cluster helper for local runs
    cut-migrations.mjs    cuts docs/schema.sql into db/migrations/000N_*.sql by the PART phases and markers (§4); the
                          same rules as rls-proof.js section 30
    migrate.mjs           deploy migrations (grants itself SET on crm_auth/crm_log_owner for the run, revokes after)
    verify-log.mjs        verifies every business's chain against the latest outside anchor
```

---

## 4. Database: the phase-1 subset of schema.sql

`0001_phase1.sql` is cut from [schema.sql](schema.sql) by rule, never edited by hand (`tools/cut-migrations.mjs`, the
same rules as [rls-proof.js](rls-proof.js) section 30):

- It takes the statements of the PARTs in the table below, copied unchanged and in file order.
- Inside those PARTs, a comment line that starts with `[from phase N]` moves the statements after it, up to the next
  blank line, to migration N, because they name tables or functions that arrive later: the duplicate check and sale
  numbers (PART 11), the owner-change and soft-delete guards on phase-2 tables (PART 11d), the later phases'
  permission, privacy, accounting and scope policies (PART 12: phases 2, 5 and 6) and their grants (PART 13: phases 2,
  3, 5 and 6).
- A comment line that starts with `[each phase]` marks the catalogue-driven statements that every migration repeats;
  each covers the tables that exist by then and skips what is already there: the standard business policy loop (12a),
  PART 13's PUBLIC revokes and the app group's table grants (13a), the backup grants (13e) and the PART 14 checks.
- `SET ROLE`, `RESET ROLE` and `SET search_path` go into every migration, so each statement runs as the same role as in
  schema.sql.
- Statements that used to mix phases are split in schema.sql itself: the PART 12g permission policies are one block
  per phase, and PART 13 grants phase-1 tables and functions apart from later ones. So 0001 never names a later table,
  and no later migration repeats a phase-1 statement other than the `[each phase]` ones.

0001 is therefore not the whole of PARTs 12 and 13 as they stand: it is their unmarked statements. What it must equal
is the resulting catalogue (the migration test below).

| Part | What phase 1 takes |
|---|---|
| PART 0 | All roles: `crm_owner`, `crm_auth`, `crm_log_owner` (no login), `crm_rw`, `crm_scoped`, `crm_ai_reader`, `crm_app`, `crm_jobs`, `crm_migrator`, `crm_maint`, `crm_backup`; TEMP, CREATE and CONNECT revoked from PUBLIC on the database (CONNECT granted back to the CRM's logins only); CREATE revoked on `public`. |
| PART 1 | Schemas `crm` and `crm_log`; default privileges; `crm_log.keys`, `put_key`, `hmac`, `rotate_context_key`, `set_assert_key`, `binding`, `ctx`, `seal`, `check_assertion`, the `ctx_*` accessors; `crm.scope_ok`, `crm.require_perm`, `crm.require_fresh`, `crm.touch_updated_at`; the context key generation. |
| PART 2 | `schema_migrations`, `rate_counters`, `platform_log`, `email_suppressions`, `permission_defaults` (with its 128-row seed). |
| PART 3 | `tenants` (with the time-zone check, brand-version bump and `brand` notify triggers), `tenant_registry`, `tenant_settings`, `permission_rules`, `tenant_plans`, `seat_snapshots`, `tenant_counters`, `sample_batches`, `files`. |
| PART 4 | `users`, `teams`, `memberships`, `targets`, `person_permission_overrides` (with the `access` notify trigger). |
| PART 5 | `sessions`, `pending_signins`, `trusted_devices`, `password_reset_tokens`, `email_tokens`, `recovery_codes`, `email_codes`, `step_up_grants`. |
| PART 6 | `crm_log.security_log`, `security_log_head`, `security_log_anchors` and their functions (`canonical`, `chain`, `deny`, `verify`, `heads_for_anchor`, `record_anchor`, `latest_anchor`, `purge_expired`, `integrity_check`; `canonical` hashes the full address with its prefix, `ip::text`); `record_access`, `access_hourly`, `user_access_baseline`, `security_alerts`, `notifications`. |
| PART 11 | `email_outbox` (`customer_exists_in_business` and `next_sale_number` are marked for phase 2). |
| PART 11b | Every entry point and helper (the two-step ones are created but no phase-1 route calls them). |
| PART 11d | Guard triggers on `tenants`, `tenant_settings`, `permission_rules`, `person_permission_overrides`, `memberships` (and `memberships_end_access`), `users`, `files`; the `sessions_signed_out` notify trigger. The guards on PART 7 tables (`a_guard_owner`, `a_guard_delete`) are marked for phase 2. |
| PART 12 | The unmarked policies, covering every table above. `files.scope` is made in its **phase-1 form**: unattached files only (logos and icons for the business; other files only for the person who added them and for jobs), so a file pointing at a record is refused. `0002_phase2.sql` drops it and creates the whole rule (attached files follow their customer, lead, deal, sale or activity) once those tables exist. It is the one phase-1 object whose final form arrives later. |
| PART 13 | The unmarked grants, covering every table and function above. |
| PART 14 | All checks (a)–(l), an `[each phase]` block; they read the catalogue, so they check whatever exists ((k): PUBLIC has no CONNECT; (l): `crm_log.integrity_check()` returns nothing). |

That is 37 tables (33 in `crm`, 4 in `crm_log`). Tables that phase 1 never writes (two-step, alerts, notifications,
targets, overrides, plans' seat snapshots) are created now because the phase-1 functions, policies and triggers refer
to them; they stay empty. PARTs 7–10, 11c, the guards on PART 7 tables (`a_guard_owner`, `a_guard_delete`),
`customer_exists_in_business` and `next_sale_number` arrive with phases 2–6. Phase 2's migration also fills each
existing business's default pipeline, stages, reasons, lead sources and customer types (sign-up starts doing that in
phase 2). The later migrations are cut by the same rules: a later PART goes to the phase its header names (PART 7:
phase 2; PART 9: phase 5; PART 10: phase 6), and markers move the rest. PARTs 8 and 11c name several phases in their
headers, so they get their `[from phase N]` markers when phase 2 is briefed, before 0002 is cut.

Phase-1 sign-up writes: `tenants` (country, currency, time zone, slug, sign-in link, accent `#334155` until a logo or
colour is chosen, `logo_kind` none), `users` (sealed password hash), `memberships` (owner, Full access),
`tenant_settings` (defaults), `tenant_plans` (Enterprise, 2,500 US cents per seat), the session, and the log rows.

The migration test (`migrations.phase1_matches_schema`) checks what 0001 produces, as rls-proof.js section 30 does:

1. It re-cuts schema.sql and fails if the committed `0001_phase1.sql` differs from the cut.
2. It loads 0001 alone on an empty database, in one transaction (as the runner does), and checks there are the 37
   tables and that no function body names a later table (PostgreSQL does not check a PL/pgSQL body when it is
   created).
3. It loads `schema.sql` into a second database and compares the catalogue of every object 0001 made: columns,
   constraints, indexes, policies, triggers, function bodies and owners, table, column and function grants, RLS flags,
   schemas, default privileges, who may connect, and the permission-defaults seed. Every phase-1 object must be the
   same, except `files.scope`, which must be the phase-1 form above.
4. On 0001 alone it signs up a business through the real entry points and checks that a file pointing at a record is
   refused.
5. It loads the later statements on top and requires the whole catalogue to equal schema.sql's, `files.scope`'s whole
   rule included.

From phase 2 on, the same test runs after each new migration against the objects that exist by then; the phase-2 run
requires `files.scope` to be the whole rule. After phase 6 nothing may differ.

---

## 5. Endpoints

Conventions as in API.md §0: same origin, JSON, `__Host-crm_s` cookie, `X-CRM-CSRF` on every state-changing `/api`
call, `X-CRM-Passive: 1` for background calls, `Cache-Control: no-store`, `X-CRM-Brand-Version` on every response,
unknown fields refused, the error body with a request id, identical 404s.

### 5.1 Pages and public files

| Method | Path | Notes |
|---|---|---|
| GET | `/`, `/home`, `/settings/business`, `/account`, `/help` | HTML shell (nonce CSP). No data in the HTML. |
| GET | `/sign-up`, `/sign-in`, `/reset`, `/email-change` | Shell. Tokens only in the URL fragment (`#t=…`). |
| GET | `/s/:link` | Branded sign-in shell; unknown or old link → the same 404 page. Rate-limited. |
| GET | `/s/:link/logo-:hash-:size.png`, `/s/:link/icon-:hash-:size.png` | That business's current logo/icons only; old hashes 404; `Cache-Control: private, max-age=86400` (not `public`/`immutable`, so a shared cache never keeps a business's logo after the link changes; critic #19), `nosniff`, sandbox CSP. |
| GET | `/v/:build/*` | Static files, cached forever; anything outside `public/` is 404. |
| GET | `/healthz` | `200 ok`, nothing else. |
| POST | `/webhooks/mail` | Provider signature checked; bounces and complaints → `email_suppressions`; platform log. |

### 5.2 API

| Method | Path | Auth | Perm / step-up | Rate limit | DB calls | Audit |
|---|---|---|---|---|---|---|
| POST | `/api/signup` | public | — | 5/IP/h; 3/email/h | `begin_signup`, inserts, `create_session` (restricted `verify_email`); second transaction `begin_request` → `email_codes`, `email_outbox`. Existing email: `signin_lookup` → queue `signup_attempt` email; decoy cookie; same timing (a scrypt hash is computed either way) | `tenant.created`, `authn.signup`, `authn.email_code_sent`; platform `signup.existing_email` |
| POST | `/api/signup/verify-email` | sign-up cookie (restricted `verify_email`, or the decoy) | — | 5 tries per code; 10/IP/15 min | check code (HMAC, attempts); `set_credentials({email_verified_at})`; `create_session` (full, `settings_fresh` true); old session deleted; new cookie | `authn.email_verified` / `authn.email_code_fail` |
| POST | `/api/signup/resend-code` | sign-up cookie | — | 3/15 min | new `email_codes` row (old ones deleted), `email_outbox` | `authn.email_code_sent` |
| GET | `/api/session` | session or restricted | — | session bucket | `begin_request(passive)` | — |
| POST | `/api/auth/sign-in` | public | — | per account: 5 then waits doubling to 60 min, 50 → password sign-in disabled until reset; per IP: 30 failures/15 min or 10 emails/h | `signin_lookup`; verify; `note_signin_failure`; `create_session` (restricted `verify_email` if unconfirmed: also a new code); device cookie; new-device email | `authn.login_success` / `authn.login_fail` / `authn.login_locked`, `authn.new_device` |
| POST | `/api/auth/sign-out` | session or restricted | — | — | delete own session | `authn.logout` |
| POST | `/api/auth/step-up/send-code` | session (or restricted `setup_two_step`, phase 3) | — | 3/15 min | `email_codes` (purpose `step_up`), `email_outbox` | `authn.email_code_sent` |
| POST | `/api/auth/step-up` | session | — | 5 wrong per session → session ends | check code; `grant_step_up('settings')` → `{freshUntil}`; `grant_step_up('download', route, filterHash)` → `{grantId}` (no phase-1 download route uses it yet) | `authn.step_up_success` / `authn.step_up_fail` / `authn.step_up_locked` |
| POST | `/api/auth/forgot` | public | — | 3/account/h; 10/IP/h | `signin_lookup` (if found) → `request_password_reset` → email | `authn.password_reset_requested` (only if the account exists) |
| POST | `/api/auth/reset` | public (token) | — | 10/IP/h | `redeem_password_reset` (ends all access) | `authn.password_reset` |
| POST | `/api/auth/email-change/confirm` | public (token) | — | 10/IP/h | `redeem_email_token` (ends all access) | `authn.email_changed` |
| GET | `/api/public/brand/:link` | public | — | 60/IP/min | `public_brand` | — |
| GET | `/api/brand` | session or restricted | — | session | `tenants` row | — |
| GET | `/api/brand/logo-:hash-:size.png` | session or restricted | — | session | store read under `t/<tenant>/` | — |
| GET | `/api/brand/manifest.webmanifest` | session | — | session | `tenants` row | — |
| POST | `/api/brand/logo` | session | `settings.business` + settings step-up | 20/h per session | `files` rows, `tenants` update | `settings.brand_changed` (logo, original type and size) |
| PUT | `/api/brand` | session | `settings.business` + settings step-up | session | `tenants` update | `settings.brand_changed` (old → new) |
| DELETE | `/api/brand/logo` | session | `settings.business` + settings step-up | session | `tenants` update (back to initials) | `settings.brand_changed` |
| POST | `/api/brand/signin-link/rotate` | session | `security.manage` + settings step-up | 5/h | `tenants.signin_link` | `settings.signin_link_rotated` |
| GET | `/api/settings/business` | session | `settings.business` | session | `tenants` | — |
| PUT | `/api/settings/business` | session | `settings.business` + settings step-up | session | `tenants` (currency change allowed in phase 1: no amounts exist yet) | `settings.business_changed` |
| GET | `/api/events` | session, passive | — | 3 streams per session | LISTEN fan-out; `begin_request(passive)` every 60 s | — |
| GET | `/api/me` | session | — | session | own `users`/`memberships` | — |
| PATCH | `/api/me` | session | — | session | own `memberships` (name, phone) | — |
| POST | `/api/me/password` | session | settings step-up | 5/h | verify current; `set_credentials({password_enc})` (ends other sessions); new cookie | `authn.password_changed` |
| POST | `/api/me/email` | session | settings step-up | 3/h | `request_email_change`; link to the new address, notice to the old | `authn.email_change_requested` |
| GET | `/api/me/sessions` | session | — | session | own `sessions` | — |
| DELETE | `/api/me/sessions/:id`, `/api/me/sessions` | session | — | session | own row(s); `end_access(me, keep current)` | `session.ended_by_self` |
| GET | `/api/help/guide`, `/api/help/search?q=` | session | — | session | none (file) | — |
| POST | `/api/csp-report` | public | — | 20/IP/min | platform log | platform `csp.violation` |

Every other path, method or id gets the same 404. Also refused and tested: any body field named `tenantId`,
`businessId` or `userId` on these routes (`api.no_route_accepts_tenant_id`).

Phase-1 security-log events (written in the same transaction as the action; failures and denials in their own
transaction): `tenant.created`, `authn.signup`, `authn.email_code_sent`, `authn.email_code_fail`,
`authn.email_verified`, `authn.login_success`, `authn.login_fail`, `authn.login_locked`, `authn.new_device`,
`authn.logout`, `authn.timeout`, `authn.session_ended`, `authn.step_up_success`, `authn.step_up_fail`,
`authn.step_up_locked`, `authn.password_changed`, `authn.password_reset_requested`, `authn.password_reset`,
`authn.email_change_requested`, `authn.email_changed`, `session.ended_by_self`, `settings.brand_changed`,
`settings.business_changed`, `settings.signin_link_rotated`, `csrf.rejected`, `authz.denied` (sampled). Never logged:
passwords, codes, tokens, cookies, email bodies.

---

## 6. Screens (phone first, then desktop)

Wording, layout and states as in UI.md. Every screen works at 390 × 844 and 1440 × 900 with no sideways scrolling,
tap targets ≥ 44 px, box text ≥ 16 px, accent contrast ≥ 4.5 : 1, and full keyboard use.

| Screen | Contents (phase 1) | UI.md |
|---|---|---|
| Sign-up, step 1 | Seven boxes, terms tick, live password line, country fills currency and time zone; product name in small text | §2.1 |
| Sign-up, step 1b | "We sent a 6-digit code to a•••@…"; one-time-code box; Send a new code (after 30 s); Wrong email? Start again | §2.1 |
| Sign-up, step 2 | Logo drop area / Choose from photos / Take a photo; fitted preview with three live previews (menu header, sign-in page, browser tab); size and type messages; Skip: make a logo from my initials (12 swatches + More colours) | §2.2 |
| Sign-up, step 3 | Colour picked from the logo; swatches; contrast note ("We darkened it a little…") | §2.3 |
| Sign-up, step 4 | Header already branded; **Start using your CRM**; the sign-in link with Copy (sample data button hidden until phase 2) | §2.4 |
| Sign-in (neutral) | Email, password, Show; Forgot your password?; Your accounts on this device; Open another account | §3.2 |
| Sign-in (branded) | Logo, name, accent button; Forgot your password?; footer "Secured sign-in" only (no product name) | §3.1 |
| Forgot / reset | "If that email has an account, we've sent a link"; choose a new password | §3.6 |
| Email change confirm | Confirms the new address, then sign in again | §17 |
| App shell | Header with logo and business name; navigation: Home, Settings, Help, Account (phone: bottom bar; desktop: side bar) | §1 |
| Home (phase 1) | Welcome line with the business name; "Your sign-in page" card with Copy; "Getting started" help card | — |
| Settings › Business and branding | Name; logo (change, initials, remove); colour; live previews; sign-in link with Make a new link; country, currency, time zone; "Saved. Everyone in <business> sees this now." | §14 |
| Account | Name, phone, email (change), password, signed-in devices (Sign out each / all others) | §17 |
| Help | Phase-1 guide sections and search | §16 |
| Code panel | Emailed code for settings changes; once per 10 minutes; never a password | §3.7 |
| Idle warning, signed-out page, paused page, not found, offline, error | As UI.md §3.7 and §18 | §3.7, §18 |

---

## 7. Security controls that must exist in phase 1

**7.1 Passwords**
- 15–128 characters after NFC normalisation; refused if on the blocklist, if it contains the business or person name,
  or if Have I Been Pwned's range query finds it (only the first 5 characters of the SHA-1 leave the server; 2 s
  timeout; fails open with a platform log line).
- `scrypt` N = 2^17, r = 8, p = 1, 16-byte random salt, 32-byte output, `maxmem` 256 MB; at most 4 hashes at once
  (a semaphore; the rest wait, so sign-in floods cannot exhaust memory).
- Stored as `v1.<key id>.<base64>`: the scrypt output sealed with AES-256-GCM under the `pwhash` subkey, AAD =
  business id | person id | "password". A database copy alone cannot be brute-forced.
- Unknown emails run a dummy verify so timing matches. Wrong email or password: same `401` text and timing.
- Work factor raised at the next successful sign-in when the parameters change.

**7.2 Sessions and cookies**
- Session token: 32 random bytes, base64url, cookie `__Host-crm_s`; `Secure`, `HttpOnly`, `SameSite=Strict`,
  `Path=/`, no `Domain`, no `Max-Age` (closes with the browser) and a 12-hour absolute limit in the database. Only
  SHA-256 of the token is stored.
- Restricted sessions (confirm email) last 30 minutes and reach only the person's own rows.
- Idle limit 30 minutes (from `tenant_settings.idle_minutes`): the database deletes the session; the page shows the
  signed-out notice. Passive calls never extend it.
- New token at sign-in, after the email code, and at password change; sign-out deletes the row and sends
  `Clear-Site-Data: "cache", "cookies", "storage"`.
- Device cookie `__Host-crm_dev` (32 random bytes, 180 days, hash only): used to send "new sign-in" emails and to give
  the person's own device its own lockout counter. It never skips anything.

**7.3 CSRF and origin**
- `/api/*`: `Sec-Fetch-Site` must be `same-origin` when present, otherwise `Origin` must equal `APP_ORIGIN`;
  requests with neither are refused for state-changing methods. No CORS headers, ever.
- Signed-in state changes also need `X-CRM-CSRF = HMAC(CRM_HMAC_KEY, "csrf|" + session hash)`, compared in constant
  time. Public POSTs need `Content-Type: application/json` (blocks HTML form posts) plus the origin gate.

**7.4 Step-up**
- Settings changes need `settingsFresh`, which only `crm.grant_step_up('settings')` sets, after a correct emailed
  code: 10 minutes, this session only. A sign-in never sets it. The database refuses branding, settings, logo-file,
  team and rule writes without it (guards), so a route bug cannot skip it.
- Emailed codes: 6 digits from `crypto.randomInt`, stored as `HMAC(CRM_HMAC_KEY, "code|" + session ref + "|" +
  code)`, 10 minutes, 5 tries, 3 sends per 15 minutes, bound to the session; a new code replaces the old.
- The download grant path (`purpose: "download"`) is built and tested now, so phase 2 only adds routes.

**7.5 Rate limits and lockout**: the buckets in §5.2, plus 600 requests a minute per session and 120 a minute per IP
before sign-in. Counters live in `crm.rate_counters` keyed by HMAC (never raw emails or IPs) so several server
instances agree; if the counter store fails, the request is refused.

**7.6 Headers** (every response, errors included): `Strict-Transport-Security: max-age=63072000; includeSubDomains;
preload`; `X-Content-Type-Options: nosniff`; `Referrer-Policy: no-referrer`; `Cross-Origin-Opener-Policy:
same-origin`; `Cross-Origin-Resource-Policy: same-origin`; `X-Frame-Options: DENY`; `Permissions-Policy` denying
everything except `camera=(self)`; `Cache-Control: no-store` on HTML and API. HTML CSP: `default-src 'none'; script-src
'nonce-…' 'strict-dynamic'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self';
font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none';
require-trusted-types-for 'script'; trusted-types 'none'; report-uri /api/csp-report`.

**7.7 Database**
- The sealed request context, roles and boot checks of §2. Logins: `crm_app` (web), `crm_jobs` (jobs), `crm_maint`
  (the monthly log purge in the Cron Job service; EXECUTE on `crm_log.purge_expired()` and nothing else); TLS
  `verify-full`; `statement_timeout` 10 s (web), 120 s (jobs) and 600 s (maint), set on the roles in schema.sql PART 0
  with the idle-in-transaction and lock timeouts (the pools do not override them); never superuser, never `BYPASSRLS`,
  own nothing, no CREATE, no TEMP. The deploy login `crm_migrator` cannot run the purge (critic #4).
- Only the CRM's logins may connect (CONNECT revoked from PUBLIC). The database's protection is TLS `verify-full`
  plus long random passwords; the host's address list only narrows (staging and production share outbound
  addresses with other customers of the host). Setup refuses a database older than PostgreSQL 16, and the test
  cluster uses the host's major version (critic #17).
- Row-level security ENABLED and FORCED on every table with `tenant_id`; no context = no rows; composite foreign keys
  `(tenant_id, id)`; RESTRICTIVE permission policies; guard triggers for who may change what; credentials only through
  the checked functions. PART 14 checks run at the end of the migration and in the test suite.
- Every query in the services also says `tenant_id = $1` (the first lock); the database is the second and third.

**7.8 Uploads (logo)**
- Browser: reads the first bytes (PNG `89 50 4E 47`, JPEG `FF D8 FF`, SVG text with `<svg`); refuses anything else and
  anything over 2 MB (the spec's limit, on the original file); draws the image into a canvas (an SVG loaded through
  `<img>` from a blob URL cannot run scripts or load outside files), fits it inside 1024 × 1024 with transparent edges,
  and sends one PNG. SVG files are never uploaded.
- Server: `Content-Type: image/png`, body ≤ 6 MB, headers `X-CRM-Original-Type` and `X-CRM-Original-Bytes` (≤ 2 MB);
  PNG signature; IHDR first; width and height 1–1024; bit depth 8, colour type 2 or 6 (others refused with a plain
  message); every chunk's CRC; only IHDR, PLTE, tRNS, IDAT, IEND read (everything else dropped, including anything
  after IEND); inflate with an output cap of exactly `height × (1 + width × 4)` bytes (a bomb stops at the cap);
  re-encode to 512, 192, 180, 64 and 32 px squares (IHDR, IDAT, IEND only). Stored at
  `t/<tenant>/logo/<hash16>-<size>.png`; `files` rows; `tenants.logo_hash` updated (bumps `brand_version`).
- Served only by the brand routes, with `Content-Type: image/png`, `nosniff`, `Content-Security-Policy: sandbox;
  default-src 'none'`, `Content-Disposition: inline; filename="logo.png"`.
- The accent colour is suggested by `shared/accent.js` in the browser and re-checked on the server (format, contrast
  4.5 : 1 against the on-accent colour, adjusted if needed).

**7.9 Security log**: `crm_log.security_log` (owned by a no-login role), hash-chained per business by a trigger, no
UPDATE/DELETE/TRUNCATE for anyone; the anchor job ships each business's head every minute (heads that moved) to the write-once
anchor store (staging and production: an S3-compatible bucket with Object Lock in compliance mode, in a separate
account; development and tests: a local append-only directory). `tools/verify-log.mjs` checks every chain against
the latest anchor. After each anchor run, `crm_log.integrity_check()` (EXECUTE for `crm_jobs` only) reports a log
trigger switched off, row-level security turned off or not forced on a business table, a changed log owner, or a
login made a member of `crm_log_owner` or `crm_auth`; any row raises a platform alert (critic #4). The chain hashes
the full address with its prefix, so changing `10.1.2.3/32` to `/8` breaks it (critic #18).

**7.10 Secrets and configuration**: everything in ARCHITECTURE.md §11; weak or missing secrets stop the boot;
secrets deleted from `process.env` after reading; never in logs, error bodies, HTML, JS or the manifest; the server
runs with Node's permission model (`--permission`, file reads limited to the app, writes to the temp and outbox
directories, no child processes, workers or add-ons).

**7.11 Email**: sent only through the mailer port; subjects stripped of control characters and RFC 2047-encoded;
every value HTML-escaped; a text part always; no tracking pixels or outside images (the logo is attached inline);
product name only in the footer; the dev outbox refused in production; bounces and complaints suppress the address.

**7.12 Errors and logs**: error bodies carry a plain message and a request id only; one log line per request with
route name (not raw path), status, duration and request id; redaction list for cookies, tokens, codes, passwords,
keys.

---

## 8. Build order inside phase 1

1. **Base** (PHASES.md phase 0): skeleton, config, http pipeline, headers, route table, errors, body caps, test
   cluster, fakes, CI on Node 22 and 24.
2. **Database**: `0001_phase1.sql`, migration runner, `db/pool.js`, `db/assert.js`, `db/tx.js`, boot checks. Port
   `docs/rls-proof.js` into `test/rls/` first (§9.3) and keep it green from here on.
3. **Auth core**: passwords, sessions, cookies, CSRF, rate limits, sign-in, sign-out, idle and absolute limits,
   forgot and reset, the security log writer, the anchor job.
4. **Sign-up**: step 1 and 1b (codes, outbox), duplicate-email path, decoy cookie, timing.
5. **Branding**: logo pipeline (browser and server), initials logo, accent, brand routes, manifest, favicons,
   branded sign-in page, branded emails.
6. **Live changes**: LISTEN/NOTIFY → Server-Sent Events; brand refresh; signed-out handling.
7. **Settings, account, step-up**: code panel, settings window, Business and branding page, My account.
8. **Help** page and guide; wording tests.
9. **End-to-end** runs at both sizes; layout checks; screenshots for the guide; staging deploy; owner demo.

---

## 9. Acceptance tests (all must pass on Node 22 and 24 before phase 2 starts)

Tests run against a real PostgreSQL of the host's major version (16 or later) started for the run as the postgres OS
user, migrated by the admin role, and used as `crm_app` and `crm_jobs` with signed statements, exactly as in
production. Fakes stand in for the mail provider and Have I Been Pwned; the outbox lets tests read every email. Tag
`security` marks the tests CI never lets fail.

### 9.1 Unit

| Test | Proves |
|---|---|
| `accent.picks_dominant_hue`, `accent.contrast_4_5`, `accent.greyscale_logo_dark_neutral` | Accent from the logo; text on it stays readable; a grey logo gets a dark neutral |
| `png.validate_and_reencode` | A valid PNG comes out as IHDR/IDAT/IEND at each size, pixels preserved |
| `upload.wrong_magic`, `upload.polyglot_stripped`, `upload.too_large_dimensions`, `upload.zlib_bomb`, `upload.bad_crc`, `upload.output_chunks_only`, `upload.svg_never_served`, `upload.response_headers` | Each hostile file is refused or neutralised; responses carry the safe headers |
| `money.minor_units_and_format` (JMD, USD, JPY, KWD), `dates.business_today_across_dst` | Money and dates in the business's currency and time zone |
| `auth.password_rules`, `auth.breach_check_fake_server`, `auth.breach_check_unreachable_fails_open` | Password rules and the breach check |
| `crypto.roundtrip`, `crypto.aad_mismatch_fails`, `crypto.bit_flip_fails`, `crypto.pwhash_format_and_verify`, `crypto.pwhash_needs_key` | Sealing and password storage |
| `assert.format_matches_database` | `db/assert.js` and `crm_log.check_assertion` agree, byte for byte |
| `mail.header_injection`, `mail.html_escaped`, `mail.footer_has_app_name` | Email safety and the product-name rule |
| `slug.signin_link_format` | `<slug>-<10 chars>`, matches the database CHECK |
| `wording.no_free_word`, `wording.product_name_only_signup_and_email_footer`, `wording.quickbooks_only_names_qbo` | Scans `shared/plain-words.js`, views, templates, `help/guide.md` |

### 9.2 API (server in-process, real database)

| Test | Proves |
|---|---|
| `signup.creates_business_owner_session` | Business, owner (Full, owner), settings, plan, restricted session and log rows in one go |
| `signup.restricted_until_code` | Before the code, every route except verify, resend, session, sign-out and brand answers `403 email_confirm_required` |
| `signup.verify_email_code` | The right code gives a full session with a new cookie and a 10-minute settings window |
| `signup.code_limits` | 5 wrong tries kill the code; 3 resends per 15 minutes; old codes stop working; a code from another session never works |
| `signup.rate_limit` | 6th sign-up from one IP in an hour, 4th for one email, get `429` |
| `signup.duplicate_email_generic` | Same status, body shape, cookie shape and timing (within 50 ms over 20 runs) for a new and an existing email; nothing created; the existing address gets the `signup_attempt` email |
| `auth.lockout_progression`, `auth.hard_cap`, `auth.ip_spray_limit`, `auth.unknown_email_same_behaviour`, `auth.same_error_and_timing`, `auth.rate_store_down_fails_closed` | Sign-in limits and sameness |
| `auth.reset_same_reply`, `auth.reset_single_use_and_expiry`, `auth.reset_ends_all_access`, `auth.email_change_notifies_old` | Forgot password and email change |
| `auth.new_device_email` | First sign-in from a new device sends the security notice; the same device does not |
| `session.cookie_attributes`, `session.rotation`, `session.idle_signs_out`, `session.absolute_12h`, `session.passive_does_not_extend`, `session.sign_out_clears_site_data` | Session rules |
| `stepup.required_routes` | Every route with `stepUp` answers `403 step_up_required` without it |
| `stepup.signin_not_fresh` | Right after sign-in (and after sign-up's code window ends) settings changes ask for a code |
| `stepup.settings_window_from_code_only` | After a code, 10 minutes of settings changes; then a new code |
| `stepup.never_password` | The step-up route refuses a `password` field (`400`) |
| `stepup.grant_single_use_bound_to_route` | (Through the route, against a test-only download route) a grant works once, for that route and filter hash, for 2 minutes |
| `email_code.limits_and_session_bound` | Codes cannot be used from another session or after 10 minutes |
| `brand.logo_upload_sizes`, `brand.logo_2mb_original_6mb_png` | Five PNG sizes stored; a 1.9 MB JPG whose PNG is 4.5 MB is accepted; `X-CRM-Original-Bytes` over 2 MB refused |
| `brand.put_bumps_version_and_logs`, `brand.signin_link_rotate_old_404` | Brand version, log row, old link stops at once |
| `settings.business_change_logs` | Country, currency, time zone changes log old → new |
| `api.no_route_accepts_tenant_id`, `api.other_business_id_is_404`, `api.errors_have_no_detail`, `api.unknown_paths_identical_404` | Nothing chooses a business; "not yours" = "missing" |
| `api.matrix_every_route_every_level` | Every phase-1 route as: no cookie, restricted session, the owner, a second business's owner → expected status (the four levels join in phase 3) |
| `routes.inventory_complete` | Every route has its declaration |
| `public.signin_link_unguessable_and_rotatable`, `public.unknown_link_same_404` | Branded pages reveal nothing |
| `store.refuses_other_prefix` | The store refuses a key outside `t/<ctx tenant>/` |
| `events.never_cross_business`, `events.stream_closes_on_signed_out` | Live events go only to that business; ended sessions lose their stream within 60 s (at once on sign-out) |
| `csrf.cross_site_rejected`, `csrf.wrong_origin_rejected`, `csrf.missing_token_rejected`, `csrf.no_cors_headers`, `headers.present_on_every_response`, `headers.csp_nonce_and_trusted_types`, `headers.no_store`, `limits.body_caps` | Browser-side protections |
| `secrets.leak_crawl` | Distinctive fake secrets never appear in any static file or any route's response, as any caller |
| `log.writes_signup_signin_and_settings` | Every phase-1 event in §5 is written with the right outcome and nothing secret |
| `boot.refuses_unsafe_role`, `boot.assert_key_matches_database`, `boot.refuses_outbox_in_production` | The server will not start unsafely |
| `migrations.phase1_matches_schema` | §4: the committed 0001 equals the cut of schema.sql; it loads alone in one transaction; 37 tables and no function body naming a later table; its catalogue equals schema.sql's phase-1 objects, with only `files.scope` different (its phase-1 form); sign-up works on it and a file pointing at a record is refused; with the later statements on top, the whole catalogue equals schema.sql (rls-proof.js section 30) |

### 9.3 Database attacks (the cross-business and privilege proofs)

`test/rls/` starts from [rls-proof.js](rls-proof.js), which passes 187 of 187 checks on PostgreSQL 16.15 against the
full schema. For phase 1, run every check whose tables exist in `0001_phase1.sql`, seeding through the real entry
points with two businesses (A: an owner, a second Full-access person, and test people with each level inserted by a
job context so the scope and vertical checks have someone to attack with; B: an owner), and keep the rest for the
phase that adds their tables. Required in phase 1:

| Test | Attack and expected result |
|---|---|
| `rls.coverage` | PART 14 checks (a)–(l) on the migrated database: every tenant table has RLS forced and a policy; every FK carries `tenant_id`; app roles own nothing, have no TRUNCATE/REFERENCES/TRIGGER, no TEMP, no CREATE; definers pin `search_path`; nothing executable by PUBLIC; nobody can act as `crm_auth` or `crm_log_owner`; no policy reads a setting directly; PUBLIC has no CONNECT; the tripwire is clean |
| `rls.no_context_zero_rows` | As `crm_app` with no context: every readable table returns 0 rows (only `permission_defaults` and the platform lookups are readable) |
| `rls.cross_tenant_matrix` | With A's context: 0 rows of B in every table; UPDATE/DELETE aimed at B's tenant row, settings, users, sessions, files touch 0 rows; INSERT into B, moving a row into B, writing B's log are refused (42501) |
| `rls.composite_fk` | A row in A pointing at B's row is refused (23503) |
| `rls.set_config_ignored` | `set_config('app.tenant_id', B)` and `set_config('crm.ctx', …)` mid-transaction change nothing |
| `rls.forged_or_copied_context_zero_rows` | An edited context, a made-up MAC, the exact context copied into a new transaction or onto another connection: all read as no context |
| `rls.reseal_refused`, `rls.keys_unreadable` | `begin_request` twice in one transaction is refused; `crm_log.seal`, `crm_log.hmac` and `crm_log.keys` are out of reach |
| `rls.context_gone_after_commit` | A pooled connection keeps nothing after COMMIT or ROLLBACK |
| `rls.no_temp` | `CREATE TEMP TABLE` as `crm_app` is refused |
| `rls.restricted_session_own_rows_only` | A `verify_email` session sees only its own user, membership and business row; may log `authn.*`, store its own code and queue its own email; may confirm its email but not change its password |
| `rls.preauth_context_log_only` | After `signin_lookup`: no business rows; may append `authn.*` and queue an email; cannot read the outbox; an unsigned lookup is refused |
| `rls.vertical_phase1` | Without `settings.business`, or without a fresh code: renaming the business, changing the accent, inserting a logo file, changing settings are refused; with a code they work. Sessions: only your own (a second Full-access person cannot delete the owner's). Users: no direct UPDATE; `set_credentials` with a forged or valid-but-unauthorised statement is refused; nobody but the owner can change the owner's membership |
| `assert.wrong_pid_refused`, `assert.old_minute_refused` | A statement signed for another connection, or older than 2 minutes, is refused |
| `session.idle_deletes_row` | An idle session reads as `timed_out` and its row is gone |
| `session.password_reset_ends_all` | Redeeming a reset link ends every session; the link works once |
| `log.app_cannot_update_delete_truncate` | UPDATE, DELETE, TRUNCATE of the log and touching its head are refused; forged seq, time and hash are overwritten; verify says intact |
| `log.migrator_cannot_alter_or_rechain` | As `crm_migrator`: NO FORCE RLS, DISABLE TRIGGER, UPDATE, DELETE, TRUNCATE, DROP, moving the head, SET ROLE to `crm_log_owner` or `crm_auth`, calling `seal`, reading the keys, replacing a log function, running the 13-month purge: all refused (critic #4) |
| `log.purge_only_by_maint` | `crm_maint` may run `crm_log.purge_expired()`; it cannot read the log, the businesses' tables, `set_assert_key` or `heads_for_anchor`; `crm_app` cannot run the tripwire |
| `log.tripwire_reports_disabled_protections` | `integrity_check()` is clean after the migration; after a superuser disables `security_log_no_update`, sets NO FORCE on a business table and makes `crm_migrator` a member of `crm_log_owner`, it reports all three; clean again after the repair |
| `log.ip_prefix_in_chain` | Changing a logged address from `/32` to `/8` (superuser, triggers off) makes `verify` say broken; restoring it says intact (critic #18) |
| `db.connect_only_crm_logins` | A new login role that is not one of the CRM's is refused CONNECT (42501) |
| `auth.temp_password_session_restricted` | A session for a person whose password is temporary is restricted `change_password` whatever the caller asked for: it sees no business rows; after `set_credentials` sets a new password, a new session is full (critic #3) |
| `auth.two_step_person_no_session_without_code` | For a person with two-step on, `create_session` with a correct signed statement is still refused from a pre-sign-in context or from a session that has not passed the code; 100 wrong codes lock two-step (owner and last Full: lock only; others also paused) and never fall back to the password alone; a recovery code still works (critic #3) |
| `session.sign_out_everywhere_clears_pending_and_devices` | `end_access(me, keep)` leaves only the kept session and its device, and removes unused email-change and reset links (critic #5) |
| `log.chain_verify`, `log.tamper_detected`, `log.superuser_rechain_caught_by_anchor`, `log.anchor_job` | The chain verifies; a superuser edit is caught; a superuser re-chain fools the chain but `verify(anchor)` says `anchor_mismatch`; the anchor job records heads |
| `jobs.one_tenant_per_tx` | `crm_jobs` sees nothing without a context and only B with B's |

### 9.4 End-to-end with Playwright, phone (390 × 844) and desktop (1440 × 900)

Each test runs twice, once per size, against the server on `http://localhost` (Chromium treats localhost as a secure
context, so `__Host-` cookies work) with request interception that fails the test on any request to another host.

| Test | Steps and checks |
|---|---|
| `e2e.signup_with_png_logo` | Fill step 1 (Jamaica fills JMD and America/Jamaica); read the code from the outbox; type it; upload `logo.png`; see the three previews; accept the suggested colour; finish. Then check: header `<img>` uses the new logo hash; `document.title` is the business name; `link[rel=icon]` and the manifest point at the new icons; `--accent` equals the saved colour; contrast ≥ 4.5 : 1; the branded sign-in page (new context) shows the logo, name and accent button |
| `e2e.signup_with_jpg_logo` | Same with `logo.jpg` (about 1.9 MB): accepted, though its PNG is larger than 2 MB |
| `e2e.signup_with_svg_logo` | Same with `logo.svg`: the embedded script never runs (no dialog, no console message), nothing SVG is stored or served |
| `e2e.signup_skip_initials_logo` | Skip → initials "OG" in a chosen colour; letters switch to near-black on a light colour |
| `e2e.signup_too_big_and_wrong_type` | `too-big.png` → "This file is 2.1 MB. Please choose one under 2 MB."; a `.gif` → the type message |
| `e2e.signup_email_code_step` | Wrong code message; Send a new code; the old code fails, the new one works |
| `e2e.accent_change_shows_live_in_second_browser` | Two contexts signed in to the same business; context 1 changes the colour and name (with the code panel); context 2 updates header, title, favicon and accent within 2 s without reload |
| `e2e.other_business_never_sees_brand` | A third context in business B: none of A's names, hashes, links or colours appear in B's pages, network responses or events; requesting A's logo URLs from B gives 404 |
| `e2e.branded_signin_page` | `/s/<link>` shows the brand; after Make a new link, the old link shows the 404 page |
| `e2e.branding_in_emails` | The password-reset email in the outbox carries the logo (inline), business name and accent colour; its footer has the product name; no outside image URLs |
| `e2e.forgot_password_via_outbox` | Forgot → email link → new password → signed out elsewhere → sign in |
| `e2e.idle_sign_out` | With the clock shortened in test mode: the warning at limit − 60 s; Stay signed in works once; then the signed-out page with the reason; the old cookie no longer works |
| `e2e.settings_change_asks_code_once` | First settings change asks for the emailed code; a second change within 10 minutes does not; after 10 minutes it asks again |
| `e2e.open_another_account_and_switch` | Account menu → Open another account → sign-up with a second email; the neutral sign-in page lists both businesses under "Your accounts on this device"; tapping one opens its branded page; clearing the list works |
| `e2e.xss_payloads_render_as_text` | Business name and person name `<img src=x onerror=alert(1)>` and `"><script>…` render as text everywhere (header, title, sign-in page, emails); no dialog |
| `e2e.sign_out_clears_site_data` | After sign-out, back button shows nothing from the business |
| `e2e.layout_checks` | Every phase-1 screen at both sizes: no sideways scroll, tap targets ≥ 44 px, box text ≥ 16 px, accent contrast, keyboard reach; screenshots saved for review and for the guide |

### 9.5 The gate

Phase 1 is finished only when everything in PHASES.md "The gate between phases" holds: all tests above pass on Node
22 and 24 with none skipped; coverage ≥ 90 % of lines in `server/auth`, `server/db`, `server/audit` and the phase's
services; the guide has the phase-1 pages; staging is deployed; and the owner has done the demo in PHASES.md phase 1
and said to go on.

---

## 10. Decisions taken in this brief (change only with the owner)

| Decision | Why |
|---|---|
| Sign-up confirms the email with a 6-digit code before the logo step | Lets sign-up answer the same way for registered emails, and makes emailed step-up codes safe (OWNER-DECISIONS D11) |
| Idle limit fixed at 30 minutes in phase 1 | The owner's choice (5–60) arrives with Security settings in phase 3 |
| Currency can be changed at any time in phase 1 | No amounts exist yet; the lock arrives with the first amounts in phase 2 |
| `0001_phase1.sql` is cut from schema.sql by rule and compared by catalogue, not kept as a hand-made copy | One source for the database rules; the cut and the test say exactly which statements wait for later phases (§4) |
| Default accent before a logo: slate `#334155` | Neutral, 4.5 : 1 with white text |
| Anchor store in development and tests: a local append-only directory | The real write-once bucket is configured on staging (D3) |
| Blocklist: the 100,000 most common passwords from a public list | Size and source noted in the file header; checked case-insensitively |
