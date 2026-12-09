# Sealand Foods CRM

Customer relationship management for **Sealand Foods International Co. Ltd.**,
*fresh from the ocean and the land to the pan*.

The CRM covers the selling side of the business. **QuickBooks stays the
system for money**: invoicing, expenses and purchases, income, payroll,
financial reports and tax. The two systems share customer and sales data
through CSV files, so neither one gets in the other's way.

| Lives in the CRM | Stays in QuickBooks |
| --- | --- |
| Customer database: contacts, segment, what they buy, account rep | Invoices, payments, credit terms |
| Leads and the sales pipeline | Expenses, purchases, bills |
| Calls, WhatsApps, visits and notes with each customer | Income tracking |
| Follow-up reminders | Payroll |
| Sales team, targets and performance | Financial statements |
| Retention: who's buying, who's slipping, who's due to reorder | Tax preparation |

## Features

- **Customer database**: restaurants, hotels, supermarkets, caterers, export
  buyers and others, with the contact person, address, products they buy,
  tags and an account rep. Search by name, phone digits or email. Filter by segment,
  retention status, rep, product or tag.
- **Lead management**: capture enquiries from phone calls, social media,
  referrals, trade shows and walk-ins. Reps claim unassigned leads, and a lead is converted into a
  customer (and optionally a deal) with its whole history moved across.
- **Sales pipeline**: a board from *New opportunity* through *Qualified*, *Samples sent*,
  *Quote sent* and *Negotiation* to *Won* or *Lost*, with a weighted forecast.
  Lost deals record why (price, quality, supply, a competitor and so on).
- **Communication history**: every call, WhatsApp, email, SMS, meeting, site
  visit and note is logged on the customer's timeline. WhatsApp and phone
  numbers open with one tap.
- **Follow-up reminders**: tasks with due dates that can repeat weekly,
  fortnightly or monthly (for regular reorder calls), snooze, a "due" badge in
  the menu and an optional daily email digest.
- **Team management**: admins add people, set roles and monthly targets,
  deactivate leavers and hand their customers, leads, deals and tasks to
  someone else in one step.
- **Sales performance reports**: per-rep leaderboard with target
  attainment, won and lost deals, win rate, average deal size and sales cycle,
  pipeline, activity counts and lead conversion. Also monthly won and invoiced
  sales, lead sources and lost reasons, for this month, last month, the
  quarter, the year or any date range.
- **Customer retention tracking**: each customer is *New*, *Active*,
  *At risk*, *Lapsed* or a *Prospect*. Also shows the 90-day retention rate,
  repeat rate, new vs returning buyers each month, and a **due to reorder**
  list that flags customers who have gone quiet compared with how often they
  normally buy.

## Running it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
cd sealand-crm
npm install
cp .env.example .env      # then edit .env (see below)
npm start
```

Open http://localhost:4000 and sign in with the `ADMIN_EMAIL` and
`ADMIN_PASSWORD` from `.env`. That account is created the first time the CRM
starts with no users. After that, add your team under **Team** and change
your own password under **My account** (click your name at the bottom of the
menu).

### Trying it with sample data

To look around before entering real customers, fill an empty CRM with
made-up sample data: fictional businesses, 555 phone numbers, about a year of
invoices, deals, leads and follow-ups. **Stop the server first**, then run:

```bash
npm run seed-demo
npm start
```

This also adds a sample team (password `demo-password`):
`marcus@sealand.example` (manager), and `andre@sealand.example`,
`kerryann@sealand.example` and `shanice@sealand.example` (sales reps).

To go back to an empty CRM, stop the server, delete the `.json` files in the
data folder, and start it again.

## Settings (`.env`)

| Setting | What it does |
| --- | --- |
| `COMPANY_NAME` | Shown in the app and emails. |
| `SITE_URL` | The CRM's public address, used for links in reminder emails. |
| `PORT` | Port to listen on (default 4000). |
| `SESSION_SECRET` | Long random string that signs login cookies. **Required in production**: the server refuses to start without a real one. |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first administrator, created only when there are no users yet. |
| `CURRENCY` | Currency code for amounts (default `JMD`). |
| `STORE_TIMEZONE` | Time zone that "today" and due dates follow (default `America/Jamaica`). |
| `RETENTION_ACTIVE_DAYS`, `RETENTION_LAPSED_DAYS` | Days since the last purchase before a customer becomes *At risk* (after 45) and *Lapsed* (after 90). |
| `TARGET_BASIS` | `won` measures targets against won pipeline deals. `sales` measures them against invoiced sales from QuickBooks. |
| `DATA_DIR` | Folder for the data files (default `./data`). |
| `SMTP_*`, `REMINDER_FROM_EMAIL`, `REMINDER_HOUR` | Optional daily reminder email (see below). |

## Roles

| | Sales rep | Manager | Admin |
| --- | :---: | :---: | :---: |
| View and update the shared customer database | ✓ | ✓ | ✓ |
| Log conversations, create follow-ups, leads and deals | ✓ | ✓ | ✓ |
| Edit leads, deals and tasks | Own and unassigned leads | All | All |
| See performance reports | Own figures | Whole team | Whole team |
| Delete records | | ✓ | ✓ |
| QuickBooks import and CSV exports | | ✓ | ✓ |
| Add people, change roles and targets, reassign work | | | ✓ |

## Working with QuickBooks

Everything is under **QuickBooks & data** in the menu (managers and admins).
There is no live connection: you move CSV files, so it works with
QuickBooks Desktop and QuickBooks Online alike, and the CRM never sees
bank, payroll or tax data.

**Bring your customers in (once, then whenever you like)**
In QuickBooks, export the customer list (*Customers* → *Export*, or the
*Customer Contact List* report) as CSV and import it. The CRM matches
columns such as *Customer*, *Company*, *Email*, *Phone*, *Mobile* and
*Billing address* by name. Customers already in the CRM are matched by
QuickBooks name or email. Only blank fields are filled in, so nothing your
team has typed is overwritten.

**Bring sales in (weekly or monthly)**
Run *Sales by Customer Detail* (or a transaction list by customer) for the
period, export it as CSV and import it. This feeds the retention status,
reorder alerts, customer value and, if `TARGET_BASIS=sales`, targets.

- Only invoices, sales receipts and cash sales count. Payments, credit memos
  and journal lines are skipped and reported.
- Lines with the same invoice number are added together, and invoices
  already imported are skipped, so overlapping date ranges are safe.
- The date order (day/month or month/day) is detected from the file. You
  can also choose it.
- Customers that aren't in the CRM yet are either listed for you to check or
  created automatically, whichever you choose.
- Every import can be **undone** from the same page.

**Send new customers back**
*Download customers not yet in QuickBooks* gives a CSV in QuickBooks' import
layout, so a customer the sales team won doesn't have to be retyped when it's
time to invoice them. Import it in QuickBooks, then re-import the QuickBooks
customer list into the CRM to link the two records.

Sales can also be typed in on a customer's page, for cash sales or before an
import.

## Reminder emails

Follow-ups always show on the dashboard, on **Follow-ups**, and as a count in
the menu. To also email each person a short list of overdue and today's
follow-ups every morning, fill in the `SMTP_*` settings with any mail
service (Gmail or Google Workspace with an app password, Microsoft 365,
Mailgun, SendGrid and so on). The email goes out once a day after
`REMINDER_HOUR`. A manager or admin can also send it immediately from
**Follow-ups**.

## Going live

- Set `NODE_ENV=production`, a real `SESSION_SECRET`, and serve the CRM over
  HTTPS (login cookies are marked secure in production).
- **Keep the data folder on a persistent disk.** The CRM stores its data as
  JSON files in `DATA_DIR`. Hosts that wipe the app folder on each deploy
  (Render, Railway, Fly.io and similar) need a mounted volume, with
  `DATA_DIR` pointing at it, for example `/var/data`. A small VPS or an office
  PC works as is.
- **Back up** the data folder regularly. Copying the `.json` files is a
  complete backup. The CSV exports are a handy second copy.
- Run one copy of the server only: each copy keeps the data in memory, so
  two would overwrite each other's changes.

## Project layout

```
server.js          app setup, security headers, routes
lib/               data store, auth, metrics, QuickBooks import, charts, reminders
routes/            one file per area (customers, leads, deals, tasks, team, reports, data)
views/             EJS templates
public/            stylesheet, small client script, logo
scripts/           sample-data seeder
data/              JSON data files (not committed)
```

The data store (`lib/db.js`) is the only code that touches storage. If the
team ever outgrows JSON files, swap it for a database without changing the
rest of the app.
