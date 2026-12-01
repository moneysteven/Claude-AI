# Home Solutions database (Supabase)

Everything the website and the Command Centre dashboard store lives in this Postgres database.
It is built from the numbered files in `migrations/`, applied in order, then `seed.sql` loads
the business facts from the website (`src/config.js`). Please review each migration before
applying it to your real project; nothing here invents prices, stock, customers, staff or sales.

## Make your first sign-up the owner

Sign up once in the dashboard, then run this one line in the Supabase SQL editor (use the email
you signed up with):

```sql
update public.staff set role = 'owner', active = true where email = 'OWNER_EMAIL';
```

Everyone who signs up after that sees "Your account is waiting for the owner to activate it"
until you give them a role and branch on the Staff screen.

## Migrations (in the order they run)

**`20261201000100_core.sql` – core reference data.** Creates the private `app` schema for helper
functions (the API cannot reach it), and the tables for the 9 branches, the single settings row
(business details, opening hours, and every "[Owner to fill in]" item: WhatsApp, GCT, quote
validity and terms, receipt footer, installation and delivery rates, review permission, all
NULL; the website keeps reviews hidden until `reviews_permission` is true), staff (one row per
login, linked to Supabase Auth, role and branch, inactive by default), counter PINs (kept in their
own table so the hash is never readable), customers (one per normalised phone number) and their
properties, the 36 website products (sell price NULL = "Price on request"), staff-only product
costs, price rules for made-to-measure work (rate per sq ft, finish surcharge, installation per
opening, all NULL) and suppliers. It also switches off the unused GraphQL extension so table
names are not discoverable through `/graphql/v1`, and stops anonymous visitors from ever getting
table access by default.

**`20261201000200_quotes_visits.sql` – quotes and site visits.** Quotes numbered HS-Q-0001
upwards, with branch, customer, status (new, measuring, pricing, sent, accepted, lost, expired),
lost reason, valid-until date, source (website, phone, walk-in, WhatsApp, email), who it is
assigned to, GCT rate, discount, subtotal and total, the photo of the opening, the customer's
details as they typed them, the time of the first response, and `bulk_flagged` (the request
arrived during an unusual burst of website traffic: check it before calling). Quote lines keep every basket
detail (product, material, model, finish, width, height, quantity, unit price or NULL, "Size to
confirm"). Every re-price is kept as a version. Site-visit requests from the website, scheduled
site visits (date, morning/afternoon, assigned installer or rep, status requested, confirmed,
done, no-show, cancelled), measurements per opening and visit photos (a photo's file must be
stored as `<site_visit_id>/<file>` in the `visit-photos` bucket).

The website's "Book a site visit" form creates a **site-visit request** (status new, contacted,
scheduled, cancelled); staff then schedule a **site visit** from it (status requested,
confirmed, done, no-show, cancelled). The dashboard's visit calendar shows both: requests on
their preferred date and slot, scheduled visits on their scheduled date.

**`20261201000300_jobs_money.sql` – jobs and money.** Jobs made from accepted quotes (deposit,
production, ready, install scheduled, installed, snagging, closed) with tasks, install date and
customer signature (stored as `<job id>/<file>` in `job-signatures`); invoices; counter sales
with a receipt number that runs in sequence for each branch (sample sales have their own
numbering, so real receipts always start at 1) and a device-generated `client_id` so an offline
sale sent twice is stored once and never uses up a receipt number;
payments (deposit, balance or counter; cash, card terminal, bank transfer, Lynk or cheque, with
cash tendered and change); expenses; and cash-drawer sessions per branch (opening float, counted
cash, variance). Payments, sales and invoices can never be deleted: voids and refunds are
recorded as their own entries. Paying an invoice updates its amount paid and marks it paid.

**`20261201000400_stock.sql` – counter stock.** Stock items (tiles, bathroom fixtures, kitchen
supplies, hardware, glass, profiles) with SKU, barcode, unit and sell price; staff-only costs;
quantity and reorder level per branch; a movement row for every stock change (stock levels can
only change through movements); transfers between branches (stock leaves when "sent", arrives
when "received"); purchase orders with lines. Selling an item takes it out of stock at the
branch where it was sold; voiding a sale puts it back. Stock changes that touch several items
always lock them in the same order, so a sale and a transfer at the same time cannot deadlock.
No stock is seeded.

**`20261201000500_events_audit.sql` – website events and audit log.** Anonymous website events
(only the 14 named events, no personal data, optional branch, random per-tab session id) and the
audit log. Triggers write who changed what, when, and the row before and after, for every change
to prices, costs, price rules, discounts, quote/visit/job/invoice statuses, payments, refunds,
voids, counter sales, expenses, cash drawers, stock levels, transfers, purchase orders, staff
roles, branches and settings. The audit log itself cannot be edited.

**`20261201000600_security_rls.sql` – sign-in, roles and Row Level Security.** A new login
automatically gets an inactive staff row. There must always be at least one active owner. Row
Level Security is on for every table, with one rule per table and action:
owner sees and changes everything; manager sees all branches but cannot change staff, settings,
branches or price rules; branch manager sees only their branch (including its stock, purchase
orders and expenses) and never costs; sales rep works on quotes, visits, customers, counter sales
and payments for their own branch only and never sees costs or profit; installer sees only the
visits and jobs assigned to them (with their measurements, photos, tasks and the customer on
them); an account that is not activated sees nothing; anonymous visitors cannot read or write any
table. Signed-in users cannot truncate tables or change stock quantities except through
movements.

Money tables are read-only to staff: counter sales, sale items and payments are written only by
`record_counter_sale` / `record_payment` / `refund_payment` / `void_payment`; invoices only by
`convert_quote_to_job`, the payments trigger and `void_invoice` (staff may set an invoice's due
date); cash-drawer sessions only by `open_cash_drawer` / `close_cash_drawer` (staff may add a
note), so the float, the expected cash and the variance cannot be typed in; a purchase order's
received quantities and its "partly received" / "received" status only by
`receive_purchase_order`, and a received order cannot be reopened (so its stock cannot be
received twice). These functions check the branch, the role, catalogue prices, discount limits and that
payments add up, and they record who took the money and when. Quote versions are written only
by `price_quote`, so the re-price history cannot be faked, and the lines of an accepted, lost or
expired quote are locked (owner / manager excepted).

Customers belong to a branch. Staff of other branches see a customer only when a quote, visit
request or sale at their branch is linked to them, and even then cannot edit them; only the
owner or a manager moves a customer to another branch. The website and the counter never link
a request to another branch's customer just because the phone number matches (see the public
RPCs below).

Column guards (triggers) decide what each role may change inside the rows it can reach:
installers only update a visit's status and notes, and mark a job installed / snagging with
notes and the customer's signature; branch staff cannot move a job or visit to another branch
or change a job's customer, quote or contract total; nobody can point a quote, visit or job at a
customer, property or quote they cannot already see, or assign work to staff of another
branch; only the website sets a quote's photo; an accepted quote can only be reopened by the
owner or a manager; a quote's subtotal is always the sum of its lines; a quote's number, source,
author, creation time and status times (first response, sent, accepted, lost) are set by the
database, never typed in, and only the website makes website quotes (so response-time and
website-funnel reports cannot be skewed); a sales rep cannot change the price of a catalogue
item, whether by editing the price, clearing or swapping the product, or adding it by slug or by
its exact name (made-to-measure lines and free-text items are theirs to price), and cannot change
a quote's GCT rate except to the rate in Settings; real records can
never be flagged as sample data. Stock transfers keep their two branches once created; the
sending branch manager sends or cancels, the receiving branch manager receives.

Branch managers do not see the cost-price tables, but they do see unit costs on their own
branch's purchase orders (they place them); sales reps and installers never see any cost.

**`20261201000700_staff_rpcs.sql` – dashboard actions and business rules.** Quote totals are
always worked out in the database (lines, subtotal, discount, GCT, total). Sales reps cannot give
a discount until you set their limit in Settings. Marking a quote lost needs a reason; sending
it records the time and fills in the valid-until date once you set the validity days. Actions:
`price_quote` (each re-price saves a version), `convert_quote_to_job` (job + invoice, safe to
press twice), `record_payment` (deposit or balance, safe to resend; the job, invoice, quote and
sale must belong together and to your branch; a sales rep cannot take more than the balance
owing, the owner, a manager or the branch manager can), `void_payment`, `refund_payment`, `void_sale`,
`void_invoice` (owner, manager, or that branch's manager only),
`record_counter_sale` (offline-safe), `adjust_stock`, `stock_take`, `receive_purchase_order`,
`open_cash_drawer`, `close_cash_drawer`, `expire_quotes`, `measurements_to_quote` (installer measurements become
quote lines), `whoami`, and the counter PIN (`set_my_pin`, `verify_my_pin`: 5 wrong tries lock
it for 5 minutes).

**`20261201000800_public_rpcs.sql` – what the website may call.** `submit_quote`,
`submit_site_visit`, `log_site_event`, `public_products`, `public_branches` and
`public_settings`. All input is checked; prices always come from the database (never from the
browser); a hidden honeypot field makes spam bots think they succeeded while nothing is saved;
Jamaican phone numbers are normalised. Limits: a phone number can send at most 5 quotes and 5
visit requests per hour, and one visitor at most 10 of each per hour (keyed by an anonymous,
salted, daily-changing hash of their IP address; the IP itself is never stored). The visitor's
address is taken only from `cf-connecting-ip`, which the hosted Supabase gateway sets and a
visitor cannot fake; `x-forwarded-for` and `x-real-ip` are ignored because a caller can write
anything in them. IPv6 visitors are counted per /64 network (one home or phone). **Locally there
is no gateway, so the per-visitor limit has no effect in local development** (the header is
whatever the caller sends). A burst of more than 30 in 10 minutes, or more than 300 in an hour,
is still saved but flagged for a check, so a script cannot block real customers; in a flood of
over 300 in an hour only requests that arrive without a gateway address are refused.

A website request is linked to an existing customer (same phone number) only if that customer
belongs to the chosen branch or to no branch. Otherwise it is saved with the name and phone as
typed and no customer link, so nobody can read another branch's customer (email, notes,
addresses) by sending a quote with their phone number; the owner or a manager can link it to the
customer on purpose. Counter sales follow the same rule. The read functions only return active
products shown on the website, branch details and public business details, never costs.

**`20261201000900_storage.sql` – private file storage.** Three private buckets:
`quote-photos` (the opening photo from the website: JPEG, PNG, WebP or HEIC, up to 10 MB; the
website can only upload `incoming/<name>.jpg|jpeg|png|webp|heic|heif` and can never read or
list), `visit-photos` (installer photos, same types) and `job-signatures` (customer sign-off,
PNG/JPEG/WebP, 2 MB). No bucket accepts SVG. Staff can read a file only if they can see the
quote, visit or job it belongs to (owner and manager: all), and those records cannot be pointed
at other files. Staff can upload (or move their own file) into `visit-photos/<visit id>/` and
`job-signatures/<job id>/` only for a visit or job they can see. Website uploads in
`quote-photos/incoming/` that never became part of a quote are deleted after 24 hours by the
`cleanup-quote-photos` Edge Function (`supabase/functions/cleanup-quote-photos`), which uses
the storage API (deleting rows from SQL would leave the files behind).

**`20261201001000_realtime.sql` – live dashboard.** Publishes quotes, quote lines, visit
requests, site visits, jobs, payments, sales and website events to Supabase Realtime so new
items appear without a refresh. Realtime follows the same Row Level Security rules.

**`20261201001100_sample_data.sql` – optional sample data.** `load_sample_data()` and
`clear_sample_data()`, owner only, behind the Settings switch (off by default). Sample rows are
flagged and named "Sample data · ...", use the real catalogue, and are removed completely
(including their audit entries) when switched off. `seed.sql` never contains sample data.

**`20261201001200_maintenance.sql` – housekeeping.** Website events older than 90 days are
rolled up into `site_event_daily` (one row per day, event, branch and product / category /
finish / step / path) and the raw rows removed, so reports keep their history without filling
the free 500 MB database. Scheduled with pg_cron (free, built in): `expire_quotes()` every night
at 00:05 Jamaica time, the event roll-up at 00:20, rate-limit pruning hourly, and the
abandoned-photo clean-up hourly (pg_net calls the `cleanup-quote-photos` Edge Function). If
pg_cron is not enabled the migration still applies; enable it in Database > Extensions and
re-run the last block of the file. The audit log is never pruned.

To switch on the photo clean-up on your project (free; no key or token needed):

```sh
supabase functions deploy cleanup-quote-photos   # verify_jwt is off for it in config.toml
```

then, once, in the SQL editor (your project's URL from Settings > API, not a key):

```sql
select vault.create_secret('https://YOUR-PROJECT-REF.supabase.co', 'project_url');
```

Until that secret exists the hourly job does nothing. Calling the function by hand or more often
is harmless: it only removes `incoming/` files older than 24 hours that no quote uses.

`seed.sql` is generated by `node scripts/gen-seed.mjs` from `src/config.js` (do not edit it by
hand): settings and hours, 9 branches, 36 products (10 priced), and one empty price-rule row for
each made-to-measure category and material so the dashboard can show what still needs a rate.

## Public RPC contracts (website, anon key)

Errors come back as a normal Supabase error whose `message` is ready to show to the customer
(for example `Please choose today or a later date.`).

### `submit_quote(payload jsonb)` → `{"ok": true, "quote_number": "HS-Q-0001"}`

```json
{
  "name": "Marsha Brown",
  "phone": "876-555-0123",
  "email": "marsha@example.com",
  "branch": "mobay",
  "notes": "Back bedroom",
  "photo_path": "incoming/4f1c2a9e-7d1b-4c55-9a51-3e2f1b0c9d77.jpg",
  "honeypot": "",
  "lines": [
    {
      "product": "upvc-casement",
      "material": "uPVC",
      "model": null,
      "finish": "White",
      "width_in": 36,
      "height_in": 48,
      "quantity": 2,
      "size_to_confirm": false
    }
  ]
}
```

- `branch`: branch slug (the website's branch id, e.g. `negril`) or its exact name. Required.
- `name` 2–80 characters; `phone` required, normalised (7 digits → +1876…, 10 digits starting
  876/658 → +1…, 11 digits starting 1 → +…; anything else is refused); `email` optional;
  `notes` optional, up to 1000 characters.
- `lines`: 1–50. Each line needs `product` (slug) — the basket's own keys are accepted too:
  `productId`, `w`, `h`, `qty`, `sizeToConfirm`; `name` (+ `material`) is used only when no slug
  is sent. `priceJMD` / any price sent by the browser is ignored: the unit price is the
  product's `sell_price` from the database (NULL = Price on request). Fixed-size products always
  use their listed size. Width 12–240 in, height 12–192 in, quantity 1–99, finish must be one of
  the product's finishes. No width/height = "Size to confirm".
- `photo_path` optional: upload the file first to bucket `quote-photos` at
  `incoming/<random-uuid>.<ext>` with `<ext>` one of jpg, jpeg, png, webp, heic, heif (JPEG,
  PNG, WebP or HEIC, ≤10 MB; the website's own hint says "JPG or PNG"), with the anon key, then
  send its path.
- `honeypot`: a hidden input real people leave empty. If it has any value the reply is a normal
  looking success (with the next quote number) and nothing is stored.
- Limits: 5 website quotes per phone per hour; 10 per visitor per hour (hosted only, keyed by
  the gateway's `cf-connecting-ip`); above 30 in 10 minutes or 300 in an hour overall the quote
  is saved with `bulk_flagged = true`. Only when over 300 in an hour AND the request carries no
  gateway address: `We are receiving a lot of requests right now. Please try again in a few
  minutes or call your branch.`
- If the phone number belongs to another branch's customer, the quote is saved without a
  customer link (name, phone and email as typed); staff see it as a new enquiry.
- Messages: `Your quote is empty. Add at least one item first.`, `Choose your nearest branch.`,
  `Enter your name.`, `Enter a phone number we can call.`, `Check your email address, or leave it
  blank.`, `Enter a quantity between 1 and 99.`, `Enter a width between 12 and 240 inches.`,
  `Enter a height between 12 and 192 inches.`, `The <finish> finish is not available for
  <product>.`, `One of the items in your quote is no longer available. Please remove it and try
  again.`, `Photos must be an image up to 10 MB.`, `We could not find your photo. Please choose it
  again.`, `You have sent several quote requests in the last hour. Please call your branch
  instead.`

### `submit_site_visit(payload jsonb)` → `{"ok": true}`

```json
{
  "name": "Marsha Brown",
  "phone": "876-555-0123",
  "branch": "negril",
  "preferred_date": "2026-12-07",
  "slot": "morning",
  "needs": ["windows", "doors"],
  "notes": "Gate code 1234",
  "honeypot": ""
}
```

- `preferred_date` (`YYYY-MM-DD`, also accepted as `date`) must be today or later in Jamaica
  time, within the next 6 months, and on a day the branch is open (business hours; Sunday is
  closed): `Please choose today or a later date.` / `Please choose a date in the next 6 months.` /
  `We don't do visits on Sundays, please pick another day.`
- `slot`: `morning` or `afternoon` (any case; `time` also accepted).
- `needs`: an array of `windows`, `doors`, `showers`, `railings`, `blinds`, `commercial` (the
  form's labels such as `Showers & glass` are accepted too), or the booking form's own
  comma-joined string (`"Windows, Showers & glass"`); stored as ids, unknown values dropped.
- `branch` may be the slug or the branch name exactly as the form sends it
  (`"Negril (Head Office)"`); `time` (`"Morning"`) and `date` are accepted as the form sends them,
  so the form's `fields` object can be passed as it is.
- Missing name/branch/date: `Please fill in your name, phone, branch and a preferred date.`
- Same honeypot, phone rules and limits as quotes (5 per phone, 10 per visitor per hour; bursts
  saved with `bulk_flagged`).

### `log_site_event(name text, props jsonb)` → `true` (stored) / `false` (ignored)

```json
{ "name": "call_tapped", "props": { "branch": "negril", "sid": "8b6f2c3e-1d2a-4b5c-9d8e-7f6a5b4c3d2e" } }
```

- `name`: one of `page_view`, `product_viewed`, `category_filter`, `finish_picked`,
  `add_to_quote`, `estimator_step`, `estimator_abandoned`, `quote_sent`, `visit_booked`,
  `call_tapped`, `directions_tapped`, `use_my_location`, `whatsapp_tapped`, `instagram_tapped`.
- `props`: flat object, up to 20 keys, values string (≤120 chars) / number / boolean. Keys that
  look personal (name, phone, email, address, note, message, location, lat/lng, …) and values
  that contain an `@` or a phone number anywhere in the text (7 or more digits once spaces,
  dots, dashes, brackets and `+` are removed, e.g. `call 876 555 1234`) are removed. `branch` (a branch slug) is also stored
  in its own column; `sid` (random per-tab UUID, not personal) is used for the website funnel.
  Typical props: `{"product": "alu-picture"}`, `{"category": "windows"}`, `{"finish": "White"}`,
  `{"step": 3}`, `{"path": "/"}`.
- Ignored (returns false) when the name is unknown, the props are over 2 KB, or rate limits are
  hit (60 per session per minute, 300 per minute overall).

### Reads (no arguments)

- `public_products()` → rows `{slug, category, material, name, spec, finishes_allowed,
  finish_kind, size_mode, fixed_width_in, fixed_height_in, sell_price, price_source_note,
  image_path, sort_order}` for active products shown on the website (`sell_price` NULL = Price on
  request).
- `public_branches()` → rows `{slug, name, address, parish, phones, fax, email, lat, lng,
  location_approximate, hours, sort_order}`; `hours` is the branch's own hours or else the
  business hours, shaped `{"mon":["09:00","17:00"], …, "sun":null}`.
- `public_settings()` → `{business_name, legal_name, tagline, strapline, founded_year, mission,
  vision, email, whatsapp, instagram_url, facebook_url, findyello_url, timezone, currency, hours,
  price_source, also_stocks, finishes, reviews_permission}`. `reviews_permission` is NULL until
  the owner says reviews may be shown [Owner to fill in: review permission]; keep them hidden
  unless it is `true`.

## Main staff RPC contracts (signed-in)

- `price_quote(p_quote_id uuid, p_payload jsonb)` – payload
  `{"lines":[{"id":"<line uuid>","unit_price":20000,"quantity":2,"width_in":36,"height_in":48,"finish":"White","size_to_confirm":false,"price_note":"12 sq ft x rate"},{"product":"alu-picture","width_in":24,"height_in":24}],"remove_line_ids":[],"gct_rate":15,"discount":0,"valid_until":"2027-01-31","status":"sent","lost_reason":null,"assigned_to":null,"notes":"..."}`;
  returns the quote with its lines and the new `version`.
- `convert_quote_to_job(p_quote_id uuid, p_assigned_installer uuid default null, p_install_date date default null)`
  → `{"job_id","job_number","invoice_id","invoice_number","created"}`.
- `record_payment(p_payload jsonb)` – `{"client_id":"<uuid, optional>","kind":"deposit","method":"bank_transfer","amount":30000,"job_id":"<uuid>","reference":"TRX-1","tendered":null,"notes":null}`
  (or `invoice_id` / `quote_id` / `sale_id`) → the payment row plus `"duplicate": true|false`.
  Everything linked must be at one branch you work at and for one customer; "received by" is
  you and "received at" is now. A sales rep cannot take more than the balance owing (invoice
  total, else job contract total, else quote total, else sale total, minus payments net of
  refunds; an unpriced quote takes no payment from a rep): `That is more than the balance owing
  (<amount>). Ask a manager.` The owner, a manager and the branch's manager can.
- `record_counter_sale(p_payload jsonb)` – `{"client_id":"<uuid>","branch":"negril","sold_at":"2026-12-01T15:04:05Z","customer":{"phone":"876 555 0101","name":"..."},"items":[{"stock_item_id":"<uuid>","quantity":3}],"discount":0,"payments":[{"method":"cash","amount":4500,"tendered":5000}],"notes":null}`
  → `{"sale_id","receipt_no","branch_id","total","duplicate"}`. `sold_at` (when the sale was
  made on the device) is kept on the sale; its payments are dated when they reach the database,
  so cash always counts in the drawer that is open when the sale syncs. A `sold_at` more than 7
  days ago needs the owner, a manager or the branch manager. An existing customer with that
  phone is linked only if they belong to this branch (or none); otherwise only the name and
  phone are kept on the sale.
- `open_cash_drawer(p_branch_id uuid, p_opening_float numeric, p_notes text default null)` →
  the session row (branch NULL = your own branch; one open drawer per branch).
  `close_cash_drawer(p_session_id uuid, p_counted_cash numeric, p_notes text default null)` →
  the session row with `expected_cash` (float + cash payments − cash refunds since it opened),
  `counted_cash` and `variance`; a closed drawer cannot be closed again. Staff cannot write
  drawer rows directly (only `notes`).
- `void_payment(id, reason)`, `refund_payment(id, amount, reason, method default null)`,
  `void_sale(id, reason)`, `void_invoice(id, reason)` (only once its payments are refunded or voided), `adjust_stock(item, branch, delta, reason, note)`,
  `stock_take(branch, [{"stock_item_id","counted"}], note)`,
  `receive_purchase_order(po, [{"line_id","quantity"}])` (owner, manager or that branch's manager),
  `expire_quotes()`, `measurements_to_quote(site_visit_id)`, `whoami()`, `set_my_pin(pin)`,
  `verify_my_pin(pin)` → `{"ok":true}` or `{"ok":false,"reason":"wrong_pin|locked|no_pin","attempts_left","locked_until"}`,
  `load_sample_data()`, `clear_sample_data()` (owner only).

TypeScript types for all tables and functions: `../dashboard-types/database.types.ts`
(regenerate with `supabase gen types typescript --local > dashboard-types/database.types.ts`).

File paths staff upload: visit photos `visit-photos/<site_visit_id>/<file>`, job signatures
`job-signatures/<job id>/<file>` (the database refuses any other path on the row).

## Checks

```sh
supabase db reset        # applies every migration + seed.sql
supabase test db         # pgTAP tests in supabase/tests: 9 files, 331 tests (seed, RLS per role,
                         # website RPCs, counter, jobs/payments, sample data/PIN, stock/visits,
                         # 08_security_fixes for every money, column and storage guard, and
                         # 09_review_fixes: customer takeover, cash drawer, backdated sales,
                         # quote-line prices / GCT, visitor key, quote bookkeeping, storage
                         # folders, payment ceiling, purchase orders, event text)
psql "$DB_URL" -f splinter.sql   # Supabase Security & Performance Advisor lints
```

Run the tests on a local database nobody else is using at the same time: every test file runs in
one transaction and rolls back, but another `supabase db reset` mid-run, or extra rows left in
the database (for example test users committed to `auth.users`), make counts in `01_seed` fail.

The advisors report no warnings for this schema. The only remaining items are INFO-level
"unused index" notes, which are expected on a new database (the indexes cover foreign keys and
the dashboard's common filters and are used once there is traffic).
