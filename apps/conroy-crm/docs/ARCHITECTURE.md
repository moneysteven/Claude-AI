# Conroy CRM: architecture

Design, 12 December 2026. A new multi-business CRM web app in `apps/conroy-crm/`.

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
   auth/        sessions, passwords (scrypt), TOTP, recovery codes, step-up, permissions, scope
   services/    customers, leads, deals, activities, tasks, sales, reports, retention, team, branding, settings
   db/          pool + tx(ctx): sets tenant, user and scope per transaction; migrations
   audit/       security log writer, unusual-activity check
   ports/       mailer, file store, clock, ids, breach checker, AI client, QuickBooks client
   jobs/        scheduler (leader lock): reminders, QuickBooks sync and outbox, retention, anchors, clean-up
   events/      LISTEN crm_events -> Server-Sent Events to the right business's open pages
        |                      |                      |                        |
        v                      v                      v                        v
 PostgreSQL 16           File store (private)     Mail provider (HTTP)    Outside services (allow-list)
 (Supabase project)      S3-compatible bucket     sending domain with      Intuit OAuth + Accounting API
 roles: crm_app,         keys t/<tenant>/...      SPF, DKIM, DMARC         api.anthropic.com
 crm_jobs, crm_ai_reader                                                   api.pwnedpasswords.com
```

**Code layout** (no build step; the server and the browser share small pure modules from `shared/`):

```
apps/conroy-crm/
  server/
    index.js              boot: load and check config, check DB role, start http + events + jobs
    config.js             reads env once, validates, freezes, deletes secrets from process.env
    http/                 server.js, router.js, headers.js, csrf.js, ratelimit.js, body.js, schema.js, errors.js
    auth/                 sessions.js, passwords.js, totp.js, recovery.js, stepup.js, permissions.js, scope.js
    db/                   pool.js, tx.js, migrate.js, migrations/0001_phase1.sql ... 0006_phase6.sql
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
  tools/                  pg-test-cluster.js, migrate.mjs, backup.mjs, verify-log.mjs, ai-usage-report.mjs
  package.json            "type": "module", engines node >= 22, exact versions, package-lock.json committed
  .env.example            names only
```

**Dependencies (each pinned to an exact version, at least 14 days old, installed with `npm ci --ignore-scripts`):**

| Package | Where | Why it is needed | Why not something else |
|---|---|---|---|
| `pg@8.23.1` | server | The PostgreSQL driver (accepted by the brief). Proved with `set_config(..., true)` per transaction. | Writing a Postgres wire client is not worth the risk. |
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
| 6. Body | Streamed with the route's cap (JSON 100 KB, CSV 5 MB, logo 2 MB, photo 5 MB). JSON keys `__proto__`, `constructor`, `prototype` refused. Strict schema: types, lengths, allowed values; unknown fields refused. | `413`, `400 invalid_input` |
| 7. Session | Cookie → SHA-256 → one transaction: look up the session by hash (`app.token_hash`), then set `app.tenant_id` and load the person, business, settings and rules. Checks: business active; person active (paused → `423`); 12-hour limit; idle limit (→ locked, "Welcome back"); restrictions (must change password, must set up two-step). Activity time is updated at most once a minute, never for passive calls (`X-CRM-Passive: 1`). | `401 signed_out`, `423 paused`, `403 password_change_required`, `403 two_step_setup_required`, `401 locked` |
| 8. CSRF token | `X-CRM-CSRF` must equal `HMAC(CRM_HMAC_KEY, "csrf|" + session hash)`, compared in constant time. | `403 csrf` |
| 9. Context | A frozen `ctx`: `tenantId, userId, level, isOwner, permissions (Set), scope {mode, users, unassigned}, teamIds, steppedUpAt, twoStepOk, sessionRef, requestId, ip, currency, timeZone, locale`. This is the only way to reach the data layer. | — |
| 10. Permission | `route.perm` must be in `ctx.permissions` (`403 not_allowed`, which reveals no record). Step-up routes need `steppedUpAt` within 5 minutes. | `403 not_allowed`, `403 step_up_required` |
| 11. Handler | Calls services with `ctx`. `db.tx(ctx, fn)` opens a transaction and runs one statement that sets `app.tenant_id`, `app.user_id`, `app.scope`, `app.scope_users`, `app.scope_unassigned` with `set_config(..., true)`. Services also write `tenant_id = $1` and the scope condition in every query. A record outside scope is simply not found. | `404 not_found` (same body and timing as missing) |
| 12. Audit | Inside the same transaction: `audit(q, ctx, event, target, detail)` inserts into `security_log`, which chains it. An action and its log row commit together. Denials and failed sign-ins are written in their own transaction, so a rollback cannot erase them. | — |
| 13. Respond | Output built from the route's allowlist for the person's level (never `SELECT *` to JSON). Money as integer minor units plus currency; dates ISO. Header `X-CRM-Brand-Version`. One structured log line with no bodies, secrets redacted. | `500 server_error` with only the request id |

Sketch of the data-layer entry point:

```js
// server/db/tx.js
export async function tx(ctx, fn) {
  if (!ctx?.tenantId) throw new Error('tenant context required');      // fails before any SQL
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query(
      `SELECT set_config('app.tenant_id', $1, true), set_config('app.user_id', $2, true),
              set_config('app.scope', $3, true), set_config('app.scope_users', $4, true),
              set_config('app.scope_unassigned', $5, true)`,
      [ctx.tenantId, ctx.userId ?? '', ctx.scope.mode, ctx.scope.users.join(','), ctx.scope.unassigned ? 'on' : '']);
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
  finally { c.release(); }                                                // settings vanish at COMMIT/ROLLBACK
}
```

At boot the server runs `SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user` and checks it owns
no table. If anything is unsafe it refuses to start.

---

## 3. The multi-business model

### 3.1 Tenant = business

- One row in `crm.tenants` per business. Every business table carries `tenant_id`.
- **The tenant comes only from the session row.** No route takes a business id. No subdomain or header chooses it.
- One email = one account = one business (spec part B). `users.email_norm` is unique across the platform.
- **"Open another account"** (account menu): explains "Use a different email address", signs out of this business on
  this device, and opens sign-up. The sign-in page lists "Your accounts on this device" so people can switch back.
  The device stores only the businesses' sign-in links and names (not secret), never tokens.

### 3.2 Sign-up (one transaction)

1. The server makes a new `tenant_id`, sets `app.tenant_id` to it, and inserts the business with its country, currency,
   time zone, a slug from the name and a sign-in link (§3.3).
2. It inserts the owner's `users` row (password hashed, then sealed) and `memberships` row (Full access, owner).
3. It inserts the default settings, plan (Enterprise, US$25 per seat), pipeline with stages (New, Talking, Quote sent,
   Negotiating), won and lost reasons, lead sources and customer types.
4. It writes `authn.signup` and `tenant.created` to the security log, queues the "confirm your email" message, and
   creates the session. The page moves on to "Add your logo".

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
| App filter | `tenant_id = $1` in every statement; data layer throws without a tenant | `db.tx_requires_tenant` |
| Business policy | RLS enabled and forced on every table with `tenant_id`; no context → no rows | `rls.coverage`, `rls.no_context_zero_rows`, `rls.cross_tenant_matrix` |
| Composite foreign keys | `(tenant_id, x_id)` everywhere; one business can't point at another's row | `rls.composite_fk`, schema check (b) |
| Access scope | RESTRICTIVE policies for reps and managers | `rls.scope_*` |
| 404 for not yours | Same body and timing as missing | `api.other_business_id_is_404` |
| Files | Keys `t/<tenant_id>/...`; the store refuses any other prefix; files served only through signed-in routes | `store.refuses_other_prefix` |
| Jobs | One transaction per business with its own context | `jobs.one_tenant_per_tx` |
| Live events | Payload has ids only; each server sends an event only to that business's connections | `events.never_cross_business` |
| Assistant | Same `ctx`; read-only role; no business data in the shared prompt | AI-ASSISTANT.md §13 |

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

### 4.2 The logo pipeline

1. **Browser.** Accepts PNG, JPG or SVG up to 2 MB. It draws the file onto a canvas fitted inside 1024 × 1024 (keeps
   proportions, transparent padding) and exports one PNG. SVG is drawn as an image, which browsers run without scripts
   or outside fetches. If a browser cannot draw an SVG, the page asks for PNG or JPG.
2. **"Skip: make a logo from my initials".** The browser draws up to two initials ("Ocean Grill" → "OG") in a rounded
   square of the chosen colour, with white or near-black letters (whichever reads better), and uploads it the same way.
   One upload path for both.
3. **Server** (`POST /api/brand/logo`): checks the PNG signature, chunk CRCs, size (1–1024 px), 8-bit RGB or RGBA,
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
and `rules` (the access rules changed, or the first limited user was added).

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
  `List-Unsubscribe-Post`) turns off only this email.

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
  Name, invoice by DocNumber or our `[crm:<id>]` memo marker). The link table is unique both ways. Result: **no
  duplicate customers or invoices.**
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
transaction with that business's context (scope `all`, actor "system"), connected as `crm_jobs`.

| Job | When | What |
|---|---|---|
| `mail-sender` | every 30 s | Send queued emails (§6.1). |
| `reminders` | every 5 min | Daily reminder emails at each business's local hour (§6.2). |
| `qbo-scheduler` | every 1 min | Pick businesses due for the 15-minute pull or marked dirty; run pulls (§7). |
| `qbo-outbox` | every 30 s, and on `NOTIFY qbo_outbox` | Push queued CRM changes to QuickBooks (§7). |
| `qbo-reconcile` | nightly, 02:00 business time | Open invoices and balances check; token keep-alive. |
| `retention` | nightly, 03:00 business time; and after each sale | Recompute customer statuses and the month's snapshot (phase 4). |
| `anomaly-baseline` | nightly | Recompute each person's unusual-activity threshold. |
| `security-anchor` | hourly | Write each business's log head (seq, hash) to the write-once anchor store. |
| `seats` | daily | Store the day's active seat count. |
| `cleanup` | hourly | Expired sessions, sign-in tokens, rate counters, temporary files, assistant drafts and conversations; Recently deleted older than 30 days; raw record-access rows older than 2 days. |
| `log-retention` | monthly | Remove security-log rows older than 13 months (as `crm_owner`, through the migrator login, in the backup job's process, not the web server). |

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
| `MIGRATION_DATABASE_URL` | yes | `crm_migrator` login. Deploy and maintenance jobs only, never the web process. |
| `BACKUP_DATABASE_URL`, `BACKUP_ENCRYPTION_KEY`, `BACKUP_BUCKET_*` | yes | Backup job only (separate service). |
| `CRM_DATA_KEYS`, `CRM_DATA_KEY_ID` | yes | AES-256-GCM key ring (`id:base64,...`) and the current key id. Per-purpose subkeys by HKDF: `pwhash`, `totp`, `qbo`, `mail`, `ai`, `billing`. |
| `CRM_HMAC_KEY` | yes | CSRF tokens, rate-limit keys, realm lookups, unsubscribe tokens; assistant user ids are derived from it. |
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
  `crm_*` logins, delete all sessions, and run the role check and `security_log_verify()` for every business.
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
   - Project settings: **turn off the Data API**; enforce SSL; under Network Restrictions, allow only Render's
     published outbound addresses for the Virginia region and the operator's own address.
   - Run `tools/migrate.mjs` once as the `postgres` admin: it creates the `crm_*` roles and applies the migrations.
     Set strong passwords for `crm_app`, `crm_jobs`, `crm_migrator` and `crm_backup`.
   - Render's network is IPv4, so connect through Supabase's shared pooler in **session mode** (port 5432). It keeps
     one server connection per client connection, so per-transaction settings and `LISTEN` work. (The direct
     connection needs IPv6 or the IPv4 add-on.) Check at setup that custom roles connect through the pooler.
   - Storage: create a **private** bucket `crm-files` and S3 access keys for the server.
2. **Render.** Create a Web Service from the repository, root `apps/conroy-crm`, runtime Node 24, region Virginia,
   **Standard** plan (2 GB memory). Build: `npm ci --ignore-scripts`. Start: `node --permission ... server/index.js`.
   Health check `/healthz`. Secrets in an environment group (never in the repository).
   - Add the custom domain (for example `crm.<owner's domain>`); Render issues the TLS certificate.
   - Create a **Cron Job** service for the nightly encrypted backup and the monthly log retention. Only it holds
     `BACKUP_*` and `MIGRATION_DATABASE_URL`.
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
