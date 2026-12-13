# Conroy CRM: architecture

Design, 12 December 2026, revised the same day after the design critic's review (§16 lists every change).
A new multi-business CRM web app in `apps/conroy-crm/`. Phase 1 is briefed in [PHASE-1-BRIEF.md](PHASE-1-BRIEF.md).

- The owner's spec and build decisions: [SPEC.md](SPEC.md). Part A is followed exactly.
- Companion documents: [schema.sql](schema.sql) · [API.md](API.md) · [PERMISSIONS.md](PERMISSIONS.md) ·
  [UI.md](UI.md) · [THREAT-MODEL.md](THREAT-MODEL.md) · [PHASES.md](PHASES.md) · [PREVIEW.md](PREVIEW.md) ·
  [OWNER-DECISIONS.md](OWNER-DECISIONS.md) · [AI-ASSISTANT.md](AI-ASSISTANT.md).
- Research notes behind it (QuickBooks, Claude, security) are in the session scratchpad: `research-qbo.md`,
  `research-claude.md`, `research-security.md`.

The product name is "Conroy CRM", read from one setting (`APP_NAME`) until the owner names it. Each business sees its
own name and logo everywhere. The product name appears only in small text on the sign-up page and in email footers.
The word "free" is never used.

---

## 0. Decisions at a glance

| # | Decision | Why, in one line |
|---|---|---|
| 1 | **One Node.js server** (`node:http` + a small router, built-in `crypto`), serving the API, the static front end and the background jobs. | Few moving parts. One thing to deploy, watch and patch. |
| 2 | **PostgreSQL 16** with row-level security **enabled and forced** on every business table, a non-owner `NOBYPASSRLS` app role and composite foreign keys. | A bug that forgets a filter still cannot show another business's data. Proved locally. |
| 2a | **The database makes the request context itself** (`crm.begin_request(cookie)`), seals it with a key SQL cannot read, and checks who may change what (guards). The app cannot choose a business with `set_config`. | SQL injection or a wrong line of app code cannot switch business, raise a level or turn off a security setting. Proved: 130 checks (§16). |
| 2b | **The security log belongs to a role no login can use** (`crm_log_owner`), its chain head is copied every minute to a write-once bucket in another account, and a tripwire checks every minute that its protections are still on. | Not even the deploy login can edit or re-chain it; a superuser rewrite is caught by the outside copy, and switching a protection off is reported within a minute. |
| 3 | **Three locks on data:** app filter → database business policy → database access-scope policy. Plus `404` for "not yours". | The owner asked for "almost impossible to get in". Each lock is tested on its own. |
| 4 | **Vanilla ES-module front end, no build step**, built with DOM calls only (no `innerHTML`), under a nonce CSP with Trusted Types. | Like `apps/meet-conroy`. Nothing to compile; whole classes of script injection are blocked by the browser. |
| 5 | **Own sign-in**: scrypt passwords (15+ characters), TOTP two-step with 10 recovery codes, opaque session cookie, step-up codes. | The spec's owner controls (require two-step, pause, sign everyone out, idle time, security log) need to live in one system. |
| 6 | **Three runtime dependencies**, pinned exactly: `pg@8.23.1`, `@anthropic-ai/sdk@1.14.0` (phase 6), vendored `qrcode-generator@2.0.4` (phase 3, browser). | Smallest supply chain that does the job. No Intuit SDK, no mail library, no image library. |
| 7 | **Pluggable mailer and file store** (ports + adapters): dev outbox and local disk for tests; a mail provider's HTTP API and an S3-compatible bucket in production. | Tests read emails and files directly; production swaps adapters by configuration. |
| 8 | **Jobs run inside the server process**, one leader at a time through a Postgres advisory lock. | No queue service to run. Safe with more than one server instance. |
| 9 | **QuickBooks: durable outbox out, one Change Data Capture call per business every 15 minutes in**, webhooks only as a nudge. | No duplicates, nothing lost, never trusts a webhook's content. |
| 10 | **Hosting: Supabase (Postgres + private file storage, same account as the Meet Conroy server) + Render (the Node server), US East.** | One data account for both apps, managed backups, no server to patch. About US$75–110 a month before AI usage (§15). |
| 11 | **Write to Node 22, run CI on 22 and 24, deploy on Node 24 LTS.** | Node 22 stops getting security fixes on 30 April 2027. The one stack change, and it is a version bump. |

---

## 1. Components

```
 Phone or computer browser
   static HTML shell + ES modules (no build step), same-origin fetch() only
   cookie: __Host-crm_s (HttpOnly, Secure, SameSite=Strict); CSRF header on every API call
        |
        | HTTPS only (TLS at the host edge, HSTS preload)
        v
 Conroy CRM server (Node 24 LTS in production, node:http)
   http/        limits, request id, security headers, router, CSRF gate, rate limits, body caps, JSON schemas
   auth/        sessions, passwords (scrypt), emailed codes, TOTP, recovery codes, step-up, request context
   services/    customers, leads, deals, activities, tasks, sales, reports, retention, team, branding, settings
   db/          pool + tx(token): crm.begin_request seals the context per transaction; assert.js signs
                statements for the sign-in and job entry points; migrations
   audit/       security log writer, unusual-activity check
   ports/       mailer, file store, clock, ids, breach checker, AI client, QuickBooks client
   jobs/        scheduler (leader lock): reminders, QuickBooks sync and outbox, retention, anchors, clean-up
   events/      LISTEN crm_events -> Server-Sent Events to the right business's open pages
        |                      |                      |                        |
        v                      v                      v                        v
 PostgreSQL 16           File store (private)     Mail provider (HTTP)    Outside services (allow-list)
 (Supabase project)      S3-compatible bucket     sending domain with      Intuit OAuth + Accounting API
 logins: crm_app,        keys t/<tenant>/...      SPF, DKIM, DMARC         api.anthropic.com
 crm_jobs, crm_migrator,                                                   api.pwnedpasswords.com
 crm_maint, crm_backup
 (crm_auth, crm_log_owner: no login)
```

**Code layout** (no build step; the server and the browser share small pure modules from `shared/`):

```
apps/conroy-crm/
  server/
    index.js              boot: load and check config, check DB role, start http + events + jobs
    config.js             reads env once, validates, freezes, deletes secrets from process.env
    http/                 server.js, router.js, headers.js, csrf.js, ratelimit.js, body.js, schema.js, errors.js
    auth/                 sessions.js, passwords.js, codes.js, totp.js, recovery.js, stepup.js, context.js
                          (context.js freezes the permissions and scope the database returned; nothing computes them here)
    db/                   pool.js, tx.js, assert.js, migrate.js, migrations/0001_phase1.sql ... 0006_phase6.sql
    services/             one file per area (customers.js, leads.js, deals.js, ...), plus csv.js, png.js, print.js
    audit/                log.js, anomaly.js, anchor.js
    events/               listen.js, sse.js
    jobs/                 scheduler.js, reminders.js, retention.js, cleanup.js, anchors.js, mail-sender.js
    qbo/                  oauth.js, client.js, mappers.js, outbox.js, pull.js, webhooks.js, escape.js
    ai/                   as in AI-ASSISTANT.md §2
    ports/                mailer/{outbox,postmark,resend}.js, store/{disk,s3}.js, breach/{hibp,fake}.js
  public/                 index.html (shell, nonce added per response), css/, js/ (views, ui, api, state), vendor/
  shared/                 money.js, dates.js, phone.js, accent.js, validate.js, plain-words.js
  help/guide.md           the written help guide (every feature), also the assistant's guide
  test/                   unit/, api/, rls/, e2e/, fakes/ (fake QuickBooks, fake mail provider, fake Claude, fake HIBP)
  tools/                  pg-test-cluster.js, cut-migrations.mjs, migrate.mjs, backup.mjs, verify-log.mjs,
                          ai-usage-report.mjs
  package.json            "type": "module", engines node >= 22, exact versions, package-lock.json committed
  .env.example            names only
```

**Dependencies (each pinned to an exact version, at least 14 days old, installed with `npm ci --ignore-scripts`):**

| Package | Where | Why it is needed | Why not something else |
|---|---|---|---|
| `pg@8.23.1` | server | The PostgreSQL driver (accepted by the brief). Proved with the sealed request context (`crm.begin_request`) per transaction; bind parameters keep cookies and signatures out of SQL text. | Writing a Postgres wire client is not worth the risk. |
| `@anthropic-ai/sdk@1.14.0` | server, phase 6 | Official Claude SDK: retries, streaming parser, typed errors. Every field used was checked in its typings. | Raw `fetch` loses those; 1.20.0 is only two days old. |
| `qrcode-generator@2.0.4` | browser, vendored into `public/vendor/`, phase 3 | Draws the two-step QR code on the device. MIT, zero dependencies. | A QR web service would see the secret. |
| Playwright (preinstalled) | tests only | End-to-end tests at 390×844 and 1440×900. | — |

Not used, on purpose: an Intuit SDK (pulls in axios, winston and more; our client is about 300 lines of `fetch`), a
mail library (one HTTPS call), an image library (a small PNG codec on `node:zlib`; the browser rasterises uploads),
`helmet` or CSRF packages (a few lines each), PGlite (the row-level-security tests must run on real PostgreSQL roles,
so tests start a throwaway PostgreSQL 16 cluster instead; see PHASES.md §0).

---

## 2. Request lifecycle

Every request goes through the same steps, in this order. A route that skips a step must say so in the route table,
and a test checks the table (`routes.inventory_complete`).

| Step | What happens | Fails as |
|---|---|---|
| 1. Accept | `node:http` limits: headers 16 KB, headers timeout 15 s, request timeout 30 s, keep-alive 5 s. A request id (16 random bytes) is made. | connection closed |
| 2. Headers | Security headers go on every response, errors and 404s included: HSTS, `nosniff`, `Referrer-Policy: no-referrer`, COOP, CORP, `Permissions-Policy`, `X-Frame-Options: DENY`, `Cache-Control: no-store` (API and HTML). HTML gets the nonce CSP with Trusted Types. | — |
| 3. Route | Exact match on method + path from a static table. Each route declares `auth`, `perm`, `stepUp`, body type and size cap, input schema, output schema, rate bucket and audit event. | `404` JSON, identical for every unknown path |
| 4. Origin gate (CSRF) | For `/api/*`: `Sec-Fetch-Site` must be `same-origin` when present; otherwise `Origin` must equal `APP_ORIGIN`. Signed webhooks are the only exceptions. No CORS headers are ever sent. | `403 csrf` |
| 5. Rate limit | Before sign-in: by HMAC of IP (and of email for sign-in routes). After: by session. Counters in Postgres so several instances agree. | `429` with `Retry-After` |
| 6. Body | Streamed with the route's cap (JSON 100 KB, CSV 5 MB, logo 6 MB for the converted PNG (the person's original file is limited to 2 MB, see §4.2), photo 5 MB). JSON keys `__proto__`, `constructor`, `prototype` refused. Strict schema: types, lengths, allowed values; unknown fields refused. | `413`, `400 invalid_input` |
| 7. Session | The transaction starts with `SELECT * FROM crm.begin_request($cookie, 'active' or 'passive')`. The database hashes the cookie, finds the session, checks the business and person are active, the 12-hour limit and the idle limit, works out the level, permissions (defaults + the business's rules + the person's own settings) and scope, and seals that context for this transaction only. Idle time **signs the person out** (the session row is deleted; `authn.timeout`). Restrictions (confirm email, change temporary password, set up two-step) give a restricted context that sees only the person's own rows. Passive calls (`X-CRM-Passive: 1`) never count as activity. | `401 signed_out` (none, timed out, expired), `423 paused`, `403 email_confirm_required`, `403 password_change_required`, `403 two_step_setup_required` |
| 8. CSRF token | `X-CRM-CSRF` must equal `HMAC(CRM_HMAC_KEY, "csrf|" + session hash)`, compared in constant time. | `403 csrf` |
| 9. Context | A frozen `ctx` built from what `begin_request` returned: `tenantId, userId, level, isOwner, permissions (Set), scope {mode, users, unassigned}, settingsFresh, sessionRef, requestId, ip, currency, timeZone, locale`. The same transaction stays open for the handler, so the app's view and the database's view are the same context. | — |
| 10. Permission | `route.perm` must be in `ctx.permissions` (`403 not_allowed`, which reveals no record). Settings routes need `settingsFresh` (a code entered in the last 10 minutes; a sign-in never counts). Download routes need a single-use grant made by `POST /api/auth/step-up` for that route and those filters (API.md §0). The database repeats both checks (guards and `crm.step_up_grants`). | `403 not_allowed`, `403 step_up_required` |
| 11. Handler | Calls services with `ctx` inside the request's transaction. Services also write `tenant_id = $1` and the scope condition in every query (the first lock); the database's business, scope, permission and privacy policies are the second and third. A record outside scope is simply not found. | `404 not_found` (same body and timing as missing) |
| 12. Audit | Inside the same transaction: `audit(q, ctx, event, target, detail)` inserts into `security_log`, which chains it. An action and its log row commit together. Denials and failed sign-ins are written in their own transaction, so a rollback cannot erase them. | — |
| 13. Respond | Output built from the route's allowlist for the person's level (never `SELECT *` to JSON). Money as integer minor units plus currency; dates ISO. Header `X-CRM-Brand-Version`. One structured log line with no bodies, secrets redacted. | `500 server_error` with only the request id |

Sketch of the data-layer entry point:

```js
// server/db/tx.js
export async function withRequest(cookie, mode, fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const { rows: [s] } = await c.query('SELECT * FROM crm.begin_request($1, $2)', [cookie, mode]);
    if (s.status !== 'ok' && s.status !== 'restricted') {                 // timed_out, expired, ended: log it
      if (s.tenant_id) await audit(c, preauthCtx(s), `authn.${s.status === 'ended' ? 'session_ended' : 'timeout'}`);
      await c.query('COMMIT');
      throw new HttpError(s.status === 'ended' ? 423 : 401, 'signed_out');
    }
    const out = await fn(c, freezeCtx(s));                               // same transaction, same sealed context
    await c.query('COMMIT');
    return out;
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
  finally { c.release(); }                                                // the context vanishes at COMMIT/ROLLBACK
}

// server/db/assert.js: statements signed by the server for the entry points that take no cookie
// (sign-up, sign-in lookup, new session, jobs, credential changes, step-up). Key: CRM_DB_ASSERT_KEY.
export function assertion(client, purpose, payload) {
  const minute = Math.floor(Date.now() / 60000);
  const mac = createHmac('sha256', key).update(`${purpose}|${payload}|${client.processID}|${minute}`).digest();
  return [minute, mac];                                                   // always sent as bind parameters
}
```

The signature is bound to the database connection (backend process id) and to the minute (2 minutes either way), so
a copy is useless anywhere else. The server connects directly or through a session-mode pooler, never a
transaction-mode pooler, so the process id stays the same for the whole connection.

At boot the server checks: its login is not superuser or `BYPASSRLS` and owns no table; it cannot create temporary
tables; `crm_auth` and `crm_log_owner` have no login and no members; and `SELECT crm_log.check_assertion(...)` accepts
a test statement (the database holds the same `CRM_DB_ASSERT_KEY`). If anything is unsafe it refuses to start.

---

## 3. The multi-business model

### 3.1 Tenant = business

- One row in `crm.tenants` per business. Every business table carries `tenant_id`.
- **The tenant comes only from the session row.** No route takes a business id. No subdomain or header chooses it.
- One email = one account = one business (spec part B). `users.email_norm` is unique across the platform.
- **"Open another account"** (account menu): explains "Use a different email address", signs out of this business on
  this device, and opens sign-up. The sign-in page lists "Your accounts on this device" so people can switch back.
  The device stores only the businesses' sign-in links and names (not secret), never tokens.

### 3.2 Sign-up (one transaction, then a 6-digit email code)

1. The server makes a new `tenant_id` and calls `crm.begin_signup(tenant_id, minute, mac)` with a statement it signed.
   The database seals a sign-up context for that one new business. It inserts the business with its country,
   currency, time zone, a slug from the name and a sign-in link (§3.3).
2. It inserts the owner's `users` row (password hashed, then sealed) and `memberships` row (Full access, owner).
3. It inserts the default settings, plan (Enterprise, US$25 per seat), pipeline with stages (New, Talking, Quote sent,
   Negotiating), won and lost reasons, lead sources and customer types.
4. It writes `authn.signup` and `tenant.created` to the security log and creates a session restricted to "confirm
   your email" (`crm.create_session`, signed), then commits. A second transaction, opened with the new cookie
   (`crm.begin_request` gives the restricted context, which may write only the person's own code rows and queue their
   email), stores the HMAC of a new 6-digit code (`crm.email_codes`, purpose `verify_email`) and queues the code email.
   If that second step fails, the page offers "Send a new code".
5. The owner types the code (same page, step 1b). The server checks it, marks the email confirmed
   (`crm.set_credentials`), and replaces the restricted session with a full one whose settings window is open for 10
   minutes (the code was just entered). The page moves on to "Add your logo". If the window closes before the logo and
   colour are saved, the page asks for a new code (one tap, sent by email).

If the email already has an account, the page says the same "We sent a code to your email" and the existing owner
gets an email saying someone tried to sign up with their address. Nobody learns which emails are registered.

### 3.3 Slug and the branded sign-in page

- Each business gets a sign-in link: `https://<app>/s/<name-slug>-<10 random characters>`, for example
  `/s/ocean-grill-k7qm3xrt9w`. The random part (50 bits) stops anyone from browsing other businesses' sign-in pages and
  logos. The owner can make a new link at any time (the old one stops working).
- The page shows that business's name, logo, colour and favicon. Unknown links and old links get the same 404.
- The neutral page `/sign-in` shows no business. After a successful sign-in the device remembers the link, so next
  time it opens the branded page.

### 3.4 Keeping data separate (spec §1, last bullet)

| Layer | What it does | Test |
|---|---|---|
| Session-only tenant | `ctx.tenantId` from the session row; no route accepts a business id | `api.no_route_accepts_tenant_id` |
| Sealed context | Made by the database from the cookie (or a server-signed statement), sealed with a key SQL cannot read, bound to the connection and the transaction. Forged, edited or copied contexts read as "no context". | `rls.forged_context_zero_rows`, `rls.copied_context_zero_rows`, `rls.reseal_refused`, `rls.set_config_switch_ignored` |
| Who may change what | Guard triggers and RESTRICTIVE policies: levels, sessions, security settings, access rules, deletions, accounting, private rows | `rls.rep_vertical_privilege_refused`, `rls.owner_untouchable`, `rls.accounting_needs_permission` |
| App filter | `tenant_id = $1` in every statement; data layer throws without a tenant | `db.tx_requires_tenant` |
| Business policy | RLS enabled and forced on every table with `tenant_id`; no context → no rows | `rls.coverage`, `rls.no_context_zero_rows`, `rls.cross_tenant_matrix` |
| Composite foreign keys | `(tenant_id, x_id)` everywhere; one business can't point at another's row | `rls.composite_fk`, schema check (b) |
| Access scope | RESTRICTIVE policies for reps and managers | `rls.scope_*` |
| 404 for not yours | Same body and timing as missing | `api.other_business_id_is_404` |
| Files | Keys `t/<tenant_id>/...`; the store refuses any other prefix; files served only through signed-in routes | `store.refuses_other_prefix` |
| Jobs | One transaction per business with its own context | `jobs.one_tenant_per_tx` |
| Live events | Payload has ids only; each server sends an event only to that business's connections | `events.never_cross_business` |
| Assistant | Same sealed context (`begin_request(cookie, 'passive')`), then `SET TRANSACTION READ ONLY` and the reader role; accounting, scope and privacy enforced by the database; no business data in the shared prompt | AI-ASSISTANT.md §13, `rls.reader_respects_accounting` |

---

## 4. Branding everywhere

### 4.1 Where the business's name, logo and colour appear

| Place | How |
|---|---|
| Menu header | Logo (64 px) and name at the top of the side menu (desktop) and the top bar (phone). |
| Sign-in page | `/s/<link>`: logo (512 px), name, accent-coloured button, favicon. |
| Browser tab title | `<page> · <business name>`, for example "Customers · Ocean Grill". |
| Browser tab icon | Favicons made from the logo: 32 and 64 px PNG, 180 px Apple touch icon. |
| Home-screen app | Per-business web manifest at `/api/brand/manifest.webmanifest` (name, short name, 192 and 512 px icons, theme colour). |
| Two-step app entry | The authenticator shows the business name as the issuer ("Ocean Grill: ann@...") |
| Emails | `From: "Ocean Grill" <notifications@mail.<app domain>>`, `Reply-To:` the owner. Header bar in the accent colour, logo as an inline image (`cid:`), business name. Product name only in the small footer. |
| CSV downloads | A CSV file is plain data, so its branding is the file name: `ocean-grill-customers-2026-12-12.csv`. No extra rows (that would break imports). |
| PDF downloads | Reports and lists have a print layout with logo, name, accent colour, date range and the business's time zone. "Download PDF" opens it and uses the device's own Save as PDF. It counts as a download (permission, fresh code, security log). No PDF library needed, and every language prints correctly. |
| Everything else | Neutral greys. The accent colour is used only for buttons, links, highlights and the active menu item. |

Tests for the places not seen in the app itself: `email.brand_header_logo_name_footer` (every email kind in the dev
outbox has the business name in From, the logo as an inline image, the accent bar, and the product name only in the
footer), `csv.file_name_has_business_slug`, `e2e.print_layout_shows_logo_name_accent` (phone and desktop; checks the
print page's logo, name, colour and time zone before the Save as PDF step), and `e2e.manifest_uses_business_icons`.

### 4.2 The logo pipeline

1. **Browser.** Accepts PNG, JPG or SVG up to 2 MB **as chosen by the person** (the 2 MB limit is checked on the
   original file, before anything else, with "This file is bigger than 2 MB. Please pick a smaller one."). It draws the
   file onto a canvas fitted inside 1024 × 1024 (keeps proportions, transparent padding) and exports one PNG. The
   converted PNG can be larger than the original (a 2 MB photo-like JPG can become a 3–4 MB PNG), so the server accepts
   the converted file up to 6 MB; the original's type and size travel in the request (`X-CRM-Original-Type`,
   `X-CRM-Original-Bytes`) and are refused above 2 MB, and are logged. SVG is drawn as an image, which browsers run without scripts
   or outside fetches. If a browser cannot draw an SVG, the page asks for PNG or JPG.
2. **"Skip: make a logo from my initials".** The browser draws up to two initials ("Ocean Grill" → "OG") in a rounded
   square of the chosen colour, with white or near-black letters (whichever reads better), and uploads it the same way.
   One upload path for both.
3. **Server** (`POST /api/brand/logo`, body cap 6 MB): checks the PNG signature, chunk CRCs, size (1–1024 px), 8-bit RGB or RGBA,
   inflates with a hard output cap (stops decompression bombs), then re-encodes fresh PNGs with only IHDR, IDAT and
   IEND (drops metadata and anything hidden after the image) at 512, 192, 180, 64 and 32 px. Originals and SVG are
   never stored or served.
4. Files are stored as `t/<tenant>/logo/<hash16>-<size>.png`. `tenants.logo_hash` names the current set. Old sets are
   deleted after a day.

### 4.3 Accent colour from the logo

`shared/accent.js`, used by both the browser (instant preview) and the server (the stored value):

1. Read the 192 px logo's pixels. Skip transparent pixels and near-greys (OKLCH chroma under 0.04).
2. Group the rest into 36 hue buckets (10° each), weighted by pixel count × chroma.
3. Take the strongest bucket's average colour.
4. Make it usable: darken it (OKLCH lightness) until white text on it reaches a 4.5 : 1 contrast ratio. Work out the
   text colour (white or near-black) and a light tint for highlights.
5. A logo with no colour (black and white) gives a dark neutral, `#1f2937`. An initials logo uses its own colour.

The owner sees the result on a sample button and can change it (12 swatches or a colour picker). A colour that fails
contrast is adjusted, with the message "We darkened it a little so text stays easy to read."

### 4.4 "Changes show straight away for everyone in that business"

1. Saving a name, logo or colour bumps `tenants.brand_version` (trigger).
2. A trigger sends `pg_notify('crm_events', {"t": <tenant>, "e": "brand", "v": <version>})`. The payload has no data.
3. Every server process holds one `LISTEN crm_events` connection and forwards the event to that business's open pages
   over Server-Sent Events (`GET /api/events`, marked passive so it never keeps a session awake).
4. Each page fetches `/api/brand`, then updates the header, the CSS variable `--accent`, the tab title and the favicon
   link in place. No reload.
5. Back-up path: every API response carries `X-CRM-Brand-Version`. A page that missed the event notices the new number
   on its next call. Emails and downloads read the brand at the moment they are made.

The same channel carries `access` (one person's level or status changed: their pages reload their access, or sign out)
and `rules` (the access rules changed, or the first limited user was added), and `signed_out` (a session was
deleted: sign-out, idle time, pause, reset; the page and any assistant stream for that session close at once). Open
streams also re-check their session every 60 seconds with `begin_request(cookie, 'passive')`.

---

## 5. Currency and time zone

- **Set at sign-up**, from country: the country suggests a currency and time zones (Jamaica → JMD, America/Jamaica);
  the browser's own time zone is the default. All three can be changed.
- **Money** is stored as `bigint` minor units with a currency code. The number of decimals comes from a table in
  `shared/money.js` (JMD and USD 2, JPY 0, KWD 3). Arithmetic is integer only. Quantities are `numeric(12,3)`. Line total
  = round-half-up(qty × unit price) in minor units, the same rule QuickBooks checks.
- **Display** uses `Intl.NumberFormat(locale, {style: 'currency', currency})` in the browser and on the server (Node
  has full ICU), for example "J$12,000.00". The business's locale (for example `en-JM`) comes from its country.
- **Changing the currency** is allowed while the business has no amounts recorded (sample data aside). After that,
  amounts are never converted, so the setting is locked and the screen explains why.
- **Moments** (`timestamptz`) are stored in UTC and shown in the business's time zone, not the device's. A person
  travelling sees the business's day.
- **Calendar dates** (due dates, expected close dates, sale dates) are `date` values in the business's time zone.
- **"Today", "overdue", "this month"** are computed in SQL with the business zone, for example
  `(now() AT TIME ZONE $tz)::date`. Daylight-saving changes are handled by the IANA zone data.
- Changing the time zone is allowed at any time. It changes what "today" means; it never moves stored dates.

---

## 6. Mailer and the daily reminder

### 6.1 Mailer port

- `mailer.send(q, {kind, toUserId | toEmail, subject, text, html, inlineLogo, dedupeKey})` inserts a row into
  `crm.email_outbox` **inside the caller's transaction** (so an email exists only if the action committed). The
  address and body are sealed (AES-256-GCM).
- The `mail-sender` job (every 30 s) takes queued rows with `FOR UPDATE SKIP LOCKED`, checks suppressions (bounces),
  opens the body, and calls the adapter. After sending, the body is wiped and only metadata stays. Retries: 6 tries
  over about 6 hours, then `failed`.
- Adapters:
  - `outbox` (development and tests): rows stay `held`. Tests read them with a helper. A dev-only page lists them. The
    server **refuses to start in production** with this adapter.
  - `postmark` or `resend` (production; owner's choice, see OWNER-DECISIONS.md): one HTTPS call with `fetch`. Bounce
    and complaint webhooks are signature-checked and add to `email_suppressions`.
- Rules: every message has a plain-text part; business strings are escaped in HTML and stripped of line breaks in
  headers; no remote images or tracking; no secrets (never temporary passwords, codes or recovery codes); no sign-in
  links that skip the password.

### 6.2 Daily reminder job (spec §2)

- Runs every 5 minutes. For each active business (from `tenant_registry`), it works out the local time. When the local
  hour has reached the business's reminder hour (default 7:00) and today's batch has not been made, it builds one email
  per person.
- Each person's email is built under **that person's own scope**: overdue follow-ups, follow-ups due today, deals
  expected to close this week, and (phase 4) their customers due to reorder.
- People with nothing to do get no email. People who turned it off get no email. `dedupeKey =
  daily_reminder|<user>|<local date>` makes it once a day even after restarts.
- Subject: "Ocean Grill: 3 follow-ups today, 1 overdue". One-click unsubscribe (`List-Unsubscribe` and
  `List-Unsubscribe-Post`) turns off only this email. The link in the email body opens a page with one button: a GET
  never changes anything (mail scanners open links), the button's POST does.

---

## 7. QuickBooks Online sync (spec §5, phase 5)

Summary; details in `research-qbo.md` §2–§10.

- **Connect:** Full access only, with a fresh code. OAuth 2.0 with Intuit (scope `com.intuit.quickbooks.accounting`),
  single-use `state` bound to the session, 10 minutes. Because the session cookie is `SameSite=Strict`, Intuit's
  redirect lands on a tiny static page that posts `code`, `state` and `realmId` to `POST /api/quickbooks/callback` with
  the cookie and CSRF header, then clears the address bar. Tokens and the company id are sealed (purpose `qbo`, bound to
  the business). A keyed hash of the company id routes webhooks and blocks one QuickBooks company from feeding two
  businesses.
- **Company facts** (country, home currency, multicurrency, custom numbers, estimates allowed, sales tax) are read at
  connect and daily, and shape what is sent. Jamaica and the Caribbean use QuickBooks Online's Global edition, so
  nothing assumes US behaviour.
- **CRM → QuickBooks (outbox):** saving a customer, a sale, or a won deal adds a `qbo_outbox` row in the same
  transaction. One writer per business (advisory lock). Each logical write has one stable `requestid`, reused on every
  transport retry. Look up before creating when an earlier try's result is unknown (customer by DisplayName, item by
  Name, invoice by DocNumber or our `[crm:<id>]` memo marker). The link table is unique both ways. **One invoice per
  deal** (critic #11): each outbox row gets the deal it belongs to from the database (`qbo_outbox.deal_id`, set by a
  trigger from the deal or from the sale's deal), and a unique index allows one invoice and one estimate per deal
  unless the first was cancelled. A sale recorded with a won deal is that deal's invoice; an estimate setting adds the
  estimate and the sale's invoice is made from it (API.md §3.5, OWNER-DECISIONS D12). Result: **no duplicate
  customers or invoices.**
- **Approval switch:** when on, invoices and estimates wait as `waiting_approval` until someone with `qbo.approve`
  approves.
- **Failed list:** anything that did not go through shows the plain reason and a **Retry** button (a new generation if
  the data changed).
- **Never email invoices:** the client has no code path to Intuit's `/send`; every document is created with
  `EmailStatus: NotSet`, no `BillEmail`, and online card and bank payment off; an `emailed` event alerts the owner.
- **QuickBooks → CRM, every 15 minutes:** the scheduler wakes every minute and picks businesses whose time has come
  (each business has its own offset inside the quarter hour). One Change Data Capture call per business:
  `entities=Customer,Invoice,Payment,Estimate,CreditMemo,SalesReceipt,Item`, from the cursor minus 5 minutes. Rows are
  upserted into `qbo_documents` only if newer. Customer balances (what they owe) and retention are recomputed for the
  customers touched. If any list has 1,000 objects, the window is halved. A cursor older than 29 days triggers a full
  re-read. A nightly reconcile fixes drift.
- **Webhooks** (CloudEvents): signature checked in constant time, event id stored once, business marked "dirty" so
  its next pull runs within about a minute. Webhook content is never trusted as data. Answers 200 within 3 seconds.
- **Tokens:** refreshed under a row lock when under 5 minutes are left; the newest refresh token is always kept;
  `invalid_grant` means "Reconnect QuickBooks" (owner emailed). The owner is warned 30 days before the 5-year limit.
- **Limits and metering:** at most 3 calls in flight and 200 a minute per business; a per-app read-call meter with an
  alert at 70% of Intuit's monthly allowance.
- **Without QuickBooks:** CSV import of customers and sales, and CSV downloads in QuickBooks' import layouts
  (customers, products, invoices).

---

## 8. File store

- Port: `put(ctx, purpose, bytes, contentType) → key`, `get(ctx, key)`, `delete(ctx, key)`. Keys are made by the
  server (`t/<tenant_id>/<purpose>/<hash or random>.<ext>`), never from file names. The store refuses any key that does
  not start with exactly `t/<ctx.tenantId>/`.
- Adapters: `disk` (development and tests, outside the web root) and `s3` (any S3-compatible private bucket:
  Supabase Storage in production; Cloudflare R2, Backblaze B2 or AWS S3 also work). Request signing (AWS Signature
  Version 4) is written with `node:crypto` and tested against AWS's published test vectors.
- Files are never served from the bucket directly. They go through our routes with exact `Content-Type`, `nosniff`,
  `Content-Security-Policy: default-src 'none'; sandbox` and `Cross-Origin-Resource-Policy: same-origin`.
- Signed-in logo and icon routes take no business id (`/api/brand/logo-<hash>-<size>.png`); sign-in page routes go
  through the unguessable link. Logos are cached in memory per process (keyed by business and hash).
- Quota: 50 MB per business. Assistant photos are deleted after 24 hours unless kept with a record. CSV uploads are
  deleted after their import finishes.

---

## 9. The assistant (spec §6, phase 6)

Full design: [AI-ASSISTANT.md](AI-ASSISTANT.md). In short:

- Only the server calls Claude (`claude-opus-5-5`; chat at effort `low`, photos at `medium`). The key never reaches the
  browser.
- Help answers come from the written guide (`help/guide.md`), cached in a system prompt shared by every business.
- Data questions go through 10 read-only tools that use the person's own `ctx`, run under `SET LOCAL ROLE crm_ai_reader`
  in a read-only transaction, and return at most 25 rows.
- Photo to data gives an editable card. Only the person's **Confirm** saves, through the same services and permissions
  as the normal forms.
- The owner can turn it off and set daily limits per person (default 15 questions and 5 photos), counted atomically by
  the business's own day.

---

## 10. Background jobs

All jobs run in the server process. A scheduler takes a Postgres advisory lock on a dedicated connection; only the
lock holder runs jobs, so two instances never double-run. Each job works one business at a time, in its own
transaction that starts with `crm.begin_job(tenant_id, job_name, minute, mac)` (a statement signed by the server;
only `crm_jobs` may call it), connected as `crm_jobs`. A job context acts for that one business as a whole.

| Job | When | What |
|---|---|---|
| `mail-sender` | every 30 s | Send queued emails (§6.1). |
| `reminders` | every 5 min | Daily reminder emails at each business's local hour (§6.2). |
| `qbo-scheduler` | every 1 min | Pick businesses due for the 15-minute pull or marked dirty; run pulls (§7). |
| `qbo-outbox` | every 30 s, and on `NOTIFY qbo_outbox` | Push queued CRM changes to QuickBooks (§7). |
| `qbo-reconcile` | nightly, 02:00 business time | Open invoices and balances check; token keep-alive. |
| `retention` | nightly, 03:00 business time; and after each sale | Recompute customer statuses and the month's snapshot (phase 4). |
| `anomaly-baseline` | nightly | Recompute each person's unusual-activity threshold. |
| `security-anchor` | every 1 min | Read every business's log head (`crm_log.heads_for_anchor()`: ids and hashes only), write the heads that moved to the write-once anchor bucket (separate account, object lock 400 days), then record what was shipped (`crm_log.record_anchor`). "Check the log" compares the chain with the latest outside anchor (`crm_log.verify(seq, hash)`). The same run calls `crm_log.integrity_check()` (also called at boot, where any row stops the start): any row (row-level security off or not forced, a log trigger disabled, a log table or function with a new owner, a login that can act as `crm_log_owner` or `crm_auth`, an app login with superuser or BYPASSRLS) emails the platform operator and writes `platform_log` (critic #4). |
| `seats` | daily | Store the day's active seat count. |
| `cleanup` | hourly | Expired sessions, sign-in tokens, emailed codes, step-up grants, rate counters, temporary files, assistant drafts and conversations; Recently deleted older than 30 days; raw record-access rows older than 2 days. |
| `log-retention` | monthly | `SELECT crm_log.purge_expired()` through its own login, `crm_maint` (`MAINT_DATABASE_URL`), in the Cron Job service, not the web server. `crm_maint` may execute that one function and nothing else; the deploy login can no longer run it (critic #4). The function (owned by `crm_log_owner`) deletes only rows older than 13 months and moves each chain's starting point; it is the only delete the log allows. |
| `business-closure` | daily (phase 3) | For a business in `closing` for 30 days: through `crm_maint`, a checked function `crm.close_business(tenant)` (owned by `crm_owner`, built and proved in phase 3) deletes its records, people, sessions, files (and their stored objects) and settings, and leaves the `tenants` row as `closed` with the name blanked. Its security log stays, readable by no one, until `log-retention` has removed the last rows after 13 months; then the `tenants` row goes too (critic #19; OWNER-DECISIONS D13). |

---

## 11. Configuration and secrets

Read once at boot into a frozen object and checked (lengths, formats, `APP_ORIGIN` is https in production). Secret
values are then deleted from `process.env`. The server refuses to start if anything is missing or weak. `.env.example`
lists names only. No secret ever goes to the browser: a test starts the server with distinctive fake secrets, crawls
every static file and calls every route as each level, and fails if any response contains one.

| Name | Secret | Meaning |
|---|---|---|
| `NODE_ENV` | | `development`, `test` or `production`. |
| `APP_NAME` | | Product name, default "Conroy CRM". |
| `APP_ORIGIN` | | Exact https origin, for example `https://crm.example.com`. |
| `PORT`, `TRUST_PROXY_HOPS` | | Listen port; number of proxies in front (for the client IP). |
| `DATABASE_URL` | yes | `crm_app` login, `sslmode=verify-full`. |
| `JOBS_DATABASE_URL` | yes | `crm_jobs` login. |
| `MIGRATION_DATABASE_URL` | yes | `crm_migrator` login. The deploy step only, never the web process or the scheduled jobs. |
| `MAINT_DATABASE_URL` | yes | `crm_maint` login: the monthly log retention (and, from phase 3, business closure). Cron Job service only (critic #4). |
| `BACKUP_DATABASE_URL`, `BACKUP_ENCRYPTION_KEY`, `BACKUP_BUCKET_*` | yes | Backup job only (separate service). |
| `CRM_DATA_KEYS`, `CRM_DATA_KEY_ID` | yes | AES-256-GCM key ring (`id:base64,...`) and the current key id. Per-purpose subkeys by HKDF: `pwhash`, `totp`, `qbo`, `mail`, `ai`, `billing`. |
| `CRM_HMAC_KEY` | yes | CSRF tokens, rate-limit keys, emailed codes, realm lookups, unsubscribe tokens; assistant user ids are derived from it. |
| `CRM_DB_ASSERT_KEY` | yes | 32+ random bytes. Signs statements for the database entry points (§2). The deploy job loads the same key into the database with `crm_log.set_assert_key()` (the previous key stays valid until the next change, so keys can be rotated without downtime). Held by the web and job processes, never by the browser, never in SQL text. |
| `MAILER`, `MAIL_API_KEY`, `MAIL_WEBHOOK_SECRET`, `MAIL_FROM_DOMAIN` | key, secret | Mail adapter and sending domain. |
| `FILE_STORE`, `FILE_STORE_DIR`, `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | keys | File store adapter. |
| `ANCHOR_STORE_*` | yes | Write-once bucket for security-log anchors (separate account from the main bucket). |
| `BREACH_CHECK` | | `on` (Have I Been Pwned range check) or `off`. |
| `QBO_ENVIRONMENT`, `QBO_CLIENT_ID`, `QBO_CLIENT_SECRET`, `QBO_REDIRECT_URI`, `QBO_WEBHOOK_VERIFIER_TOKEN` | secret, token | Intuit app (phase 5). Endpoints are hard-coded, not configurable. |
| `ANTHROPIC_API_KEY` and `AI_*` | key | Assistant (phase 6); the full list is in AI-ASSISTANT.md §4. `ANTHROPIC_BASE_URL` must be unset. |
| `LOG_LEVEL` | | `info` by default. |
| `STAGING_SIGNUP_ALLOWLIST`, `MAIL_RECIPIENT_ALLOWLIST` | | Staging only: who may sign up, and who may receive email (everything else is held in the outbox). The server refuses to start in production with either set (PREVIEW.md §1). |

Outbound calls go through one `fetch` wrapper with a host allow-list: Intuit's OAuth and API hosts,
`api.anthropic.com`, `api.pwnedpasswords.com`, the mail provider and the bucket endpoint. The server never fetches a
URL a person typed.

Processes run as a non-root user with `node --disallow-code-generation-from-strings --permission
--allow-fs-read=<app> --allow-fs-write=<tmp>` (no child processes, workers or native add-ons).

---

## 12. Backups and restore (summary; controls and tests in THREAT-MODEL.md)

- Supabase daily backups (7 days on Pro). Point-in-time recovery (about 2 minutes of data at risk, 7 days) is
  recommended once paying businesses rely on the CRM (about US$100 a month).
- A nightly logical dump by `crm_backup` (or the host admin role if the host does not allow a `BYPASSRLS` role),
  encrypted with a key that the web server does not hold, kept 35 days in a separate write-once bucket, monthly copies
  for 12 months.
- Supabase does not keep passwords of custom roles in daily backups: after a restore, set new passwords for the
  `crm_*` logins, load `CRM_DB_ASSERT_KEY` again (`crm_log.set_assert_key`), rotate the context key
  (`crm_log.rotate_context_key()`), delete all sessions, and run the role check and `crm_log.verify()` against the
  latest outside anchor for every business.
- A quarterly restore drill into a scratch project, target 4 hours.

---

## 13. Logging and health

- One JSON line per request: time, request id, route name (not the raw path), status, duration, business id, person
  id. No bodies, cookies, tokens, codes or secrets (redaction list plus a test).
- `GET /healthz` answers `200 ok` with no details. It checks the database with `SELECT 1` and the leader lock state.
- Errors to the browser carry only a code and the request id.

---

## 14. Performance targets

- Pages usable on a mid-range phone over 4G in under 2 seconds. The shell and modules are cached forever under a
  versioned path (`/v/<build hash>/js/...`, the hash computed at boot from the files), so ES-module imports need no
  build step.
- API p95 under 300 ms for lists of 50 rows. All tenant queries use indexes that start with `tenant_id`.
- Password hashing: scrypt `N=2^17, r=8, p=1` (about 0.5 s, 128 MB), at most 2 at once per process; extra sign-ins wait
  in a short queue or get "busy, try again". Benchmarked on the production host before launch.

---

## 15. Hosting recommendation

### 15.1 Recommendation

**Supabase for the database and files, Render for the Node server, both in US East (Virginia).**

- **Aligned with the Meet Conroy server.** Its design ([apps/meet-conroy-server/docs/DESIGN.md](../../meet-conroy-server/docs/DESIGN.md)
  §11) recommends Supabase. The CRM uses the **same Supabase organisation** (one bill, one dashboard, one Pro plan),
  but its **own project**, so the two databases are separate: a mistake in one app can never touch the other's data.
- **Why the CRM also needs Render.** The CRM is a long-running Node server: it holds database connections, listens
  for live events, runs the 15-minute QuickBooks sync and the reminder jobs, and hashes passwords with 128 MB of memory.
  Supabase Edge Functions are short-lived Deno functions, which suit the Meet Conroy server but not this. Render runs
  a Node service from the repository with managed TLS, health checks and zero-downtime deploys. Nothing to patch.
- **One host for both servers, if wanted.** The Meet Conroy server also has a Node entry point (`entry/node.mjs`). If
  its team agrees, it can run as a second Render service later, so both servers live in one Render account and both
  databases in one Supabase organisation.
- **US East** is the closest large region to Jamaica and the Caribbean (the first users), and matches Supabase's and
  Render's Virginia regions, so the server and database sit side by side.
- **Not Supabase Auth or the Supabase Data API.** The CRM's own sign-in carries the spec's owner controls. The Data API
  (automatic REST) is turned off for this project, so the database has no public API at all: the owner's "hide all
  API".

### 15.2 Steps

1. **Supabase.** In the existing Meet Conroy organisation (or a new one) on the Pro plan, create project
   `conroy-crm-prod`, region East US (North Virginia), Small compute. Save the database password in the owner's password
   manager.
   - Check the database version: the project must run **PostgreSQL 16 or later** (`SELECT version()`); the schema
     uses PostgreSQL 16 grant options (`WITH INHERIT FALSE, SET TRUE`). CI runs the proof and the tests on the same
     major version the project runs, and a host upgrade is tested on staging first (critic #17).
   - Project settings: **turn off the Data API**; enforce SSL; under Network Restrictions, allow Render's published
     outbound addresses for the Virginia region and the operator's own address. That list only narrows who can try:
     the addresses are shared with other Render customers. The real protection is TLS `verify-full` plus a long random
     password for every login, and CONNECT on the database only for the CRM's own logins (critic #17, #18). A dedicated
     static outbound address is the upgrade if wanted.
   - Run `tools/migrate.mjs` once as the `postgres` admin: it creates the `crm_*` roles, grants itself `SET` on
     `crm_owner`, `crm_auth` and `crm_log_owner` for the run, applies the migrations, loads `CRM_DB_ASSERT_KEY`, and
     revokes its own `SET` at the end (schema check (g) fails otherwise). Set long random passwords (32+ characters)
     for `crm_app`, `crm_jobs`, `crm_migrator`, `crm_maint` and `crm_backup`. `crm_auth` and `crm_log_owner` never get
     a password or login.
   - Render's network is IPv4, so connect through Supabase's shared pooler in **session mode** (port 5432). It keeps
     one server connection per client connection, so the sealed per-transaction context, the connection-bound
     signatures and `LISTEN` work. (The direct
     connection needs IPv6 or the IPv4 add-on.) Check at setup that custom roles connect through the pooler.
   - Storage: create a **private** bucket `crm-files` and S3 access keys for the server.
2. **Render.** Create a Web Service from the repository, root `apps/conroy-crm`, runtime Node 24, region Virginia,
   **Standard** plan (2 GB memory). Build: `npm ci --ignore-scripts`. Start: `node --permission ... server/index.js`.
   Health check `/healthz`. Secrets in an environment group (never in the repository).
   - Add the custom domain (for example `crm.<owner's domain>`); Render issues the TLS certificate.
   - Create a **Cron Job** service for the nightly encrypted backup and the monthly log retention. Only it holds
     `BACKUP_*` and `MAINT_DATABASE_URL`. `MIGRATION_DATABASE_URL` lives only in the deploy step.
3. **Backup and anchor buckets.** In a separate account (Backblaze B2 or Cloudflare R2), create two buckets with object
   lock (write-once): one for nightly dumps, one for security-log anchors.
4. **Email.** Create the provider account, add the sending subdomain `mail.<domain>` with SPF, DKIM and DMARC
   (`p=none` while watching, then `quarantine`, then `reject`). Set the bounce webhook.
5. **Intuit (phase 5).** Development keys for staging with the sandbox. Production keys after the app assessment
   (OWNER-DECISIONS.md).
6. **Anthropic (phase 6).** A dedicated workspace and key with a monthly spend limit.
7. **Staging.** A second Supabase project (`conroy-crm-staging`, Micro) and a second Render service, on
   `staging.crm.<domain>`. Each phase is shown there first (PREVIEW.md).
8. **Before launch:** benchmark scrypt on the Render instance; run the restore drill; turn on HSTS preload.

### 15.3 Monthly cost (US$)

Supabase figures are from Supabase's own documentation (its public GitHub repository, read 12 December 2026). The
Supabase Pro price and the other providers' prices are from memory and must be checked on their pricing pages before
buying; this session could not open those pages.

| Item | Cost a month | Note |
|---|---|---|
| Supabase Pro plan (organisation) | 25 | Shared with the Meet Conroy server if in the same organisation. Includes US$10 of compute credit. |
| CRM production database (Small, 2 GB) | about 15 | Micro (about 10) is enough at the start. |
| CRM staging database (Micro) | about 10 | |
| Point-in-time recovery, 7 days | about 100 | Recommended once paying businesses rely on it. Optional at launch. |
| Render web service, Standard (2 GB) | about 25 | |
| Render staging service | about 7–25 | Starter works with one password hash at a time. |
| Render cron job (backups) | about 1–3 | |
| Mail provider | about 0–15 | Depends on volume. |
| Backup and anchor buckets | about 1–5 | |
| Domain name | about 1–2 | |
| **Total before point-in-time recovery** | **about 75–110** | |
| **Total with point-in-time recovery** | **about 175–210** | |
| Claude API (phase 6) | about 4 per seat at typical use; about 15 per seat if everyone uses the default limits fully | AI-ASSISTANT.md §9.4. A monthly cap per business protects the margin. |
| Intuit | 0 | Builder tier, up to roughly 150 connected businesses (read-call allowance). |

### 15.4 Alternatives considered

| Option | For | Against |
|---|---|---|
| Render only (Render Postgres + a bucket elsewhere) | One vendor for the CRM | Splits the CRM from the Meet Conroy data account; files still need a bucket. |
| Fly.io + Supabase | Cheap small machines | More hands-on (command-line deploys, machine management). |
| A rented virtual server | Cheapest | The owner would be responsible for patching, backups and TLS. Not recommended for this security bar. |

---

## 16. Changes after the design review

The design critic loaded `schema.sql` on a fresh PostgreSQL 16.15 cluster (69 tables, 88 policies, catalogue checks
passing) and attacked it as the real logins. Every cross-business check passed. It then listed findings. The copy of
its report that reached this revision was cut off after the second "must" finding, so the rows below marked
"reconstructed" come from the report's proof notes and its coverage table (every "partial" or "missing" entry), not
from finding text. All of them are treated as must or should and fixed.

**Result of the revision:** `schema.sql` loads with `ON_ERROR_STOP=1` on PostgreSQL 16.15 (75 tables: 71 in `crm`, 4
in `crm_log`; 182 policies; 78 functions, 41 of them `SECURITY DEFINER`; 45 triggers); its own catalogue checks
(PART 14, (a)–(l)) pass; and the design proof `docs/rls-proof.js` passes 187 of 187 checks, attacking as `crm_app`,
`crm_ai_reader`, `crm_jobs`, `crm_migrator`, `crm_maint` and a superuser.

**Second pass (rows 32 onward).** The full critic report (20 findings, 70 coverage rows) was then read in full and every
finding and every "partial" coverage row checked against the documents, the schema and the proof. Rows 1–31 already
resolved findings #1, #2, #6, #7, #8, #12, #13 and #16; the rows below close what was still open, cite the finding as
"critic #N", and name the proof check that holds each new database rule.

| # | Finding | Source | Fix | Where |
|---|---|---|---|---|
| 1 | A download could skip the fresh code: a 5-minute reuse window, sign-in counted as fresh, a 60-minute onboarding window, and a password instead of a code for people without two-step | critic, must | Every download needs a single-use grant (`crm.step_up_grants`) bound to the session, route and filter hash, 2 minutes, deleted in the same transaction as the `data.downloaded` row. Sign-in never counts; no onboarding window. Settings: a 10-minute window (`sessions.settings_fresh_until`) that only `crm.grant_step_up('settings')` opens, after a code. The code is always a code: emailed 6-digit (`crm.email_codes`, HMAC, 10 min, 5 tries, 3 sends per 15 min, session-bound) until two-step is on. Guard triggers refuse settings, branding, rules, team and logo writes without the fresh flag | schema PART 4, 11b (`grant_step_up`), 11d; API §0, §2.1, §3.10; PERMISSIONS §5.7; UI §3.7; THREAT T24 |
| 2 | "Reset two-step sign-in" handed the account to whoever held the password | critic, must | `crm.reset_two_step` always sets a new temporary password (72 h, must change), deletes the secret and recovery codes and ends all access; the person is emailed; enrolling from a restricted "set up two-step" session needs an emailed code; playbook rewritten (Pause → reset with new temporary password → hand over in person → unpause) | schema 11b; API §4.1, §4.2; UI §3.5, §13.3; THREAT T12, §7 |
| 3 | The person should be emailed whenever someone else resets their password or two-step | critic, must (text cut off) | Security notice email on both actions, without the password | API §4.1; UI §13.3 |
| 4 | `crm_app` could switch business mid-transaction with `set_config` | critic proof | The database makes the request context: `crm.begin_request(cookie)` hashes the cookie, checks the session, computes permissions and scope, and seals `crm.ctx` with an HMAC bound to the backend pid and the transaction, under a key in `crm_log.keys` that SQL cannot read. Other entry points take statements the server signs with `CRM_DB_ASSERT_KEY` (bound to pid and minute). Edited, forged or copied contexts read as "no context" | schema PART 1, 5b, 11b; §2; THREAT T2, T4, T56 |
| 5 | In a rep's context the database accepted: own level set to Full, the owner's sessions deleted, required two-step turned off, reps granted `data.download` | critic proof | Guard triggers (`crm.require_perm`, `crm.require_fresh`) on tenants, settings, rules, per-person overrides, memberships, users, branding files, "looked after by" and deletions; sessions and devices: own rows (or `team.manage`, never the owner unless you are the owner); credentials only through `crm.set_credentials` and `crm.reset_two_step` with signed statements | schema 11d, PART 12; PERMISSIONS §2, §10; THREAT T26, T27a |
| 6 | The assistant's reader role read balances and QuickBooks documents | critic proof | Balances moved to `customer_balances`; RESTRICTIVE accounting policies (`accounting.view`) and scope on `customer_balances` and `qbo_documents`; the assistant's tool transaction starts with `crm.begin_request` | schema PART 12; AI-ASSISTANT §6.1, §6.3; THREAT T41 |
| 7 | Files linked to another rep's customer were visible | critic proof | Scope policy on `files` (attached record must be in scope; business-wide files such as the logo stay visible); both-or-none check on the attachment columns | schema PART 3, 12; PERMISSIONS §3.2 |
| 8 | `crm_app` kept TEMP on the database | critic proof | TEMP and CREATE revoked from PUBLIC on the database; CREATE revoked on `public`; default privileges revoke EXECUTE from PUBLIC | schema PART 0, 1 |
| 9 | Deleting a person's sessions left pending sign-ins, trusted devices and open streams | critic proof, coverage | `crm.auth_end_access` deletes sessions, pending sign-ins, devices, step-up grants, email codes and reset tokens; a trigger runs it when a membership becomes paused or deactivated; a sessions trigger sends `signed_out`; streams re-check every 60 s | schema 11b, 11d; API §2.3, §4.1; THREAT T17, T27 |
| 10 | A rep allowed `customers.reassign` was refused by the scope WITH CHECK when handing customers away | critic proof | `crm.reassign_customers` (checked definer function: permission, caller's scope, receiver active and, for managers, in their departments); the route uses it | schema 11c; API §3.1; PERMISSIONS §5.1 |
| 11 | The deploy login could turn off the log's protections, rewrite and re-chain it, and verify still said "intact" | critic proof | The log moved to schema `crm_log`, owned by `crm_log_owner` (NOLOGIN, no members); anchors every 5 minutes to a write-once bucket; `crm_log.verify(anchor)` reports `anchor_mismatch` after any re-chain (proved with a superuser re-chain) | schema PART 6; §10; API §4.3; THREAT T32 |
| 12 | Idle time locked the session (unlock by password for up to 12 h) instead of signing out | reconstructed (coverage) | Idle time deletes the session (`begin_request` returns `timed_out`); no unlock route or screen | schema 11b; API §0, §2.1; UI §3.7; THREAT T16, T17; OWNER-DECISIONS D11 |
| 13 | 100 wrong codes switched two-step off | reconstructed (coverage) | The person is paused; the owner or the last active Full-access person gets a 24-hour code lock (recovery codes still work); alert `two_step_locked` | schema 11b (`note_code_failure`); API §4.2; UI §3.3; THREAT T10 |
| 14 | "Trust this device" was ambiguous | reconstructed (coverage) | Removed. The device cookie is automatic, only gives the person's own device its own counter and new-device emails, and never skips the code | schema `trusted_devices` comment; API §4.2; UI §3.3; THREAT T7 |
| 15 | The 2 MB limit was applied to the browser's PNG, so a valid 2 MB JPG could be refused | reconstructed (coverage) | 2 MB checked on the original file in the browser; the server takes the converted PNG up to 6 MB and records the original type and size | §4.2; API §2.2; schema `files.bytes`; UI §2.2; THREAT T28 |
| 16 | Branding in emails, the CSV file name and the print layout was not tested | reconstructed (coverage) | Tests `e2e.branding_in_emails`, `downloads.csv_filename_has_business_slug`, `e2e.print_layout_has_logo_name_accent` | §4.1; PHASES |
| 17 | List and search paging were not counted by the unusual-activity check | reconstructed (coverage) | `access_hourly.weighted` = opens + listed rows / 10; threshold uses it | schema PART 6; API §0, §4.3; THREAT T25 |
| 18 | Operations had `team.view` (names) and `products.manage` On, against "no team or settings" | reconstructed (coverage) | Both Off by default; a base key `people.pick` gives names for pickers only | schema `permission_defaults`; PERMISSIONS §4.1, §4.4, §5 |
| 19 | The assistant's context lacked scope; conversations and drafts were private only in route code | reconstructed (coverage) | Tool transactions use `begin_request(cookie, 'passive')`, then `SET TRANSACTION READ ONLY` and `SET LOCAL ROLE crm_ai_reader`; privacy policies on conversations, messages and drafts | AI-ASSISTANT §6.1, §6.3, §8.2; schema PART 12 |
| 20 | Removing sample data needed a confirm box and a code, against "one-click" | reconstructed (coverage) | One tap; the bar states what goes; logged | API §3.10; UI §2.5; PERMISSIONS §5.7 |
| 21 | A won deal that also recorded a sale made two QuickBooks documents | reconstructed (coverage) | One document per won deal: the sale's invoice; an estimate setting still makes the estimate and links it; test `qbo.won_deal_with_sale_makes_one_invoice` | API §3.5; PHASES phase 5 |
| 22 | No per-person access ("each person gets the access they need") | reconstructed (coverage) | `person_permission_overrides`, applied by the database after level rules; route `PUT /api/team/people/:id/access`; person page switches | schema PART 4; API §4.1; PERMISSIONS §4.5; UI §13.3 |
| 23 | Seats counted paused people, against "seats = active people"; no tests | reconstructed (coverage) | Active people only; tests `plan.seats_count_active_only`, `plan.monthly_total_25_per_seat`, `e2e.plan_seats_and_total` | OWNER-DECISIONS D8; API §4.3; UI §14; PHASES phase 3 |
| 24 | No test for "open another account" | reconstructed (coverage) | `e2e.open_another_account_and_switch` in phase 1 | PHASES; PHASE-1-BRIEF |
| 25 | The branded sign-in page showed the product name | reconstructed (coverage) | Removed; test `wording.product_name_only_signup_and_email_footer` | UI §3.1 |
| 26 | No test for "never the word free" | reconstructed (coverage) | `wording.no_free_word` over screens, emails, guide and translations, in every phase's gate | PHASES gate; UI §19 |
| 27 | "QuickBooks" was widened to "or its file layout" | reconstructed (coverage) | Only as "QuickBooks Online", naming Intuit's product: the connection screens and the downloads made to be brought into it (spec §5); test `wording.quickbooks_only_names_qbo` | UI §15, §19; PHASES phase 5 |
| 28 | Lead statuses had no dedicated test | reconstructed (coverage) | `leads.status_new_contacted_qualified_lost`, `e2e.lead_statuses` | PHASES phase 2 |
| 29 | Sign-up answered an existing email with a "same-looking" 409, which still reveals registered emails | found while fixing | Always `202` with a cookie and the same timing; nothing created for an existing email; that address is told | API §2.1; §3.2; UI §2.1; THREAT T14 |
| 30 | Email confirmation by link did not block, and emailed step-up codes need a confirmed address | found while fixing | A 6-digit code at sign-up (step 1b) before anything else works (restricted `verify_email` session) | §3.2; API §2.1; UI §2.1; OWNER-DECISIONS D11 |
| 31 | The unsubscribe link acted on GET, so mail scanners could unsubscribe people | found while fixing | GET shows a page; POST acts (RFC 8058 one-click uses POST) | §6.2; API §1 |
| 32 | 100 wrong codes in a row ended in a 24-hour lock for the owner, after which guessing could go on; the database did not stop a password-only session for a person with two-step, and a temporary password still produced a full session after the code | critic #3 (must) | The authenticator is locked with no end date (`two_step_locked_until = infinity`) until a recovery code or a reset (owner: recovery code or platform support, D14); everyone but the owner and the last active Full-access person is also paused; event renamed `authn.two_step_locked_by_failures`. `crm.create_session` refuses any session for a person with two-step unless it replaces that person's own session that passed two-step (rotation); `crm.begin_request` holds a person with a temporary password to `change_password`. Proof section 25 (owner locked, staff paused and locked, alert, TOTP refused, password-only full and set-up sessions refused, recovery code opens, rotation allowed) and section 26 | schema 11b (`note_code_failure`, `create_session`, `begin_request`); API §4.2, §8; UI §3.3; THREAT T10, §7; OWNER-DECISIONS D11, D14; PHASES phase 3; PHASE-1-BRIEF §2, §4, §9.3 |
| 33 | The deploy login ran the log retention, anchors were every 5 minutes, and nothing reported a switched-off log protection | critic #4 (must) | New login `crm_maint` (EXECUTE on `crm_log.purge_expired()` only, CONNECT, nothing else); EXECUTE taken from `crm_migrator`; anchors every minute for heads that moved; tripwire `crm_log.integrity_check()` (granted to `crm_jobs`) run every minute and at boot; schema checks (k), (l). Proof sections 21 and 23 (`crm_migrator` refused the purge; `crm_maint` may purge but cannot read the log, customers, keys or heads; tripwire clean, then reports a disabled log trigger, unforced RLS and a new `crm_log_owner` member, then clean again) | schema PART 0, 6, 13, 14; §0, §10, §11, §15.2; API §4.3; THREAT T32, §6; PHASE-1-BRIEF §3, §4, §7, §9 |
| 34 | "Sign out everywhere" left unused email-change links, and other device cookies when the current session was kept | critic #5 (must) | `crm.auth_end_access` deletes unused `email_tokens` and `password_reset_tokens` every time, and with a kept session deletes every device cookie except that session's own. Proof section 27 | schema 11b; THREAT T17; PHASE-1-BRIEF §2, §9.3 |
| 35 | A rep allowed to reassign could not hand leads or deals away; a rep or manager could hand a deal on their own customer to anyone with a direct UPDATE, because deals stay visible through their customer | critic #10 (should), found while proving | `crm.reassign_records('lead'/'deal', ids, to)` with the `reassign_customers` checks (open deals only; their open follow-ups move); `guard_owner_change` lets a direct change name only an active person inside the caller's own scope; routes `POST /api/leads/reassign`, `POST /api/deals/reassign`. Proof sections 8–10 | schema 11c, 11d, 13; API §3.4, §3.5; PERMISSIONS §4.1, §5; THREAT T27b; PHASES phase 2–3 |
| 36 | "One QuickBooks document per won deal" was only a route rule | critic #11 (should); spec conflict noted | `qbo_outbox.deal_id` (trigger-filled from the deal or the sale's deal, app value ignored) and unique index `qbo_outbox_one_document_per_deal` (one invoice, one estimate per deal unless cancelled); `qbo_links` already allows one Invoice and one Estimate link per deal. Rule: invoice → the sale's invoice; estimate → estimate, then the sale's invoice made from it; nothing → the sale's invoice (spec §5: recorded sales become invoices; the reviewer's "estimate only / nothing" is in D12 for the owner). Proof section 28 | schema PART 9; §7; API §3.5; THREAT T38; OWNER-DECISIONS D12; PHASES phase 5 |
| 37 | Assistant list results were "not counted"; no cap on list paging; no log event for bulk listing | critic #9 (should) | Assistant list rows count as listed rows (10 = 1 open), written by the server after the read-only tool transaction; 100 list or search pages a person an hour (`429`), first refusal logs `record.listed_bulk`; tests `anomaly.list_page_cap_and_listed_bulk_logged`, `ai.list_results_counted` | AI-ASSISTANT §6.1; API §0, §4.3, §8; THREAT T25; PHASES phase 3, 6 |
| 38 | The guide and the assistant used the product name; neutral sign-in pages undecided; "QuickBooks" wording not confirmed | critic #14 (should); spec conflict noted | The guide, system prompt and neutral pages (`/sign-in`, `/reset`, `/email-change`) show no product name; the spec's "QuickBooks' import layout" downloads keep "Spreadsheet to bring into QuickBooks Online" until the owner chooses (D16) | AI-ASSISTANT §5.1, §5.5; UI §3.2, §16, §19; OWNER-DECISIONS D16 |
| 39 | Removing sample data had no Undo | critic #15 (should) | One tap, then 10 seconds with **Undo**; the DELETE is sent when the time ends or with `keepalive` when the page is left; test `e2e.sample_data_remove_one_tap_with_undo` | API §3.10; UI §2.5; PHASES phase 2 |
| 40 | The host's PostgreSQL version was not stated; Render's shared outbound addresses were treated as a boundary | critic #17 (should) | The Supabase project must run PostgreSQL 16 or later (checked at setup; CI uses the same major); the database's protection is TLS `verify-full` plus long random passwords and CONNECT only for the CRM's logins; the address list only narrows who can try | §15.2; THREAT T31, §6, §8; PHASE-1-BRIEF §3, §7.7 |
| 41 | PUBLIC could connect to the database; the log hashed `host(ip)`, which drops the prefix | critic #18 (nice) | `REVOKE CONNECT ... FROM PUBLIC`, CONNECT granted to the CRM logins only (check (k)); `crm_log.canonical` hashes `ip::text`. Proof sections 23 (a non-CRM login cannot connect) and 24 (a /32 to /8 change breaks the chain; putting it back restores it) | schema PART 0, 6, 14; THREAT T31, T32; PHASE-1-BRIEF §4, §7.9, §9.3 |
| 42 | Sign-in page images were cached as `public, immutable`; the manifest link lacked `crossorigin`; the closure job was undefined | critic #19 (nice) | `Cache-Control: private, max-age=86400` on `/s/` images; `crossorigin="use-credentials"` on the manifest link; closure job defined (through `crm_maint`, log kept 13 months, function built in phase 3) | API §1; UI §20; §10; OWNER-DECISIONS D13; PHASES phase 3; PHASE-1-BRIEF §3, §5.1 |
| 43 | Add staff still tells a Full-access person that an email has an account elsewhere; B could see another business's bounce as "suppressed"; Operations defaults unconfirmed | critic #20 (nice) | Same answer for every refusal, 5 refusals per business a day, each logged (`team.person_add_refused`), listed as a residual risk; status shows only "Email delivered / not delivered"; Operations defaults put to the owner in D12 | API §4.1, §8; UI §13.2; THREAT §6; OWNER-DECISIONS D12 |
| 44 | A sales rep's own context could create a department, write the assistant settings or start an assistant conversation as someone else, according to the critic's coverage notes | critic #7, #13 (already fixed by rows 5 and 19) | No change to the rules; proof checks added so they stay fixed (section 8: department insert refused, QuickBooks connection update touches 0 rows, assistant settings insert refused, no other person's conversations visible, conversation as someone else refused) | rls-proof.js section 8 |
| 45 | PHASE-1-BRIEF promised a "byte-for-byte" `0001_phase1.sql` that could not load: the files scope policy named phase-2 tables, and the PART 12g permission loop and PART 13's grants mixed phase-1 tables with later ones, so the migration test could not pass as written. Also: §7.7's timeouts differed from the roles', the manifest path was wrong, and the brief said only "PostgreSQL 16" | verifier (should), after rows 32–44 | schema.sql marks each statement in a phase-1 PART that waits for a later phase (`[from phase N]`) or that every migration repeats (`[each phase]`); 12g is one block per phase; PART 13's grants are split by phase; `files.scope` is made in a phase-1 form (unattached files only), which phase 2 drops and replaces with the whole rule. 0001 is cut by rule (`tools/cut-migrations.mjs`) and compared by catalogue, not text. Proof section 30: the cut 0001 loads alone in one transaction, has the 37 tables, no function body names a later table, its catalogue equals the phase-1 objects of schema.sql with only `files.scope` different, sign-up works on it and a file pointing at a record is refused; with the later statements on top, the whole catalogue equals schema.sql. §7.7 gives the role timeouts (10 s, 120 s, 600 s; the pools do not override them); the manifest link is `/api/brand/manifest.webmanifest`; the brief and PHASES say "16 or later, the host's major version" | schema header, PART 12g, 12j, 13; rls-proof.js §30; PHASE-1-BRIEF §1, §3, §4, §7.7, §9, §10; PHASES phase 0 |

Earlier decisions that did not change: one email = one account; departments as teams with managers; Enterprise at
US$25 a person a month; the stack (Node 22/24, PostgreSQL 16, vanilla ES modules, `pg@8.23.1` as the only database
dependency); the mailer and file-store ports.
