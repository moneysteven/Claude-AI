# Going live, for free

This puts the database, the staff Command Centre and the website online using free plans only:
**Supabase Free** (database, sign-in, live updates, photo storage) and **Netlify** (or Cloudflare
Pages) for the two websites. Nothing here needs a credit card. Allow about an hour.

You will need: a computer with **Node.js 20 or newer** (nodejs.org, free) and this project folder.
All commands are typed in a terminal opened in the project folder (`home-solutions`).

---

## Step 1. Create the Supabase project (free)

1. Go to **supabase.com** → **Start your project** → sign up (free).
2. **New project**: name it `home-solutions`, choose a strong **database password** and write it
   down (you need it in Step 2), pick the region nearest Jamaica (e.g. *East US*), plan **Free**.
3. When it is ready, open **Project Settings → API** (on newer screens: **Project Settings → Data API**
   and **API Keys**) and copy two things:
   - **Project URL**, like `https://abcdefghijkl.supabase.co`. The part before `.supabase.co` is your
     **project ref**.
   - The **anon / publishable** key (starts `eyJ…` or `sb_publishable_…`).
   Never copy the **service_role / secret** key anywhere: it is not needed.

## Step 2. Look at, then apply, the database changes

You asked to see every database change before it is applied. These are the 20 migration files in
`supabase/migrations/`, in the order they run:

| # | File | What it does |
|---|---|---|
| 1 | `20261201000100_core.sql` | Branches, the single settings row (every [Owner to fill in] item starts empty), staff linked to sign-in, counter PINs, customers and their properties, the 36 products (blank price = "Price on request"), staff-only cost prices, made-to-measure price rules, suppliers. |
| 2 | `20261201000200_quotes_visits.sql` | Quotes (HS-Q-0001…), quote lines exactly as the website basket holds them, a saved version for every re-price, website site-visit requests, scheduled site visits, measurements and visit photos. |
| 3 | `20261201000300_jobs_money.sql` | Jobs from accepted quotes, job tasks, invoices, counter sales with a receipt number per branch, payments (deposit / balance; cash, card terminal, bank transfer, Lynk, cheque), expenses, cash drawers. Money can never be deleted, only voided or refunded. |
| 4 | `20261201000400_stock.sql` | Counter stock per branch: items, staff-only costs, quantities and reorder levels, a movement for every change, transfers between branches, purchase orders. No stock is loaded. |
| 5 | `20261201000500_events_audit.sql` | Anonymous website events (no personal data) and the audit log that records who changed any price, cost, discount, status, payment, refund, void or stock. The audit log cannot be edited. |
| 6 | `20261201000600_security_rls.sql` | Sign-in and roles (owner, manager, branch manager, sales rep, installer). Row Level Security on every table, so each person only sees what their role allows and the public sees no table at all. New sign-ups start inactive. |
| 7 | `20261201000700_staff_rpcs.sql` | The Command Centre's actions: price a quote, convert to job, take a payment, void / refund, counter sale (safe offline), stock adjust and stock-take, receive a purchase order, open / close the cash drawer, PIN check. |
| 8 | `20261201000800_public_rpcs.sql` | The only things the website may do: send a quote, book a site visit, log an anonymous event, read products / branches / public business details. Checks every field, normalises Jamaican phone numbers, honeypot against spam bots, 5 per phone per hour. |
| 9 | `20261201000900_storage.sql` | Private photo storage: website opening photos (up to 10 MB), installer visit photos, customer signatures. Staff see a photo only if they can see its quote, visit or job. |
| 10 | `20261201001000_realtime.sql` | Live updates, so new quotes, visits, jobs, payments and sales appear in the Command Centre without refreshing. |
| 11 | `20261201001100_sample_data.sql` | The Settings switch that loads or removes clearly labelled "Sample data" for training. Off by default; nothing is loaded. |
| 12 | `20261201001200_maintenance.sql` | Night-time housekeeping with pg_cron: expire old quotes (00:05 Jamaica time), summarise website events older than 90 days, tidy rate limits, and hourly clean-up of abandoned website photos. |
| 13 | `20261202000100_website.sql` | Lets the website send several anonymous events in one request (same rules as above). |
| 14 | `20261202000200_today.sql` | The numbers, branch league table and live feed on the Today screen, each in one request, respecting each person's branch. |
| 15 | `20261202000400_visits.sql` | Site-visit calendar: turns a request into a confirmed visit with the website's date rules (no Sundays, no past dates), and sends installer measurements into the quote without duplicates. |
| 16 | `20261202000600_counter.sql` | Keeps the Counter screen's prices and stock live while it is open. |
| 17 | `20261202000700_catalogue.sql` | Product photo uploads by the owner / managers (public photos for the website, JPEG / PNG / WebP up to 5 MB), and creating a stock transfer or purchase order with its lines in one go. |
| 18 | `20261202000900_reports_settings.sql` | The Reports screen figures and the end-of-day close summary per branch. Profit only for the owner and managers. |
| 19 | `20261202001000_integration_fixes.sql` | Owner-only "reset a staff PIN", moved behind the private schema (security advisor fix). No change in behaviour. |
| 20 | `20261202001100_gate_fixes_r1.sql` | Two technical clean-ups found by the database checker. No change in behaviour. |

After the migrations, `supabase/seed.sql` loads the facts from the website: business details and
hours, the 9 branches, the 36 products (10 with their archived prices) and one empty price-rule row
per made-to-measure product type. It never loads sample data, staff, customers or stock.

**Apply them** (the Supabase command-line tool runs through `npx`, nothing to buy or install globally):

```sh
npx supabase login                                   # opens your browser; approve it
npx supabase link --project-ref YOUR-PROJECT-REF     # asks for the database password from Step 1
npx supabase db push --include-seed --dry-run        # SHOWS what will run; nothing changes yet
npx supabase db push --include-seed                  # applies the 20 migrations, then seed.sql
```

The dry run lists the same 20 files as the table above. Only then run the last line and answer **Y**.

*No terminal?* In the Supabase dashboard → **SQL Editor** → **New query**, paste each migration
file in the order above and press **Run** each time, then do the same with `supabase/seed.sql`.

## Step 3. Sign-in settings

In the Supabase dashboard:

1. **Authentication → URL Configuration**: set **Site URL** to the Command Centre address from
   Step 4 (e.g. `https://hs-command-centre.netlify.app`), and add the same address under
   **Redirect URLs**. (Come back and do this once you have the address.)
2. **Authentication → Sign In / Providers → Email**: switch **Confirm email** off, then **Save**.
   Supabase's free built-in email sender only sends a few emails an hour and may only deliver to
   your own Supabase team's addresses, so staff confirmation emails might never arrive. This is safe:
   a new account can see nothing until you activate it. (The **Email link** sign-in option also uses
   email; if you need it for staff, add your own SMTP sender under **Authentication → Emails →
   SMTP Settings**. Many providers have a free tier. Otherwise staff use their password.)

## Step 4. Put the Command Centre and the website online (Netlify Drop, free)

Netlify Drop uploads a ready-built folder, so the two keys go into the build on your computer.

**4a. Make the two env files.** Create these two files (plain text), with your values from Step 1:

`dashboard/.env.production.local` and `.env.production.local` (in the project folder itself), each containing:

```sh
VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

They are only used when building and are not uploaded anywhere except inside the built site
(the anon key is public by design; Row Level Security protects the data).

**4b. Build the Command Centre:**

```sh
cd dashboard
npm install
npm run build
printf '/*    /index.html   200\n' > dist/_redirects
cd ..
```

The `_redirects` line lets staff reload any screen (e.g. `/quotes/HS-Q-0001`) without a "Page not found".

**4c. Build the website:**

```sh
npm install
npm run build
```

**4d. Upload both.**

1. Create a free account at **netlify.com** and sign in first (sites dropped without an account
   are deleted after a short time).
2. Open **app.netlify.com/drop** and drag the **`dashboard/dist`** folder onto the page. When it is
   live: **Site configuration → Change site name**, e.g. `hs-command-centre`. That is your
   Command Centre address: put it in Step 3.
3. Go back to **app.netlify.com/drop** and drag the website's **`dist`** folder. Rename it too,
   e.g. `homesolutionsjm`. (Your own domain can be connected later under **Domain management**.)
4. To publish a change later: build again, then in that site's **Deploys** tab drag the new folder.

**Alternative: Cloudflare Pages (free).** Workers & Pages → **Create** → **Pages** → connect your
Git repository. Make two projects from the same repository:

| | Root directory | Build command | Output directory |
|---|---|---|---|
| Command Centre | `dashboard` | `npm run build` | `dist` |
| Website | *(leave empty)* | `npm run build` | `dist` |

In each project's **Settings → Variables and Secrets** add `VITE_SUPABASE_URL`,
`VITE_SUPABASE_ANON_KEY` (values from Step 1) and `NODE_VERSION` = `22`, then redeploy. Cloudflare
Pages handles reloading any Command Centre screen by itself, so no `_redirects` file is needed.

## Step 5 (optional). Clean up abandoned website photos

When a customer picks a photo in the quote estimator but never sends the quote, the photo stays in
storage. This free clean-up deletes those after 24 hours, so the free 1 GB storage never fills.

```sh
npx supabase functions deploy cleanup-quote-photos --no-verify-jwt
```

Then once, in **SQL Editor**, with your own Project URL (an address, not a key):

```sql
select vault.create_secret('https://YOUR-PROJECT-REF.supabase.co', 'project_url');
```

**Check the schedule** (SQL Editor):

```sql
select jobname, schedule, active from cron.job order by jobname;
```

You should see four jobs: `hs-cleanup-quote-photos` (minute 50 of every hour), `hs-expire-quotes`
(`5 5 * * *` = 00:05 Jamaica time), `hs-prune-rate-hits` (minute 35 of every hour) and
`hs-rollup-site-events` (`20 5 * * *` = 00:20 Jamaica time). If the query says `cron` does not exist,
go to **Database → Extensions**, switch on **pg_cron** and **pg_net**, then paste and run the block
at the end of `supabase/migrations/20261201001200_maintenance.sql` (from the line
`-- Scheduled jobs` to the end) and check again.

## Step 6. Make yourself the owner

1. Open your Command Centre address → **New account** → sign up with your email and a password.
2. Supabase dashboard → **SQL Editor** → run (with your email):

```sql
update public.staff set role = 'owner', active = true where email = 'OWNER_EMAIL';
```

3. Reload the Command Centre. You are the owner. (Details: `docs/OWNER-SQL.md`.)

## Step 7. Finish setting up

1. Fill in your blanks: `docs/OWNER-TO-FILL.md` (WhatsApp number, GCT, price rates, quote terms,
   map pins, staff names…).
2. Ask each staff member to sign up with **New account**, then activate them in
   **Settings → Staff & roles** (role and home branch).
3. Test once: on the website send a quote with a photo and book a site visit. Both should appear on
   the Command Centre **Today** screen within seconds, without refreshing.
4. Print `docs/STAFF-GUIDE.html` for each branch.
5. Optional: in Supabase → **Advisors**, run the **Security** and **Performance** advisors. They
   should show no warnings (a few "unused index" notes are normal on a new database).

**Free-plan notes:** Supabase pauses a free project after about a week with no visits at all; open
the Command Centre or website and press **Restore** in Supabase if that ever happens. Back up from
**Settings → Backups** in the Command Centre now and then.
