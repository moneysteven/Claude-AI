# Conroy CRM: API

Design, 12 December 2026. Every endpoint, grouped by phase. Access rules are defined in
[PERMISSIONS.md](PERMISSIONS.md); the tables are in [schema.sql](schema.sql). Revised the same day after the design
review: step-up is always a code, downloads use single-use grants, sign-up confirms the email with a code, idle time
signs people out, and resetting two-step issues a new temporary password ([ARCHITECTURE.md](ARCHITECTURE.md) §16).
Revised 14 December 2026 with phase 2's brief ([PHASE-2-BRIEF.md](PHASE-2-BRIEF.md)): the industry step in sign-up
(§2.1), the industry and extra fields (§3.11), photos and PDF files (§3.12), repeats every N weeks, N months and every
year (§3.7), what phase 2 changes without new routes (§3.13), the owner's "View as" (§4.1, phase 3) and report
groupings by tag, customer type and town (§5, phase 4).

This API exists only for the CRM's own pages. It is not a public API: there are no API keys, no CORS, no published
documentation on the server, and unknown paths all get the same 404. A signed-in person can always see their own
browser's calls in developer tools; the protection is that every call checks who they are, which business they
belong to and what they may see.

---

## 0. Conventions

**Transport**
- Same origin only, HTTPS. JSON in and out (`application/json; charset=utf-8`), except uploads and downloads.
- Every `/api` call carries the session cookie `__Host-crm_s` and the header `X-CRM-CSRF` (from `GET /api/session`).
  The server also checks `Sec-Fetch-Site` / `Origin`. Public routes (marked **public**) need no session but still pass
  the origin check and their own rate limits.
- Background calls (live events, badge counts) send `X-CRM-Passive: 1` so they never keep a session awake.
- Every response: `Cache-Control: no-store` and `X-CRM-Brand-Version: <n>`.

**Data**
- Ids are UUIDs. A business id never appears in any path, query or body.
- Money: `{"amount": 1200000, "currency": "JMD"}` (integer minor units). Quantities: decimal strings (`"2.5"`).
- Calendar dates: `"2026-12-12"` (business time zone). Moments: ISO 8601 UTC (`"2026-12-12T14:03:00Z"`).
- Lists: `?cursor=&limit=` (limit 1–50, default 25). Response `{"items": [...], "nextCursor": "..." | null}`.
- Edits use `PATCH` with the record's `version`. If someone else saved first: `409 changed_elsewhere` with the current
  record, and the page shows "Someone else just changed this. Here is the latest version."
- Unknown fields in a body are refused (`400 invalid_input`).

**Errors** — body `{"error": "<code>", "message": "<plain words>", "fields": {...}?, "requestId": "..."}`.

| Status | Code | Meaning (what the page says) |
|---|---|---|
| 400 | `invalid_input` | "Please check the highlighted boxes." (`fields` says which) |
| 401 | `signed_out` | "You were signed out. Please sign in again." (also after the idle time the owner set) |
| 403 | `csrf` | Refused (logged) |
| 403 | `not_allowed` | "Your access level doesn't include this." (feature-level; reveals no record) |
| 403 | `step_up_required` | Ask for a fresh code (`POST /api/auth/step-up`), then retry; a download retries with the new `grantId` |
| 403 | `password_change_required` / `two_step_setup_required` / `email_confirm_required` | Restricted session: finish set-up first |
| 404 | `not_found` | Missing **or** not yours: identical body and timing |
| 409 | `changed_elsewhere` / `conflict` | Version mismatch / duplicate or state clash |
| 413 | `too_large` | Body over the route's cap |
| 413 | `storage_full` | "Your business has used its 2 GB for photos and files. Remove some you no longer need, or ask us for more room." (Phase 2) |
| 403 | `viewing_as` | "You're viewing as Sam, so nothing can be changed." (Phase 3, the owner's View as) |
| 423 | `paused` | "Your account has been paused. Please contact <business>'s owner." |
| 429 | `too_many` | With `Retry-After`; plain wait time |
| 500 | `server_error` | Only the request id |

**Columns below.** *Who*: the permission needed (keys from PERMISSIONS.md §4–§5); "scope" means the record must be in
the person's scope (else 404); **+code** means step-up (§2.1): a settings change needs a code typed in this session
in the last 10 minutes, and every download needs its own single-use grant from a new code. A sign-in never counts as
fresh, and the code is always a code (emailed, or from the authenticator app once two-step is on), never the password.
The database enforces both: settings tables refuse writes without the fresh flag in the sealed request context, and a
grant row is used up in the download's own transaction. *Audit*: the security-log event written (— means none).
Records opened (`record.opened`) are logged once per person and record per 15 minutes. Customer opens, and customer
rows shown in lists and search results (10 rows count as one open), count toward the unusual-activity check, from the
app and from the assistant alike. Each person may load at most 100 list or search pages an hour (`429 too_many`
after that); the first refusal in an hour writes `record.listed_bulk` to the security log (critic #9).

**Downloads** are `POST` (so they carry the CSRF header and are logged). Each one needs a new code: the page calls
`POST /api/auth/step-up` with `purpose: "download"`, the route and the filters, and gets a `grantId` that lasts 2
minutes, works once, and only for that session, route and filter set (the server hashes the canonical filters). The
download body carries `grantId`; the grant row is deleted in the same transaction that writes `data.downloaded`, so a
download without a log row, or a second download from one code, cannot happen. They return the file with
`Content-Disposition: attachment; filename="<business-slug>-<what>-<date>.csv"`. CSV is UTF-8 with BOM, CRLF, every
cell quoted, and cells starting with `=`, `+`, `-`, `@`, tab or CR prefixed with `'`.

---

## 1. Not under `/api`: pages and machine endpoints

| Method | Path | Who | What | Audit |
|---|---|---|---|---|
| GET | `/` and every in-app route (`/customers`, `/deals`, ...) | public | The HTML shell (nonce CSP). The shell holds no data; data comes from `/api`. | — |
| GET | `/sign-in`, `/sign-up`, `/reset`, `/email-change` | public | Shell pages. Reset and email-change tokens are in the URL fragment (`#t=...`) so they never reach logs. | — |
| GET | `/s/:link` | public, rate-limited | Branded sign-in page shell. Unknown or old link → 404 page. | — |
| GET | `/s/:link/logo-:hash-:size.png`, `/s/:link/icon-:hash-:size.png` | public, rate-limited | That business's current logo and favicons only (old hashes → 404). `Cache-Control: private, max-age=86400`, so shared caches never keep a business's sign-in images and a rotated link stops showing them within a day (critic #19). | — |
| GET | `/v/:build/*` | public | Static CSS, JS, vendor files, cached forever. From phase 2 also the generated industry files `/v/:build/industries/v<version>/index.json` and `/v/:build/industries/v<version>/<id>.json` (the catalogue is not private; PHASE-2-BRIEF.md §2.2). | — |
| GET | `/robots.txt` | public | Staging only (phase 2): `User-agent: *` and `Disallow: /`. Production: the same 404 as any unknown path. Every staging response also carries `X-Robots-Tag: noindex, nofollow`. | — |
| GET | `/healthz` | public | `200 ok`, no details. | — |
| GET | `/u/:token` | public; 30 per IP per hour | A page with the business's name and logo and one "Stop these emails" button. GET changes nothing, so mail scanners that open links never unsubscribe anyone. Token = HMAC(user, purpose); an unknown token gets the same page, and its button does nothing. (Phase 2) | — |
| POST | `/u/:token` | public; 30 per IP per hour | Turns off that person's daily reminder only (the page's button, or the mail app's one-click request, RFC 8058 `List-Unsubscribe=One-Click`); doing it twice is the same as once; it can never turn anything on. (Phase 2) | `mail.unsubscribed` (first time only) |
| GET | `/quickbooks/launch` | public | Intuit's "launch URL": signed in as Full access → Settings › QuickBooks; else sign-in first. (Phase 5) | — |
| GET | `/quickbooks/callback` | public | Static page that posts `code`, `state`, `realmId` to `/api/quickbooks/callback`, then clears the address bar. (Phase 5) | — |
| GET | `/quickbooks/disconnected` | public | Plain page for disconnects started on Intuit's side. (Phase 5) | — |
| POST | `/webhooks/quickbooks` | Intuit signature (`intuit-signature`, HMAC-SHA256) | Verify, store event id once, mark business dirty, `200` within 3 s. Bad signature → 401 and platform log. (Phase 5) | platform: `qbo.webhook_bad_signature` |
| POST | `/webhooks/mail` | provider signature | Bounces and complaints → suppression list. | platform: `mail.suppressed` |

---

## 2. Phase 1: sign-up, branding, keeping data separate

### 2.1 Sign-up and session

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| POST | `/api/signup` | public; 5 per IP per hour, 3 per email address per hour | `businessName` (1–80), `ownerName` (1–80), `email`, `password` (15–128, not on the blocklist or in a breach), `country` (ISO 2), `currency` (ISO 3), `timeZone` (IANA), `acceptTerms: true` | Always `202 {next: "confirm_email", sentTo: "a•••@example.com"}` + a cookie, with the same timing. New email: the business, owner and defaults are created in one transaction, a 6-digit code is emailed, and the cookie is a session restricted to `verify_email` (30 minutes). Email that already has an account: nothing is created, the cookie is a random value that matches no session, and that address gets "Someone tried to start a business with this email. If it was you, sign in, or use Open another account." Nobody can learn which emails are registered. | `tenant.created`, `authn.signup`, `authn.email_code_sent` |
| POST | `/api/signup/verify-email` | the sign-up cookie; 5 tries per code, 10 per IP per 15 minutes | `code` (6 digits) | `{next: "logo"}` (from phase 2: `{next: "industry"}`) + a full session cookie (rotated). The code was just typed, so the settings window is open for 10 minutes. Wrong code: `400` "That code didn't work. Check the newest email, or send a new code." | `authn.email_verified` / `authn.email_code_fail` |
| PUT | `/api/signup/industry` | the owner's session during sign-up, while the business has no industry row yet; then `409` (use Settings) | `industryId` (an id the server's catalogue knows, else `400`) or `null` for **Something else** | `{next: "logo", words: {customer, customers, deal, deals, won, lost}, stages: [...]}`. Sets the words, the stages (the default pipeline's stages are replaced, there are no deals yet), the extra fields and the catalogue version in one transaction. The code typed at step 1b keeps the settings window open, so no second code. (Phase 2) | `settings.industry_changed` |
| POST | `/api/signup/resend-code` | the sign-up cookie; 3 per 15 minutes | — | `202` (the old code stops working) | `authn.email_code_sent` |
| GET | `/api/session` | signed in (also restricted sessions) | — | `{person: {id, fullName, email, level, isOwner, twoStepOn}, business: {name, slug, signinLink*, accentColor, onAccent, logoHash, brandVersion, currency, timeZone, country, locale, emailVerified}, permissions: [...], scope: "all"/"dept"/"own", ui: {limitedUsersPresent, sampleData: "none"/"live", idleMinutes, appName, liveSteps**, testSite**}, industry**: {id, name, catalogueVersion, words: {customer, customers, deal, deals, won, lost}} or null, restriction: null/"verify_email"/"change_password"/"setup_two_step", settingsFreshUntil: null/"<moment>", csrfToken}` (*signinLink for Full access only; **from phase 2: `liveSteps` lists the steps and tools that are live, for "Where you fit"; `testSite` is true only on staging; `industry` is null for Something else and for businesses made before phase 2) | — |
| POST | `/api/auth/sign-in` | public; per-account and per-IP limits (§9 of research-security) | `email`, `password`, `link?` | `{next: "done"}` + cookie, or `{next: "code"}` + 5-minute pending cookie, or `{next: "verify_email"}` / `{next: "change_password"}` / `{next: "setup_two_step"}` (restricted session; `verify_email` also sends a new code). Wrong email or password: same `401` text and timing. A sign-in never opens the settings window. | `authn.login_success` / `authn.login_fail` / `authn.login_locked` |
| POST | `/api/auth/sign-out` | signed in | — | `204`, expired cookie, `Clear-Site-Data: "cache", "cookies", "storage"` | `authn.logout` |
| POST | `/api/auth/step-up/send-code` | signed in (full session; or restricted `setup_two_step`); 3 per 15 minutes | `purpose` (`settings`, `download`, `two_step_setup`) | `202 {sentTo: "a•••@example.com"}`. A 6-digit code for this session only: 10 minutes, 5 tries; a new one replaces the old. | `authn.email_code_sent` |
| POST | `/api/auth/step-up` | signed in (full session) | `purpose` (`settings` or `download`); for a download also `route` and `filters`; and `code` (the emailed code; from Phase 3, people with two-step on type the authenticator code or a recovery code instead). Never a password. | settings: `{freshUntil}` (10 minutes, this session only). download: `{grantId, expiresAt}` (2 minutes, one use, this route and these filters only). Wrong code: `400`; 5 wrong codes in a session end that session. | `authn.step_up_success` / `authn.step_up_fail` / `authn.step_up_locked` |
| POST | `/api/auth/forgot` | public; 3 per account, 10 per IP per hour | `email` | always `202` "If that email has an account, we've sent a link." | `authn.password_reset_requested` (only if the account exists) |
| POST | `/api/auth/reset` | public (token, 30 minutes, once) | `token`, `newPassword` | `{ok}`; all the person's sessions, pending sign-ins, devices and step-up grants end; next sign-in still asks for the two-step code | `authn.password_reset` |
| POST | `/api/auth/email-change/confirm` | public (token from the link sent to the new address; 30 minutes, once) | `token` | `{ok}`; the person signs in again with the new address; a notice goes to the old address | `authn.email_changed` |

### 2.2 Branding (spec §1)

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/public/brand/:link` | public, rate-limited | — | `{name, accentColor, onAccent, logoUrl, iconUrl}` for the branded sign-in page; unknown → 404 | — |
| GET | `/api/brand` | signed in | — | `{name, accentColor, onAccent, tint, accentSource, logoKind, logoHash, initials, initialsColor, brandVersion}` | — |
| GET | `/api/brand/logo-:hash-:size.png` | signed in | sizes 32, 64, 180, 192, 512 | PNG (own business only; `nosniff`, `sandbox` CSP) | — |
| GET | `/api/brand/manifest.webmanifest` | signed in | — | Web manifest with the business name, icons and theme colour | — |
| POST | `/api/brand/logo` | `settings.business` **+code** (during sign-up the code typed at step 1b keeps the window open for 10 minutes; after that the page asks for a new code) | body: one PNG ≤ 6 MB that the browser made from the owner's file (the spec's 2 MB limit applies to that original PNG, JPG or SVG and is checked in the browser before converting); headers `X-CRM-Original-Type` (`image/png`, `image/jpeg`, `image/svg+xml`) and `X-CRM-Original-Bytes` (≤ 2,097,152, else `413`; recorded in the log detail), `X-CRM-Logo-Kind: upload` or `initials`; for initials also `X-CRM-Initials` and `X-CRM-Initials-Color`. The server checks the PNG signature and chunks, refuses more than 1024 × 1024 pixels or 16 million decoded bytes, and re-encodes it. | `{logoHash, suggestedAccent, onAccent}` | `settings.brand_changed` (detail: logo, original type and size) |
| PUT | `/api/brand` | `settings.business` **+code** | `name?`, `accentColor?` (`#rrggbb`, contrast-adjusted), `accentSource?` | `{brand}`; live event `brand` to the whole business | `settings.brand_changed` (old → new) |
| DELETE | `/api/brand/logo` | `settings.business` **+code** | — | back to an initials logo | `settings.brand_changed` |
| POST | `/api/brand/signin-link/rotate` | `security.manage` **+code** | — | `{signinLink}` (old link stops at once) | `settings.signin_link_rotated` |

### 2.3 Business settings, live events, own account, help

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/settings/business` | `settings.business` | — | `{name, country, currency, currencyLocked, timeZone, locale, reminderHour, remindersOn}` | — |
| PUT | `/api/settings/business` | `settings.business` **+code** | `country?`, `currency?` (refused with `409` once amounts exist), `timeZone?`, `reminderHour?`, `remindersOn?` | `{settings}` | `settings.business_changed` |
| GET | `/api/events` | signed in, passive | — | `text/event-stream`: `brand {v}`, `access`, `rules`, `signed_out`, `notification`, `import_done`, `qbo_status` (ids and versions only). The server re-checks the session every 60 seconds and at once on the database's `signed_out` notice, and closes the stream when the session has ended. | — |
| GET | `/api/me` | signed in | — | `{fullName, email, phone, jobTitle, level, dailyReminder, twoStepOn, recoveryCodesLeft}` | — |
| PATCH | `/api/me` | signed in | `fullName?`, `phone?`, `dailyReminder?` | `{me}` | — |
| POST | `/api/me/password` | signed in **+code** | `currentPassword`, `newPassword`, `signOutOthers` (default true) | `{ok}` + rotated cookie | `authn.password_changed` |
| POST | `/api/me/email` | signed in **+code** | `newEmail` | `202`; link to the new address (30 minutes), notice to the old | `authn.email_change_requested` |
| GET | `/api/me/sessions` | signed in | — | `[{id (opaque), device, approxPlace, lastActive, current}]` | — |
| DELETE | `/api/me/sessions/:id` and `/api/me/sessions` (all others) | signed in | — | `204` | `session.ended_by_self` |
| GET | `/api/help/guide` | signed in | — | The written guide as structured sections (the pages render it with DOM calls) | — |
| GET | `/api/help/search?q=` | signed in | `q` (≤ 100) | Matching guide sections (no AI; works when the assistant is off) | — |
| POST | `/api/csp-report` | public, rate-limited, no side effects | browser CSP report | `204` | platform: `csp.violation` |

---

## 3. Phase 2: customers, leads, pipeline, conversations, follow-ups, dashboard

### 3.1 Customers and contacts

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/customers` | `customers.view` (scope) | `q?` (name, phone or email), `type?`, `tag?`, `ownerId?`, `retention?`, `sort?` (`name`, `recent`, `next_order`), `cursor`, `limit` | `{items: [{id, name, type, primaryContact, phone, whatsappDigits, tags, ownerName, retentionStatus, lastOrderOn}], nextCursor}` | — (listed rows counted for the anomaly check) |
| POST | `/api/customers/check-duplicates` | `customers.edit` | `name?`, `phone?`, `email?` | `{visibleMatches: [{id, name}], existsElsewhere: bool}` | — |
| POST | `/api/customers` | `customers.edit` | `name`, `typeId?`, `phone?`, `whatsapp?` ("same as phone" allowed), `email?`, `address{line1, line2, city, region, postalCode, country}?`, `notes?`, `tagIds?`, `productIds?`, `ownerId?` (reps: forced to self; managers: Dept), `contact{name, jobTitle?, phone?, whatsapp?, email?}?`, `extra?{<field key>: value}` (phase 2, §3.11) | `201 {customer}` | — |
| GET | `/api/customers/:id` | `customers.view` (scope) | — | `{customer, contacts, tags, products, deals (open), nextFollowUp, retention, extra, fileCount, accounting?}` (`extra`: the switched-on extra fields with their values, §3.11; `accounting` only with `accounting.view`) | `record.opened` (customer) |
| PATCH | `/api/customers/:id` | `customers.edit` (scope) | any field above + `version` | `{customer}` | — |
| POST | `/api/customers/:id/reassign` | `customers.reassign` (scope) | `toUserId`, `moveOpenDeals` (true), `moveOpenFollowUps` (true) | `{customer}`. Runs `crm.reassign_customers`, which checks the permission, the caller's scope and the receiver in the database, so a sales rep allowed to reassign can hand their own customers to someone else. | `record.reassigned` |
| DELETE | `/api/customers/:id` | `records.delete` (scope) | — | `204` (to Recently deleted for 30 days) | `record.deleted` (with name) |
| GET | `/api/customers/:id/timeline` | `customers.view` (scope) | `cursor` | Activities, follow-ups done, sales, deal moves, QuickBooks documents (if allowed), newest first | — |
| POST | `/api/customers/:id/contacts` | `customers.edit` (scope) | `name`, `jobTitle?`, `phone?`, `whatsapp?`, `email?`, `isPrimary?` | `201 {contact}` | — |
| PATCH | `/api/contacts/:id` | `customers.edit` (scope via customer) | fields | `{contact}` | — |
| DELETE | `/api/contacts/:id` | `records.delete` (scope) | — | `204` | `record.deleted` |

### 3.2 Lists the owner edits (customer types, tags, lead sources, won and lost reasons)

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/lists` | signed in | — | `{customerTypes, tags, leadSources, wonReasons, lostReasons}` | — |
| POST | `/api/lists/:kind` (`customer-types`, `tags`, `lead-sources`, `won-reasons`, `lost-reasons`) | `settings.business` **+code**; tags: any person who can edit customers may create a tag inline | `name` (and `color` for tags) | `201 {item}` | `settings.lists_changed` |
| PATCH | `/api/lists/:kind/:id` | `settings.business` **+code** | `name?`, `color?`, `position?` | `{item}` | `settings.lists_changed` |
| DELETE | `/api/lists/:kind/:id` | `settings.business` **+code** | — | `204` (archived if in use) | `settings.lists_changed` |

### 3.3 Products

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/products` | `products.view` | `q?`, `active?` | `{items: [{id, name, sku, unit, unitPrice, active}]}` | — |
| POST | `/api/products` | `products.manage` | `name` (≤ 100), `sku?`, `description?`, `unit?`, `unitPrice?` | `201 {product}` | — |
| PATCH | `/api/products/:id` | `products.manage` | fields + `version` | `{product}` | — |
| DELETE | `/api/products/:id` | `records.delete` and `products.manage` | — | `204` (kept on old sales) | `record.deleted` |

### 3.4 Leads

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/leads` | `leads.view` (scope) | `status?` (`new`, `contacted`, `qualified`, `lost`, `converted`), `sourceId?`, `q?`, `cursor` | `{items: [{id, name, companyName, phone, sourceName, estimatedValue, status, ownerName, createdAt}]}` | — |
| POST | `/api/leads` | `leads.edit` | `name`, `companyName?`, `phone?`, `whatsapp?`, `email?`, `sourceId?`, `sourceDetail?`, `estimatedValue?`, `notes?`, `ownerId?` | `201 {lead}` | — |
| GET | `/api/leads/:id` | `leads.view` (scope) | — | `{lead, activities, followUps}` | `record.opened` (lead) |
| PATCH | `/api/leads/:id` | `leads.edit` (scope) | fields, `status?`, `lostReason?` (required for `lost`), `version` | `{lead}` | — |
| POST | `/api/leads/reassign` | `customers.reassign` (scope) | `ids` (1–5,000), `toUserId` | `{records, tasks}`. Runs `crm.reassign_records('lead', ...)`, with the same database checks as customers (critic #10); open follow-ups on those leads move too. A direct change of "looked after by" may only name an active person inside your own scope. | `record.bulk_reassigned` |
| POST | `/api/leads/:id/convert` | `leads.edit` (scope) and `customers.edit` and `deals.edit` | `customer{...prefilled, editable}`, `deal{title, value, stageId, expectedCloseOn?}`, `linkToCustomerId?` (existing customer instead) | `201 {customerId, dealId}`; lead becomes `converted`; its history shows on the customer | — |
| DELETE | `/api/leads/:id` | `records.delete` (scope) | — | `204` | `record.deleted` |

### 3.5 Pipeline (stages) and deals

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/pipeline` | `deals.view` (scope) | `ownerId?` | `{stages: [{id, name, position, deals: [{id, title, customerName, value, expectedCloseOn, ownerName, rank}], total}]}` (open deals) | — |
| POST | `/api/pipeline/stages` | `settings.business` **+code** | `name`, `position?` | `201 {stage}` | `settings.stages_changed` |
| PATCH | `/api/pipeline/stages/:id` | `settings.business` **+code** | `name?` (rename), `position?` | `{stage}` | `settings.stages_changed` |
| DELETE | `/api/pipeline/stages/:id` | `settings.business` **+code** | `moveDealsTo` (required if the stage has deals) | `204` | `settings.stages_changed` |
| GET | `/api/deals` | `deals.view` (scope) | `status?` (`open`, `won`, `lost`), `customerId?`, `cursor` | list | — |
| POST | `/api/deals` | `deals.edit` | `title`, `customerId`, `contactId?`, `value`, `expectedCloseOn?`, `stageId?`, `lines?[{productId?, description?, qty, unitPrice}]`, `ownerId?` | `201 {deal}` | — |
| GET | `/api/deals/:id` | `deals.view` (scope) | — | `{deal, lines, activities, followUps, stageHistory}` | `record.opened` (deal) |
| PATCH | `/api/deals/:id` | `deals.edit` (scope) | fields, `lines?`, `version` | `{deal}` | — |
| POST | `/api/deals/:id/move` | `deals.edit` (scope) | `stageId`, `beforeId?`, `afterId?` (drop position) | `{deal}` | — |
| POST | `/api/deals/reassign` | `customers.reassign` (scope) | `ids` (open deals, 1–5,000), `toUserId` | `{records, tasks}`. Runs `crm.reassign_records('deal', ...)` (critic #10). Won and lost deals keep who closed them. | `record.bulk_reassigned` |
| POST | `/api/deals/:id/won` | `deals.edit` (scope) | `reasonId`, `note?`, `recordSale?` (lines), `qboAction?` (`estimate`, `invoice`, `none`; Phase 5, when the owner chose "ask each time") | `{deal, saleId?, qbo?}`. One QuickBooks invoice per deal (critic #11). With a sale recorded with the win: setting **invoice** → the sale's invoice is the deal's one invoice, linked to both; **estimate** → the estimate is made and the sale's invoice is made from it (linked, as QuickBooks does when an estimate becomes an invoice); **nothing** → the sale's invoice only, because the spec says recorded sales become invoices. Without a sale: the setting alone decides. The database refuses a second invoice or a second estimate for the same deal (`qbo_outbox_one_document_per_deal`) unless the first was cancelled. | — |
| POST | `/api/deals/:id/lost` | `deals.edit` (scope) | `reasonId`, `note?` | `{deal}` | — |
| POST | `/api/deals/:id/reopen` | `deals.edit` (scope) | `stageId` | `{deal}` | — |
| DELETE | `/api/deals/:id` | `records.delete` (scope) | — | `204` | `record.deleted` |

### 3.6 Communication history (activities)

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/activities` | scope of the linked record | `customerId?` / `leadId?` / `dealId?` (one required), `cursor` | `{items: [{id, kind, direction, occurredAt, summary, outcome, by}]}` | — |
| POST | `/api/activities` | `activities.log` (scope of the linked record) | `kind` (`call`, `whatsapp`, `email`, `visit`, `meeting`, `note`), `direction?`, `occurredAt?`, `durationMinutes?`, `summary`, `outcome?`, `customerId?`, `leadId?`, `dealId?`, `contactId?`, `via` (`typed`, `one_tap`), `followUp?{title, dueOn, priority}` | `201 {activity, followUp?}` | — |
| PATCH | `/api/activities/:id` | own within 24 h; others per PERMISSIONS.md §5.2 | `summary?`, `outcome?`, `occurredAt?`, `durationMinutes?` | `{activity}` | — |
| DELETE | `/api/activities/:id` | `records.delete` (scope) | — | `204` | `record.deleted` |

### 3.7 Follow-ups (tasks)

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/follow-ups` | `tasks.edit` (scope) | `view` (`overdue`, `today`, `upcoming`, `done`), `assigneeId?` (Dept/All only), `cursor` | `{items: [{id, title, dueOn, dueTime, priority, repeat, repeatEvery, assigneeName, linked: {type, id, name}}]}` | — |
| GET | `/api/follow-ups/suggestions` | `tasks.edit` | — | The industry's suggested follow-ups as plain titles (none for Something else). Tapping one only fills the form. (Phase 2) | — |
| POST | `/api/follow-ups` | `tasks.edit`; another assignee needs Dept/All | `title`, `dueOn`, `dueTime?`, `priority` (`high`, `normal`, `low`), `repeat` (`none`, `weekly`, `monthly`, `yearly`), `repeatEvery` (weekly 1–52, monthly 1–24, yearly 1; default 1), `assigneeId?`, `customerId?` / `leadId?` / `dealId?`, `notes?`. The server sets the day of the month (monthly) and the day and month (yearly) from `dueOn`; the database refuses any other shape (`tasks_repeat_shape`). The next date counts from the due date (PHASE-2-BRIEF.md §2.3). | `201 {followUp}` | — |
| PATCH | `/api/follow-ups/:id` | `tasks.edit` (scope) | fields + `version` | `{followUp}` | — |
| POST | `/api/follow-ups/:id/done` | `tasks.edit` (scope) | `logActivity?{kind, summary}` | `{followUp, next?}` (a repeat creates the next one once, even after a double tap) | — |
| POST | `/api/follow-ups/:id/reopen` and `/cancel` | `tasks.edit` (scope) | — | `{followUp}` | — |
| DELETE | `/api/follow-ups/:id` | `records.delete` (scope) | `series?` (`this`, `all_future`) | `204` | `record.deleted` |

### 3.8 Sales (orders with product lines)

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/sales` | `sales.view` (scope) | `customerId?`, `from?`, `to?`, `cursor` | `{items: [{id, number, customerName, saleDate, total, qboState*}]}` (*with `accounting.view`) | — |
| POST | `/api/sales` | `sales.edit` (customer in scope) | `customerId`, `saleDate`, `dueDate?`, `lines[{productId?, description?, qty, unitPrice}]` (1–200), `notes?`, `customerMemo?`, `creditedUserId?` | `201 {sale}` (server computes line totals and total) | — |
| GET | `/api/sales/:id` | `sales.view` (scope) | — | `{sale, lines, qbo?}` | — |
| PATCH | `/api/sales/:id` | `sales.edit` (scope); refused once sent to QuickBooks ("Change it in QuickBooks") | fields + `version` | `{sale}` | — |
| POST | `/api/sales/:id/void` | `sales.edit` (scope) | `reason` | `{sale}` | `record.voided` |
| DELETE | `/api/sales/:id` | `records.delete` (scope); not if in QuickBooks | — | `204` | `record.deleted` |

### 3.9 Dashboard, search, targets (owner only until Phase 3), notifications

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/dashboard` | `dashboard.view` (scope) | `view?` (`me`, `dept`, `all`, within scope) | `{followUps: {overdue: [...], today: [...]}, salesVsTarget: {month, sales, target, byPerson?}, pipelineByStage: [{stage, count, value}], dueToReorder: [...] (top 10), newLeads: [...] (last 7 days), recentActivity: [...] (last 20)}` | — |
| GET | `/api/search` | signed in (scope) | `q` (2–100) | `{customers: [...5], leads: [...5], deals: [...5]}` | — |
| GET | `/api/targets` | `team.manage` (Phase 2: the owner's own and the business target) | `month` | `{business, people: [{userId, amount}]}` | — |
| PUT | `/api/targets` | `team.manage` **+code** | `month`, `userId`, `amount` | `{target}` | `team.target_set` |
| GET | `/api/notifications` | signed in | `cursor` | `{items, unread}` | — |
| POST | `/api/notifications/:id/read`, `/api/notifications/read-all` | signed in | — | `204` | — |

### 3.10 Imports, downloads, Recently deleted, sample data

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| POST | `/api/imports` | `records.import` **+code**; 10 per person per hour | `multipart`: `kind` (`customers`, `leads`, `products`; `sales` in Phase 5), one CSV ≤ 5 MB, ≤ 10,000 rows | `201 {importId, columns, sample (first 5 rows), suggestedMapping}` (matched by the column's name, common names such as "Mobile" or "Company", then the business's words and extra field labels) | — |
| PUT | `/api/imports/:id/mapping` | creator | `mapping {column → field, extra:<field key> (customers, phase 2) or "skip"}`, `duplicateRule` (`skip`, `update`, `add`) | `{preview: {newRows, matches, errors[...20], firstRows (20, as they will be saved)}}` | — |
| POST | `/api/imports/:id/run` | creator | — | `202`; live event `import_done` | `data.imported` (kind, counts) |
| GET | `/api/imports/:id` | creator, or `team.manage` | — | `{status, counts, errors: [{row, reason}]}` (no row contents) | — |
| POST | `/api/downloads/customers.csv` | `data.download` **+code** (grant) | `grantId`, `filters?` (same as the list) | CSV of what the person can see | `data.downloaded` (kind, rows, grant) |
| POST | `/api/downloads/leads.csv`, `/deals.csv`, `/sales.csv`, `/activities.csv`, `/products.csv` | `data.download` **+code** (grant) | `grantId`, `filters?` | CSV | `data.downloaded` |
| POST | `/api/downloads/print/:what` | `data.download` **+code** (grant) | `grantId`, `what` (`customers`, `report-sales`, `report-retention`), `filters` | One-time print data for the PDF layout (expires in 5 minutes, opened once) | `data.downloaded` (kind `pdf`) |
| GET | `/api/deleted` | `records.delete` | `type?` | `{items: [{type, id, label, deletedAt, deletedBy}]}` (30 days) | — |
| POST | `/api/deleted/:type/:id/restore` | `records.delete` (scope) | — | `{restored}` | `record.restored` |
| GET | `/api/sample-data` | `sample_data.manage` | — | `{state: "none"/"live", counts}` | — |
| POST | `/api/sample-data` | `sample_data.manage` (no code: it only adds records marked as samples) | — | `201 {counts}` (25 customers, 15 leads, 12 deals, 60 activities, 20 follow-ups, 80 sales over 9 months; from Phase 3 also 3 sample people who can't sign in). From phase 2 it follows the business's industry: its sample business, words and stages, extra fields filled in where the kind allows (dates, choices, yes or no, numbers, amounts, phones; text fields left empty), and some repeating follow-ups. | `sample.added` |
| GET | `/api/sample-data/removal-preview` | `sample_data.manage` | — | `{sampleCounts, yourRecordsAttached}` ("This also removes 2 notes you added to sample customers.") | — |
| DELETE | `/api/sample-data` | `sample_data.manage` (one tap, no confirm box and no code, as the spec asks; the button's bar already says what else goes, from the preview) | — | `204`; never touches real records except those attached to sample records (shown first). The page waits 10 seconds with an **Undo** button before sending it (critic #15), and sends it at once with `fetch(..., {keepalive: true})` if the page is left; Undo simply never sends it. | `sample.removed` (counts) |

### 3.11 The industry and extra fields (phase 2; PHASE-2-BRIEF.md §2.2)

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/industry` | signed in | — | `{industry: {id, name, chosenAt, catalogueVersion} or null, words, fields: [{id, key, kind, label, hint, options, ownList, position, enabled}]}` (people without `settings.business` get the switched-on fields only) | — |
| GET | `/api/settings/industry/preview` | `settings.business` | `industryId` or `none`, `stages` (`new`, `keep`) | `{words, stages: {add, keep, archive}, moves: [{fromStageId, openDeals, suggestedToStageId}], fields: {added, hidden: [labels], keptValues}}`; nothing is changed | — |
| PUT | `/api/settings/industry` | `settings.business` **+code** | `industryId` or `null`, `stages` (`new`, `keep`), `moves: [{fromStageId, toStageId}]` (every stage with open deals, when `new`) | `{industry, words, stages, fields}` in one transaction; live event `brand` (words changed) | `settings.industry_changed` (old and new industry, stages moved, fields hidden) |
| PATCH | `/api/settings/extra-fields/:id` | `settings.business` **+code** | `enabled?`, `position?`, `options?` (only for "your own list" choice fields: 2–40 entries, each 1–60 characters), `version` | `{field}`; turning one off hides it and keeps every value | `settings.fields_changed` |
| PUT | `/api/customers/:id/extra` | `customers.edit` (scope) | `{<field key>: value or null}` for switched-on fields only (a date, a choice from the field's options, true or false, a number, an amount `{amount, currency}`, a phone, or text ≤ 2,000 characters); `null` clears | `{extra}` | — |
| GET | `/api/storage` | `settings.business` | — | `{usedBytes, quotaBytes}` | — |

### 3.12 Photos and PDF files (phase 2; PHASE-2-BRIEF.md §2.4)

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| POST | `/api/files` | edit right on the record (`customers.edit`, `leads.edit` or `deals.edit`) and scope; 60 uploads per person per hour | body: one JPEG (made by the page, ≤ 2048 × 2048) or one PDF (≤ 6 MB); headers `X-CRM-Attach-Type` (`customer`, `lead`, `deal`), `X-CRM-Attach-Id`, `X-CRM-File-Name` (shown name, URI-encoded, ≤ 120 characters) | `201 {file: {id, kind: "photo"/"document", displayName, bytes, addedBy, addedAt}}`. Refused: `400 invalid_input` with `fields.file` = `pdf_active_content`, `pdf_locked`, `not_a_pdf`, `not_a_jpeg`, `too_many_pixels`; `413 too_large`; `409 conflict` with `limit: "record_full"` (50 per record); `413` with `error: "storage_full"` (the business's 2 GB). | `record.file_added` |
| GET | `/api/files` | view right on the record (scope) | `type` (`customer`, `lead`, `deal`), `id` | `{items: [{id, kind, displayName, bytes, addedBy, addedAt}]}` (not deleted) | — (counted as opening the record) |
| GET | `/api/files/:id` | view right on the record (scope); 300 per person per hour | — | The bytes. Photos: `image/jpeg`, `inline; filename="photo.jpg"`. PDFs: `application/pdf`, always `attachment; filename="<ASCII>"; filename*=UTF-8''<encoded>`. Both: `nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, `Cross-Origin-Resource-Policy: same-origin`, `Cache-Control: private, no-store`. | `record.opened` (with the file id; once per 15 minutes) |
| PATCH | `/api/files/:id` | edit right on the record (scope) | `displayName` | `{file}` | — |
| DELETE | `/api/files/:id` | `records.delete` (scope) | — | `204` (to Recently deleted for 30 days; it still counts toward the 2 GB until removed for good) | `record.deleted` (file) |

`POST /api/deleted/file/:id/restore` (§3.10) restores a file. Removing a customer, lead or deal sends its files to
Recently deleted with it, and restoring the record brings them back.

### 3.13 What phase 2 changes without new routes

- **Daily reminder email** (ARCHITECTURE.md §6.2): built for each person under their own scope, at the business's
  `reminderHour` (§2.3), only when something is due; headers `List-Unsubscribe: <https://…/u/<token>>` and
  `List-Unsubscribe-Post: List-Unsubscribe=One-Click`; uses the industry's words.
- **Hourly clean-up** (job): per business, removes expired emailed codes, expired step-up grants, expired pending
  sign-ins, expired or used reset and email-change links, temporary files past their time, and Recently deleted rows
  and files older than 30 days (stored object first). No security-log rows; a platform count per run.
- **Staging**: `X-Robots-Tag: noindex, nofollow` on every response, `/robots.txt` (§1), the "Test site" ribbon
  (`ui.testSite`), and "[Test]" at the start of every email subject.
- **Production adapters**: mail through the provider's HTTP API, files and log anchors in S3 (PHASE-2-BRIEF.md
  §2.10). No route changes.

---

## 4. Phase 3: team, access levels, security

### 4.1 Team and departments

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/team` | `team.view` (Full: all; Operations: names; Sales manager: Dept; rep: self) | — | `{company: {name}, owner: {...}, departments: [{id, name, manager, people: [{id, fullName, jobTitle, level, status}]}], unassigned: [...]}` | — |
| POST | `/api/team/people` | `team.manage` **+code**; email verified | `fullName`, `email`, `jobTitle?`, `level`, `departmentId?`, `monthlyTarget?` | `201 {person, temporaryPassword}` (shown once: `K7QM-3XRT-9WPB-HC2D`, valid 72 h). Same-looking `409` "This email can't be used here." for any address that cannot be added, whatever the reason. Because this still tells a Full-access person that the address has an account somewhere, refusals are limited to 5 per business per day (then `429`), each is logged, and the residual risk is listed in THREAT-MODEL §6 (critic #20). | `team.person_added`, `authn.temp_password_issued`; refused: `team.person_add_refused` |
| GET | `/api/team/people/:id` | `team.view` (as above) | — | `{person, department, target, lastSignIn*, twoStepOn*, sessions*}` (*Full only) | — |
| PATCH | `/api/team/people/:id` | `team.manage` **+code**; not the owner (except their own name and title) | `fullName?`, `jobTitle?`, `level?`, `departmentId?` | `{person}`; live event `access` to that person | `team.person_changed` (old → new level) |
| POST | `/api/team/people/:id/pause` | `security.manage` **+code**; not the owner | `reason?` | `{person}`; a database trigger ends their sessions, pending sign-ins, devices, codes and grants at once, and open live streams close | `team.person_paused` |
| POST | `/api/team/people/:id/unpause` | `security.manage` **+code** | — | `{person}` | `team.person_unpaused` |
| POST | `/api/team/people/:id/sign-out-everywhere` | `security.manage` **+code**; not the owner | — | `204` | `session.ended_by_owner` |
| POST | `/api/team/people/:id/reset-two-step` | `team.manage` **+code**; not the owner, not yourself | — | `{temporaryPassword}` (shown once, 72 hours). Always issues a new temporary password too (`crm.reset_two_step`): the old password stops working, the two-step secret and recovery codes are deleted, and all access ends. The person must choose a new password and set up two-step again. Hand the temporary password over in person or by phone. The person is emailed that this happened (without the password). | `authn.two_step_reset`, `authn.temp_password_issued` |
| POST | `/api/team/people/:id/new-temporary-password` | `team.manage` **+code**; not the owner | — | `{temporaryPassword}` (shown once); all access ends; the person is emailed that their password was reset by someone else | `authn.temp_password_issued` |
| PUT | `/api/team/people/:id/access` | `access_rules.manage` **+code**; not people with Full access | `overrides: [{key, allowed: true/false/null}]` (null = back to the level's rule) | `{effective: [{key, allowed, source: "level"/"person"}]}`; live event `access` to that person | `settings.person_access_changed` |
| GET | `/api/team/people/:id/handover-preview` | `team.manage` | — | `{customers, leads, openDeals, openFollowUps, suggestedTo}` | — |
| POST | `/api/team/people/:id/deactivate` | `team.manage` **+code**; not the owner | `handOverTo` | `{moved: {...counts}}` | `team.person_deactivated`, `record.bulk_reassigned` |
| POST | `/api/team/people/:id/reactivate` | `team.manage` **+code** | — | `{person, temporaryPassword}` | `team.person_reactivated` |
| POST | `/api/team/departments` | `team.manage` **+code** | `name`, `managerId?` | `201 {department}` | `team.department_changed` |
| PATCH | `/api/team/departments/:id` | `team.manage` **+code** | `name?`, `managerId?` (must be Full, Operations or Sales manager), `position?` | `{department}` | `team.department_changed` |
| DELETE | `/api/team/departments/:id` | `team.manage` **+code** | `movePeopleTo?` | `204` | `team.department_changed` |
| POST | `/api/team/people/:id/view-as` | `owner` **+code**; not the owner's own row; the person must be active (OWNER-DECISIONS D26) | — | `{until}` (15 minutes at most). Until then every request of this session runs with that person's scope, permissions and field allowlist, read-only: the database refuses writes, codes and download grants, and routes that change anything answer `403 viewing_as`. `/api/session` shows `viewingAs: {personId, name, until}`. | `security.view_as_started` |
| DELETE | `/api/view-as` | the owner while viewing as someone | — | `204`; back to the owner's own access | `security.view_as_stopped` (also written when the 15 minutes end) |
| POST | `/api/team/transfer-ownership` | `owner` **+code** | `toUserId` (Full access, active, two-step on) | `{ok}` | `team.ownership_transferred` |
| POST | `/api/business/close` | `owner` **+code**, typed business name | `confirmName` | `202`; status `closing`; data removed after 30 days; downloads offered first | `tenant.closing` |

### 4.2 Two-step sign-in, recovery codes, first sign-in

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| POST | `/api/auth/sign-in/code` | pending sign-in cookie; 5 tries | `code` (6 digits) or `recoveryCode` | `{next: "done"}` + session cookie. The device cookie is set or refreshed so new-device sign-ins can be spotted; it never skips the code. After 100 wrong codes in a row the authenticator is **locked** (critic #3): authenticator codes are refused until a recovery code is used or two-step is reset (by Full access; for the owner, by platform support, OWNER-DECISIONS D14). The password alone never signs the person in: the database refuses any session for a person with two-step except through this route. Everyone except the owner and the last active Full-access person is also paused. Full access is alerted and the person and the owner are emailed. Two-step is never switched off. | `authn.login_success` / `authn.code_fail` / `authn.recovery_code_used` / `authn.two_step_locked_by_failures` |
| POST | `/api/auth/change-temporary-password` | restricted session (`change_password`) | `newPassword` (full rules; not equal to the temporary one) | `{next: "done"/"setup_two_step"}` + rotated cookie | `authn.temp_password_used`, `authn.password_changed` |
| POST | `/api/me/two-step/start` | signed in **+code**, or restricted `setup_two_step` with a code emailed to the person (so a stolen password alone cannot enrol an authenticator) | `code` | `{otpauthUri, secretGroups, expiresAt}` (`no-store`; QR drawn in the browser) | — |
| POST | `/api/me/two-step/confirm` | same | `code` | `{recoveryCodes: [10]}` (shown once) + rotated cookie | `authn.two_step_enabled` |
| POST | `/api/me/two-step/turn-off` | signed in **+code**; refused if the business requires it | — | `204` | `authn.two_step_disabled` |
| POST | `/api/me/recovery-codes` | signed in **+code** | — | `{recoveryCodes: [10]}` (old set stops working) | `authn.recovery_codes_renewed` |
| GET | `/api/me/devices` | signed in | — | `[{id, label, lastUsed}]` (devices this person signed in from; used to flag new-device sign-ins, never to skip the code) | — |
| DELETE | `/api/me/devices/:id` | signed in | — | `204` | — |

### 4.3 Security settings, access rules, security log, alerts, plan

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/settings/security` | `security.manage` | — | `{requireTwoStep, idleMinutes, anomalyFloor, anomalyCeiling, autoPause, peopleWithoutTwoStep}` | — |
| PUT | `/api/settings/security` | `security.manage` **+code** | `requireTwoStep?`, `idleMinutes?` (5, 15, 30, 60), `anomalyFloor?`, `anomalyCeiling?`, `autoPause?` | `{settings}`; turning on two-step restricts everyone without it at their next request | `settings.security_changed` (old → new) |
| POST | `/api/security/sign-everyone-out` | `security.manage` **+code** | — | `204`; every session except the caller's (rotated) ends | `session.signed_out_everyone` |
| GET | `/api/settings/access-rules` | `access_rules.manage` | — | `{rules: [{level, key, allowed, isDefault}], salesManagerScope}` | — |
| PUT | `/api/settings/access-rules` | `access_rules.manage` **+code** | `rules: [{level, key, allowed}]`, `salesManagerScope?` | `{rules}`; live event `rules` | `settings.access_rules_changed` |
| GET | `/api/security-log` | `security.log` | `from?`, `to?`, `personId?`, `event?`, `outcome?`, `cursor` | `{items: [{seq, at, actor, event (plain words + code), target, outcome, ip, device}]}` | — |
| POST | `/api/downloads/security-log.csv` | `security.log` **+code** | filters | CSV | `security.log_downloaded` |
| POST | `/api/security-log/verify` | `security.log` | — | `{status: "intact"/"broken"/"anchor_mismatch"/"anchor_missing", firstBadSeq?, lastAnchor: {seq, at}}`. The chain is checked and its head compared with the newest anchor in the write-once store (written every minute when the head moved), so even a rewrite of the whole chain by someone with database access shows as `anchor_mismatch`. The same job runs `crm_log.integrity_check()` every minute, which reports any log protection that was switched off (critic #4). | `security.log_verified` |
| GET | `/api/security/alerts` | `security.manage` | `open?` | `{items: [{id, kind, person, detail, autoPaused, createdAt}]}` | — |
| POST | `/api/security/alerts/:id/dismiss` | `security.manage` | `note?` | `204` | `security.alert_dismissed` |
| GET | `/api/settings/plan` | `plan.manage` | — | `{plan: "Enterprise", pricePerSeat: {amount: 2500, currency: "USD"}, seats, monthlyTotal, billingStatus}`. Seats = active people (paused and deactivated people are not counted); `monthlyTotal` = seats × US$25. | — |

The unusual-activity check runs inside `GET /api/customers/:id`, customer lists and search (10 rows shown count as one
open) and assistant reads (opens and list results alike, written in a short transaction of the server's own after the
assistant's read-only one). Past 100 list or search pages in an hour a person gets `429` and `record.listed_bulk` is
logged once that hour (critic #9). When a person crosses their
threshold the server logs `security.alert_records_opened`, alerts Full access (banner + email) and, if auto-pause is
on, pauses them in the same request (`security.auto_paused`, response `423`).

---

## 5. Phase 4: reports and retention

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/reports/sales` | `reports.view` (scope) | `period` (`week`, `month`, `quarter`, `year`, `custom`), `from?`, `to?`, `personId?`, `departmentId?`, `groupBy?` (`tag`, `customer_type`, `town`; OWNER-DECISIONS D27: adds `groups: [{key, label, won, wonCount, invoiced*, leads, converted}]`, with "No tag", "No type", "No town" rows; a customer with several tags counts under each) | `{series: [{period, won, wonCount, invoiced*}], byPerson: [{person, won, target, winRate, avgDealSize, avgDaysToClose, invoiced*, conversations}], totals, leadSources: [{source, leads, converted, wonValue}]}` (*`accounting.view`) | — |
| GET | `/api/reports/retention` | `reports.view` (scope) | `asOf?`, `period` (`month`, `quarter`), `groupBy?` (`tag`, `customer_type`, `town`; adds `groups: [{key, label, rate, counts}]`) | `{rate, base, retained, counts: {active, atRisk, lapsed, noOrders}, trend: [{month, rate}], dueToReorder: [{customer, lastOrderOn, usualGapDays, daysOverdue, owner}]}` | — |
| GET | `/api/customers/due-to-reorder` | `customers.view` (scope) | `cursor` | Regular buyers (3+ orders) past their usual time, most overdue first | — |
| PATCH | `/api/customers/:id/retention` | `customers.edit` (scope) | `usualGapOverrideDays?` (1–730 or null), `excluded?` | `{retention}` | — |
| GET | `/api/settings/retention` | `settings.business` | — | `{defaultGapDays, atRiskFactor, lapsedFactor}` | — |
| PUT | `/api/settings/retention` | `settings.business` **+code** | same fields | `{settings}`; statuses recomputed | `settings.retention_changed` |
| POST | `/api/downloads/report-sales.csv`, `/report-retention.csv` | `data.download` **+code** | report filters | CSV | `data.downloaded` |

Definitions (also in the guide): win rate = won ÷ (won + lost) closed in the period; days to close = closed date −
created date, averaged over won deals; conversations = calls, WhatsApp messages, emails, visits and meetings logged;
invoiced sales = QuickBooks invoices (when connected) or recorded sales; retention rate = customers who bought in the
previous period and again in this one ÷ customers who bought in the previous period.

---

## 6. Phase 5: QuickBooks Online

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/quickbooks` | `qbo.manage` (status line also for `accounting.view`) | — | `{status, companyName, homeCurrency, multicurrency, lastSyncAt, counts: {waitingApproval, queued, failed}, settings, warnings[], refreshHardExpiresAt}` | — |
| POST | `/api/quickbooks/connect` | `qbo.manage` **+code**; owner email verified | — | `{authorizeUrl}` (state stored hashed, 10 minutes) | — |
| POST | `/api/quickbooks/callback` | signed in, same session as connect | `code`, `state`, `realmId` | `{status, companyName, warnings}` (currency or edition mismatches in plain words) | `qbo.connected` |
| POST | `/api/quickbooks/disconnect` | `qbo.manage` **+code** | — | `204` (tokens revoked and deleted; outbox paused) | `qbo.disconnected` |
| PUT | `/api/quickbooks/settings` | `qbo.manage` **+code** | `wonDeals` (`estimate`, `invoice`, `ask`, `nothing`), `approveDocuments`, `approveCustomers`, `defaultItemId`, `incomeAccountId`, `pricesIncludeTax`, `taxCodeMap` | `{settings}` | `qbo.settings_changed` |
| GET | `/api/quickbooks/options` | `qbo.manage` | — | `{incomeAccounts, taxCodes, items}` (read from QuickBooks for the settings screen) | — |
| GET | `/api/quickbooks/match` | `qbo.manage` | `cursor` | `{proposals: [{crmCustomer, qboCustomer, why: "same name"/"same email"}], unmatchedCrm, unmatchedQbo}` | — |
| POST | `/api/quickbooks/match` | `qbo.manage` **+code** | `pairs: [{customerId, qboCustomerId}]`, `importUnmatched?` | `{linked, imported}` | `qbo.customers_matched` |
| GET | `/api/quickbooks/queue` | `qbo.approve` | `status` (`waiting_approval`, `failed`, `queued`, `sent`), `cursor` | `{items: [{id, kind, record: {type, id, label}, status, plainError?, createdAt, attempts}]}` | — |
| POST | `/api/quickbooks/queue/:id/approve` | `qbo.approve` | — | `{item}` | `qbo.document_approved` |
| POST | `/api/quickbooks/queue/:id/cancel` | `qbo.approve` | — | `{item}` | `qbo.document_cancelled` |
| POST | `/api/quickbooks/queue/:id/retry` | `qbo.approve` | — | `{item}` (new generation if the record changed) | `qbo.retry` |
| POST | `/api/quickbooks/sync-now` | `qbo.manage`; once per 5 minutes | — | `202` | — |
| GET | `/api/customers/:id/accounting` | `accounting.view` (scope) | — | `{owes: [{currency, amount}], invoices: [{number, date, dueDate, total, balance, status}], payments: [...], estimates: [...]}` | — |
| POST | `/api/downloads/quickbooks/customers.csv`, `/products.csv`, `/invoices.csv` | `data.download` **+code** | `from?`, `to?` (invoices) | CSV in QuickBooks' import layout (invoices: `InvoiceNo, Customer, InvoiceDate, DueDate, Terms, Location, Memo, Item(Product/Service), ItemDescription, ItemQuantity, ItemRate, ItemAmount, Service Date`; 1,000 rows per file) | `data.downloaded` |
| POST | `/api/imports` with `kind: "sales"` | `records.import` **+code** | CSV of sales (one row per line; same invoice number = one sale) | as §3.10 | `data.imported` |

Sending to QuickBooks needs no endpoint: saving a customer, a sale or a won deal adds an outbox row in the same
transaction (subject to the approval switch). There is no endpoint, and no code path, that asks QuickBooks to email a
customer.

---

## 7. Phase 6: assistant and help

Full behaviour in [AI-ASSISTANT.md](AI-ASSISTANT.md) §12. Every route checks the gate: platform switch, business switch,
person switch, daily limit, rate and concurrency limits, monthly budget.

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/assistant/status` | `assistant.use` | — | `{available, reason?, questionsLeft, photosLeft, resetsAt}` | — |
| POST | `/api/assistant/chat` | `assistant.use` | `conversationId?`, `message` (≤ 2,000), `page` (route name) | `text/event-stream`: status lines, answer text, result lists (rows straight from tools), `done` | — (records opened through tools: `record.opened`, via `assistant`; list results count as listed rows for the unusual-activity check, critic #9) |
| GET | `/api/assistant/conversations` | the person's own | `cursor` | `[{id, title, lastAt}]` | — |
| GET | `/api/assistant/conversations/:id` | the person's own | — | text turns only | — |
| DELETE | `/api/assistant/conversations/:id` | the person's own | — | `204` | — |
| POST | `/api/files/photo` | `assistant.use`; 5 MB | one JPEG/PNG/WebP (browser-resized) | `{fileId}` (temporary, 24 h) | — |
| POST | `/api/assistant/photo` | `assistant.use` | `fileId`, `instruction` (≤ 500) | `text/event-stream` ending with `card` | `ai.injection_suspected` when the paper contained instructions |
| GET | `/api/assistant/drafts/:id` | the draft's person | — | `{card}` | — |
| POST | `/api/assistant/drafts/:id/confirm` | the draft's person + the create permission for that record | the (edited) card fields, `keepPhoto?` | `{created: {type, id}}`; saves once, even after a double tap | `ai.draft_confirmed` |
| POST | `/api/assistant/drafts/:id/cancel` | the draft's person | — | `204`; photo deleted | — |
| GET | `/api/settings/assistant` | `assistant.settings` | — | `{enabled, dailyQuestions, dailyPhotos, keepPhotosDefault, people: [{id, enabled, dailyQuestions, dailyPhotos}]}` | — |
| PUT | `/api/settings/assistant` | `assistant.settings` **+code** | same fields | `{settings}` | `settings.assistant_changed` |
| GET | `/api/settings/assistant/usage` | `assistant.settings` | `month` | per person and day: questions, photos, refusals (cost only if the platform allows it) | — |

---

## 8. Security-log event names (complete list)

`tenant.created`, `tenant.closing` · `authn.signup`, `authn.login_success`, `authn.login_fail`, `authn.login_locked`,
`authn.code_fail`, `authn.logout`, `authn.timeout` (idle sign-out or 12-hour limit), `authn.session_ended` (paused or closed business), `authn.email_code_sent`, `authn.email_code_fail`,
`authn.step_up_success`, `authn.step_up_fail`, `authn.step_up_locked`, `authn.password_changed`,
`authn.password_reset_requested`, `authn.password_reset`, `authn.temp_password_issued`, `authn.temp_password_used`,
`authn.email_verified`, `authn.email_change_requested`, `authn.email_changed`, `authn.new_device`,
`authn.two_step_enabled`, `authn.two_step_disabled`, `authn.two_step_reset`, `authn.two_step_locked_by_failures`,
`authn.recovery_code_used`, `authn.recovery_codes_renewed` · `session.ended_by_self`, `session.ended_by_owner`,
`session.ended_by_pause`, `session.signed_out_everyone` · `record.opened`, `record.listed_bulk`, `record.deleted`,
`record.restored`, `record.voided`, `record.reassigned`, `record.bulk_reassigned`, `record.file_added` · `data.downloaded`,
`data.imported` · `settings.brand_changed`, `settings.business_changed`, `settings.signin_link_rotated`,
`settings.lists_changed`, `settings.stages_changed`, `settings.security_changed`, `settings.access_rules_changed`,
`settings.retention_changed`, `settings.assistant_changed`, `settings.person_access_changed`, `settings.industry_changed`,
`settings.fields_changed` · `team.person_added`,
`team.person_changed`, `team.person_add_refused`,
`team.person_paused`, `team.person_unpaused`, `team.person_deactivated`, `team.person_reactivated`,
`team.department_changed`, `team.target_set`, `team.ownership_transferred` · `security.alert_records_opened`,
`security.alert_many_downloads`, `security.alert_many_code_failures`, `security.auto_paused`,
`security.alert_dismissed`, `security.log_downloaded`, `security.log_verified`, `security.view_as_started`,
`security.view_as_stopped` · `mail.unsubscribed` · `authz.denied` (403 `not_allowed`, sampled), `csrf.rejected` · `sample.added`,
`sample.removed` · `qbo.connected`, `qbo.disconnected`, `qbo.needs_reconnect`, `qbo.settings_changed`,
`qbo.customers_matched`, `qbo.document_approved`, `qbo.document_cancelled`, `qbo.retry`, `qbo.invoice_emailed_alert` ·
`ai.draft_confirmed`, `ai.injection_suspected`.

Never logged: passwords (even wrong ones), codes, recovery codes, tokens, two-step secrets, QuickBooks tokens, API keys,
CSV contents, photos, PDF files and their names.

Events before a session exists (`authn.login_fail`, `authn.login_locked`, `authn.code_fail`, `authn.password_reset*`)
are written under a "pre-sign-in" database context that can only append `authn.*` rows to that one business's log and
queue its emails; it reads nothing. Sign-up attempts with an email that already has an account write no business
row and go to the platform log (`signup.existing_email`, hashed email only).
