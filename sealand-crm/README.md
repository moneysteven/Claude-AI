# Sealand Foods CRM

Customer relationship management for **Sealand Foods International Co. Ltd.**,
*fresh from the ocean and the land to the pan*.

The CRM covers the selling side of the business. **QuickBooks stays the
system for money**: invoicing, expenses and purchases, income, payroll,
financial reports and tax. Once QuickBooks is connected, the two share
customers and sales automatically: what the sales team records in the CRM
reaches QuickBooks without anyone retyping it, and invoices and balances
from QuickBooks show up in the CRM. Both QuickBooks Online and QuickBooks
Desktop (through Intuit's free Web Connector) are supported, and CSV files
still work without a connection.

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
- **Team management**: the owner adds people, sets roles and monthly targets,
  deactivates leavers and hands their customers, leads, deals and tasks to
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
- **Security and owner control**: two-step verification for everyone, sales
  reps limited to their own clients, downloads limited to the owner, a
  security log of who signed in, opened, downloaded or deleted what, alerts
  when someone opens an unusual number of client records, and an owner-only
  **Settings** page so the owner can change how the CRM works without a
  developer. See [Security and owner control](#security-and-owner-control).
- **Automatic QuickBooks sync, Online or Desktop**: new and edited
  customers, won deals (as estimates or invoices) and sales recorded in the
  CRM go to QuickBooks on their own, and QuickBooks invoices, sales receipts,
  payments and unpaid balances come back every 15 minutes. QuickBooks Desktop
  connects through Intuit's free Web Connector. See
  [Working with QuickBooks](#working-with-quickbooks).
- **Help & assistant**: a built-in help guide, plus an AI assistant anyone can
  ask how to do something, or ask to do it for them. Take a photo of an order
  form, delivery slip or business card, say what to do with it ("record this
  order for Ocean Grill"), and the assistant fills in the sale, customer or
  lead. Nothing is saved until the person checks it and presses **Confirm**.
  See [Help & assistant](#help--assistant).

## Running it

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
cd sealand-crm
npm install
cp .env.example .env      # then edit .env (see below)
npm start
```

Open http://localhost:4000 and sign in with the `ADMIN_EMAIL` and
`ADMIN_PASSWORD` from `.env`. That account, the **owner**, is created the
first time the CRM starts with no users. The CRM then asks you to set up
two-step verification (see below) before anything else. After that, add your
team under **Team** and change your own password under **My account** (click
your name at the bottom of the menu).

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
`kerryann@sealand.example` and `shanice@sealand.example` (sales reps), plus a
week of sample entries in the security log. Each sample account is asked to
set up two-step verification at its first sign-in, like a real one.

To try the sample data with your own team instead of the made-up one, list
them in a CSV file (the same layout as for `npm run add-people`, below) and
run `DEMO_TEAM=people.csv npm run seed-demo`. The sample customers are shared
out among them, and each can sign in with `demo-password`.

To go back to an empty CRM, stop the server, delete the `.json` files in the
data folder, and start it again.

## Settings (`.env`)

| Setting | What it does |
| --- | --- |
| `COMPANY_NAME` | Shown in the app and emails. |
| `SITE_URL` | The CRM's public address, used for links in reminder emails and, if it's https, to suggest the QuickBooks Web Connector address. |
| `PORT` | Port to listen on (default 4000). |
| `SESSION_SECRET` | Long random string that signs login cookies. **Required in production**: the server refuses to start without a real one. |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The owner account, created only when there are no users yet. The password needs at least 10 characters. |
| `CURRENCY` | Currency code for amounts (default `JMD`). |
| `STORE_TIMEZONE` | Time zone that "today" and due dates follow (default `America/Jamaica`). |
| `RETENTION_ACTIVE_DAYS`, `RETENTION_LAPSED_DAYS` | Starting values for days since the last purchase before a customer becomes *At risk* (after 45) and *Lapsed* (after 90). The owner changes them later under **Settings**. |
| `TARGET_BASIS` | Starting value: `won` measures targets against won pipeline deals, `sales` against invoiced sales from QuickBooks. Also changed under **Settings**. |
| `DATA_DIR` | Folder for the data files (default `./data`). |
| `SMTP_*`, `REMINDER_FROM_EMAIL`, `REMINDER_HOUR` | Optional daily reminder email and security alert emails (see below). |
| `QBO_CLIENT_ID`, `QBO_CLIENT_SECRET` | Keys of your Intuit developer app, for the automatic QuickBooks Online sync. Leave blank to use CSV files only. |
| `QBO_ENVIRONMENT` | `production` (default) for your real books, `sandbox` for Intuit's test company. |
| `QBO_REDIRECT_URI` | Optional. The CRM's address followed by `/quickbooks/callback`; worked out automatically if blank. Must match the redirect URI in the Intuit app exactly. |
| `QBO_TOKEN_KEY` | Optional long random string that encrypts the stored QuickBooks connection. Defaults to one derived from `SESSION_SECRET`. |
| `ANTHROPIC_API_KEY` | Turns on the AI assistant. Leave blank to keep only the help guide. |
| `AI_MODEL` | Optional. The Claude model the assistant uses (default `claude-opus-5-5`). |
| `AI_FALLBACKS` | Optional. Set to `off` to stop the assistant falling back to another Claude model when the main one is busy. |
| `HOSTING_PROVIDER`, `HOSTING_BILLING_URL` | Optional. Only if the CRM is hosted by a company rather than on your own server: its name and billing page, shown on **Services & billing**. |

## Roles

These are the defaults. The rows marked *Settings* can be changed by anyone
with full access. A person's **job title** (for example "CEO" or
"Accounts") is shown beside their name; their **role** sets what they can do.

| | Sales rep | Sales manager | Operations | Owner (full access) |
| --- | :---: | :---: | :---: | :---: |
| See customers, leads and deals | Only their own (*Settings*) | All | All | All |
| Log conversations, create follow-ups, leads and deals | ✓ | ✓ | ✓ | ✓ |
| Edit customers, leads, deals and tasks | Their own | All | All | All |
| Move accounts between reps | | ✓ | ✓ | ✓ |
| See performance reports | Own figures | Whole team | Whole team | Whole team |
| Delete records (*Settings*) | | ✓ | ✓ | ✓ |
| QuickBooks: sync, approve, import | | ✓ | | ✓ |
| QuickBooks: connect or disconnect | | | | ✓ |
| Download customer lists and other data (*Settings*) | | (*Settings*) | | ✓ |
| Add people, change roles and targets | | | | ✓ |
| Settings, Security page, pause or sign out an account | | | | ✓ |

**Operations** is for the people who run the day-to-day: they can see and
change everything about customers and sales, but QuickBooks and the
accounting side, data downloads, the team, settings and security stay with
full-access accounts. If invoices and estimates are set to wait for
approval (Settings), Operations' documents wait for a full-access person or
a sales manager to approve them.

### Adding your team

One at a time: **Team → Add team member**. Tick "Ask them to choose their own
password" and give them the starting password in person or by phone call.

Several at once, on the server: make a CSV file with a header row and one
person per line,

```
name,email,role,title
Jane Example,jane@example.com,full,Accounts
Sam Example,sam@example.com,operations,Operations
```

where role is `full`, `operations`, `manager` or `rep`, then stop the CRM and
run:

```
npm run add-people -- people.csv
```

It prints each person's temporary password once. At their first sign-in
they choose their own password, then set up two-step verification. Anyone
whose email is already on the team is skipped, so running it twice is safe.
Delete the CSV and the printed passwords afterwards.

**Two people, one email inbox.** Every login needs its own email address. If
two people share a Gmail inbox, give the second one a "plus" address:
`office+sam@gmail.com` is delivered to `office@gmail.com`, but it is a
separate login with its own password and its own two-step code on that
person's phone.

## Security and owner control

The CRM holds the company's client list, so it is built to keep that list
inside the company, even from staff who have a login.

**Two-step verification for everyone.** Signing in takes the password and a
6-digit code from an authenticator app on the person's phone (Google
Authenticator, Microsoft Authenticator, Authy or similar; all free). The
first time someone signs in, the CRM shows a QR code to scan, then gives
them 10 one-time **recovery codes** to keep somewhere safe in case they lose
their phone. A stolen or guessed password alone is no longer enough.

**What sales reps can and can't do** (with the default settings):
- They see only the customers, leads, deals, conversations and follow-ups
  assigned to them. Other reps' clients don't appear in lists or search, and
  opening one by its web address shows "not found".
- They can't download customer lists or any other data, delete records,
  import, or change settings.
- Every client record they open is written to the security log. If someone
  opens more than 40 different client records in an hour (the typical sign
  of someone copying the list before they leave), the owner gets an alert.
  The owner can also choose to have that account **paused automatically**
  until they look into it.
- They're signed out after an hour without activity, and every 12 hours
  regardless.

**What the owner controls, without a developer.** Under **Settings**
(owner only):
- whether two-step verification is required,
- whether reps see only their own clients or everyone's,
- who may download data and who may delete records,
- the inactivity sign-out time and the alert threshold, and whether an alert
  pauses the account,
- the customer types, products, lead sources, deal types and lost reasons in
  the drop-down lists, the retention days, and how targets are measured,
- **Sign everyone out** in an emergency.

On a person's page under **Team**, the owner can **pause** an account
(they can't sign in until unpaused), **sign them out everywhere**, **reset
their two-step verification** (when they get a new phone), or deactivate them
and hand their clients to someone else.

The **Security** page (owner only) shows alerts, who has two-step set up,
how many client records each person opened, and the full log of sign-ins,
failed sign-ins, downloads, imports, deletions, settings and team changes,
filterable by person and period. The log is written to
`DATA_DIR/audit-YYYY-MM.jsonl` and can't be edited from the CRM.

**Confirm it's you.** Downloading data, changing Settings and changing team
members' access ask for a fresh two-step code if the owner hasn't entered
one in the last 15 minutes, so a computer left signed in can't be used to
take the client list.

**Other protections**: passwords need at least 10 characters and common ones
are refused; after 8 wrong passwords or codes, sign-in for that account is blocked for 15 minutes; changing a
password or two-step settings signs out other devices; pages with client
details aren't kept in the browser's cache; and the site refuses to run
scripts from anywhere else or be shown inside another site.

**If the owner is locked out** (lost phone and recovery codes), whoever runs
the server can turn off two-step verification for that account. Stop the CRM,
then run:

```bash
npm run reset-2fa -- owner@example.com
```

and start it again. The owner sets up two-step verification again at the next
sign-in. Only someone with access to the server itself can do this.

If another team member loses their phone, the owner resets their two-step
verification from their page under **Team**.

## Working with QuickBooks

Everything is under **QuickBooks & data** in the menu. QuickBooks stays in
charge of the money (invoicing, payments, expenses and purchases, payroll,
financial reports and tax), and the CRM never sees bank, payroll or tax data.

### QuickBooks Online: automatic sync

Once connected, nobody retypes the sales team's work in QuickBooks.

**What goes to QuickBooks, automatically**

- **Customers** added or edited in the CRM, by hand, from a converted lead or
  through the assistant. A customer QuickBooks already has under the same name
  is linked, not duplicated, and only the contact details are updated.
- **Won deals** become an **estimate** (the default), which the office turns
  into an invoice with one click when the goods go out, or an **invoice**, or
  nothing, as the owner chooses under **Settings**.
- **Sales** recorded in the CRM, typed on a customer's page or read by the
  assistant from a photo of an order or delivery slip, become **invoices** with
  their product lines. Lines are matched to your QuickBooks products and
  services by name; anything that doesn't match uses a default item the owner
  picks.
- Invoices and estimates are created in QuickBooks only. They are **never
  emailed to the customer** by the CRM: the office reviews and sends them from
  QuickBooks as usual.
- The owner can require approval: under **Settings**, choose whose invoices
  and estimates go straight to QuickBooks (everyone's, owners' and managers',
  or the owner's only). The others wait under **Waiting for your OK** until an
  owner or manager approves or skips them.

**What comes back from QuickBooks, every 15 minutes**

- New customers, filling in only blank details, so nothing the team typed is
  overwritten.
- Invoices and sales receipts, with unpaid balances and due dates, so
  retention, reorder alerts, customer value and sales targets match the books.
  Invoices deleted or voided in QuickBooks are removed from the CRM.
- Your product and service list, for matching sale lines.

The first connection brings in the last 12 months. **Sync now** runs it at any
time. Anything QuickBooks refuses (for example a missing product) is listed
under **Couldn't be sent** with the reason, and can be tried again or skipped.
Each record shows a small QuickBooks badge: sent, waiting, waiting for
approval or not sent.

**Setting it up (once)**

1. Sign in at [developer.intuit.com](https://developer.intuit.com) with the
   company's Intuit account and create an app with the **Accounting** scope.
2. Under the app's production keys, add the redirect URI
   `https://<your CRM address>/quickbooks/callback`. The QuickBooks & data
   page shows the exact address to copy.
3. Put the app's Client ID and Client Secret in `.env` as `QBO_CLIENT_ID` and
   `QBO_CLIENT_SECRET`, and restart the CRM.
4. The owner opens **QuickBooks & data**, presses **Connect to QuickBooks**,
   signs in to QuickBooks and picks the company. They are asked for a fresh
   two-step code first.
5. Optionally press **Send existing customers to QuickBooks** to link
   everyone already in the CRM.

To try it on Intuit's test company first, use the development keys with
`QBO_ENVIRONMENT=sandbox`. Intuit asks production apps to complete a short
questionnaire before their production keys work.

The connection is stored encrypted and renews itself while the CRM is
running. If it lapses (for example the CRM was switched off for months, or
someone disconnected the app inside QuickBooks), the page says **Reconnect**
and nothing is lost: changes made in the meantime wait and go across after
reconnecting. The owner can disconnect at any time.

### QuickBooks Desktop: automatic sync through Web Connector

For QuickBooks Desktop Pro, Premier or Enterprise, US editions, version 15.0
(2015) or later. It uses Intuit's free **QuickBooks Web Connector**, a small
Windows program that runs beside QuickBooks and checks in with the CRM every
5 minutes. No Intuit developer account is needed. The CRM speaks qbXML 13.0,
the newest version QuickBooks 2015 understands; later QuickBooks versions
accept it too, so upgrading QuickBooks doesn't break the connection.

It moves the same things as the Online sync above, and the same **Settings**
apply (what goes across, won deals as estimates or invoices, who needs
approval, the default product):

- **To QuickBooks**: new and edited customers, won deals and sales recorded
  in the CRM. A customer QuickBooks already has under the same name is
  linked, not duplicated. If the name is taken by a vendor or employee, the
  customer is added as "Name (customer)". A paper order number of up to 11
  characters becomes the invoice number; a longer one goes in the memo.
  Every invoice and estimate says in its memo that it came from the CRM, who
  recorded it and the CRM's record number.
- **From QuickBooks, every 15 minutes**: customers (jobs and sub-customers
  count towards their parent customer), products and services, invoices and
  sales receipts, and payments, so a paid invoice stops showing as owed.
  Invoices deleted or voided in QuickBooks are removed from the CRM. The first
  update brings in the last 12 months, and once a week it re-checks
  everything from the last 12 months in case something was missed.
- **No duplicates if the line drops.** If Web Connector loses the answer to
  a request, the CRM checks QuickBooks for the invoice before sending it
  again.
- The CRM never emails invoices and never deletes or voids anything in
  QuickBooks.

Changes reach QuickBooks at the next check-in, so within about 5 minutes
while the QuickBooks computer is on. While it's off, nothing is lost: changes
wait in the CRM. If Web Connector hasn't checked in for 3 hours during the
working day (8:00 to 18:00), the owners get one email about it a day, and the
QuickBooks & data page says so.

**Where Web Connector runs**

Web Connector must run on a Windows computer that has QuickBooks Desktop
installed and can open the company file. If the company file sits on a server
that only runs the QuickBooks Database Server Manager, run Web Connector on a
workstation with QuickBooks installed instead. That computer must be on and
signed in to Windows, with Web Connector running (it can start with Windows).

- **On the same computer as the CRM**: use the address
  `http://localhost:<PORT>/qbwc`. This is the simplest choice.
- **On a different computer**: Web Connector only accepts an `https://`
  address between computers. Give the CRM an https address the QuickBooks
  computer trusts, for example through Cloudflare Tunnel or a reverse proxy
  with a proper certificate, and use `https://<that address>/qbwc`.

**Setting it up (once)**

1. *Recommended:* in QuickBooks, add a user called `CRM` (*Company* → *Set
   Up Users and Passwords*) with access to customers, sales and accounts
   receivable. Web Connector signs in as that user, so QuickBooks' audit
   trail shows which changes came from the CRM.
2. The owner opens **QuickBooks & data**, checks the suggested address and
   presses **Set up the QuickBooks Desktop connection** (after a fresh
   two-step code). The CRM shows a Web Connector password **once**, and
   offers the Web Connector file (`sealand-foods-crm.qwc`).
3. On the QuickBooks computer, open the company file signed in as the
   **Admin**, in single-user mode (*File* → *Switch to Single-user Mode*).
4. Choose *File* → *Update Web Services*, click **Add an application** and
   choose the file. When QuickBooks asks, choose **"Yes, always; allow access
   even if QuickBooks is not running"** and pick the `CRM` user.
5. In Web Connector, type the password in the **Password** box next to
   "Sealand Foods CRM", press Enter and choose Yes to save it.
6. Tick the row and **Auto-Run**, then click **Update Selected**. Switch
   QuickBooks back to multi-user mode.
7. Optionally press **Send existing customers to QuickBooks** to link
   everyone already in the CRM.

If someone has the company file open in single-user mode later, Web
Connector can't get in and tries again at the next check-in.

**Try it on a copy first**

The CRM remembers which QuickBooks records it linked to, so don't test with
the real CRM. Instead:

1. Make a copy of the company file (back it up and restore it under a new
   name), and run a second, test copy of the CRM with its own empty
   `DATA_DIR` and its own port.
2. Connect the test CRM to the copied company file as above, record a few
   customers and sales, and check them in QuickBooks. Compare four or five
   customers' invoices and balances between the two.
3. Remove the test entry from Web Connector, delete the test CRM's data
   folder, then connect the real CRM to the real company file.

**Looking after it**

- Under **Web Connector file, password and address**, the owner can download
  the file again, make a new password (the old one stops working at once),
  change the address, or **Turn off** the connection. Turning it off keeps
  everything already in the CRM and in QuickBooks.
- After 10 wrong Web Connector passwords in 15 minutes, Web Connector is
  locked out for 15 minutes. Wrong passwords, password changes and turning
  the connection on or off are recorded in the **Security** log.
- The CRM links to one QuickBooks at a time: QuickBooks Online and Desktop
  can't both be connected.
- Anything QuickBooks refuses is listed under **Couldn't be sent** with the
  reason in plain words, as with Online.
- For history older than 12 months, use the sales file import below.
  Invoices the connection already brought in are recognised by their number
  and skipped, so overlapping dates are safe.

### Without a connection: CSV files

The same page keeps the file-based exchange. With a connection, it's only
needed for history older than 12 months. Imports are for managers and the
owner; downloads are for the owner, unless Settings allow managers too.

On QuickBooks Desktop, the customer list is under *Customers* → *Customer
Center* → *Excel* → *Export Customer List*, and the sales report under
*Reports* → *Sales* → *Sales by Customer Detail* → *Excel* → *Create New
Worksheet* → *Create a comma separated values (.csv) file*.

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

## Help & assistant

**Help & assistant** in the menu has two parts.

**The help guide** (`/help`) explains every part of the CRM in plain words.
It works without any setup.

**The assistant** answers questions about the CRM and does the typing for
people. It needs an Anthropic API key in `ANTHROPIC_API_KEY` (create one in
the [Claude Console](https://platform.claude.com) under *Settings* → *API
keys*, in an account in the company's name). People can:

- ask how to do something ("how do I hand a customer to another rep?");
- ask about their own work ("who should I call today?", "which customers are
  due to reorder?", "how are my sales this month?");
- ask it to add or update a customer or lead, log a call or visit, set a
  follow-up, open or move a deal, convert a lead, or record a sale;
- **take a photo or upload a scan or PDF** of paperwork (order forms,
  delivery slips, handwritten notes, business cards, price lists) and say
  what to do with it. The assistant reads it and prepares the record, with
  every line of an order.

Every change the assistant prepares appears as a card with the details
filled in. The person can correct any field, then presses **Confirm and
save** or **Cancel**. Nothing is saved before that. Confirmed changes follow
the same rules as typing them in: a sales rep can only see and change their
own clients, saved sales go to QuickBooks like any other, and each one is
recorded in the security log under *Assistant actions*. The **Scan
paperwork** and **Ask the assistant** buttons on customer, lead and deal
pages open it with that record already in mind, and the **New** menu has
*From a photo or document*.

The owner controls it under **Settings → AI assistant**: turn it off for
everyone, and set how many messages each person can send per day (80 by
default) to keep costs predictable.

**Privacy.** Questions, photos and the client details the assistant looks up
to answer them are sent to Anthropic to be processed. Under Anthropic's
commercial terms, API data is not used to train its models by default. Conversations and uploaded photos are kept in
`DATA_DIR/assistant`, visible only to the person who had the conversation,
and deleted after 90 days without use; people can delete their own sooner.

**Costs.** Anthropic charges per use, billed to the account that owns the
API key; reading a photo costs more than a short question. The daily limit
caps how much each person can use it. **Services & billing** shows the
month's use and an estimated cost; see
[Running costs and where to pay](#running-costs-and-where-to-pay). If the
account runs out of credit, people see "the assistant is paused", the owners
get an email (at most once a day) and a note on their dashboard, and the
assistant works again as soon as it's topped up.

The assistant uses the model in `AI_MODEL` (default `claude-opus-5-5`). When
that model is busy, Anthropic answers with another Claude model so people
aren't kept waiting; set `AI_FALLBACKS=off` to wait for the main model
instead.

## Reminder emails

Follow-ups always show on the dashboard, on **Follow-ups**, and as a count in
the menu. To also email each person a short list of overdue and today's
follow-ups every morning, and to email the owner when a security alert goes
off, fill in the `SMTP_*` settings with any mail
service (Gmail or Google Workspace with an app password, Microsoft 365,
Mailgun, SendGrid and so on). The email goes out once a day after
`REMINDER_HOUR`. A manager or the owner can also send it immediately from
**Follow-ups**.

## Running costs and where to pay

The CRM itself has no licence or subscription. In the background it uses a
few outside services. Owners see all of them under **Services & billing**
in the menu: what each costs, what information it sees, a button to its
billing page, and a place to note the account it's under and the next
payment date.

| Service | What it does | Cost | Where to pay | What it sees |
| --- | --- | --- | --- | --- |
| **Anthropic (Claude)** | The AI assistant and reading photos of paperwork | Prepaid credit in US dollars, no monthly charge. A year's worth can be bought at once; credit expires a year after it's bought. | [Claude Console](https://platform.claude.com) → *Settings* → *Billing* → *Buy credits*. To pay once a year, leave auto-reload off and record the credit under *Prepaid credit* on Services & billing; the CRM warns before it runs low or expires. | The question, any photo or PDF attached, and the CRM records needed to answer, for the person asking. Not used to train Anthropic's models. |
| **QuickBooks (Intuit)** | Accounting; shares customers and sales with the CRM | Already owned. Web Connector and the connection are free. QuickBooks Online is a monthly Intuit subscription. | Desktop: Intuit's [account portal](https://camps.intuit.com). Online: ⚙ → *Subscriptions and billing*. | Customers and sales only. Never bank, payroll, expenses or tax data. On the same server, nothing leaves the building. |
| **Email account** | Daily follow-up reminders and owner alerts | Free with Gmail; otherwise part of your email plan. | Your email provider. | The reminder and alert emails it sends. |
| **Server** | Runs the CRM and stores all its data. **The only bill that stops the CRM if it goes unpaid.** | A VPS paid a year (or two) in advance, or Render monthly, or nothing on your own computer (see [Putting it online](#putting-it-online)). A web address of your own is renewed yearly with whoever sold it. | The hosting company's billing page (linked on Services & billing). | Everything: all CRM data lives on the server's disk. |

**Reminders.** With a next payment date filled in, owners get a note in the
menu and on the dashboard, and an email a week before (a month and a week
before, for yearly bills) and on the day. After
paying, **Paid** moves the date on by a month or a year. **Other bills** holds
anything else worth a reminder, such as a web address renewal or a support
plan. Don't store passwords or card numbers there.

**Handing over.** Open the Anthropic account (and any domain or hosting
account) in the company's name, with the company's card, and add the
owners' email addresses. Then the bills, keys and passwords stay with the
business, whoever set it up.

**AI credit.** Under *Prepaid credit*, owners type the balance the Claude
Console shows and the date it was bought. The CRM then subtracts its own
estimate of what the assistant uses, shows what's left and roughly when it
will run out, and warns the owners (menu, dashboard and email) when it's
under 15%, when it will run out within a month, and a month before it
expires. If it does run out, only the assistant pauses.

**Estimates.** The AI figures on Services & billing are worked out from the
CRM's own count of what it sent and received, at Anthropic's published
prices for the model in use. The Claude Console's billing page has the
exact amount.

## Putting it online

The CRM runs as one small Node.js program with a folder of data files. It
can run on a rented server paid a year at a time (recommended), on Render
(billed monthly), or on a computer the company already has.

Whichever you choose, **only one bill can stop the CRM: the server's.** If
the AI credit runs out, only the assistant pauses; if the email account
stops, reminders still show inside the CRM; QuickBooks has no bill for the
connection. Owners see all of this under **Services & billing**.

### On a server paid yearly (recommended)

`deploy/install.sh` sets up the CRM on any fresh **Ubuntu 24.04** VPS with
one command. Many hosts sell a VPS paid 12 or 24 months in advance, so
there's no monthly charge that could fail. Hostinger's KVM 1 plan (1 CPU,
4 GB memory) is plenty; in December 2026 it was US$6.49 a month on a
24-month term, paid at once (about US$156), renewing at US$11.99 a month.
Check [hostinger.com/vps-hosting](https://www.hostinger.com/vps-hosting)
for today's price and the 12-month option.

The script installs and sets up:
- Node.js 22, from nodejs.org, checked against its published checksum;
- the CRM as a service that starts with the server and restarts itself if
  it stops, listening only to the web server on the same machine;
- Caddy, which gets and renews a free https certificate by itself;
- a firewall that lets in only SSH and the web;
- automatic Ubuntu security updates;
- a full backup every night at 02:30 Jamaica time, the newest 30 kept in
  `/var/backups/sealand-crm`.

**Setting it up** (about 30 minutes):

1. **Buy the VPS in the company's name**, paid for 12 or 24 months: plain
   Ubuntu 24.04, in a United States data centre (closest to Jamaica). Turn
   on two-step sign-in for the hosting account.
2. **Give it a web address.** At whoever manages the company's domain, add
   an *A record* for, say, `crm` pointing at the server's IP address, so
   `crm.yourcompany.com` reaches it. Without a domain, the server's own
   name from the host (on Hostinger, like `srv123456.hstgr.cloud`) works
   too.
3. **Run the setup**, from the host's browser terminal or SSH, as root:

   ```
   apt-get update && apt-get install -y git
   git clone https://github.com/<owner>/<repo>.git crm-code
   cd crm-code/sealand-crm
   bash deploy/install.sh --domain crm.yourcompany.com \
     --owner-email owner@yourcompany.com --owner-name "Owner Name" \
     --provider Hostinger --billing-url https://hpanel.hostinger.com
   ```

   (Add `git checkout <branch>` before the last line if the CRM isn't on
   the default branch yet. A private repository needs a GitHub token or
   deploy key to clone.) At the end it prints the address and the first
   owner's **temporary password, shown only once**.
4. **Add the AI key** (optional): `nano /etc/sealand-crm/crm.env`, fill in
   `ANTHROPIC_API_KEY`, and the email settings if you want reminder
   emails, then `systemctl restart sealand-crm`.
5. **Sign in**, choose a new password, set up two-step, add the team.
6. On **Services & billing**, put the server's renewal date (repeats every
   year) and record the AI credit you bought.

**Updating.** Get the new code and run the same script again, with no
options:

```
cd crm-code && git pull && bash sealand-crm/deploy/install.sh
```

It takes a backup first, keeps the data and settings, and if the new
version doesn't start, goes back to the previous one by itself.

**Looking after it.**
- See what it's doing: `journalctl -u sealand-crm -n 50`
- Restart it: `systemctl restart sealand-crm`
- Back up now: `systemctl start sealand-crm-backup`
- Settings: `/etc/sealand-crm/crm.env`; data: `/var/lib/sealand-crm`.

### On Render (billed monthly)

`render.yaml`, at the top of the repository, sets everything up: one web
service on the Starter plan, a 1 GB disk for the data, Jamaican dollars and
Jamaica time, a health check, and a random `SESSION_SECRET`.

**Cost** (Render's published prices, in US dollars; check
[render.com/pricing](https://render.com/pricing) before signing up): no
setup fee; about **$7.25 a month**, which is the Starter instance ($7) plus
the 1 GB disk ($0.25). The free Hobby workspace includes some bandwidth each
month, far more than a CRM for a small team uses. The free instance type
can't have a disk, so it won't do.

**Setting it up** (about 30 minutes):

1. **Accounts in the company's name.** Sign up at Render with an email the
   company controls, turn on two-step sign-in, and add the company's card
   under *Billing*. Keep the code in a GitHub account the company can reach
   too (its own, or yours with the company's account added).
2. **Create the service.** In Render: *New* → *Blueprint*, connect GitHub,
   pick this repository and the branch that holds the CRM. Render reads
   `render.yaml` and asks for the values it can't guess:
   - `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`: the first owner's
     sign-in. Use a long temporary password; the CRM makes them change it.
   - `SITE_URL`: leave it for now.
   - `ANTHROPIC_API_KEY`: a key from the company's own
     [Claude Console](https://platform.claude.com) account (optional; the
     assistant stays off without it).
   - `SMTP_*`: the email account reminders are sent from (optional).
3. Press *Apply*. The first build takes a few minutes. Render then shows
   the CRM's address, such as `https://sealand-crm.onrender.com`.
4. Under *Environment*, set `SITE_URL` to that address (it goes into
   reminder emails), and delete `ADMIN_PASSWORD`: it's only used while
   there are no users. Save; Render restarts the CRM.
5. Sign in as the first owner, change the password, set up two-step, and
   add the rest of the team from the Team page (or with
   `npm run add-people`, from the service's *Shell* tab).
6. Open **Services & billing** and fill in each service's account and next
   payment date, so owners get a reminder before each bill.

**Updates.** Automatic deploys are off, so nothing changes by surprise.
After new code is pushed, press *Manual Deploy* → *Deploy latest commit*.
The data folder is on the disk, so it survives every deploy.

**QuickBooks Desktop with a cloud CRM.** Web Connector, on the computer
that runs QuickBooks, calls the CRM over the internet:
- Set it up on **QuickBooks & data** with the address
  `https://<your-address>/qbwc`.
- Web Connector must be version 2.2.0.34 or later. Older versions can't
  make the secure connection Render requires (TLS 1.2).
- Windows on that computer needs TLS 1.2 turned on. Intuit's *QuickBooks
  Tool Hub* has a check for it.
- Try it on a copy of the company file first (see
  [QuickBooks Desktop](#quickbooks-desktop-automatic-sync-through-web-connector)).

### On a computer the company already has

- Install Node.js 22 (LTS), copy the `sealand-crm` folder, run
  `npm ci --omit=dev`, fill in `.env`, and start it with `npm start`. Use a
  service manager (NSSM or Task Scheduler on Windows, systemd on Linux) so it
  starts again after a restart.
- Set `NODE_ENV=production` and a long random `SESSION_SECRET`.
- In production, sign-in cookies only travel over https. Inside the office,
  put it behind https (for example Caddy), or reach it from outside through
  a tunnel such as Cloudflare Tunnel rather than opening a port.
- Running the CRM on the same Windows computer as QuickBooks is simplest:
  Web Connector can then use `http://localhost:4000/qbwc`.
- If you use QuickBooks Online, set `QBO_REDIRECT_URI` to the CRM's public
  address followed by `/quickbooks/callback` and add the same address to the
  Intuit app.

### Either way

- **Run one copy only.** Each copy keeps the data in memory, so two would
  overwrite each other's changes, and both would try to sync with
  QuickBooks.
- **Backups.** A server set up with `deploy/install.sh` saves one every
  night (`npm run backup-now` does the same by hand). Render copies the
  disk every day and keeps the copies for at least 7 days (restore them
  from the service's *Disks* page). On your own computer, include the data
  folder in its normal backups. In both cases,
  an owner should also download a **full backup** from *Settings* each
  month and keep it somewhere private: it holds the whole client list. To
  put a backup back:

  ```
  npm run restore-backup -- sealand-crm-backup-2026-12-15.zip
  ```

  Stop the CRM first. If there's already data, add `--replace`; the current
  data is moved aside into a `_before-restore-…` folder rather than deleted.
  On Render, run it from the *Shell* tab and then restart the service. On
  a server set up with `deploy/install.sh`:

  ```
  systemctl stop sealand-crm
  cd /opt/sealand-crm/app
  sudo -u crm DATA_DIR=/var/lib/sealand-crm node scripts/restore-backup.js /var/backups/sealand-crm/<file>.zip --replace
  systemctl start sealand-crm
  ```
- **A health check** answers at `/healthz` with `ok`, for any uptime
  monitor.

## Project layout

```
server.js          app setup, security headers, routes
lib/               data store, auth, two-step codes, access rules, security log,
                   settings, metrics, QuickBooks import, charts, reminders,
                   help guide
lib/qbo/           QuickBooks Online connection and the shared sync queue
lib/qbd/           QuickBooks Desktop: Web Connector service, qbXML requests
                   and replies, the update run, connection settings
lib/ai/            the assistant: Claude calls, its tools and change cards,
                   monthly use and the out-of-credit alert
lib/billing.js     Services & billing: services, bills and payment reminders
routes/            one file per area (customers, leads, deals, tasks, team,
                   reports, data, quickbooks, assistant, settings, security,
                   billing)
views/             EJS templates
public/            stylesheet, small client script, logo
lib/backup.js      the full backup download (a zip of the data folder)
scripts/           sample-data seeder, adding people from a CSV, emergency
                   two-step reset, making and restoring a backup
deploy/install.sh  one-command setup (and update) on an Ubuntu 24.04 server
../render.yaml     the Render setup (at the top of the repository)
data/              JSON data files and assistant conversations (not committed)
```

The data store (`lib/db.js`) is the only code that touches storage. If the
team ever outgrows JSON files, swap it for a database without changing the
rest of the app.
