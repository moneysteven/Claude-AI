# The CRM: owner's spec (12 December 2026)

The owner's spec, as given, is in part A; follow it exactly. Part B adds the owner's earlier CRM requests from the same
day (Meet Conroy round 3, `apps/meet-conroy/docs/CHANGES-2026-12-12.md` §R3.4–R3.5) and the decisions taken for the
build.

---

## A. The owner's spec

> For the CRM.
>
> Build a web app called [APP NAME]: a CRM (customer relationship manager) that any small business can sign up for and
> use as its own, with its own name and logo.
>
> BUILD IT IN THIS ORDER, and make sure each part works before starting the next:
> 1) Sign-up, branding and keeping each business's data separate
> 2) Customers, leads, pipeline, communication history, follow-ups, dashboard
> 3) Team, access levels and security
> 4) Reports and customer retention
> 5) QuickBooks Online connection
> 6) AI assistant
>
> 1. SIGN-UP AND BRANDING (most important)
> - A new business signs up with: business name, owner's name, email, password, country, currency and time zone.
> - The next step is "Add your logo": upload a PNG, JPG or SVG up to 2 MB. Resize and fit it automatically. If they skip
>   this, automatically create a simple logo from the business name's initials, in a colour they pick.
> - As soon as they save, their business name and logo appear at the top of their CRM: in the menu header, on their
>   sign-in page, in the browser tab title and icon, and on emails and exports.
> - Pick an accent colour from the logo automatically for buttons and highlights. The owner can change it.
> - The owner can change the name, logo and colour at any time in Settings. Changes show straight away for everyone in
>   that business.
> - Each business's data is completely separate. Nobody can ever see another business's customers, files, logo or
>   settings. Enforce this on the server for every request, not just by hiding things on screen.
>
> 2. CORE CRM FEATURES
> - Customer database: business name, contact person, phone, WhatsApp, email, address, customer type, products they buy,
>   tags, notes, and who on the team looks after them. Search by name, phone or email. Import and export CSV files.
> - Lead management: possible customers with source and estimated value; statuses New, Contacted, Qualified, Lost. Turn
>   a lead into a customer and a deal in one step.
> - Sales pipeline: a drag-and-drop board with stages the owner can rename. Each deal has a value and expected close
>   date, and is marked won or lost with a reason.
> - Communication history: log calls, WhatsApp messages, emails, visits and meetings on each customer, lead or deal.
>   One-tap Call and WhatsApp buttons on phones.
> - Follow-up reminders: tasks with due dates, priority and repeats (weekly, monthly). The dashboard shows what's overdue
>   and due today. Send each person a daily reminder email.
> - Team management: add staff with job titles, monthly sales targets and access levels (see section 3). Deactivate
>   someone and hand their customers to someone else.
> - Dashboard: today's follow-ups, sales against target, pipeline by stage, customers due to reorder, new leads, recent
>   activity.
>
> 3. SECURITY AND OWNER CONTROL
> - Two-step sign-in with an authenticator app (Google or Microsoft Authenticator): QR code setup and 10 recovery codes.
>   The owner can require it for everyone.
> - New staff get a temporary password and must choose their own at first sign-in.
> - Access levels: Full access (everything); Operations (all records, but no accounting, downloads, team or settings);
>   Sales manager; Sales rep (only their own customers). If everyone in a business has full access, hide the options
>   that only apply to limited users.
> - People with limited access can't download data, delete records or change settings. The owner can adjust these rules
>   in Settings.
> - A security log nobody can edit: sign-ins, failed attempts, records opened, downloads, deletions and settings changes.
> - Alert the owner when someone opens an unusual number of customer records in an hour, with an option to pause that
>   account automatically.
> - The owner can pause an account, sign someone out everywhere, reset their two-step sign-in, or sign everyone out at
>   once.
> - Sign people out after a period of inactivity that the owner sets. Ask for a fresh code before downloads or settings
>   changes.
> - Hash passwords, limit repeated sign-in attempts, and store QuickBooks connection details encrypted.
>
> 4. REPORTS AND RETENTION
> - Sales performance by period and by person: won deals against target, win rate, average deal size, days to close,
>   invoiced sales, conversations, where leads come from, with charts.
> - Customer retention: mark each customer Active, At risk or Lapsed based on how often they usually buy. Show a
>   retention rate and a "due to reorder" list of regular buyers who have gone quiet.
>
> 5. QUICKBOOKS ONLINE (optional, per business)
> - Each business connects its own QuickBooks company with Intuit's official sign-in (OAuth).
> - Customers added or changed in the CRM go to QuickBooks automatically. Sales recorded in the CRM become QuickBooks
>   invoices with product lines. Won deals can become estimates or invoices; the owner chooses which.
> - Invoices, payments and unpaid balances come back from QuickBooks every 15 minutes, so the CRM shows what each
>   customer bought and owes.
> - Never create duplicate customers or invoices. Show anything that failed with a Retry button. Offer an option to
>   require approval before documents go to QuickBooks. Never email invoices to customers automatically.
> - For businesses without QuickBooks Online: CSV import of customers and sales, and CSV export in QuickBooks' import
>   layout.
>
> 6. AI ASSISTANT
> - A "Help & assistant" page where anyone can ask, in plain words, how to do something in the CRM, or ask about their
>   data ("Who's due to reorder?", "What were sales this month?").
> - Photo to data: take or upload a photo of paperwork (order form, invoice, business card, delivery slip) and say what
>   to do with it ("record this order for Ocean Grill", "add this as a lead"). The assistant reads it and fills in the
>   customer, lead, sale or follow-up.
> - It always shows what it will save as a card the person can correct, and saves nothing until they press Confirm. It
>   can only see and change what that person is allowed to.
> - Use Anthropic's Claude API. The owner can turn the assistant off and set a daily limit per person.
> - Also include a written help guide that covers every feature.
>
> DESIGN
> - Clean and simple, for people who aren't comfortable with computers: clear buttons, plain words, no jargon.
> - Works well on phones (most staff will use phones) as well as computers.
> - Use each business's own logo, name and accent colour throughout; keep everything else neutral.
> - Show money in the business's currency and dates in its time zone.
> - On a new account, offer "Try with sample data" so they can explore, with a one-click "Remove sample data".

---

## B. The owner's earlier CRM requests (same day) and the build decisions

**Earlier requests (Meet Conroy round 3, owner's words in `CHANGES-2026-12-12.md` §R3.4–R3.5):**
- **Departments, org-chart style.** The owner names the departments. Under each department sit its people: the
  department's manager, then line staff. Each person gets the access they need, and it's the same CRM for everyone. The
  company name sits at the top with the departments. In this app, a department is a **team** with a manager. Each person
  has one of the spec's access levels, and the owner can fine-tune it.
- **Enterprise plan: US$25 per person a month, as many seats as needed.** Seats are the active people in the business.
  Settings › Plan shows the seat count and the monthly total. `[Owner to confirm: billed monthly; the owner counts as a
  seat; how payment is taken]`.
- **Open another account** for a new or existing business under another email.
- **Cloud computer for the tax website.** This is not in this spec. It is listed as a later add-on, not built in steps
  1–6.

**Build decisions (changeable):**
- **App name:** `[APP NAME]` is still the owner's choice. Until then the product is called "Conroy CRM", from one
  setting (`APP_NAME`). Each business sees its own name and logo everywhere. The product name only shows in small text
  on the sign-up page and in email footers.
- **A separate web app with its own server**, in `apps/conroy-crm/`. The Meet Conroy app's "I only want the CRM" path
  will lead here once the CRM is hosted.
- **Wording:** never the word "free" (any language). "QuickBooks" appears only where it names the real connection to
  Intuit's QuickBooks Online.
- **Nothing secret in the browser.** The Claude API key, Intuit's client secret and the encryption key live only in the
  server's environment.

## C. The owner's industries request (13 December 2026), word for word

> Okay, so in addition to what I already have for the benefits of this, my unique CRM, I want you to add all the
> industries that uses CRM and their features to this specific CRM, so that when someone clicks CRM only, they can see
> where they would fall into play. So have all sectors that uses CRM with their feature, with my additional feature as
> well, making their work easier.

How it is read (owner can change):
- "All sectors that use a CRM": every industry where CRMs are commonly sold or used, grouped by sector, each with the
  CRM features that industry relies on, and with the owner's own features (the Conroy extras) shown for that industry.
- "When someone clicks CRM only": Meet Conroy's "I only want the CRM" path gets an industry step and an industry
  browser, so a person can see where they fit before setting up. The CRM web app gets the same choice at sign-up and in
  Settings, and the choice shapes the CRM (what customers are called, pipeline stages, extra fields, sample data).
- Honesty rule: every feature shown is marked with when it arrives (ready now, a numbered build step, or the later
  "Industry tools" step). Nothing is shown as working before it is built.
