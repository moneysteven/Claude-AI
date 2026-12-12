# Conroy CRM: API

Design, 12 December 2026. Every endpoint, grouped by phase. Access rules are defined in
[PERMISSIONS.md](PERMISSIONS.md); the tables are in [schema.sql](schema.sql).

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
| 401 | `signed_out` / `locked` | Sign in again / "Welcome back, enter your password" |
| 403 | `csrf` | Refused (logged) |
| 403 | `not_allowed` | "Your access level doesn't include this." (feature-level; reveals no record) |
| 403 | `step_up_required` | Ask for a fresh code, call `POST /api/auth/step-up`, retry |
| 403 | `password_change_required` / `two_step_setup_required` | Restricted session: finish set-up first |
| 404 | `not_found` | Missing **or** not yours: identical body and timing |
| 409 | `changed_elsewhere` / `conflict` | Version mismatch / duplicate or state clash |
| 413 | `too_large` | Body over the route's cap |
| 423 | `paused` | "Your account has been paused. Please contact <business>'s owner." |
| 429 | `too_many` | With `Retry-After`; plain wait time |
| 500 | `server_error` | Only the request id |

**Columns below.** *Who*: the permission needed (keys from PERMISSIONS.md §4–§5); "scope" means the record must be in
the person's scope (else 404); **+code** means a fresh code within 5 minutes (step-up). *Audit*: the security-log
event written (— means none). Records opened (`record.opened`) are logged once per person and record per 15 minutes,
and customer opens count toward the unusual-activity check.

**Downloads** are `POST` (so they carry the CSRF header, need +code and are logged). They return the file with
`Content-Disposition: attachment; filename="<business-slug>-<what>-<date>.csv"`. CSV is UTF-8 with BOM, CRLF, every
cell quoted, and cells starting with `=`, `+`, `-`, `@`, tab or CR prefixed with `'`.

---

## 1. Not under `/api`: pages and machine endpoints

| Method | Path | Who | What | Audit |
|---|---|---|---|---|
| GET | `/` and every in-app route (`/customers`, `/deals`, ...) | public | The HTML shell (nonce CSP). The shell holds no data; data comes from `/api`. | — |
| GET | `/sign-in`, `/sign-up`, `/reset`, `/verify-email` | public | Shell pages. Reset and verify tokens are in the URL fragment (`#t=...`) so they never reach logs. | — |
| GET | `/s/:link` | public, rate-limited | Branded sign-in page shell. Unknown or old link → 404 page. | — |
| GET | `/s/:link/logo-:hash-:size.png`, `/s/:link/icon-:hash-:size.png` | public, rate-limited | That business's current logo and favicons only (old hashes → 404). `Cache-Control: public, max-age=31536000, immutable`. | — |
| GET | `/v/:build/*` | public | Static CSS, JS, vendor files, cached forever. | — |
| GET | `/healthz` | public | `200 ok`, no details. | — |
| GET, POST | `/u/:token` | public | One-click unsubscribe from the daily reminder (RFC 8058). Token = HMAC(user, purpose). | — |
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
| POST | `/api/signup` | public; 5 per IP per hour | `businessName` (1–80), `ownerName` (1–80), `email`, `password` (15–128, not on the blocklist or in a breach), `country` (ISO 2), `currency` (ISO 3), `timeZone` (IANA), `acceptTerms: true` | `201 {next: "logo"}` + session cookie. Same-looking `409 conflict` "This email can't be used here" if the email has an account. | `tenant.created`, `authn.signup` |
| GET | `/api/session` | signed in (also restricted sessions) | — | `{person: {id, fullName, email, level, isOwner, twoStepOn}, business: {name, slug, signinLink*, accentColor, onAccent, logoHash, brandVersion, currency, timeZone, country, locale, emailVerified}, permissions: [...], scope: "all"/"dept"/"own", ui: {limitedUsersPresent, sampleData: "none"/"live", idleMinutes, appName}, restriction: null/"change_password"/"setup_two_step", csrfToken}` (*signinLink for Full access only) | — |
| POST | `/api/auth/sign-in` | public; per-account and per-IP limits (§9 of research-security) | `email`, `password`, `link?` | `{next: "done"}` + cookie, or `{next: "code"}` + 5-minute pending cookie, or `{next: "change_password"}` / `{next: "setup_two_step"}` (restricted session). Wrong email or password: same `401` text and timing. | `authn.login_success` / `authn.login_fail` / `authn.login_locked` |
| POST | `/api/auth/sign-out` | signed in | — | `204`, expired cookie, `Clear-Site-Data: "cache", "cookies", "storage"` | `authn.logout` |
| POST | `/api/auth/unlock` | locked session (idle) | `password` | `{ok}` + new cookie (rotated) | `authn.unlock` / `authn.unlock_fail` |
| POST | `/api/auth/step-up` | signed in | `password` (Phase 1–2; people without two-step), or `code` / `recoveryCode` (Phase 3) | `{ok, freshUntil}` + new cookie (rotated) | `authn.step_up_success` / `authn.step_up_fail` (5 fails end the session: `authn.step_up_locked`) |
| POST | `/api/auth/forgot` | public; 3 per account, 10 per IP per hour | `email` | always `202` "If that email has an account, we've sent a link." | `authn.password_reset_requested` (only if the account exists) |
| POST | `/api/auth/reset` | public (token) | `token`, `newPassword` | `{ok}`; all the person's sessions ended; next sign-in still asks for the two-step code | `authn.password_reset` |
| POST | `/api/auth/verify-email` | public (token) | `token` | `{ok}` | `authn.email_verified` |
| POST | `/api/auth/verify-email/resend` | signed in; 3 per hour | — | `202` | — |

### 2.2 Branding (spec §1)

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/public/brand/:link` | public, rate-limited | — | `{name, accentColor, onAccent, logoUrl, iconUrl}` for the branded sign-in page; unknown → 404 | — |
| GET | `/api/brand` | signed in | — | `{name, accentColor, onAccent, tint, accentSource, logoKind, logoHash, initials, initialsColor, brandVersion}` | — |
| GET | `/api/brand/logo-:hash-:size.png` | signed in | sizes 32, 64, 180, 192, 512 | PNG (own business only; `nosniff`, `sandbox` CSP) | — |
| GET | `/api/brand/manifest.webmanifest` | signed in | — | Web manifest with the business name, icons and theme colour | — |
| POST | `/api/brand/logo` | `settings.business` **+code**; during sign-up the onboarding window (first 60 minutes of the owner's first session) counts as fresh | body: one PNG ≤ 2 MB (browser-rasterised); header `X-CRM-Logo-Kind: upload` or `initials`; for initials also `X-CRM-Initials` and `X-CRM-Initials-Color` | `{logoHash, suggestedAccent, onAccent}` | `settings.brand_changed` (detail: logo) |
| PUT | `/api/brand` | `settings.business` **+code** (onboarding window as above) | `name?`, `accentColor?` (`#rrggbb`, contrast-adjusted), `accentSource?` | `{brand}`; live event `brand` to the whole business | `settings.brand_changed` (old → new) |
| DELETE | `/api/brand/logo` | `settings.business` **+code** | — | back to an initials logo | `settings.brand_changed` |
| POST | `/api/brand/signin-link/rotate` | `security.manage` **+code** | — | `{signinLink}` (old link stops at once) | `settings.signin_link_rotated` |

### 2.3 Business settings, live events, own account, help

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/settings/business` | `settings.business` | — | `{name, country, currency, currencyLocked, timeZone, locale, reminderHour, remindersOn}` | — |
| PUT | `/api/settings/business` | `settings.business` **+code** | `country?`, `currency?` (refused with `409` once amounts exist), `timeZone?`, `reminderHour?`, `remindersOn?` | `{settings}` | `settings.business_changed` |
| GET | `/api/events` | signed in, passive | — | `text/event-stream`: `brand {v}`, `access`, `rules`, `signed_out`, `notification`, `import_done`, `qbo_status` (ids and versions only) | — |
| GET | `/api/me` | signed in | — | `{fullName, email, phone, jobTitle, level, dailyReminder, twoStepOn, recoveryCodesLeft}` | — |
| PATCH | `/api/me` | signed in | `fullName?`, `phone?`, `dailyReminder?` | `{me}` | — |
| POST | `/api/me/password` | signed in **+code** | `currentPassword`, `newPassword`, `signOutOthers` (default true) | `{ok}` + rotated cookie | `authn.password_changed` |
| POST | `/api/me/email` | signed in **+code** | `newEmail` | `202`; link to the new address, notice to the old | `authn.email_change_requested` |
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
| POST | `/api/customers` | `customers.edit` | `name`, `typeId?`, `phone?`, `whatsapp?` ("same as phone" allowed), `email?`, `address{line1, line2, city, region, postalCode, country}?`, `notes?`, `tagIds?`, `productIds?`, `ownerId?` (reps: forced to self; managers: Dept), `contact{name, jobTitle?, phone?, whatsapp?, email?}?` | `201 {customer}` | — |
| GET | `/api/customers/:id` | `customers.view` (scope) | — | `{customer, contacts, tags, products, deals (open), nextFollowUp, retention, accounting?}` (`accounting` only with `accounting.view`) | `record.opened` (customer) |
| PATCH | `/api/customers/:id` | `customers.edit` (scope) | any field above + `version` | `{customer}` | — |
| POST | `/api/customers/:id/reassign` | `customers.reassign` (scope; Phase 3 adds others) | `toUserId`, `moveOpenDeals` (true), `moveOpenFollowUps` (true) | `{customer}` | `record.reassigned` |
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
| POST | `/api/deals/:id/won` | `deals.edit` (scope) | `reasonId`, `note?`, `qboAction?` (`estimate`, `invoice`, `none`; Phase 5, when the owner chose "ask each time") | `{deal, saleId?, qbo?}` | — |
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
| GET | `/api/follow-ups` | `tasks.edit` (scope) | `view` (`overdue`, `today`, `upcoming`, `done`), `assigneeId?` (Dept/All only), `cursor` | `{items: [{id, title, dueOn, dueTime, priority, repeat, assigneeName, linked: {type, id, name}}]}` | — |
| POST | `/api/follow-ups` | `tasks.edit`; another assignee needs Dept/All | `title`, `dueOn`, `dueTime?`, `priority` (`high`, `normal`, `low`), `repeat` (`none`, `weekly`, `monthly`), `assigneeId?`, `customerId?` / `leadId?` / `dealId?`, `notes?` | `201 {followUp}` | — |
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
| POST | `/api/imports` | `records.import` **+code** | `multipart`: `kind` (`customers`, `leads`, `products`; `sales` in Phase 5), one CSV ≤ 5 MB, ≤ 10,000 rows | `201 {importId, columns, sample (first 5 rows), suggestedMapping}` | — |
| PUT | `/api/imports/:id/mapping` | creator | `mapping {column → field}`, `duplicateRule` (`skip`, `update`, `add`) | `{preview: {newRows, matches, errors[...20]}}` | — |
| POST | `/api/imports/:id/run` | creator | — | `202`; live event `import_done` | `data.imported` (kind, counts) |
| GET | `/api/imports/:id` | creator, or `team.manage` | — | `{status, counts, errors: [{row, reason}]}` (no row contents) | — |
| POST | `/api/downloads/customers.csv` | `data.download` **+code** | `filters?` (same as the list) | CSV of what the person can see | `data.downloaded` (kind, rows) |
| POST | `/api/downloads/leads.csv`, `/deals.csv`, `/sales.csv`, `/activities.csv`, `/products.csv` | `data.download` **+code** | `filters?` | CSV | `data.downloaded` |
| POST | `/api/downloads/print/:what` | `data.download` **+code** | `what` (`customers`, `report-sales`, `report-retention`), `filters` | One-time print data for the PDF layout (expires in 5 minutes) | `data.downloaded` (kind `pdf`) |
| GET | `/api/deleted` | `records.delete` | `type?` | `{items: [{type, id, label, deletedAt, deletedBy}]}` (30 days) | — |
| POST | `/api/deleted/:type/:id/restore` | `records.delete` (scope) | — | `{restored}` | `record.restored` |
| GET | `/api/sample-data` | `sample_data.manage` | — | `{state: "none"/"live", counts}` | — |
| POST | `/api/sample-data` | `sample_data.manage` **+code** (onboarding window counts) | — | `201 {counts}` (25 customers, 15 leads, 12 deals, 60 activities, 20 follow-ups, 80 sales over 9 months; from Phase 3 also 3 sample people who can't sign in) | `sample.added` |
| GET | `/api/sample-data/removal-preview` | `sample_data.manage` | — | `{sampleCounts, yourRecordsAttached}` ("This also removes 2 notes you added to sample customers.") | — |
| DELETE | `/api/sample-data` | `sample_data.manage` **+code** | — | `204`; never touches real records except those attached to sample records (shown first) | `sample.removed` |

---

## 4. Phase 3: team, access levels, security

### 4.1 Team and departments

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/team` | `team.view` (Full: all; Operations: names; Sales manager: Dept; rep: self) | — | `{company: {name}, owner: {...}, departments: [{id, name, manager, people: [{id, fullName, jobTitle, level, status}]}], unassigned: [...]}` | — |
| POST | `/api/team/people` | `team.manage` **+code**; email verified | `fullName`, `email`, `jobTitle?`, `level`, `departmentId?`, `monthlyTarget?` | `201 {person, temporaryPassword}` (shown once: `K7QM-3XRT-9WPB-HC2D`, valid 72 h). Same-looking `409` "This email can't be used here." | `team.person_added`, `authn.temp_password_issued` |
| GET | `/api/team/people/:id` | `team.view` (as above) | — | `{person, department, target, lastSignIn*, twoStepOn*, sessions*}` (*Full only) | — |
| PATCH | `/api/team/people/:id` | `team.manage` **+code**; not the owner (except their own name and title) | `fullName?`, `jobTitle?`, `level?`, `departmentId?` | `{person}`; live event `access` to that person | `team.person_changed` (old → new level) |
| POST | `/api/team/people/:id/pause` | `security.manage` **+code**; not the owner | `reason?` | `{person}`; their sessions deleted at once | `team.person_paused` |
| POST | `/api/team/people/:id/unpause` | `security.manage` **+code** | — | `{person}` | `team.person_unpaused` |
| POST | `/api/team/people/:id/sign-out-everywhere` | `security.manage` **+code**; not the owner | — | `204` | `session.ended_by_owner` |
| POST | `/api/team/people/:id/reset-two-step` | `security.manage` **+code**; not the owner | — | `204`; secret and codes deleted, sessions ended, person emailed | `authn.two_step_reset` |
| POST | `/api/team/people/:id/new-temporary-password` | `team.manage` **+code**; not the owner | — | `{temporaryPassword}` (shown once) | `authn.temp_password_issued` |
| GET | `/api/team/people/:id/handover-preview` | `team.manage` | — | `{customers, leads, openDeals, openFollowUps, suggestedTo}` | — |
| POST | `/api/team/people/:id/deactivate` | `team.manage` **+code**; not the owner | `handOverTo` | `{moved: {...counts}}` | `team.person_deactivated`, `record.bulk_reassigned` |
| POST | `/api/team/people/:id/reactivate` | `team.manage` **+code** | — | `{person, temporaryPassword}` | `team.person_reactivated` |
| POST | `/api/team/departments` | `team.manage` **+code** | `name`, `managerId?` | `201 {department}` | `team.department_changed` |
| PATCH | `/api/team/departments/:id` | `team.manage` **+code** | `name?`, `managerId?` (must be Full, Operations or Sales manager), `position?` | `{department}` | `team.department_changed` |
| DELETE | `/api/team/departments/:id` | `team.manage` **+code** | `movePeopleTo?` | `204` | `team.department_changed` |
| POST | `/api/team/transfer-ownership` | `owner` **+code** | `toUserId` (Full access, active, two-step on) | `{ok}` | `team.ownership_transferred` |
| POST | `/api/business/close` | `owner` **+code**, typed business name | `confirmName` | `202`; status `closing`; data removed after 30 days; downloads offered first | `tenant.closing` |

### 4.2 Two-step sign-in, recovery codes, first sign-in

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| POST | `/api/auth/sign-in/code` | pending sign-in cookie; 5 tries | `code` (6 digits) or `recoveryCode`, `trustDevice?` | `{next: "done"}` + session cookie (+ trusted-device cookie) | `authn.login_success` / `authn.code_fail` / `authn.recovery_code_used` |
| POST | `/api/auth/change-temporary-password` | restricted session (`change_password`) | `newPassword` (full rules; not equal to the temporary one) | `{next: "done"/"setup_two_step"}` + rotated cookie | `authn.temp_password_used`, `authn.password_changed` |
| POST | `/api/me/two-step/start` | signed in (or restricted `setup_two_step`) **+code** (password) | — | `{otpauthUri, secretGroups, expiresAt}` (`no-store`; QR drawn in the browser) | — |
| POST | `/api/me/two-step/confirm` | same | `code` | `{recoveryCodes: [10]}` (shown once) + rotated cookie | `authn.two_step_enabled` |
| POST | `/api/me/two-step/turn-off` | signed in **+code**; refused if the business requires it | — | `204` | `authn.two_step_disabled` |
| POST | `/api/me/recovery-codes` | signed in **+code** | — | `{recoveryCodes: [10]}` (old set stops working) | `authn.recovery_codes_renewed` |
| GET | `/api/me/devices` | signed in | — | `[{id, label, lastUsed}]` (trusted devices) | — |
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
| POST | `/api/security-log/verify` | `security.log` | — | `{intact: bool, firstBadSeq?, lastAnchor}` | `security.log_verified` |
| GET | `/api/security/alerts` | `security.manage` | `open?` | `{items: [{id, kind, person, detail, autoPaused, createdAt}]}` | — |
| POST | `/api/security/alerts/:id/dismiss` | `security.manage` | `note?` | `204` | `security.alert_dismissed` |
| GET | `/api/settings/plan` | `plan.manage` | — | `{plan: "Enterprise", pricePerSeat: {amount: 2500, currency: "USD"}, seats, monthlyTotal, billingStatus}` | — |

The unusual-activity check runs inside `GET /api/customers/:id` (and assistant reads). When a person crosses their
threshold the server logs `security.alert_records_opened`, alerts Full access (banner + email) and, if auto-pause is
on, pauses them in the same request (`security.auto_paused`, response `423`).

---

## 5. Phase 4: reports and retention

| Method | Path | Who | Input | Output | Audit |
|---|---|---|---|---|---|
| GET | `/api/reports/sales` | `reports.view` (scope) | `period` (`week`, `month`, `quarter`, `year`, `custom`), `from?`, `to?`, `personId?`, `departmentId?` | `{series: [{period, won, wonCount, invoiced*}], byPerson: [{person, won, target, winRate, avgDealSize, avgDaysToClose, invoiced*, conversations}], totals, leadSources: [{source, leads, converted, wonValue}]}` (*`accounting.view`) | — |
| GET | `/api/reports/retention` | `reports.view` (scope) | `asOf?`, `period` (`month`, `quarter`) | `{rate, base, retained, counts: {active, atRisk, lapsed, noOrders}, trend: [{month, rate}], dueToReorder: [{customer, lastOrderOn, usualGapDays, daysOverdue, owner}]}` | — |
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
| POST | `/api/assistant/chat` | `assistant.use` | `conversationId?`, `message` (≤ 2,000), `page` (route name) | `text/event-stream`: status lines, answer text, result lists (rows straight from tools), `done` | — (records opened through tools: `record.opened`, via `assistant`) |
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
`authn.code_fail`, `authn.logout`, `authn.timeout`, `authn.unlock`, `authn.unlock_fail`, `authn.step_up_success`,
`authn.step_up_fail`, `authn.step_up_locked`, `authn.password_changed`, `authn.password_reset_requested`,
`authn.password_reset`, `authn.temp_password_issued`, `authn.temp_password_used`, `authn.email_verified`,
`authn.email_change_requested`, `authn.two_step_enabled`, `authn.two_step_disabled`, `authn.two_step_reset`,
`authn.two_step_disabled_by_failures`, `authn.recovery_code_used`, `authn.recovery_codes_renewed` ·
`session.ended_by_self`, `session.ended_by_owner`, `session.signed_out_everyone` · `record.opened`, `record.deleted`,
`record.restored`, `record.voided`, `record.reassigned`, `record.bulk_reassigned` · `data.downloaded`,
`data.imported` · `settings.brand_changed`, `settings.business_changed`, `settings.signin_link_rotated`,
`settings.lists_changed`, `settings.stages_changed`, `settings.security_changed`, `settings.access_rules_changed`,
`settings.retention_changed`, `settings.assistant_changed` · `team.person_added`, `team.person_changed`,
`team.person_paused`, `team.person_unpaused`, `team.person_deactivated`, `team.person_reactivated`,
`team.department_changed`, `team.target_set`, `team.ownership_transferred` · `security.alert_records_opened`,
`security.alert_many_downloads`, `security.auto_paused`, `security.alert_dismissed`, `security.log_downloaded`,
`security.log_verified` · `authz.denied` (403 `not_allowed`, sampled), `csrf.rejected` · `sample.added`,
`sample.removed` · `qbo.connected`, `qbo.disconnected`, `qbo.needs_reconnect`, `qbo.settings_changed`,
`qbo.customers_matched`, `qbo.document_approved`, `qbo.document_cancelled`, `qbo.retry`, `qbo.invoice_emailed_alert` ·
`ai.draft_confirmed`, `ai.injection_suspected`.

Never logged: passwords (even wrong ones), codes, recovery codes, tokens, two-step secrets, QuickBooks tokens, API keys,
CSV contents, photos.
