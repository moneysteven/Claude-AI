# CRM seats: letting people in one department share the cost

> **Price replaced, 23 December 2026.** The owner decided the CRM price in
> `docs/design-2026-12-23/pricing-crm-enterprise.md` ("Owner's decision (23 December 2026)": "Yes to all with the
> highest margin"). The **US$25 a month for each department** and the **US$10 extra person with 80 questions** below are
> replaced by one business price for the whole business: **US$39 a month** (US$35 until the cloud computer opens) with
> 250 Smart questions, 5 GB and 3 cloud computer hours, the owner as the first person and any number of departments;
> **US$14 for each extra person** (70 questions, 1 GB); **US$20 for each 10 client companies**. Departments share one
> pool, with optional department shares the owner sets. **The other rules here stay:** questions counted by cost (units,
> ceilings, reserve then settle, the money cap as backstop), the pace limits and the half-the-pool rule, the pool keyed
> to the Whop billing period and reset on the renewal webhook, highest-count billing and one replacement per place,
> places waiting for a name not billed, questions joining the pool only when paid, top-ups only by people allowed to pay
> bills, two-step sign-in for everyone once there are 2 or more people, the 200-question top-up at US$16, and the main
> and fallback Whop billing. The figures in the rest of this paper are kept as written, for the record.

Written 22 December 2026 for the owner's request of the same day:

> "I don't simply just want persons to pay 25usd per seat, I want it to be structured whereby multiple persons could
> get a seat in one department and not pay the whole 25usd as their works will be allocated. So structure it the best
> way for me"

**Revised the same day after review.** Findings CS-1 to CS-19 are applied; section 6 lists what changed for each, and
section 5 lists the places where a finding's own figure was corrected. The biggest changes:

- questions are now counted by what they really cost, so the worst case is a real worst case (CS-1);
- an added person's questions join the department's pot only once their place is paid for (CS-2);
- billing follows the business's Whop billing period, with a fallback that works on Whop today (CS-6 to CS-8);
- downloads have a monthly allowance (CS-10).

Every margin below is recomputed on these rules. Design only: nothing in the preview, the real app or the CRM has
been changed.

## The short answer

**Recommended: the Department seat.**

- **US$25 a month for each department.** That covers the department's first person, 250 Smart assistant questions a
  month and 5 GB of storage (room for about 2,000 phone photos), all shared by the department.
- **US$10 a month for each extra person in that department.** Each extra person adds 80 questions and 1 GB (about 400
  photos) to what the department shares.
- **Questions are counted by what they cost.** Most questions use 1 of the department's questions. A long one (several
  look-ups in the records) can use 2 or 3, and reading a photo uses 2 to 4. This keeps every question the department
  was promised usable, and keeps the margin, whatever people ask.
- Everyone signs in as themselves, with their own password, two-step sign-in and their own line in the security log.
  Only the department's questions and storage are shared.
- A department of 5 pays US$25 + 4 × US$10 = **US$65 a month (US$13 a person)** instead of US$125.
- The example business in this paper (4 departments, 14 people) pays **US$200 a month instead of US$350**. In the worst
  case (every question used, US-only processing on, Whop's worst-case fee, a share of hosting counted) the owner keeps
  **36.8%**, or 34.8% if Whop has to bill each place as its own charge.
- **One US$25 seat shared by a whole department would lose money, so each extra person is US$10.** With 3 people
  sharing one US$25 seat the margin falls to 19.4%, below the 32% floor, and from 6 people it loses money.
- **Margins.** On plan v2's method (usage, storage and Whop's fee) every price is 38% to 57%. With a share of hosting
  counted, every price clears 32% from about 85 paying people (about 97 if Whop bills each extra place as its own
  charge); before that, hosting is a start-up cost.
- New people can start the day they are added. Their questions and storage join the department's pot once their place
  is paid: straight away if the owner pays that day, or with the next bill.
- Need more questions before the next bill: **200 more for US$16**, bought by the owner or someone the owner lets pay
  bills.
- Billed monthly, in US dollars, through Whop only. No yearly price for now (section 3, question 3).

Two other workable structures are set out below (a Shared seat that people take turns on, and Full plus Helper seats),
with prices, rules, margins and the same example bill, so the owner can compare.

---

## 1. What other CRMs and business apps charge (read 22 December 2026)

How this was read: by web search on 22 December 2026. This session could not open hubspot.com or
community.hubspot.com directly (the network refused them), so figures come from the search extracts of the vendors' own
pages and help articles where possible, and from third-party guides where marked. Sources disagree on some numbers;
the most consistent figure is given, with the conflict noted. Check a vendor's live page before quoting it to a
customer. Prices are US$ per person per month unless stated; "annual" means the monthly price when paid yearly.

| App | Seat types and price | What the cheaper seat cannot do | Source (read 22 Dec 2026) |
|---|---|---|---|
| **HubSpot** | Core seat US$20 (Starter), US$50 (Professional), US$75 (Enterprise). Sales or Service seat US$100 (Professional), US$150 (Enterprise). View-only seats at no additional cost on paid plans. A June 2026 community thread reports Starter is now capped at 5 Core seats; people added without a paid seat become View-only. A newer "flexible seats and credits" pilot (Nordics, in euros) has Core seats at €20 / €60 / €90 and "Front Office" seats replacing Sales and Service seats. | View-only: can look at records and dashboards, cannot edit anything. Core: edits records but has no Sales or Service hub tools (sequences, forecasting, help desk tools). | Official catalogue: https://legal.hubspot.com/hubspot-product-and-services-catalog/products ; seats FAQ: https://legal.hubspot.com/seats-migration-faq ; pilot: https://www.hubspot.com/flexible-seats-and-credits-pricing-supplement ; Starter cap (user reports): https://community.hubspot.com/t/starter-plan-now-limited-to-5-core-seats/150600 |
| **Salesforce Starter** | Starter Suite US$25 per user, monthly or annual, no user maximum. Pro Suite US$100. Some regional pages show Enterprise US$175 and Unlimited US$350. Platform Starter US$25 is a custom-app licence, not a sales seat. A no-charge Suite exists for up to 2 users (third-party report). | There is no cheaper "light" sales seat. Each licence is for one named person and may not be shared; it can be moved to a new person who replaces someone (Salesforce watches sign-in addresses to enforce this, per ITAM Review). | https://www.salesforce.com/sales/pricing/ ; https://www.salesforce.com/editions-pricing/platform ; sharing rule: https://marketplace.itassetmanagement.net/?p=8634 ; https://tech.co/crm-software/salesforce-crm-review |
| **Zoho CRM** | No charge for up to 3 users; Standard US$14 annual / US$20 monthly; Professional US$23 / US$35; Enterprise US$40 / US$50; Ultimate US$52 / US$65. **Zoho One** (Zoho's whole suite) has two ways to pay: "All Employee" about US$37 annual / US$45 monthly per employee, but every employee on the payroll must be licensed; or "Flexible User" about US$90 / US$105 per user, buy only what you need. | No light CRM seat. Zoho's lever is a lower price per head when the whole company is covered (All Employee is about 2.4 times cheaper per person). | https://www.zoho.com/en-us/crm/zohocrm-pricing.html ; https://www.zoho.com/one/pricing/faq.html ; third-party figures: https://www.cloudwards.net/zoho-one-pricing/ |
| **Pipedrive** | Per seat: Lite US$14 annual / US$24 monthly; Growth US$39 / US$49; Premium US$59 / US$79; Ultimate US$79 / US$99 (prices differ by country). You pay for every seat in the account, filled or empty. | No light seat. Email sync and automations start on Growth. | https://www.pipedrive.com/en/pricing ; seats vs users: https://support.pipedrive.com/en/article/what-is-the-difference-between-a-user-and-a-seat ; third-party: https://www.larksuite.com/en_us/blog/pipedrive-pricing |
| **Freshsales** | Growth US$9 annual / US$11 monthly; Pro US$39 / US$47; Enterprise US$59 / US$71. A no-charge plan for 3 users is reported removed in July 2026 (sources conflict). | No light seat; cheaper plans have fewer features for everyone. | https://www.freshworks.com/crm/pricing/ ; https://markaicode.com/pricing/freshsales-pricing/ |
| **monday CRM** | Minimum 3 seats, then seats come in buckets (3, 5, 10, 15 and so on), so a 6-person team pays for 10. Basic US$12 a seat annual; Standard and Pro reported at US$17 and US$28 annual (third-party, conflicting). Since 6 May 2026 new customers also buy a monthly bucket of Smart credits with their seats. | Viewers take no seat but cannot edit, create or even like updates. Guests: up to 3 on Standard at no extra charge; after that every 4 guests count as 1 paid seat. | https://monday.com/crm/pricing ; https://support.monday.com/hc/en-us/articles/4405633151634 ; https://support.monday.com/hc/en-us/articles/25760992782226-Available-plan-types-on-monday-CRM ; https://monday.com/blog/product/how-much-does-monday.com-cost/ |
| **Odoo** | One app with unlimited users at no charge; Standard (all apps) US$31.10 annual / US$38.90 monthly per user; Custom US$46.70 / US$58.40 (some pages show US$61). Customers, suppliers and an outside accountant using the portal do not pay. **Odoo 20 "Light User": about US$8.90 a month in the US.** | Light users can do their own time off, expenses, attendance, barcode scanning, point of sale as an employee and read the knowledge base. They cannot work in Sales, Purchase, Projects or Accounting, and cannot create a quotation. | https://www.odoo.com/pricing ; light user: https://trobz.com/insights/odoo-20-light-user/ and https://www.theerpbot.com/blog/article-1/odoo-20-light-user-pricing-68 |
| **Bitrix24** | **Priced per company, not per person.** Basic US$49 annual / US$69 monthly for up to 5 users; Standard US$99 / US$144 for up to 50 users (one page says 100); Professional US$199–240 annual / US$289–399 monthly for 100 users (sources differ). The price does not change as people are added up to the cap. | Every user inside the cap has the plan's features; the cliff is the user cap (the 6th person on Basic means moving to Standard). | https://www.bitrix24.com/prices/ ; https://saascrmreview.com/bitrix24-pricing/ ; https://capterra.com/p/113540/Bitrix24/pricing/ |
| **Microsoft Dynamics 365 Team Members** | About US$8 per user a month (annual). Sales Professional about US$65 (third-party). | Mostly read access plus light tasks (approvals, timesheets, their own activities); no full sales app; limited to a small number of tables when customised. Sources differ on exact rights. | https://www.microsoft.com/licensing/guidance/Dynamics-365 ; https://secureframe.com/marketplace/microsoft/dynamics-365-team-members-commercial ; https://www.licensingschool.co.uk/wp-content/uploads/2026/12/Dynamics-365-Licensing-Deck-December-2026.pdf |
| **Zendesk light agents** | Full agents: Suite Team US$55 annual / US$69 monthly; Suite Professional US$115 / US$149. Light agents are included up to 50 (Growth), 100 (Professional), 1,000 (Enterprise), 5,000 (Enterprise Plus); a paid add-on on Suite Team. | Light agents can read tickets and add private notes. They cannot reply to customers or be assigned tickets. | https://support.zendesk.com/hc/en-us/articles/4408846501402 ; prices (third-party): https://www.eesel.ai/blog/zendesk-suite-pricing |
| **Freshdesk occasional agents (day passes)** | A day pass is US$2 (Growth), US$7 (Pro), US$12 (Enterprise); Omni plans US$5 / US$10 / US$15. Every plan includes 3 day passes. | An occasional agent has no seat. A pass is used only on a day they sign in to the help desk; replying by email does not use one. | https://support.freshdesk.com/en/support/solutions/articles/37602 |
| **Concurrent (shared) licences** | Infor CRM sells a pool of concurrent licences: the number of people signed in at once may not exceed the licences bought, counted from sign-in to sign-out. Creatio and Access Charity CRM also offer concurrent licences beside named ones. Modern cloud CRMs (Salesforce, HubSpot, Pipedrive, Zoho) sell named people only. | When the pool is full, the next person cannot sign in until someone signs out. | https://docs.infor.com/pub/2026.x/en-us/useradminlib_cloud/admin_cl/vde1466063402178.html ; https://community.creatio.com/node/10044 ; https://help-accesscharitycrm.theaccessgroup.com/en/articles/15340767-user-licences |
| **Microsoft 365 frontline (F1 / F3)** | US$3 and US$10 a user from 1 July 2026 (were US$2.25 and US$8). | Cut-down licences for shop-floor and field staff (smaller mailboxes, web and phone apps only). | https://www.microsoft.com/licensing/news/2026-M365-Packaging-Pricing-Updates ; https://www.redresscompliance.com/microsoft-365-f1-vs-f3-frontline-guide.html |
| **Slack "fair billing"** | Pays only for active members; someone who has not used Slack for 28 days stops being billed, with a credit for the unused time. | Not a cheaper seat; a promise not to charge for idle people. | https://slack.com/help/articles/218915077 |

### What this tells us

1. **Nearly every modern CRM sells a seat to one named person and forbids sharing a login.** That matches the owner's
   security rule (each person signs in as themselves).
2. **They make extra people cheap in three ways:** a cheaper seat with fewer rights (HubSpot View-only, Zendesk light
   agents, Odoo Light User about US$8.90, Dynamics Team Members about US$8, Microsoft F1 US$3); a price for the group
   rather than the person (Bitrix24 per company, Zoho One "All Employee" at about US$37 against US$90); or paying only
   when someone is active (Slack, Freshdesk day passes).
3. **Truly shared, take-turns seats survive mainly in older CRMs** (Infor, Creatio, Access). They suit shift work but
   lock people out when two need the system at the same moment.
4. **Price points:** an entry CRM seat costs US$9–25 (Freshsales US$9–11, Zoho US$14–20, Pipedrive US$14–24, HubSpot
   Starter US$20, Salesforce US$25). Light seats cost US$0–9. **US$10 for an extra person with every feature** sits at
   the bottom of the full-seat range and near the top of the light-seat range, which makes it easy to defend.

---

## 2. What one CRM person costs Meet Conroy (worst case, every allowance used)

From `apps/conroy-crm/docs/AI-ASSISTANT.md`, `OWNER-DECISIONS.md` (D3, D5, D6, D8), `ARCHITECTURE.md` §15.3 and plan v2
sections 5 and 6, plus the 22 December searches. **E** marks an estimate. Revised for CS-1 (questions counted by
cost), CS-10 (download allowance) and CS-17 (a source and a date for every price).

| Cost line | Unit cost used | Where it comes from |
|---|---|---|
| Smart assistant question unit | **One unit = US$0.04 of measured vendor cost at list token prices, rounded up.** Worst case per unit **US$0.044** (US-only processing adds 10%). A question uses 1 to 3 units, a photo 2 to 4 (section 3, Structure 3). | Token prices: AI-ASSISTANT.md §3, confirmed on Anthropic's pricing page on 12 Dec 2026; the cost function is §9.4 `costMicroUsd`. **Why units:** a question may take up to 5 tool rounds and 4,096 output tokens (AI-ASSISTANT.md §4, `AI_MAX_TOOL_ROUNDS`, `AI_CHAT_MAX_TOKENS`) and today counts once whatever its rounds (§9.3). On §9.4's own token assumptions a 5-round question costs about US$0.08, and a photo read twice about US$0.16. Counted once at US$0.04, a fully used pot would leave an extra person at 7.9% and a department at 2.6% (with hosting). Counted by cost, a unit can never cost more than US$0.04, or US$0.044 with US-only processing (`AI_INFERENCE_GEO=us`, off by default in CRM D6). The 10% is counted here anyway. |
| Storage | US$0.0213 a GB-month: **US$0.11** for 5 GB, **US$0.02** for 1 GB | Supabase Pro: 100 GB of file storage included, then US$0.0213 a GB (supabase.com/pricing, via search, read 22 Dec 2026). |
| Downloads | US$0.09 a GB, with a **download allowance of twice the storage** each period: **US$0.90** for a department (10 GB), **US$0.18** for an extra person (2 GB) | Supabase Pro: 250 GB of downloads included, then US$0.09 a GB (read 22 Dec 2026). The allowance (section 3, Structure 3) is what turns this into a real worst case (CS-10). |
| Database space | **US$0.01** a person (**E**) | Supabase: 8 GB of database disk included, then US$0.125 a GB; about 50 MB of CRM records a person is assumed. |
| Email reminders and alerts | US$0.0018 an email × 40 a month = **US$0.07** (**E** for the count) | Postmark Basic US$15 for 10,000 emails, then US$1.80 per 1,000 (postmarkapp.com/pricing, via search, read 22 Dec 2026). 40 = one daily reminder plus sign-in codes and alerts. |
| Hosting share | **US$2.10** a person (**E**) | ARCHITECTURE.md §15.3: about US$175–210 a month. Read on 22 Dec 2026 (by search): Supabase Pro US$25, Render Standard US$25 and Render Starter US$7. **Not read, so E:** point-in-time recovery (about US$100), the Render staging service, mail above its base plan and the file buckets; §15.3 itself asks for these to be checked before launch. US$210 ÷ 100 paying people = US$2.10; it falls to US$0.42 at 500. Also inside this line: a keep-warm request for the assistant's shared cache every 55 minutes (a cache read of about US$0.005, so about US$4 a month for the whole platform, **E**), so no person's question pays a cold cache write. |
| Whop fee | **5.2% + US$0.30** a charge (worst case) | Per plan v2 section 6.2 and item 81 (plan file updated 25 to 28 Nov 2026), which quotes docs.whop.com/fees: 2.7% + US$0.30, plus 1.5% for an international card and 1% for currency conversion. Not re-read on 22 Dec 2026. On one bill per business the US$0.30 is paid once a period; under the fallback billing in section 3 it is paid on every department and every extra place. |

**One full person (a department's first: 250 units, 5 GB):** US$11.00 + 0.11 + 0.90 + 0.01 + 0.07 + 2.10 =
**US$14.19 a month**.
**One extra person (80 units, 1 GB):** US$3.52 + 0.02 + 0.18 + 0.01 + 0.07 + 2.10 = **US$5.90 a month**.

Margins below are shown two ways: **with** the hosting share (the stricter view the task asked for) and **without** it
(the plan v2 §6.2 method, which counts usage, storage and the processor fee only). The 32% floor must hold on the
stricter view once the business has enough paying people to share hosting (section 3, Structure 3, "Worst-case
margin").

### A problem with today's flat US$25 that any new structure must fix

Today each person has a daily limit of 15 questions and 5 photos (CRM D6). Used every day at the top unit costs, that
is 25 question-units × US$0.04 × 30.4 days = **US$30.40 a month for one US$25 seat**, a loss of US$7.64 to US$9.74 a
month (minus 31% to minus 39%, without and with hosting). It is worse than that: today a question counts once whatever
its tool rounds, so a long question can cost twice the US$0.04 assumed. What stops the loss today is the platform's
US$6-a-seat monthly money cap, which switches the assistant off before the daily limits are used up. So the limits
shown to people cannot always be reached. Plan v2 §6.2 says an advertised allowance must stay reachable. **Every
structure below therefore gives the assistant a monthly number of questions that the price can carry, counted by
cost.** The daily limit stays only as a pace limit, to stop one person using the month in a day.

---

## 3. Three structures that work

All three keep these rules:

- each person has their own account, password, two-step sign-in and security log;
- the server works out the bill and enforces every limit (the screen only shows them);
- paused, deactivated and sample people are not billed (CRM D8), and an open place (a number typed in set-up with no
  person yet) is not billed until a person is invited and signs in (CS-15);
- the billing period is the business's Whop billing period (CS-8); billing is monthly, in US dollars, through Whop only;
- questions are counted by cost (section 2);
- the owner counts as a person.

All margins below use the costs in section 2: US$0.044 a unit and downloads at twice the storage.

The example business used for every bill: **14 people in 4 departments**. Sales 5 (a manager and 4 reps),
Customer service 4, Accounts 2, Operations 3 (including the owner). Today it pays 14 × US$25 = **US$350 a month**.

### Structure 1: the Shared seat (people take turns, one signed in at a time)

**Prices**
- **Full seat: US$25 a month**, one named person, 250 questions, 5 GB.
- **Shared seat: US$30 a month**, up to **3 named people from the same department**, only **one signed in at a time**
  (US$10 a person when full). 250 questions and 5 GB shared by the seat's people.

**What each can do:** everything their access level allows (the same CRM). The only difference is that people on a
Shared seat take turns.

**How the allowance is split and shown:** the seat has one pot. Each person sees "This seat: 170 of 250 questions left
until 14 January. You have used 42." The manager sees use per person.

**How the server enforces it**
- A seat-lease row per Shared seat (`seat_id`, `user_id`, `session_id`, `last_active_at`). Signing in takes the lease
  in one database statement that only succeeds if no one holds the seat, or the last holder has been inactive for 10
  minutes.
- Every request checks that its session still holds the lease, so a second phone cannot carry on in the background.
- If the seat is busy: "Alicia is using this seat now. It opens up 10 minutes after she stops, or you can ask her to
  hand it over." A hand-over request gives the holder 60 seconds to answer; their unsaved work is kept as a draft.
  A manager can always release the seat.
- At most 3 people on a seat, all in the same department; names on a seat can change at most once a period per place.

**Abuse risks and how they are stopped**
- Passing one login around: own sign-in plus two-step code on each person; the security log shows who held the seat.
- Keeping a seat "alive" with a script so no one else can use it: the lease is renewed only by real use, not by the
  page being open.
- Putting a whole department on one seat by swapping names daily: 3 people a seat and one name change a period a place.

**Worst-case margin** (every question used, Whop's worst fee)
- Full seat alone: **36.9%** with hosting (45.3% without).
- Shared seat with 3 people, alone on a bill: **32.0%** with hosting (53.0% without), right on the floor. At US$25
  instead of US$30 it would fall to 19.4%; that is why the Shared seat is US$30.

**Example bill (14 people, 4 departments)**

| Department | Seats | Monthly |
|---|---|---|
| Sales (5) | 2 Full (manager, top rep) + 1 Shared (3 reps) | US$80 |
| Customer service (4) | 2 Shared (2 people each, day and evening) | US$60 |
| Accounts (2) | 1 Shared | US$30 |
| Operations (3) | 1 Full (owner) + 1 Shared (2 people) | US$55 |
| **Total** | **3 Full + 5 Shared** | **US$225** (US$16.07 a person) |

Worst case: revenue US$225, Whop fee US$12.00, cost US$126.57 → profit US$86.43, **38.4%** (51.5% without hosting).

**Weak points:** two people on the same seat who need the CRM at the same moment (very common for sales reps on
phones) get locked out. It needs idle timers, hand-overs and a "seat busy" screen, which is hard to explain to people who
are not comfortable with computers. The bill depends on guessing who will clash.

### Structure 2: Full seats and Helper seats

**Prices**
- **Full seat: US$25 a month**: everything their access level allows, 250 questions, 5 GB.
- **Helper seat: US$9 a month**: for people who mostly log calls, visits and WhatsApp messages and do follow-ups.
  50 questions, 1 GB. Each department needs at least one Full seat (its manager).

**What a Helper can do:** see the customers they are given; log calls, WhatsApp messages, visits and notes; add,
do and move their own follow-up tasks; add a lead; take a photo of paperwork (within their 50 questions); see their own
dashboard.
**What a Helper cannot do:** create or move deals, mark them won or lost, see reports or other people's numbers, see
the team page, download or export, remove records, change settings, use the QuickBooks connection.

**How the allowance is split and shown:** each person has their own: "You have 38 of 50 questions left until 14
January."

**How the server enforces it**
- Seat type is a column on the person's membership. The permission module checks "seat type AND access level" on every
  request, and the database row rules repeat it (a Helper's session cannot select from the report views or update a
  deal's stage, even by calling the server directly).
- Changing a Helper to Full takes effect once the difference is paid. Changing Full back to Helper takes effect at the
  next bill, so no one is made Full for the month-end and then dropped the next day.

**Abuse risks and how they are stopped**
- A Helper using a Full colleague's login to get round the limits: own sign-in, two-step code, at most 2 signed-in
  devices per person, and an alert to the owner when one account is used from two far-apart places within an hour.
- Flipping seat types back and forth: downgrades only at the next bill.

**Worst-case margin**
- Full seat alone: **36.9%** with hosting (45.3% without).
- One Helper on top of a bill: **43.9%** with hosting (67.2% without).

**Example bill (14 people, 4 departments)**

| Department | Seats | Monthly |
|---|---|---|
| Sales (5) | 3 Full (manager + 2 reps who close deals) + 2 Helpers | US$93 |
| Customer service (4) | 1 Full (lead) + 3 Helpers | US$52 |
| Accounts (2) | 2 Full (they need reports and QuickBooks) | US$50 |
| Operations (3) | 1 Full (owner) + 2 Helpers | US$43 |
| **Total** | **7 Full + 7 Helpers** | **US$238** (US$17.00 a person) |

Worst case: revenue US$238, Whop fee US$12.68, cost US$131.37 → profit US$93.95, **39.5%** (51.8% without hosting).

**Weak points:** the owner has to decide who is "light", and Helpers hit walls ("I can't move this deal"), which
leads to support questions and upgrades that feel like a penalty. It also does not match the owner's words: it is a
cheaper seat, not people sharing a seat in a department. The screen needs a table of what Helpers cannot do.

### Structure 3: the Department seat (recommended)

**Prices**
- **US$25 a month for each department** that has at least one active person. It covers the department's **first
  person**, **250 questions a month** and **5 GB** (room for about 2,000 phone photos), shared by the whole department.
- **US$10 a month for each extra person** in that department. Each extra person adds **80 questions** and **1 GB**
  (about 400 photos) to what the department shares.
- **200 more questions for US$16**, until the next bill, if a department runs out (about double the worst-case cost,
  as plan v2 §6.4 sets for Enterprise usage).
- An empty department, or one where everyone is paused, costs nothing that period.
- The owner counts as a person and sits in the department they choose. In set-up the owner picks it; it starts on the
  first department (CS-15). A business that is just the owner pays US$25, the same as today.
- Monthly billing only, for now (CS-4; question 3).

What one person pays as a department grows: 1 person US$25; 2 people US$17.50 each; 3 people US$15; 5 people US$13;
10 people US$11.50.

**What each person can do:** everything their access level allows. There are no cut-down seats: the first person and
the extras have the same CRM. Access levels (Full access, Operations, Sales manager, Sales rep) still decide what each
person sees, exactly as in the spec.

**How questions are counted (CS-1: by cost)**

Of the two ways the review offered, this design counts by measured cost (option a). The other way (b) caps the
assistant at 2 tool rounds and about 1,000 output tokens; it is set aside because AI-ASSISTANT.md §9.4's own figures
put a 2-round data question at about US$0.04 before a long answer, so even (b) would not make US$0.04 a true ceiling,
and it would make data answers worse.

- **One question unit is US$0.04 of real vendor cost at list token prices, rounded up.** Most questions use 1. A long
  question (several look-ups in the records) uses 2 or 3. Reading a photo uses 2, or up to 4 if it has to be read twice.
- **Ceilings.** A question uses at most 3 units and a photo at most 4 (at most one second read). Before each further
  tool round, the server works out what is left of the question's ceiling and lowers `max_tokens`, or stops the tool
  rounds and answers with what it has, so the question cannot pass its ceiling. With fewer units left in the pot than
  the ceiling, the ceiling is what is left.
- **Reserve, then settle.** Before the call the server reserves the ceiling in one atomic statement that only succeeds
  while `units_used + ceiling <= units_total` (the same pattern as AI-ASSISTANT.md §9.3). After the answer it settles to
  the measured units and hands back the rest. If the call fails before any answer, it hands back everything.
- **The money cap stays as the backstop.** Per business per period: paid units × US$0.04, × 1.1 when US-only processing
  is on. Because units are rounded up from real cost, the pot always runs out before the money cap is reached: the
  questions promised stay reachable and the margin holds. The cap counts **paid units only** (CS-2).
- **Cold cache.** The keep-warm request every 55 minutes (section 2) means a person's question does not pay a cold write
  of the shared prefix. If one still happens (just after a deploy), the part above the question's ceiling is logged as
  a platform cost, never taken from the pot.
- **Which model (CS-18).** The pot is priced for Claude Opus 5.5, the more costly model. If CONFLICTS K-16 moves
  Meet Conroy's in-app CRM questions to Grok, the same unit rule applies at Grok's token prices and the pot still holds.

**How the shared allowance is split and shown**
- One pot per department per billing period, keyed by the period's start date (CS-8): 250 + 80 for each paid extra
  place, plus any top-up. Example: Sales with 5 people has 250 + 4 × 80 = **570 questions** and 5 + 4 = **9 GB**.
- Each person sees one line on the assistant page: "Sales: 412 of 570 questions left until 14 January. You have used
  38." The manager and the owner see the use per person.
- Alerts at 75%, 90%, 95% and 100% of the pot (the same thresholds as plan v2). At 100% (CS-8, CS-9):
  - for the owner, or a Full-access person allowed to pay bills: "Sales has used its questions for now. They start
    again on {renewal date}. The written guide still works." [Add 200 more for US$16]
  - for everyone else: "Sales has used its questions for now. They start again on {renewal date}. The written guide
    still works." [Ask {owner} to add 200 more]
- **Fair sharing (CS-3).** The daily pace limit stays per person (default 15 questions and 5 photos a day; the owner can
  change it, up to 100). In a department with **2 or more active people**, one person can use at most half of the
  department's questions in a period, unless the owner changes it. A department of one, such as an owner on their own,
  has no such cap and can use all 250.
- **Downloads (CS-10).** Each department has a download allowance each period of twice its storage (10 GB for a 5 GB
  pot, plus 2 GB for each extra person), counted on the CRM's own file routes (files are always served through them,
  ARCHITECTURE.md). Past it, full-size files and exports wait until the next period, and small previews (about 50 KB
  each) still show, up to a further 10% of the allowance. The message: "Sales has used its downloads for now.
  Full-size files and downloads start again on {renewal date}. Small previews still show."

**How the bill is worked out (CS-6, CS-7, CS-8)**
- **The period** is the business's Whop billing period. It starts on the day of the first payment and renews monthly on
  that date. The pot for a period resets only when Whop confirms the renewal payment (the payment webhook), never by
  the calendar.
- **What a period costs**, worked out only on the server:
  - US$25 for each department that had an active person at any time in the period;
  - US$10 for each extra person: the highest number of people active at the same time in the period, counting each
    person once wherever they sat, minus one for each department billed (never below zero);
  - one more extra person for each further change to a place (see "Replacing someone").
  Each person appears once on the bill, under the department they were in at the end of the period. Moving someone
  from Sales to Accounts never bills them twice.
- **When it is paid.** At each renewal, Whop charges the new period in advance for the people and departments active
  that day. Anyone who was active in the period just ended but not yet paid for is added to that renewal as a catch-up.
  No part-month amounts and no proration.
- **Adding a person or a department during a period (CS-2; every business, not only new ones).**
  - The person can sign in and use the CRM at once. Until their place is paid, they share what the department already
    has.
  - Their 80 questions and 1 GB (or a new department's 250 questions and 5 GB) join the pot only when Whop confirms
    the payment (the payment webhook), never when a button is pressed.
  - On the confirm screen the person adding chooses **Pay US$10 today and add their questions now** (a one-time Whop
    charge for this period, the full US$10, or US$25 for a new department) or **Add it to my next bill** (CRM access now;
    their questions start with the next period). Default: today for a new department, which has nothing to share yet;
    the next bill for an extra person.
  - This replaces the first draft's "more than 5 extras before the first two bills" rule, which is dropped.
- **Whop mechanics.**
  - Main plan: one Whop membership per business at the exact total for the period, changed at each renewal, with a
    catch-up line. `[Confirm with Whop: changing a membership's price at renewal, and invoice lines for a catch-up]`
  - **Fallback that works on Whop today (CS-6):** two recurring Whop plans, **Department** (US$25) and **Extra person**
    (US$10). At each renewal the server makes the number of active memberships equal the department and extra-person
    counts (new memberships start on the renewal date so the dates line up; ones no longer needed end at the period's
    end). Mid-period additions and catch-ups are one-time Whop charges. With US$0.30 on every charge the extra person
    is **32.8%** with hosting (53.8% without) and the department **36.9%** (45.3%); the example business is 34.8%. The
    floor holds either way.
  - `[Confirm with Whop: whether the server can charge a saved card for a one-time charge or a new membership]`. If it
    cannot, the person adding gets a Whop checkout link, and the questions join the pot when that payment succeeds.
- **Failed or disputed payment:** the assistant and exports pause at once (plan v2 §5.3 item 6); people can still see
  their records.

**People and security**
- Each person signs in as themselves with their own password. **Two-step sign-in is required for everyone in a
  department once it has 2 or more people** (the shared pot makes a stolen password everyone's problem). A business
  that is only its owner follows CONFLICTS K-11 (asked, not forced). This is a proposal to add to K-11 (CS-13).
- At most 2 devices signed in per person at a time (for example a phone and a computer); a third sign-in signs the
  oldest out and tells the person. An account used from two far-apart places within an hour alerts the owner, with the
  existing option to pause it.
- **Adding a person or changing someone's access** needs the owner's or a Full-access person's fresh two-step code and a
  Confirm screen that shows the new monthly total.
- **Moving people or merging departments (CS-14).** When a move or a merge would let anyone see more records (a Sales
  manager sees the records of any department they manage, PERMISSIONS.md §3 and §7), the Confirm screen lists who will
  see more and what, and needs a fresh two-step code.
- **Top-ups (CS-9).** Only the owner, or a Full-access person the owner allowed to pay bills (a setting on that person),
  can buy 200 more questions, after a fresh two-step code. Everyone else sees [Ask {owner} to add 200 more], which
  sends the owner a request in the app. The 200 questions are added on Whop's payment webhook, never on the button
  press.
- **Replacing someone:** when a person leaves, their place can go to a new person at no extra charge **once a period
  per place**. A second change to the same place in a period, or bringing back someone removed earlier that period,
  counts as one more person for that period.
- **Open places (CS-15):** a number of people typed in set-up makes open places, shown as "waiting for a name". They
  are not billed and add no questions until a person is invited and signs in.

**Abuse risks and how they are stopped**
- Sharing one login to avoid US$10: own sign-in, required two-step code once a department has 2 or more people, the
  2-device limit, the far-apart-places alert, the security log.
- Swapping names every day to cover more staff with fewer places: one replacement per place per period at no extra
  charge, and billing on the period's highest count.
- Adding people for a few days and removing them before the bill: they count in that period's highest number, so they
  are billed as a catch-up; their questions never joined the pot unless paid.
- One person emptying the pot: the daily pace limit and, in a team, the half-the-pot cap.
- Putting everyone in one department to pay only one US$25: allowed, and it still clears the floor (36.0% with hosting
  for the example business, US$155 instead of US$200). But it widens what managers can see, so the move needs the
  Confirm and fresh code above, and the owner is asked about it (question 6).

**Worst-case margin** (every question used at US$0.044, downloads at twice the storage, Whop's worst fee)

| Price | With hosting | Without hosting (plan v2 method) |
|---|---|---|
| A department on its own (an owner alone): revenue US$25, fee US$1.60, cost US$14.19 | **36.9%** | 45.3% |
| Each extra person on the business's bill: revenue US$10, fee US$0.52, cost US$5.90 | **35.8%** | 56.8% |
| An extra person as its own Whop charge (paid today, or the fallback billing): fee US$0.82 | **32.8%** (the lowest) | 53.8% |
| A department of 5 on its own: revenue US$65 | 36.2% (34.4% under the fallback) | 52.4% |
| One department of 50 people: revenue US$515 | 35.8% (33.0% under the fallback) | 56.2% |
| Top-up, 200 questions for US$16 (no hosting either way) | 39.8% on the bill, 37.9% as its own charge | the same |

- **Hosting sensitivity (CS-12).** The extra person stays at or above 32% while hosting is at most US$2.48 a person
  (US$2.18 when billed as its own charge). At US$210 a month of hosting that is true from about **85 paying people**
  (about **97** under the fallback billing). A department alone needs about 64. Before that, hosting is a start-up cost
  the business carries whatever the price. On the plan v2 method every price is **38% to 57%**.
- **Why US$10 and 80 questions:** at US$9 the extra person would be 29.2% (below the floor); at US$10 with 100
  questions, 27.0% (below). At US$12 it would be 45.6% on the bill and 43.1% as its own charge (question 1).

**Example bill (14 people, 4 departments)**

| Department | People | Monthly | Shared pot |
|---|---|---|---|
| Sales | 5 | US$25 + 4 × US$10 = US$65 | 570 questions, 9 GB |
| Customer service | 4 | US$25 + 3 × US$10 = US$55 | 490 questions, 8 GB |
| Accounts | 2 | US$25 + 1 × US$10 = US$35 | 330 questions, 6 GB |
| Operations (with the owner) | 3 | US$25 + 2 × US$10 = US$45 | 410 questions, 7 GB |
| **Total** | **14** | **US$200** (US$14.29 a person, down from US$25) | **1,800 questions, 30 GB** |

Worst case: revenue US$200, Whop fee US$10.70 (5.2% + US$0.30), cost US$115.76 (questions US$79.20, storage US$0.64,
downloads US$5.40, email US$0.98, database US$0.14, hosting US$29.40) → profit **US$73.54, 36.8%** (51.5% without
hosting). Under the fallback billing (14 charges): fee US$14.60 → profit US$69.64, **34.8%**.

### Side by side

| | Today (flat) | 1. Shared seat | 2. Full + Helper | 3. Department seat |
|---|---|---|---|---|
| Example bill (14 people) | US$350 | US$225 | US$238 | **US$200** |
| Cost a person in the example | US$25 | US$16.07 | US$17.00 | **US$14.29** |
| Adding one more person | US$25 | US$0 until a seat is full, then US$30 | US$9 (Helper) or US$25 | **US$10** |
| Everyone has the full CRM | Yes | Yes, but takes turns | No | **Yes** |
| Lowest worst-case margin (with hosting) | Loses money if daily limits are used in full (section 2) | 32.0% | 36.9% | **32.8%** (35.8% on one bill) |
| Example margin (with hosting) | n/a | 38.4% | 39.5% | **36.8%** |
| Server rules needed | Seat count | Seat leases, idle timers, hand-overs | Second permission layer | **Department pot counted by cost, highest-count billing, replacement limit** |
| Fits the owner's words | No | Yes | Partly | **Yes** |
| Fits on one screen | Yes | Hard | Needs a table | **Yes, two prices** |

The Department seat's example margin is the lowest of the three because it gives the most questions for the money
(1,800 in the example against 2,000 and 2,100 for more dollars). It still clears the floor everywhere.

Two other ideas were weighed and folded in:
- **A fixed department bundle** (for example US$60 for up to 5 people) creates a cliff at the 6th person, as
  Bitrix24's user caps do. Its margin, shown in full (CS-16): with the full 570-question pot, on the first draft's costs
  (US$0.04 a question, downloads once) the cost was US$34.70 (questions US$22.80, storage US$0.19, downloads US$0.81,
  email US$0.35, database US$0.05, hosting US$10.50), so **36.5%**, not the 34.3% the first draft said. On this
  revision's costs it is US$37.79, so **31.3%, below the floor**: one more reason to set it aside.
- **Paying only for active people** (Slack's rule) is already part of all three through CRM D8.

---

## 4. Recommendation: the Department seat

**Why it fits the owner's goals**

1. **It is what the owner asked for.** A department has one seat; more people join that department's seat and pay
   much less than US$25, because the department's work and allowance are shared between them.
2. **People can grow without big costs.** The next person always costs US$10, never another US$25, and they get the
   full CRM. A growing sales team of 10 pays US$115 instead of US$250. Against the market, US$10 for a full-featured
   person is below Zoho (US$14–20), Pipedrive (US$14–24), HubSpot Starter (US$20) and Salesforce Starter (US$25).
3. **The owner keeps a healthy margin.** On plan v2's method every price is 38% to 57%. With a share of hosting
   counted, every price clears 32% from about 85 paying people (about 97 under the fallback billing); before that,
   hosting is a start-up cost. Counting questions by cost means this holds however long people's questions are.
4. **Simple to explain on one screen.** Two prices, one rule ("the department shares its questions and storage"), and
   no cut-down seats or take-turns rules.
5. **Simple and safe to build.** It reuses the CRM's departments (spec part B: a department is a team with a manager),
   the atomic counter already designed in AI-ASSISTANT.md §9.3, its own cost function (§9.4) and the "only active
   people count" rule in D8. Every rule is on the server; each person still signs in as themselves.

### Draft text for the one pricing screen (customer-facing)

Follows the wording rules: no "free" or "no cost", no emoji, "Smart" not "AI", plain words.

> **Conroy CRM: priced by department**
>
> **US$25 a month for each department.** This covers the first person in the department, 250 Smart assistant
> questions a month and 5 GB of storage (room for about 2,000 phone photos).
>
> **US$10 a month for each extra person in a department.** Each extra person adds 80 questions and 1 GB (about 400
> photos) to what the department shares.
>
> Most questions use 1. A long question can use 2 or 3 of your questions, and reading a photo uses 2 to 4. You can
> always see what is left.
>
> Each person can ask up to 15 questions and read 5 photos a day. You can change this.
>
> In a team, one person can use up to half of the department's questions unless you change it.
>
> Each department can download up to twice its storage before your next bill.
>
> Everyone signs in as themselves, with their own password and two-step sign-in. Your department shares its questions
> and storage. You can see what is left and who used what.
>
> Example: a sales team of 5 people is US$25 + 4 × US$10 = **US$65 a month**.
>
> New people can start the day you add them. Pay for their place that day to add their questions straight away, or
> add it to your next bill.
>
> Need more questions before your next bill? Add 200 more for US$16.
>
> Billed monthly in US dollars through Whop. People you pause or remove are not billed from your next bill.
>
> Not sure how to set up your departments? Ask me. I'm here for you.

### What changes where (for the build; nothing has been edited)

- **Preview** (exact steps and strings in BUILD-BRIEF-preview-round5.md, part C):
  - `js/advice.js`: **`ENTERPRISE_FACT` stays as it is** ("Enterprise is US$25 per person a month, as many seats as
    needed"): it covers Judy Enterprise teams, whose price stays open in K-01 (CS-5). Add `CRM_DEPT_USD = 25`,
    `CRM_EXTRA_USD = 10` and `CRM_FACT = 'The CRM is US$25 a month for each department, plus US$10 for each extra
    person in that department'`. `RULE_PARTS.plans` and the `FACTS` sentence in `instructions()` in
    `js/views/conroy.js` allow both facts, each named for what it covers. `planPriceAnswer` answers with the CRM
    formula for a CRM-only business and with the Enterprise fact for a team.
  - `js/crm.js`: the header comment, `SEAT_PRICE_USD` (replaced by `DEPT_PRICE_USD = 25` and
    `EXTRA_PERSON_USD = 10`), `seats(org)` (named, active people only, the owner counted once in their department) and
    `monthlyUSD(org)` (`25 × departments with a named, active person + 10 × (named, active people in each department −
    1)`); the owner gets `org.owner.departmentId`, set in CRM set-up and defaulting to the first department; open
    seats are shown as "waiting for a name" and cost nothing (CS-15).
  - `content/plans.json`: a new CRM row (price unit `department`, plus an `extra` price with unit `extra person`), and
    `howToFill` names the new unit.
- **CRM web app** (`apps/conroy-crm`):
  - `docs/OWNER-DECISIONS.md` **D8, rewritten (CS-6):** "D8. Taking payment for the CRM. Priced by department
    (crm-seats.md): US$25 a month for each department (its first person, 250 questions, 5 GB) plus US$10 for each extra
    person (80 questions, 1 GB). Whop only: no Paddle, no Stripe. No proration: a person or a department added during a
    billing period is charged in full for that period, that day or on the next bill. Only named, active people count;
    open places, paused, deactivated and sample people are not billed. The bill, the pot and the payment rules are as in
    crm-seats.md section 3, Structure 3."
  - D6: the assistant becomes a department pot counted in cost units; the money cap becomes `paid units × US$0.04`
    (× 1.1 with US-only processing).
  - D11: two-step sign-in required for everyone in a department of 2 or more people.
  - `docs/AI-ASSISTANT.md`: §4 replaces `AI_MONTHLY_BUDGET_USD_PER_SEAT` with `AI_UNIT_USD` (0.04),
    `AI_QUESTION_MAX_UNITS` (3), `AI_PHOTO_MAX_UNITS` (4), `AI_PHOTO_MAX_READS` (2) and `AI_KEEP_WARM_MINUTES` (55);
    §9.3 adds the pot table (`ai_period_pots`: `tenant_id`, `department_id`, `period_start`, `units_total`,
    `units_used`) and the reserve-then-settle statements; §9 adds the half-the-pot rule for departments of 2 or more.
  - `docs/PERMISSIONS.md` §5.7: moves and merges that widen what anyone sees need Confirm and a fresh code; the "can
    pay bills" setting on a Full-access person.
  - `docs/ARCHITECTURE.md` §15.3: mark point-in-time recovery, Render staging and mail as estimates until read and
    dated.
  - Settings › Plan shows each department, its people, its pot, its downloads and the total for the period.
- **Real app** (`/home/user/meet-conroy`; full text in REAL-APP-ADDITIONS.md):
  - CONFLICTS.md K-01: the replacement text below (CS-11).
  - CONFLICTS.md K-11: the proposal above, two-step for everyone in a department of 2 or more (CS-13).
  - CONFLICTS.md K-16: one line, "The CRM's question pot is priced for Opus; it holds if the questions move to Grok."
  - CONFLICTS.md K-26: one line (CS-18), "CRM-only checkout stays on the web through Whop. A bill that changes with
    departments and people cannot be an app-store subscription, so the iPhone and Android apps never sell it."

### Replacement text for CONFLICTS.md K-01 (ready to paste; CS-11)

> ### K-01 Enterprise price: US$25 per person vs the Judy Team and Judy Enterprise tiers, and the CRM's price by department
> Sources: [1-C2] [2-C6] [3-C6] [4-C2] [5-C4] [6-C13], Q-1; crm-seats.md (22 Dec 2026).
> - **Plan says:** Judy Team Standard US$50 a seat and Premium US$110 a seat (2-150 seats); Judy Enterprise Core Medium
>   US$500 a month, Core Large US$1,000 a month, Per User US$50 a person a month (at least 3); Enterprise usage billed at
>   double cost with spend limits (6.4).
> - **Later says (12 Dec, owner's words):** "Enterprise (teams and the CRM): US$25 per person a month, unlimited seats";
>   `[Owner to confirm: billed monthly; the owner counts as a seat]`; CRM D8 counts only active people.
> - **Later says (22 Dec):** CRM-only is US$25 a month per department plus US$10 per extra person (proposed,
>   crm-seats.md); Judy Enterprise teams stay US$25 a person until the owner decides.
> - **The 32% check:** at US$25 a seat, after Whop's worst-case fee (about US$1.60), the vendor cost per seat may be at
>   most about US$15.40 a month, so a US$25 seat cannot carry Javell's allowances (up to about US$26.90). The CRM's
>   department price clears 32% with its question pot counted by cost (crm-seats.md section 3).
> - **Recommended default:** CRM-only is US$25 a month per department plus US$10 per extra person, with the department
>   pot, billing and payment rules in crm-seats.md section 3, Structure 3. Judy Enterprise teams: US$25 a person a month
>   as its own plan row with a per-seat allowance that keeps the 32% floor (`[Owner to fill in: what one seat
>   includes]`); every Judy row seeded but inactive; checkout flags `enterprise_checkout` and `team` stay off. Usage
>   beyond the seat allowance billed at the 6.4 double-cost rates. Features that need My Employee or a connected account
>   wait on this entry for Judy Enterprise (business-os.md 2.0).
> - **Question:** "Does US$25 a person a month replace all three Judy Enterprise options (including Per User at US$50)
>   and the Judy Team plans? What does one US$25 seat include? Is usage above that billed extra?" and crm-seats.md
>   questions 1 to 4.
> - **Blocks backend step 4: yes**, for Team / Enterprise checkout, and for CRM-only checkout until the owner answers
>   crm-seats.md questions 1 to 4. Individual plans are not blocked.

The summary row at the top of CONFLICTS.md becomes: "K-01 | What an Enterprise seat at US$25 includes, and the CRM's
price by department (crm-seats.md questions 1 to 4) | step 4, for Team / Enterprise and the CRM-only path only".

### Questions for the owner

1. Are US$25 a department and US$10 an extra person right, or should extras be US$12 for more room (45.6% worst case
   on one bill, 43.1% as its own charge)? US$9 would be 29.2%, below the floor.
2. Is the owner a person in a department (recommended), or included in the first department at no extra charge?
3. Yearly billing for the CRM. Recommended: **monthly only for now.** If you want a yearly price, the one that works is
   **one month off** (11 times the monthly price: US$275 a year for a department, US$110 a year for an extra person).
   It holds the floor while US-only processing stays off (department 37.1%, extra person 33.9%), but not with it (extra
   person 30.4%). Taking US$5 a month off the US$10 extra-person price would lose money, so that is never offered.
4. Whop: can one membership's price change at renewal, with a catch-up line, and can the server charge a saved card?
   If not, the fallback (a Department plan and an Extra person plan, plus one-time charges) is built instead.
   `[Confirm with Whop]` before building. (Proposed CONFLICTS K-70; text in REAL-APP-ADDITIONS.md section 5.3.)
5. Someone added part-way through a month: by default they start at once and their questions join with the next bill.
   Or should adding a person always charge US$10 that day?
6. Merging departments: a business could put everyone in one department to pay one US$25 (US$155 instead of US$200 in
   the example). It still pays its way, but it lets managers see more. The CRM will show who would see more and ask
   for a fresh code. Is that enough?
7. Two-step sign-in for everyone once a department has 2 or more people (a change to K-11, where a solo owner is asked
   but not forced)?
8. Counting questions by cost: "A long question can use 2 or 3 of your questions." Agree? (The other way is to keep
   Conroy's CRM answers short so every question costs the same; we recommend counting by cost.)

---

## 5. Not applied as written (figures corrected)

Every finding is applied. In these places the finding's own figure was worked out on the first draft's costs, and
applying CS-1 (US$0.044 a unit) and CS-10 (downloads at twice the storage) changes it. The rule is applied; the figure
is corrected:

- **CS-1:** "at US$0.044 an extra person is still 36.7%" counts downloads once; with CS-10's allowance (twice the
  storage) it is 35.8% on the business's bill. Still above the floor.
- **CS-2:** "at US$0.30 per charge the extra person is still 36.9%" is 32.8% on this revision's costs. Still above the
  floor.
- **CS-4:** "one month off" gives 39.1% and 34.9% on the old costs; on this revision's costs it is 32.8% for a
  department and 30.4% for an extra person, below the floor while US-only processing is on. So the recommendation is
  monthly only, with one month off offered only while US-only processing stays off (question 3).
- **CS-6:** "the extra person is 36.9% and the department 42.6%" becomes 32.8% and 36.9%.
- **CS-10:** "department alone about 41%, extra person about 39%" (at US$0.04) becomes 36.9% and 35.8% at US$0.044.
- **CS-12:** "every price is 51% to 61%" and "from about 73 paying people" become **38% to 57%** and **about 85 paying
  people** (97 under the fallback billing). The sentence is otherwise as the finding asked.
- **CS-16:** the bundle is shown in full: 36.5% on the first draft's costs (not 34.3%), 31.3% on this revision's.

---

## 6. Review changes (22 December 2026)

| Finding | What changed |
|---|---|
| CS-1 | Option (a) chosen and written into section 2 and Structure 3: one unit = US$0.04 of measured cost, rounded up; ceilings of 3 units a question and 4 a photo; reserve then settle; money cap kept as the backstop; keep-warm every 55 minutes. Option (b) set aside, with the reason. Every margin redone at US$0.044 (US-only +10%). Pricing screen line added. |
| CS-2 | Questions and storage join the pot only on Whop's payment webhook; "pay today" or "next bill" choice; money cap on paid units only; for every business; the old "more than 5 extras" rule dropped. |
| CS-3 | Half-the-pot cap only in departments of 2 or more; a department of one can use all 250; line on the pricing screen. |
| CS-4 | "US$5 off" removed; monthly only recommended; one month off offered only while US-only processing is off; never US$5 off the US$10 price. |
| CS-5 | `ENTERPRISE_FACT` left alone; new `CRM_FACT`; both facts allowed in `RULE_PARTS.plans` and `FACTS`; plans.json CRM row; crm.js comments, `seats()` and `monthlyUSD()`. |
| CS-6 | Fallback billing on Whop today (Department and Extra person plans, one-time charges); D8 rewrite text; no Paddle, no Stripe, no proration. |
| CS-7 | Billed on the business's highest number of people active at once, minus one per billed department; US$25 per department active at any time; each person once, in their end-of-period department; replacement rule kept. |
| CS-8 | Period = the Whop billing period; pots keyed by period start; reset only on the renewal webhook; "They start again on {renewal date}." |
| CS-9 | Top-ups only by people with billing rights after a fresh code; [Ask {owner} to add 200 more] for others; added on the webhook. |
| CS-10 | Download allowance of twice the storage per department, on the CRM's file routes; previews past it; cost lines redone. |
| CS-11 | K-01 replacement text written in full, ready to paste, with the summary row. |
| CS-12 | Short answer and sections 3 and 4 state the plan v2 range and the paying-people threshold (figures corrected, section 5). |
| CS-13 | Two-step required for everyone once a department has 2 or more people; solo owners as K-11; proposal to K-11. |
| CS-14 | Merge and move Confirm with a fresh code and a list of who sees more; owner question 6. |
| CS-15 | Open seats not billed until a person is invited and signs in; the owner picks a department in set-up (default the first); `seats()` and `monthlyUSD()` count named, active people. |
| CS-16 | Bundle pot and costs shown; 36.5% on the old costs, 31.3% now. |
| CS-17 | Every price line has a read date or an E; Whop fee marked "per plan v2 section 6.2 (25 to 28 Nov 2026), not re-read"; point-in-time recovery, staging and mail marked E. |
| CS-18 | Pot priced for Opus, holds on Grok (K-16); CRM-only checkout on the web through Whop, never in the stores (K-26); both in "What changes where". |
| CS-19 | Pace-limit and fair-share lines on the pricing screen; "5 GB (room for about 2,000 phone photos)", kept cautious because a stored phone photo can be 2 to 3 MB; the short answer says a shared US$25 seat loses money; "delete records" now "remove records". |
