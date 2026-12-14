# Conroy CRM: phase 2 build brief

Design, 14 December 2026. This is the exact brief for phase 2: **customers, leads, deals, follow-ups, sales and the
dashboard** (spec part A §2), the **industry pack** (spec part C, OWNER-DECISIONS D17–D22), and the owner decisions
taken for this step: repeats every N weeks, every N months and yearly (D23), photos and PDF files on customers, leads
and deals (D24), and the phase-1 leftovers (D25). Phase 1 is built, tested and committed; read its code before adding
to it and follow its conventions ([PHASE-1-BRIEF.md](PHASE-1-BRIEF.md)).

Read first, in this order: [SPEC.md](SPEC.md) part A §2 and the Design section, part C; this brief;
[PHASES.md](PHASES.md) phase 2; [OWNER-DECISIONS.md](OWNER-DECISIONS.md) D12, D13, D16–D27; [schema.sql](schema.sql)
PARTs 7, 8 (sales, lines, imports), 11 (the two phase-2 functions), 11c (the two reassign functions), 11d (the
`[from phase 2]` guards), 12 (every `[from phase 2]` block), 13 (the `[from phase 2]` grants); [rls-proof.js](rls-proof.js)
sections 30–32; [API.md](API.md) §0, §3 and §8; [UI.md](UI.md) §0–§11, §16, §21; [PERMISSIONS.md](PERMISSIONS.md)
§3–§5, §10; [THREAT-MODEL.md](THREAT-MODEL.md) §4.4, §4.5, §4.9, §4.11; [INDUSTRIES.md](INDUSTRIES.md) §6 and §9;
[ARCHITECTURE.md](ARCHITECTURE.md) §6, §8, §10, §11, §15; [PREVIEW.md](PREVIEW.md) §1. If two documents disagree, the
order of authority is: SPEC.md part A, then SPEC.md part C, then this brief, then schema.sql, then the other
documents. Report any disagreement instead of guessing (§11 lists the ones found while writing this brief).

Ground rules (unchanged from phase 1, plus three):
- Build in `apps/conroy-crm/` only. Do not edit `apps/meet-conroy` or `apps/meet-conroy-server`. Do not commit or push
  unless the owner asks.
- Node.js 22 for development and CI, CI also on Node 24. One runtime dependency, `pg@8.23.1`. **No new dependency in
  phase 2**: the S3 signing, the Postmark-style mailer, CSV, JPEG and PDF checks are written with `node:crypto`,
  `node:zlib` and `fetch`. Playwright stays a test-only tool (`require('playwright')`), never in `package.json`.
- Plain words on every screen, email and guide page; never "free" in any form; the product name only in the sign-up
  small print and email footers; everywhere else the business's own name, logo and accent colour; once an industry is
  chosen, the industry's own words for customers and deals (shared/plain-words.js gains the word functions, §2.2).
- Honesty: a feature appears on a screen only once it works. Industry features of later steps are listed in the
  industry picker with their step ("Coming in step 4"), never as buttons that do nothing.
- New: every SQL statement is a fixed string or built only from code-owned constants (§7.8); the lint proves it.
- New: nothing about records is kept in `localStorage` or `sessionStorage` (THREAT-MODEL T21), including the
  "How did it go?" note and unsent forms; they live in memory only.
- New: test secrets are fake and never start with `apik_`, `sk-ant-`, `sk-proj-`, `AKIA` or `ghp_`; no PRIVATE KEY
  blocks (the S3 fakes use `TESTKEYID0000000000` style ids).

---

## 1. What phase 2 delivers

Each item lists where its detail lives. All of it is scoped (a sales rep sees only their own records; PERMISSIONS.md
§3) and every change is checked by the database as well as the route.

1. **Customers and contacts** with every field in spec §2 (business name, contact person, phone, WhatsApp, email,
   address, customer type, tags, what they buy, notes, who looks after them) plus the industry's extra fields
   (§2.2); more contacts per customer; duplicate check by name, phone and email (`customer_exists_in_business` answers
   only yes or no for records outside the person's scope). API.md §3.1, UI.md §4.
2. **Search** across customers, leads and deals by name, phone (any format: digits compared) or email; the header search
   on every screen. API.md §3.9.
3. **CSV import** of customers, leads and products with **column matching** (§2.6) and a preview, and **CSV download**
   of what the person can see, which needs `data.download` and **a new emailed code every time** (a single-use grant,
   2 minutes, bound to the route and filters, used up in the same transaction as the `data.downloaded` log row).
   API.md §0, §3.10.
4. **Products** (name, unit, price, active). API.md §3.3.
5. **Leads** with source, estimated value and the statuses New, Contacted, Qualified, Lost (with a reason) and
   Converted; **one-step convert** makes the customer, the first contact and a deal in one transaction. API.md §3.4.
6. **The board** (pipeline): drag and drop on desktop, the **Move sheet** on phones, **keyboard moves** (§2.5);
   stages the owner renames, adds, reorders and removes (open deals in a removed stage move to a stage the owner
   picks); **won or lost with a reason** (owner-editable chips), using the industry's labels for the two buttons
   (§2.2). API.md §3.5, UI.md §6.
7. **Communication history** on customers, leads and deals (call, WhatsApp, email, visit, meeting, note). API.md §3.6.
8. **One-tap Call and WhatsApp** (`tel:` and `https://wa.me/<digits>`), then **"How did it go?"** when the person comes
   back to the page (§2.7). UI.md §7.
9. **Follow-ups** with due date, time, priority and **repeats: every N weeks (1–52), every N months (1–24), or every
   year** (D23, §2.3). A repeat makes the next follow-up once, when this one is done.
10. **The daily reminder email** at the business's own hour (Settings, default 7:00 business time), one per person,
    only when they have something due, built under that person's scope, with a one-click unsubscribe that turns off
    only that email (`/u/:token`: GET shows a page and changes nothing, POST acts; RFC 8058 headers). ARCHITECTURE.md
    §6.2.
11. **Sales** with product lines; totals worked out on the server in minor units, half up per line. API.md §3.8.
12. **The dashboard**: follow-ups overdue and today, deals by stage with values, won this month, sales this month
    against the owner's target, recent activity; the person's own figures for reps. API.md §3.9, UI.md §3.
13. **Recently deleted** with restore for 30 days (customers, leads, deals, activities, follow-ups, sales, products,
    photos and files), then removed for good by the hourly clean-up. API.md §3.10.
14. **Branded print layouts**: a customer, lead or deal page prints with the business's logo, name and accent colour,
    its details, extra fields, history and photos (§2.9). Printing a list or report is a download (item 3).
15. **Try with sample data** and one-tap **Remove sample data** (with Undo for 10 seconds), using the industry's sample
    business, words, stages and fields (§2.8).
16. **The industry pack** (D22, §2.2): the question "What kind of business is it?" in sign-up after the email code and
    before the logo (skippable as "Something else"), and Settings › Your industry.
17. **Photos and PDF files** on customers, leads and deals (D24, §2.4), counted against a per-business quota.
18. **Phase-1 leftovers** (D25, §2.10): the production mail, file store and anchor adapters; the staging `noindex`
    header and "Test site" ribbon; the hourly clean-up that now really removes expired codes, step-up grants, pending
    sign-ins and links; and the `lint.no_string_built_sql` test.

**Not in phase 2:** staff accounts and access levels beyond the owner (phase 3; until then the owner is the only
person, but every scope rule is built and proved now with seeded staff in the tests), the owner's "View as" (phase 3,
D26), retention and reports (phase 4, with groupings by tag, customer type and town, D27), QuickBooks (phase 5), the
assistant and photo reading (phase 6), industry tools (step 7). No message templates written for the person, no
school-term repeats, no video or sound files, no signing on screen.

---

## 2. How the new parts work

### 2.1 Requests

Nothing changes in the request path of PHASE-1-BRIEF.md §2: every route is declared in `server/http/routes.js` with
its auth, permission, step-up, body cap, input and output schema, rate buckets and audit events; every database call
runs inside `db.withRequest` (sealed context, scope from the database). Lists use the cursor and the 50-row limit of
API.md §0, count toward the hourly "records opened" check (10 rows = 1 open), and at most 100 list or search pages a
person an hour (THREAT-MODEL T25).

### 2.2 The industry pack (D22)

**Where the catalogue lives.** `docs/industries.json` (145 industries, 792 KB pretty-printed) stays the one source.
A build step, `tools/build-industry-packs.mjs`, writes the files the app uses, and its `--check` mode fails when they
are out of date (test `industry.packs_match_catalogue`, like `cut-migrations --check`):

| Generated file (committed) | What is in it | Size |
|---|---|---|
| `public/industries/v<version>/index.json` | catalogue version; the 14 sectors (id, name, line); per industry: id, name, sector, who, the first 4 examples, the words for customers and deals | about 70 KB (19 KB compressed) |
| `public/industries/v<version>/<id>.json` (145 files) | the industry's open stages, Won and Lost labels (the last two catalogue stages), extra fields (key, kind, label from `name`, hint from `why`, options or "own list"), features with their step, the extras lines with their step, suggested follow-ups (`reminders`), sample business name, regulated note | about 3.5 KB each |

Sources and the Meet Conroy welcome keywords are left out. The browser loads `index.json` when the picker opens and
one industry's file when the person taps it; both are static files under `/v/<build>/industries/...` with the
long cache of the other static files. The server reads the same generated files once at boot into a frozen map
(`server/services/industry.js`), so the server and the page can never disagree; a business's choice is validated
against that map, never against what the page sends.

**Field keys and options.** Each extra field gets a stable key `<slug>:<kind>` (slug: the name in lower-case ASCII,
other characters to `_`, at most 40; `birthday:date`). The same name with another kind is another field (11 names are
used with two kinds today). The build step refuses two fields with the same key in one industry and refuses a key that
changes between catalogue versions unless the catalogue lists it in `renamedKeys`. Choice fields need their options:
build step 1 adds `options` (2–40 entries) to every choice field whose "why" names them, and `"ownList": true` to the
rest (the business's own list of stylists, insurers, villas; the owner fills it in Settings); the validator then
refuses a choice field with neither (INDUSTRIES.md §9.3).

**Choosing.** One service function, `applyIndustry(tx, industryId | null)`, used by sign-up and by Settings, in one
transaction:
1. Upsert `crm.tenant_industry`: industry key (NULL for "Something else"), catalogue version, the words (one and many
   for customers and deals), the Won and Lost labels. "Something else" keeps the plain words (customer, deal; Won,
   Lost) and the default stages (OWNER-DECISIONS D12).
2. Stages: at sign-up (no deals yet) the default pipeline's stages are replaced by the industry's open stages. In
   Settings the owner chooses **Use the new stages** or **Keep my stages** (UI.md §21.5). With the new stages, the
   preview lists each current stage that holds open deals with a picker for its new stage, a best guess filled in
   (the same name ignoring case, else the first stage); on saving, stages whose name matches a new stage keep their
   deals and take the new position, new names are added, the other old stages are archived once their open deals have
   moved as the owner picked. Won and lost deals keep their status; reports count status, never stage names
   (`reports.won_lost_unchanged_by_stage_names`). Keep my stages changes only the words, Won and Lost labels and fields.
3. Extra fields: upsert by key into `crm.extra_fields`; fields the new industry brings are turned on; fields it does
   not bring are turned off (hidden), never deleted, so their values stay (`industry.fields_hidden_not_dropped`).
4. Log `settings.industry_changed` (old and new industry, counts of stages moved and fields hidden).

**Coming from Meet Conroy.** Sign-up accepts `?industry=<id>` (UI.md §21.6): a known id is shown already chosen,
with **Change**; an unknown id is ignored. The id is checked against the server's map before anything is saved.

**Words.** `shared/plain-words.js` gains `words(tenantIndustry)` returning `{customer, customers, deal, deals, won,
lost}` with plain defaults; every screen, the dashboard, the board, the reminder email and the guide's examples use
it (`industry.words_one_and_many`, `e2e.industry_words_in_menus_and_email`). The words come from the server with
`GET /api/session`, never from the URL.

**Suggested follow-ups.** The industry's `reminders` appear as one-tap suggestions on the new follow-up form
("Suggested for your business"). Tapping one fills the title; nothing is ever added on its own
(`industry.suggested_follow_ups_never_added_alone`).

**What the picker shows.** Search box and sector chips; each industry with its name and "who" line. Tapping one opens
its sheet: the words, the stages, the extra fields, and "Where you fit": the industry's features grouped as **Ready
now** (step 1 and step 2 features and extras) and **Coming in step N** (each later feature with its step). Later
features are plain text, never buttons (`e2e.industry_where_you_fit_labels`).

### 2.3 Repeats (D23)

`crm.tasks` has `repeat` (`none`, `weekly`, `monthly`, `yearly`), `repeat_every` (weeks 1–52, months 1–24, years 1),
`repeat_day` (monthly and yearly: the day first chosen) and `repeat_month` (yearly). The next date is counted from the
due date, not from the day it was ticked off: weekly adds 7 × N days; monthly adds N months and uses the chosen day or
the month's last day (31 → 30 April → 31 May); yearly uses the chosen month and day, and 29 February becomes 28
February in other years. If the next date would already be past (the follow-up was done late), the next occurrence on
or after today is used, so a late tick never piles up overdue repeats. Done makes the next one once, guarded by the
unique index "one open per series" (`tasks.done_creates_next_once`). The form offers: Does not repeat · Every week ·
Every 2 weeks · Every month · Every 3 months · Every year · Other (every [N] weeks or months). Pure function
`shared/repeats.js#nextDue(task, today)`; unit test `tasks.next_repeat_dates` covers each rule, month ends, 29 February
and a late tick.

### 2.4 Photos and PDF files (D24)

- **Where:** customers, leads and deals (`files.attached_type` and `attached_id`). Up to 50 per record.
- **Photos:** the page reads the chosen image with `createImageBitmap(file, {imageOrientation: 'from-image'})` (any
  image the browser can open, never SVG), draws it at most 2048 px on the long side, and sends a JPEG at quality 0.85,
  so location and camera details never leave the phone. The server (`server/services/jpeg.js`, built now and reused by
  phase 6) checks the JPEG start and end markers, walks every segment, reads the size from the SOF segment (at most
  2048 × 2048), removes APP1–APP15 and COM segments again, refuses anything after the end marker (no polyglots), and
  stores the cleaned bytes as `image/jpeg`, purpose `photo`, key `t/<business>/photo/<random>.jpg`.
- **PDFs:** at most 6 MB; must start with `%PDF-1.` or `%PDF-2.` and end with `%%EOF` in its last 1 KB; refused if
  encrypted (`/Encrypt`) or if the raw bytes or any Flate stream (inflated with an output cap of 50 MB) name
  `/JavaScript`, `/JS`, `/Launch`, `/EmbeddedFile`, `/RichMedia`, `/XFA`, `/OpenAction` or `/AA`. Stored as
  `application/pdf`, purpose `document`, key `t/<business>/document/<random>.pdf`. The person's file name is kept only
  as `display_name` (at most 120 characters, control characters removed), never as the key.
- **Serving:** through `GET /api/files/:id` only, scope-checked like the record (a file the person cannot see is the
  same 404). Photos: `Content-Type: image/jpeg`, `Content-Disposition: inline; filename="photo.jpg"`. PDFs:
  `Content-Disposition: attachment; filename="<ASCII version>"; filename*=UTF-8''<encoded>`, never inline and never in
  a frame; the phone opens its own viewer. Both: `X-Content-Type-Options: nosniff`, `Content-Security-Policy:
  default-src 'none'; sandbox`, `Cross-Origin-Resource-Policy: same-origin`, `Cache-Control: private, no-store`.
  Opening a file counts as opening its record (the hourly check).
- **Quota:** `crm.tenant_storage` counts every stored byte of the business (photos, PDFs, logos, import files), kept
  by a trigger on `crm.files`; an upload past the quota (default 2 GB) is refused in the same transaction with
  "Your business has used its 2 GB for photos and files. Remove some you no longer need, or ask us for more room."
  Nobody writes the counter directly (proof section 31).
- **Removing:** to Recently deleted (`records.delete`), restorable for 30 days; the clean-up then deletes the stored
  object and the row, which gives the bytes back. Removing a customer, lead or deal sends its files with it.
- **Health records:** none (OWNER-DECISIONS D19). The panel says "Do not add medical records, ID cards or bank papers
  here." and, for industries with a `regulated` note, shows that note.
- **Store:** the disk adapter in development and tests; the S3 adapter (§2.10) on staging and production; the store
  refuses any key outside `t/<business>/`.

### 2.5 The board

Columns are the open stages; cards are ranked by `board_rank` (a float between neighbours, renumbered when the gap is
below 1e-9: `rank.board_positions`). Desktop: pointer drag with a drop placeholder. Phone (and any width under 900 px):
tapping a card's "Move" opens a sheet listing the stages, then "Won" and "Lost" with the industry's labels. Keyboard:
Tab to a card, Space picks it up, arrow keys move it between columns and positions, Space or Enter drops, Escape puts it
back; an `aria-live` region says "Moved to Quote sent, position 2 of 5". Won and Lost always ask for a reason chip.

### 2.6 CSV import and download

Import (`records.import` + a code): one CSV of at most 5 MB and 10,000 rows; strict RFC 4180 parsing (UTF-8 with or
without BOM, comma or semicolon detected from the header line, quoted fields, no formulas evaluated); the file is kept
as a temporary file (24 hours) under `t/<business>/import/`. **Column matching:** each header is matched to a field by
exact name, then by a fixed list of common names ("Mobile", "Cell", "Tel" → phone; "Company" → business name), then
by the industry's words and extra field labels; the person can change any match or choose "Leave out"; the preview
shows the first 20 rows as they will be saved, how many are new, how many match an existing record (by email, then
phone digits) and what happens to them (skip, update or add, the person's choice), and every row that will fail with
its row number and a plain reason. Running it is one job per import, in batches of 500 rows, each a transaction;
errors keep row numbers only, never contents. Download: as phase 1 designed (§1 item 3); each file name carries the
business's slug and the date (`downloads.csv_filename_has_business_slug`); every cell quoted, formula characters
prefixed with `'`, UTF-8 BOM and CRLF.

### 2.7 One-tap Call and WhatsApp, then "How did it go?"

The Call and WhatsApp buttons are plain links (`tel:+<digits>`, `https://wa.me/<digits>`); the WhatsApp number is the
customer's WhatsApp, else their phone, normalised by `shared/phone.js` with the business's country code
(`phone.normalise_and_whatsapp_digits`). Tapping one records in memory which record and which kind. When the page
becomes visible again (`visibilitychange`) within 2 hours, a sheet asks "How did the call with Ocean Grill go?"
(UI.md §5.3) with one-tap outcomes (**Spoke to them**, **No answer**, **Left a message**, **Not now**), an optional
note and "Add a follow-up?"; one tap logs an activity with `via = 'one_tap'`; **Not now** logs nothing. Nothing is stored in browser storage.

### 2.8 Sample data

"Try with sample data" (Home, for a business with no customers yet) adds one sample batch: the industry's sample
business name in the welcome line, 25 customers, 15 leads, 12 deals across the industry's stages (some won and lost
with reasons), 60 activities, 20 follow-ups (some repeating), 80 sales with lines over 9 months and 8 products (API.md
§3.10), all marked with the batch id. Extra fields are filled for date, choice, yes/no, number, money and phone kinds; text extras stay empty
rather than invented. Names come from a fixed list in `shared/sample-names.js` (no real people). "Remove sample data"
is one tap, no code and no confirm box (spec): it marks the batch removed and hides its records at once, offers Undo
for 10 seconds, then deletes them; records the owner added stay, and the bar says what else goes ("This also removes 2
notes you added to sample customers"). `sample.add_and_remove_leaves_real_records`, `sample.matches_industry`.

### 2.9 Branded print layouts

Each customer, lead and deal page has "Print". It uses a print style sheet (no new route, nothing leaves the screen
that the person was not already seeing): the business's logo and name at the top in its accent colour, the record's
details and extra fields, the last 50 history entries, open follow-ups, and its photos (up to 12, 2 per row) with
PDF names listed. Printing a list or a report is a download (`/api/downloads/print/:what`, grant and code). Test
`e2e.print_layout_has_logo_name_accent` prints to PDF with Playwright and checks the logo, name and accent colour.

### 2.10 The phase-1 leftovers (D25)

- **Mailer `server/ports/mailer/postmark.js`**: `POST {MAIL_API_BASE}/email` (default `https://api.postmarkapp.com`)
  with the server token header, JSON body (From, To, Subject, HtmlBody, TextBody, MessageStream, Headers including
  `List-Unsubscribe` and `List-Unsubscribe-Post`). 200 marks the outbox row sent with the provider id; 429 and 5xx retry
  with the outbox backoff; 4xx marks it failed with the provider's error code (never the body). Bounce webhook: the
  phase-1 `/api/webhooks/mail` checks the provider's signature (Basic credentials plus an HMAC header we configure).
  Tested against `test/fakes/mail-provider.js` (extend it) on 127.0.0.1.
- **File store `server/ports/store/s3.js`**: PUT, GET, DELETE and HEAD of objects with AWS Signature Version 4 written
  with `node:crypto` (`x-amz-content-sha256` of the body, `x-amz-date`, path-style URLs for S3-compatible hosts);
  tested against AWS's published SigV4 test vectors and against `test/fakes/s3.js`, a local server that recomputes
  every signature and stores objects in memory.
- **Anchor store `server/ports/anchors/s3-object-lock.js`**: PUT with `x-amz-object-lock-mode: COMPLIANCE`,
  `x-amz-object-lock-retain-until-date` (now + 400 days) and `x-amz-checksum-sha256`; reading the newest anchor lists by
  prefix. Its own credentials (another account). The fake refuses to overwrite or delete a locked object, and a test
  proves the adapter never tries.
- **Boot** refuses production with the dev mail outbox (phase 1), the disk store or the disk anchor store; refuses an
  S3 or Postmark host that is not on the egress allow-list.
- **Staging** (`NODE_ENV=staging`): every response carries `X-Robots-Tag: noindex, nofollow`; `/robots.txt` says
  `Disallow: /`; every page, including sign-in, sign-up and the branded sign-in page, shows a "Test site" ribbon (a
  fixed bar at the top, role `note`, not covering content; layout checks run with it); email subjects start with
  "[Test]". Never shown in production (`staging.noindex_and_ribbon`, `staging.not_in_production`).
- **Hourly clean-up**: the schema now lets a job context read and delete its own business's expired emailed codes,
  expired step-up grants, expired pending sign-ins and expired or used reset and email-change links (schema.sql PART
  12d `[from phase 2]`, grants in PART 13; proof section 32). `server/jobs/cleanup.js` runs per business with
  `begin_job(tenant, 'cleanup')` and also removes temporary files past `expires_at` (object first, then row) and
  Recently deleted rows older than 30 days (attachments' objects first). The README's "known gap" line goes.
- **`lint.no_string_built_sql`** (§7.8).

---

## 3. Files to create or change

```
apps/conroy-crm/
  tools/
    build-industry-packs.mjs   industries.json -> public/industries/v<version>/{index.json,<id>.json}; --check mode;
                               field keys, own lists, renamedKeys check; refuses sources/welcomeKeywords in output
    cut-migrations.mjs         CHANGE: cut 0002_phase2.sql by the per-phase rule (§4.1); --check covers 0001 and 0002
    build-industries-md.cjs    CHANGE (prose only): §6 repeats line, §9.2 honesty line, the team extra's "when" text
    validate-industries.cjs    already updated for D23-D27; build step 1 adds the choice-options check
    lint-sql.mjs               the lint of §7.8 (also run by the unit test)
  public/industries/v1/        GENERATED: index.json and 145 industry files (committed)
  server/
    db/migrations/0002_phase2.sql   GENERATED by cut-migrations, committed
    services/
      customers.js contacts.js lists.js products.js leads.js convert.js pipeline.js deals.js activities.js
      followups.js sales.js dashboard.js search.js imports.js downloads.js deleted.js sample-data.js
      industry.js              catalogue map (frozen, from the generated files), applyIndustry, words
      extra-fields.js          read and write values by kind; hidden fields never returned
      files.js                 attachments: upload, list, serve, remove, restore; quota message
      jpeg.js                  JPEG segment walk and metadata strip (no dependency)
      pdf.js                   PDF checks (§2.4) with zlib inflate and output cap
      csv.js                   strict parser and safe writer (BOM, CRLF, quotes, formula prefix)
      print.js                 nothing server-side beyond the record payload; listed so nobody adds a PDF renderer
    jobs/
      reminders.js             daily reminder (ARCHITECTURE.md §6.2), per business at its hour, per person in scope
      imports.js               runs an import in batches
      setup-phase2.js          one-time, idempotent: default pipeline, stages, reasons, lead sources, customer types
                               for businesses made in phase 1 (§4.4)
      cleanup.js               CHANGE: per business, the new deletions (§2.10)
    ports/mailer/postmark.js  ports/store/s3.js  ports/anchors/s3-object-lock.js  ports/sigv4.js
    http/routes.js             CHANGE: every route in §5
    http/headers.js            CHANGE: staging noindex; file response headers
    http/static.js             CHANGE: /robots.txt on staging; /v/<build>/industries/*
    mail/templates.js          CHANGE: daily reminder, unsubscribe confirmation
  shared/
    phone.js repeats.js money-lines.js rank.js csv-columns.js sample-names.js
    plain-words.js             CHANGE: words(tenantIndustry)
  public/js/views/
    customers.js customer.js leads.js lead.js board.js deal.js followups.js sales.js sale.js dashboard.js
    imports.js deleted.js industry-picker.js settings-industry.js settings-lists.js settings-stages.js unsubscribe.js
  public/js/
    move-sheet.js board-keys.js how-did-it-go.js attach.js print.css test-site-ribbon.js
  test/
    unit/  api/  rls/  e2e/    the tests of §9 (file per area)
    fakes/s3.js  fakes/mail-provider.js (extended)
    fixtures/ pdf-with-js.pdf pdf-encrypted.pdf jpeg-with-gps.jpg jpeg-trailing-html.jpg csv/*.csv lint/*.js
  help/guide.md                CHANGE: the phase-2 guide pages of PHASES.md
```

---

## 4. Database: migration 0002

### 4.1 How 0002 is cut

`tools/cut-migrations.mjs` grows from "0001 + later" to one file per phase, by this rule (implemented and proved in
`docs/rls-proof.js#cutPhases`, section 30): a statement goes to **every** migration if it is a `SET ROLE`, `RESET ROLE`
or `SET search_path` line or carries `[each phase]`; to **phase N** if a `[from phase N]` marker covers it (a marker on
a comment line covers the statements after it up to the next blank line); otherwise to **phase 1** in a phase-1 PART
(0–6, 11, 11b, 11d, 12, 13, 14), or to **the first phase its PART's header tag names** (`[Phase 2]`, `[Phase 2 / 4 / 5]`
→ 2, `[Phase 5]` → 5; PART 11c's tag sits on the header's second line). Each migration keeps file order. PART 8's
retention snapshots now carry `[from phase 4]`, and PART 11c's `hand_over_all` and `pause_self_for_unusual_activity`
carry `[from phase 3]`, so 0002 holds exactly the phase-2 objects. 0001 is unchanged by this brief (checked:
`node tools/cut-migrations.mjs --check` still matches the committed file). 0002 has 167 statements.

The migration test (`migrations.phase1_matches_schema`, extended, and new `migrations.phase2_matches_schema`) does
what proof section 30 does: 0001 alone gives exactly the phase-1 objects except the listed phase-2 additions to
phase-1 tables (below); 0002 on top of 0001 **with its data** makes exactly the 24 phase-2 tables and every object of
schema.sql on an existing table or function, the phase-6 assistant-reader grants aside, which 0002 must not contain;
0003–0006 on top equal the whole file. **Fix in `test/helpers/catalogue.js`** (found by this brief): its ACL list is
built with `string_agg(..., ',' ORDER BY 1)`, which orders by the constant 1, i.e. not at all; two equal grant sets in
a different order then differ. Order by the entry (done in rls-proof.js).

### 4.2 New tables (all PART 7 unless stated; RLS enabled and forced with `tenant_isolation` by PART 12a)

| Table | Purpose | Policies beyond tenant isolation |
|---|---|---|
| `customer_types`, `tags`, `lead_sources`, `outcome_reasons`, `pipelines`, `pipeline_stages` | Owner lists and stages | RESTRICTIVE writes: `settings.business` (tags: anyone may add, API) |
| `products` | Products and prices | writes `products.manage`; hard delete `records.delete` |
| `customers`, `contacts`, `customer_tags`, `customer_products` | Customers and their parts | scope (12j); owner change guard; soft-delete guard; hard delete `records.delete` |
| `leads` | Leads | scope; owner change guard; soft-delete guard |
| `deals`, `deal_lines`, `deal_stage_history` | Deals | scope (own or through the customer); guards as above |
| `activities` | Communication history | scope through the linked record |
| `tasks` | Follow-ups, **repeats extended for D23** (`repeat` adds `yearly`; `repeat_every`, `repeat_month`; constraint `tasks_repeat_shape`) | scope (assignee or linked record) |
| `sales`, `sale_lines` (PART 8) | Sales with lines | scope through the customer |
| `imports` (PART 8) | Import runs | private to the creator (12h) |
| **`tenant_industry`** | The business's industry: key (NULL = Something else), catalogue version, the four words, Won and Lost labels, who chose it; words checked for control characters and `<` `>` | writes `settings.business` (12g); guard `crm.guard_tenant_industry`: a change after the first choice also needs a fresh code |
| **`extra_fields`** | The business's extra fields: key `<slug>:<kind>` (checked), kind, label, hint, options (≤ 40, ≤ 4,000 bytes), position, `enabled` (off = hidden, values kept), industry and catalogue version | writes `settings.business` |
| **`extra_field_values`** | One value per field per customer, in the column of its kind (`num_nonnulls = 1`); trigger `crm.check_extra_value` refuses a value in the wrong column or for a field not found; cascades when the customer is finally removed | scope through the customer (12j) |
| **`tenant_storage`** | Stored bytes and quota per business (default 2 GB) | RESTRICTIVE: no INSERT, UPDATE or DELETE for any app role; kept only by `crm.count_file_bytes()` (SECURITY DEFINER, owned by `crm_owner`, AFTER INSERT OR DELETE on `crm.files`), which raises `storage_full` (SQLSTATE 54000) past the quota |

Phase-2 functions and grants (all already in schema.sql): `customer_exists_in_business`, `next_sale_number`,
`reassign_customers`, `reassign_records` (EXECUTE to `crm_rw`); triggers `a_guard_owner` (customers, leads, deals),
`a_guard_delete` (products, customers, leads, deals, activities, tasks, sales **and files**), `a_guard` on
`tenant_industry`, `extra_field_values_kind`, `files_count_bytes`.

### 4.3 Changes to phase-1 tables (the only ones)

| Table | Change (`[from phase 2]` statements in their phase-1 PART) | Why |
|---|---|---|
| `crm.files` | purpose adds `document`; content type adds `application/pdf`; new columns `display_name`, `deleted_at`, `deleted_by`; new checks `files_document_is_pdf`, `files_document_attached`, `files_attached_kinds` (only photos and documents are attached); index `files_deleted_idx`; RESTRICTIVE `perm_delete` (an attached file is finally removed only with `records.delete`); the soft-delete guard; the bytes trigger; `scope` replaced by the whole rule (attached files follow their record) | D24 |
| `crm.email_codes`, `crm.step_up_grants` | policy `job_cleanup_read` (SELECT, `crm_jobs`, own business, job context, expired or used) | D25 clean-up |
| `crm.pending_signins`, `crm.password_reset_tokens`, `crm.email_tokens` | policy `job_cleanup` (`crm_jobs`, own business, job context, expired or used; `WITH CHECK (false)`), GRANT SELECT, DELETE to `crm_jobs` | D25 clean-up |

These are exactly the allowed differences in the 0001 test (`P2_ON_P1` in proof section 30). No phase-1 statement's
text changed, so 0001 is unchanged.

### 4.4 Data in 0002

None. A migration runs as `crm_migrator`, which row-level security (FORCE) lets see no business rows, so the default
pipeline, stages (D12), won and lost reasons, lead sources and customer types of businesses made in phase 1 are
added by the one-time job `setup-phase2` (per business, `begin_job`, idempotent: skips a business that has a pipeline).
PHASE-1-BRIEF.md §4 said "phase 2's migration fills" them; this brief changes the how (§11). From phase 2, sign-up
adds them in its own transaction, then `applyIndustry` replaces the stages if an industry is chosen. A phase-1
business has no `tenant_industry` row: the app treats that as "Something else" and Home shows "Tell us what kind of
business it is" once (dismissible), which opens Settings › Your industry.

### 4.5 Proof result

`docs/rls-proof.js` on PostgreSQL 16.15, 14 December 2026: **236 passed, 0 failed** (187 phase-1 checks, the
extended section 30, and the new sections 31–32). §9.3 lists the new ones.

---

## 5. Endpoints

All of API.md §3 (3.1–3.10) plus the routes below. Every route: CSRF and origin checks for non-GET, JSON bodies with
unknown fields refused, `session_global` (600/min) on top of the buckets named. "+code" = needs a fresh code (settings
window, 10 minutes); "grant" = needs a single-use download grant.

### 5.1 Pages

| Method | Path | Notes |
|---|---|---|
| GET | `/customers`, `/customers/:id`, `/leads`, `/leads/:id`, `/board`, `/deals/:id`, `/follow-ups`, `/sales`, `/sales/:id`, `/imports/:id`, `/deleted`, `/settings/industry`, `/settings/lists`, `/settings/stages`, `/signup/industry` | HTML shell; the view loads its data from the API |
| GET, POST | `/u/:token` | Unsubscribe from the daily reminder: GET shows the page and changes nothing; POST (also RFC 8058 one-click) turns it off. Token = HMAC(`unsubscribe|<user>`), no session needed; `unsubscribe_ip` 30/IP/h |
| GET | `/robots.txt` | Staging only: `Disallow: /`. Production: 404 as today |
| GET | `/v/<build>/industries/v<version>/*.json` | Static, immutable, no session (the catalogue is not private) |

### 5.2 API (new or changed; the full rows are in API.md §2.1, §3.7, §3.10–§3.13)

| Method | Path | Auth | Perm / step-up | Rate | DB | Audit |
|---|---|---|---|---|---|---|
| PUT | `/api/signup/industry` | owner's session during sign-up, while no `tenant_industry` row exists (then `409`) | `settings.business`; the step-1b code keeps the window open | `settings_session` 20/h | `applyIndustry` (insert) | `settings.industry_changed` |
| GET | `/api/industry` | session | signed in (switched-on fields only without `settings.business`) | — | `tenant_industry`, `extra_fields` | — |
| GET | `/api/settings/industry/preview` | session | `settings.business` | `settings_session` | stage matching and counts; changes nothing | — |
| PUT | `/api/settings/industry` | session | `settings.business` **+code** | `settings_session` | `applyIndustry` (update), stage moves | `settings.industry_changed` |
| PATCH | `/api/settings/extra-fields/:id` | session | `settings.business` **+code** | `settings_session` | `enabled`, `position`, own-list `options` | `settings.fields_changed` |
| POST, PATCH, GET | `/api/customers`, `/api/customers/:id` | session | as API.md §3.1 | — | also `extra` (values of switched-on fields) | as API.md |
| PUT | `/api/customers/:id/extra` | session | `customers.edit` (scope) | — | upsert values by kind; `null` clears | — |
| GET | `/api/follow-ups/suggestions` | session | `tasks.edit` | — | the industry's `reminders` from the server's catalogue map | — |
| POST, PATCH | `/api/follow-ups` | session | as API.md §3.7 | — | `repeat` adds `yearly`; `repeatEvery`; day and month taken from `dueOn` | — |
| POST | `/api/files` | session | edit right on the record (`customers.edit`, `leads.edit` or `deals.edit`) and scope | `upload_session` 60/h | checks (§2.4), store put, `files` insert (quota trigger) | `record.file_added` |
| GET | `/api/files?type=&id=` | session | view right on the record (scope) | — | list, not deleted | counted as opening the record |
| GET | `/api/files/:id` | session | view right on the record (scope) | `file_session` 300/h | store get; headers §2.4 | `record.opened` (with the file id) |
| PATCH | `/api/files/:id` | session | edit right on the record (scope) | — | `display_name` | — |
| DELETE | `/api/files/:id` | session | `records.delete` (scope) | — | `deleted_at`, `deleted_by` | `record.deleted` (file) |
| POST | `/api/deleted/file/:id/restore` | session | `records.delete` (scope) | — | clears `deleted_at` (bytes were still counted) | `record.restored` |
| GET | `/api/storage` | session | `settings.business` | — | `tenant_storage` | — |
| POST, PUT | `/api/imports`, `/api/imports/:id/mapping` | session | as API.md §3.10 | `import_session` 10/h | mapping also to `extra:<field key>` and "skip" | as API.md |
| PUT | `/api/settings/business` | session | `settings.business` **+code** | `settings_session` | `reminderHour`, `remindersOn` now drive the daily email | `settings.business_changed` |
| PATCH | `/api/me` | session | own | — | `dailyReminder` (fixed SQL, §7.8) | — |
| GET | `/api/session` | session | signed in | — | adds `industry`, `ui.liveSteps`, `ui.testSite` | — |

Rate buckets added to `server/http/ratelimit.js`: `settings_session` 20/h, `upload_session` 60/h, `file_session`
300/h, `unsubscribe_ip` 30/h per IP, `import_session` 10/h, `download_session` 10/h (THREAT-MODEL T48: downloads 10 an
hour), `sample_session` 10/h, `search_session` covered by the list-page cap of T25.

### 5.3 New audit events (API.md §8)

`settings.industry_changed`, `settings.fields_changed`, `settings.business_changed`, `settings.lists_changed`,
`settings.stages_changed`, `record.file_added`, `record.deleted`, `record.restored`, `record.voided`,
`record.bulk_reassigned`, `record.opened`, `record.listed_bulk`, `data.imported`, `data.downloaded`,
`sample.added`, `sample.removed`, `mail.unsubscribed`. Each with ids and counts only, never record contents.

---

## 6. Screens (phone 390 × 844 first, then desktop 1440 × 900)

| Screen | Phone | Desktop |
|---|---|---|
| Sign-up › "What kind of business is it?" (after the code, before the logo) | Search box, sector chips that scroll sideways, list of industries; tap → sheet with words, stages, extra fields, "Where you fit" (Ready now / Coming in step N); "Use this" and "Something else"; "Skip" = Something else | Same, sheet as a side panel |
| Home (dashboard) | Cards stacked: follow-ups (overdue, today), deals by stage with values, won this month, sales against target, recent activity; "Try with sample data" for an empty business; "Tell us your industry" once for phase-1 businesses | Two columns of cards |
| Customers (industry word) | Search, filters sheet, list with Call and WhatsApp buttons | Table with the same columns and a detail pane |
| Customer / lead / deal page | Details, extra fields, Call, WhatsApp, Add note, Add follow-up, Photos and files (thumbnails, Add photo, Add PDF), history; "Print" in the menu | Details left, history right, files under details |
| Board | One column at a time with stage tabs; "Move" on each card opens the Move sheet | All columns, drag and drop, keyboard moves |
| Won / Lost sheet | Reason chips (required), note, for Won: "Record the sale" | Same as a dialog |
| "How did it go?" | Bottom sheet with four outcome chips, a note and "Add a follow-up?" | Dialog |
| Follow-ups | Overdue, Today, Upcoming, Done tabs; repeat choices on the form; suggested follow-ups for the industry | Same with a side form |
| Sales | List; new sale with product lines and live total | Table and form side by side |
| Import | Choose file → match columns (each header with a drop-down, preview) → run → result with row reasons | Same, wider preview |
| Recently deleted | List by type with Restore | Table |
| Settings › Your industry | Current industry, Change (code), extra fields with on/off switches and own lists, storage used | Same |
| Settings › Stages and lists | Rename, add, reorder (drag or up/down buttons), remove (asks where open deals go) | Same |
| Unsubscribe page (`/u/:token`) | Business name and logo, "Stop the daily reminder email" button, then "Done" | Same |
| Staging ribbon | "Test site" bar on every page | Same |

Layout checks (PHASES.md gate) run on every screen above at both sizes, with the staging ribbon on.

---

## 7. Security controls new in phase 2

1. **Scope everywhere**: every list, search, dashboard figure, reminder email, import duplicate check, download and
   file follows the person's scope; the database enforces it (12j) even if a route forgets (proof sections 8, 31).
2. **Duplicate check outside scope** answers only "exists elsewhere: yes or no" (`customers.duplicate_check`).
3. **Downloads**: `data.download`, a new code every time, a single-use grant bound to route and filters, used up in the
   transaction that writes `data.downloaded`; CSV injection prevented (T30).
4. **Files**: JPEG re-encoded in the browser and stripped again on the server; PDFs checked and never rendered inline;
   per-business prefix; same-origin, sandboxed responses; quota enforced in the database (T28a, T28b).
5. **Industry and settings**: `settings.business` and a fresh code for a change (database guard); words checked for
   markup; the server validates an industry id against its own catalogue map.
6. **Unsubscribe link**: HMAC token per person and purpose; GET changes nothing; POST is idempotent and logs
   `mail.unsubscribed`; it can only turn the reminder off, never on, and reveals nothing about the business beyond its
   name and logo.
7. **Clean-up**: expired sign-in rows really go (policies proved per business; a live link is never readable by the
   job).
8. **No string-built SQL** (`lint.no_string_built_sql`): `tools/lint-sql.mjs` parses every `.js` file under `server/`
   and refuses any call of `.query(` or `.queryRows(`-style helpers whose first argument is a template literal with an
   interpolation, a `+` concatenation, or a variable that is not a module-level `const` initialised with a plain
   string literal (or a template literal without interpolations). An interpolation is allowed only when it names such a
   constant in the same file (code-owned column lists like `BRAND_COLUMNS`, `REF_SQL`). Phase-1 code to refactor:
   `server/services/me.js` (dynamic `SET` list) and `server/services/settings.js` (dynamic table and `SET` list) become
   fixed statements of the form `SET col = CASE WHEN $n::boolean THEN $m ELSE col END`; `server/services/brand.js`
   keeps `BRAND_COLUMNS` and replaces `${lock ? ' FOR UPDATE' : ''}` and its dynamic `SET` list with fixed statements.
   Phase-2 list filters and sorts use fixed SQL with optional parameters (`($2::text IS NULL OR c.customer_type_id =
   $2)`) and a fixed map from sort name to a complete statement. The test runs the lint on the tree and on fixtures
   (`test/fixtures/lint/good.js` passes; `bad-template.js`, `bad-concat.js`, `bad-let.js`, `bad-imported-const.js` fail).
9. **Staging cannot be found**: noindex header, robots.txt, ribbon, sign-up allow-list (phase 1).
10. **Production adapters**: secrets only in the environment (deleted from `process.env` after reading); the egress
    allow-list names the mail API host, the S3 host and the anchor host; boot refuses the dev adapters in production.

---

## 8. Build order inside phase 2

1. Catalogue: add `options` / `ownList` to choice fields, the field keys and `renamedKeys` rule; extend the validator;
   update `tools/build-industries-md.cjs` prose (§11) and regenerate INDUSTRIES.md; write
   `tools/build-industry-packs.mjs` and generate `public/industries/v1/`.
2. `cut-migrations.mjs` per-phase cut; generate and commit `0002_phase2.sql`; extend the migration tests; fix the
   catalogue helper's ACL ordering; port proof sections 31–32 to `test/rls/phase2.test.js`.
3. `lint.no_string_built_sql` and the phase-1 refactors (before any phase-2 SQL is written).
4. Production adapters with their fakes; staging header and ribbon; clean-up job.
5. Customers, contacts, lists, products, search, duplicate check; extra fields; industry service and `applyIndustry`;
   sign-up industry step; Settings › Your industry; `setup-phase2` job.
6. Leads, convert, the board (drag, Move sheet, keyboard), stages editing, won and lost.
7. Activities, one-tap Call and WhatsApp, "How did it go?".
8. Follow-ups with repeats; the daily reminder job and the unsubscribe page.
9. Sales with lines; dashboard.
10. Photos and PDF files (JPEG and PDF modules first, with their fixtures); Recently deleted for everything.
11. CSV import with column matching; downloads; print layouts.
12. Sample data per industry, with Remove and Undo.
13. Guide pages, performance run (10,000 customers, 50,000 activities, p95 < 300 ms), layout checks, staging, demo.

---

## 9. Acceptance tests (all must pass on Node 22 and 24 before phase 3 starts)

Every test named in PHASES.md phase 2 is required; the ones below are added by this brief. Tests are tagged
`security` where they prove a THREAT-MODEL control.

### 9.1 Unit

| Test | Proves |
|---|---|
| `tasks.next_repeat_dates` (extended) | Every N weeks, every N months (31st → month end), yearly (29 February → 28th), late tick skips to today or later |
| `industry.field_keys_name_and_kind` | `<slug>:<kind>` keys, unique per industry, stable across versions unless renamed |
| `industry.packs_match_catalogue` | `build-industry-packs.mjs --check` passes; no `sources` or `welcomeKeywords` in output; index under 80 KB |
| `industry.stage_rule_last_two_won_lost` | Open stages = all but the last two; the last two name Won and Lost |
| `jpeg.strips_metadata_and_trailing_data` | APP1 (EXIF with GPS), APP13, COM removed; data after EOI refused; SOF size over 2048 refused |
| `pdf.refuses_active_content` | `/JavaScript`, `/JS`, `/Launch`, `/EmbeddedFile`, `/OpenAction`, `/AA` in raw or Flate streams refused; encrypted refused; inflate cap holds |
| `files.content_disposition_safe` | Control characters, quotes, slashes and non-ASCII in names give a safe ASCII name and an RFC 5987 `filename*` |
| `csv.column_matching` | Headers matched by name, common names, industry words and extra field labels; "Leave out" |
| `sigv4.aws_test_vectors` | The S3 signer matches AWS's published SigV4 vectors |
| `lint.no_string_built_sql` | The tree passes; each bad fixture fails with its file and line |
| `words.defaults_and_industry` | Plain words for no industry and Something else; the industry's words otherwise |

### 9.2 API (server in-process, real database)

| Test | Proves |
|---|---|
| `industry.signup_choice_sets_words_and_stages` | (PHASES.md) plus Won and Lost labels |
| `industry.settings_change_needs_permission_and_code` | (PHASES.md) and the database guard refuses without a fresh code |
| `industry.unknown_id_refused` | An id not in the server's catalogue map is 400; nothing written |
| `industry.phase1_business_without_row_uses_defaults` | No `tenant_industry` row → plain words and default stages |
| `setup_phase2.adds_defaults_once` | The one-time job fills phase-1 businesses and is idempotent |
| `files.upload_photo_and_pdf_on_customer_lead_deal` | All three record kinds; wrong kinds refused |
| `files.scope_404_for_other_rep` | Another rep's record's file is the same 404 as a missing one |
| `files.quota_storage_full_message` | Past the quota: 413 with the plain message; counter unchanged |
| `files.remove_restore_purge_returns_bytes` | Recently deleted, restore, then purge after 30 days removes the object and gives bytes back |
| `files.response_headers` | nosniff, sandbox CSP, CORP, no-store; PDF always `attachment` |
| `files.health_note_for_regulated_industry` | The panel's note is present for a regulated industry |
| `reminders.unsubscribe_get_shows_page_post_acts` | (PHASES.md) plus RFC 8058 one-click POST and idempotence |
| `mail.postmark_adapter_fake_server` | Success, 429 retry, 422 failure; headers include List-Unsubscribe |
| `store.s3_adapter_fake_server` | Put, get, delete, head; signature checked by the fake; refuses keys outside the prefix |
| `anchors.object_lock_adapter_fake_server` | Lock headers sent; never overwrites or deletes; newest anchor read back |
| `boot.refuses_dev_adapters_in_production` | Disk store, disk anchors, outbox mailer each refused with NODE_ENV=production |
| `staging.noindex_and_ribbon` / `staging.not_in_production` | Header, robots.txt, ribbon on staging only |
| `cleanup.expired_signin_rows_removed_per_business` | Expired codes, grants, pending sign-ins and links gone; live ones and other businesses' stay |
| `imports.column_matching_preview_and_extra_fields` | Mapping to extra field keys; preview counts; row errors without contents |
| `print.record_payload_has_photos_and_extra_fields` | The record payload used by the print layout |

### 9.3 Database attacks (proof sections 31–32, as `test/rls/phase2.test.js`)

| Test | Attack and expected result |
|---|---|
| `rls.extra_values_cross_business` | Writing a value into business B, onto B's customer, or with B's field: refused |
| `rls.extra_value_kind_checked` | Text into a date field: refused (23514) |
| `rls.files_attach_cross_business` | Attaching a file to B's customer, or a key under B's prefix: refused |
| `rls.files_kind_rules` | PDF as photo, JPEG as document, unattached document, attached logo: refused |
| `rls.storage_counter_trigger_only` | The counter follows inserts and deletes; nobody (owner included) writes it; past the quota: 54000 |
| `rls.industry_change_needs_fresh_code` | Owner without a fresh code refused; with one allowed; markup in words refused |
| `rls.rep_industry_fields_storage` | A rep cannot change the industry, turn fields off, add fields, or raise the quota (0 rows / refused) |
| `rls.rep_extra_values_scope` | A rep fills values on his own customer only; another rep's customer: refused / 0 rows |
| `rls.rep_files_scope_and_delete` | A rep cannot attach to or see another rep's record's files; cannot soft- or hard-delete an attachment |
| `rls.tasks_repeat_shape` | Every 3 weeks, every 2 months, yearly 29 February accepted; yearly every 2, monthly without day, every 53 weeks refused |
| `rls.cleanup_job_policies` | No context: nothing; job for A: A's expired rows only; bare DELETE leaves live rows; cannot read a live link; cannot insert; web login still has no grant |
| `migrations.phase2_matches_schema` | Section 30's 0002 checks |

### 9.4 End-to-end (Playwright, 390 × 844 and 1440 × 900)

All PHASES.md phase-2 e2e tests, plus: `e2e.attach_photo_and_pdf_phone_and_desktop` (a GPS-tagged JPEG arrives without
GPS; the PDF downloads, never opens inline), `e2e.repeat_every_two_weeks_and_yearly`,
`e2e.how_did_it_go_after_call`, `e2e.unsubscribe_page`, `e2e.staging_ribbon_layout`,
`e2e.industry_settings_turn_field_off_and_on`, `e2e.print_record_with_photos`.

### 9.5 The gate

As PHASES.md: every test above on Node 22 and 24, none skipped; coverage ≥ 90 % of lines in `server/auth`,
`server/db`, `server/audit` and the phase-2 services; `lint.no_string_built_sql` and every `security` test green; the
performance run; the guide's phase-2 pages; staging deployed with the S3 store, the Object Lock anchors and the
Postmark-style mailer; the owner's demo done and the owner says to go on.

---

## 10. Decisions taken in this brief (change only with the owner)

| Decision | Why |
|---|---|
| Industry catalogue reaches the browser as a generated index (about 70 KB) plus one industry's file (about 3.5 KB) on demand, under `public/industries/v<version>/`; the server reads the same files | The 792 KB catalogue never loads on a phone; one source for page and server; `--check` keeps them in step |
| Extra fields are rows (`extra_fields`, `extra_field_values`), not new columns | No table changes per business, no string-built SQL, values kept when a field is hidden |
| Extra fields sit on customers only in step 2 | The catalogue's fields describe the customer; deal-level fields come with the step-7 tools |
| Won and Lost buttons take the catalogue's last two stage names; the status stays won or lost | Industry words on screen, reports unaffected |
| Changing industry: matching stage names keep their deals; others move where the owner picks in a preview | No deal is lost or moved without the owner seeing it first |
| Phase-1 businesses get their defaults from a one-time job, not from the migration | Row-level security (FORCE) lets a migration see no business rows |
| Yearly repeats are every 1 year; weeks 1–52; months 1–24 | Covers birthdays, renewals, yearly service; keeps the form short |
| Next repeat counted from the due date; a late tick skips to today or later | Birthdays stay on the date; no pile of overdue repeats |
| Photos re-encoded to JPEG (≤ 2048 px) in the browser and stripped again on the server; PDFs checked and always downloaded, never inline | Location and camera details never stored; no active PDF content runs in the CRM's origin |
| PDF cap 6 MB (the existing file size limit); 50 files per record; quota 2 GB per business | Fits phone scans; the 50 MB of ARCHITECTURE.md §8 was for logos and assistant photos only |
| Removing an attachment needs `records.delete`, like removing a record | One rule for removals; Recently deleted covers mistakes |
| Single-record print is a print style sheet (no code); list and report prints stay downloads with a code | Printing what is on screen is viewing; a list is a copy of many records |
| Clean-up through per-business job policies, not a cross-business function | Jobs already run one business per transaction; no new SECURITY DEFINER function in `crm_auth`, no change to phase-1 role lines |
| `lint.no_string_built_sql` allows only same-file, module-level constant strings in SQL templates | Code-owned column lists stay readable; nothing a person types can reach SQL text |

---

## 11. Disagreements found, and what other documents need

1. **ARCHITECTURE.md §8** says the quota is 50 MB per business; this brief sets 2 GB (D24). §10's `cleanup` row should
   add attachments and the per-business policies; §11 should list `MAIL_API_BASE`, `POSTMARK_SERVER_TOKEN`,
   `S3_*` and `ANCHOR_S3_*`. (ARCHITECTURE.md was not in this stage's files; this brief wins until it is updated.)
2. **PHASE-1-BRIEF.md §4** says phase 2's migration fills each business's defaults; under FORCE row-level security
   that is done by the `setup-phase2` job instead (§4.4).
3. **README.md** lists the clean-up gap; it closes in phase 2 (§2.10).
4. **`tools/build-industries-md.cjs`** prose is out of date after D23, D24 and D26 (INDUSTRIES.md §6 "weekly or monthly
   repeats", §9.2 "a step 2 feature does not promise yearly or every-term repeats, photos or files", the team extra's
   "when" text "CRM step 3 (a "View as" preview is in Meet Conroy now)"); build step 1 fixes the three lines and
   regenerates.
5. **THREAT-MODEL T55** ("No admin view as feature") is about platform staff; the owner's own read-only "View as"
   (D26, phase 3) is a different thing and is now listed as T26a.
6. **test/helpers/catalogue.js** orders ACL entries (line 6) and policy roles (line 33) by a constant (§4.1); fix both
   in build step 2.

---

## 12. Catalogue changes made with this brief

`docs/industries.json` (version 1 kept: no business has chosen from it yet) now says when each feature really arrives
under D23–D27. Each moved feature carries `"movedBy"` (the decision) and loses its `module`; a module that no longer
has any step-7 feature for an industry no longer lists that industry. `tools/validate-industries.cjs` accepts
`movedBy` only with D23, D24, D26 or D27 and never on a step-7 feature, counts it as industry-specific, and its honesty
warnings now flag step-2 lines that promise term repeats, video or sound, signing on screen, or messages written for
the person. It passes with no warnings (145 industries, 14 sectors, 25 modules, 584 step-7 features).
`docs/INDUSTRIES.md` was regenerated with `tools/build-industries-md.cjs`.

| Decision | Industry | Feature | Was | Now |
|---|---|---|---|---|
| D24 | Welding, grills and gates | Install photos | step 7, Jobs and site visits | step 2 |
| D24 | Landscaping and gardening | Job photos | step 7, Jobs and site visits | step 2 |
| D24 | Plumbing, electrical and AC services | Certificates on file | step 7, Paperwork checklists | step 2 |
| D24 | Fire safety and equipment servicing | Certificates on file | step 7, Paperwork checklists | step 2 |
| D24 | Manufacturing and factories | Drawings and specs on each order | step 7, Projects and progress | step 2 |
| D24 | Construction and contractors | Site diary with photos | step 7, Projects and progress | step 2 (the module still serves construction) |
| D24 | Roofing and waterproofing | Inspection photo reports | step 7, Jobs and site visits | step 2 (photos and notes on the record, printed with §2.9) |
| D24 | Moving and storage | Damage notes with photos | step 7, Jobs and site visits | step 2 |
| D24 | Financial advisers and planners | Advice records | step 7, Cases and files | step 2 (notes plus the signed agreement as a PDF) |
| D23 | Jewellers and watch shops | Birthday and anniversary reminders | step 7, Group messages and special dates | step 2 |
| D23 | Florists and gift baskets | Occasion reminders | step 7, Group messages and special dates | step 2 |
| D23 | Bakeries and cake makers | Next year's occasion reminder | step 7, Group messages and special dates | step 2 |
| D23 | Funeral homes | Aftercare and anniversaries | step 7, Group messages and special dates | step 2 |
| D23 | Financial advisers and planners | Yearly reviews | step 7, Appointments and bookings | step 2 |
| D26 | (all) | Conroy extra "Departments and org chart" (id `team`): its "when" line | "Meet Conroy preview has "View as"; CRM step 3 has departments and access levels" | "CRM step 3: departments, access levels and the owner's read-only View as" |

Kept at step 7 on purpose, because they promise more than D23 or D24 give: offers or messages "ready to send"
(retail "Birthday treats", direct sellers, casinos, fun parks), the restaurant "Birthday month list" (a list by
month, not a reminder), "Estimates with photos" (needs quotes), the custom cake order card, progress tracking,
move-in checklists, musicians' files, repair sheets, listings, checklists and licences on file. D27 moved nothing: the
features that group by area or type are route planning, group bookings and module records, all still step 7.

Three lines of generated prose in INDUSTRIES.md are still out of date because they are written by
`tools/build-industries-md.cjs` itself, which this stage could not change (§11.4): the team extra's "when" text in the
extras table, §6's "weekly or monthly repeats", and §9.2's "does not promise yearly or every-term repeats, photos or
files". Build step 1 fixes them.
