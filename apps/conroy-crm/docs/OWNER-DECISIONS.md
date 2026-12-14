# Conroy CRM: decisions only the owner can make

Design, 12 December 2026. Each decision has a recommended default, so building never waits: work goes ahead on the
default, and changing it later is cheap unless the entry says otherwise. "Needed by" names the phase
([PHASES.md](PHASES.md)) that needs the answer. Revised the same day after the design review: seats count active
people only (D8); sign-up confirms the email with a code, idle time signs people out, and the code before downloads
and settings is always a code (D11). Revised again after the full review report arrived: 100 wrong codes lock the
authenticator with no end date (D11, D14), the won-deal rule keeps "recorded sales become invoices" (D12), what happens
when a business closes is spelled out (D13), and two wording questions are added (D16). Revised 14 December 2026 for
your industries request (SPEC.md part C; [INDUSTRIES.md](INDUSTRIES.md)): industry packs (D17), Industry tools as
phase 7 (D18), health records and card details (D19), where the industry list lives (D20), and the Conroy extras that
live in Meet Conroy (D21).

Summary:

| # | Decision | Recommended default | Needed by |
|---|---|---|---|
| D1 | App name | "Conroy CRM" until you choose | Before public launch (and before the Intuit app is registered) |
| D2 | Web address | `crm.<your domain>` and `staging.crm.<your domain>` | Phase 1 (staging) |
| D3 | Hosting accounts | Supabase (same organisation as Meet Conroy) + Render, US East | Phase 1 (staging) |
| D4 | Backup level | Daily backups now; point-in-time recovery when the first business pays | Before the first paying business |
| D5 | Email provider | Postmark (Resend as the alternative) | Phase 1 |
| D6 | Anthropic account, key, budget, model | Your own Anthropic account; included in the seat; 15 questions and 5 photos a day; US$6 per seat a month platform cap; Claude Opus 5.5 | Phase 6 |
| D7 | Intuit developer account and production review | Account in your company's name; unlisted app first | Phase 5 (development keys); before QuickBooks goes live (production keys) |
| D8 | Taking payment for the US$25 seats | Billed monthly; seats = active people (the owner counts; paused and deactivated people don't); pilot businesses not billed until payments are set up | Before public launch |
| D9 | Legal texts and who runs the service | Terms, privacy policy, end-user licence, in your company's name | Before outside testers use staging; before Intuit production |
| D10 | Cloud computer for the tax website | Later add-on, designed separately after phase 6 | After phase 6 |
| D11 | Security choices | As listed below | Phases 1–3 |
| D12 | How some features behave | As listed below | Phases 2–6 |
| D13 | How long data is kept | As listed below | Phase 1 (privacy policy) |
| D14 | Support and owner account recovery | A support email you read; identity checks by you or a named person | Phase 3 |
| D15 | Language and countries | English; every country and currency available | Phase 1 |
| D16 | Two wording questions | "Spreadsheet to bring into QuickBooks Online"; "the CRM" inside the app | Phase 2 (downloads); Phase 1 (guide) |
| D17 | Industry packs | Arrive in phase 2: an industry question at sign-up (can be skipped) and in Settings; it sets the words, stages, extra fields, suggested follow-ups and sample data, and never removes data | Phase 2 |
| D18 | Industry tools | A new phase 7 after the assistant, in five batches, the tools serving the most industries first; WhatsApp one tap at a time, no bulk messaging service | Phase 7, batch 1 |
| D19 | Health records and card details | Wait for a privacy review; not built in phases 1–7 | Before a health business keeps more than contacts and bookings; before phase 7, batch 3 |
| D20 | Where the industry list lives | One file, `docs/industries.json`, for both apps | Phase 2 |
| D21 | Conroy extras that live in Meet Conroy | Labelled "in Meet Conroy"; not promised inside the CRM web app | Before phase 6 |

---

## D1. App name

- **Question.** What is the product called? (The spec's `[APP NAME]`.)
- **Default.** "Conroy CRM", from one setting (`APP_NAME`). Each business sees its own name and logo everywhere; the
  product name shows only in small text on the sign-up page and in email footers.
- **Cost of changing later.** Small inside the app (one setting). Larger outside it: the web address (D2), the Intuit app
  name and review (D7), legal texts (D9) and the email sending domain. So decide before those go live.

## D2. Web address

- **Question.** Which domain will the CRM live on?
- **Default.** A subdomain of a domain you already own: `crm.<your domain>` for the real site,
  `staging.crm.<your domain>` for testing, and `mail.<your domain>` for sending email. Meet Conroy's "I only want the
  CRM" button will point here once it is live.
- **What you do.** Add a few DNS records when asked (the operator gives you the exact lines).

## D3. Hosting accounts

- **Question.** Which accounts host the CRM, and who pays?
- **Default.** Supabase for the database and files, in the **same organisation as the Meet Conroy server** (its design
  recommends Supabase; please also confirm its question Q19) but a **separate project**; Render for the Node server;
  both in US East (Virginia). Accounts in your company's name, paid by your company card, with two-step sign-in on, and
  the operator invited as a member (not given your password).
- **Cost.** About US$75–110 a month for production and staging before point-in-time recovery (ARCHITECTURE.md §15.3).
  Prices to be checked on the providers' pricing pages before buying.
- **Alternatives.** ARCHITECTURE.md §15.4.

## D4. Backup level

- **Question.** How much recent data can you afford to lose if something goes badly wrong?
- **Default.** At the start: Supabase's daily backups (7 days) plus our own nightly encrypted copy in a separate
  account (35 days, monthly copies for a year). When the first business pays: turn on point-in-time recovery (about
  2 minutes of data at risk, 7 days back), about US$100 a month more.

## D5. Email provider

- **Question.** Which service sends the CRM's emails (confirmations, password resets, daily reminders, alerts)?
- **Default.** **Postmark**: it is built for this kind of email (not marketing), has a strong delivery record and a
  simple HTTP API. **Resend** is the alternative. Either works through the same mailer port; switching later is a
  configuration change.
- **What you do.** Create the account in your company's name, add the DNS records for `mail.<your domain>`, and give
  the operator a send-only key through the hosting secrets (never by chat or email).

## D6. Anthropic account, key, budget and model (the assistant)

- **Account and key.** Your own Anthropic account (organisation in your company's name), a workspace just for the CRM,
  one key for production and one for staging, each with a monthly spend limit. The key lives only in the server's
  settings; it never reaches a browser.
- **Is the assistant part of the US$25 seat?** Default: **yes, included**, with daily limits per person of
  **15 questions and 5 photos** (each business owner can lower them or turn the assistant off).
- **Budget.** Default platform cap: **US$6 per seat per month**, pooled across the platform. Expected use is about US$4
  per seat per month; a person using the full daily limits every working day costs about US$15. The cap stops the
  assistant (the guide still works) if spending runs ahead.
- **Model.** Default **Claude Opus 5.5** for both chat and photo reading (most accurate at reading paperwork and least
  likely to state figures it can't support). Moving chat or photos to a cheaper model (Sonnet 5.5 about half the cost,
  Haiku 5.5 about a thirtieth) is **your** decision, after the evaluation in AI-ASSISTANT.md §13 shows the difference.
- **Refusal fallback.** On by default: if Opus declines a request on policy grounds, Anthropic's server retries it once
  on another model. You are told because it is on.
- **Other.** US-only processing (+10%): default off. Business owners can't read their staff's conversations: default
  (privacy); they see counts only. Full list: AI-ASSISTANT.md §16.

## D7. Intuit developer account and production review (QuickBooks)

- **Account.** An Intuit developer account in your company's name (the app's name shown to businesses at Intuit's
  sign-in is the product name, D1).
- **Development keys** (for staging with a QuickBooks sandbox company): needed at the start of phase 5. Instant.
- **Production keys** (for real businesses): Intuit asks for the end-user licence and privacy policy addresses (D9),
  the host domain, launch and disconnect addresses (the build provides them), HTTPS redirect addresses, where the app is
  hosted, and an app assessment questionnaire, plus a yearly security assessment (medium or higher findings fixed within
  2 weeks).
- **Default.** An **unlisted** app first (businesses connect from inside the CRM). A QuickBooks App Store listing can
  come later; it adds Intuit's technical, security and marketing reviews.
- **Cost.** Intuit's Builder tier: no fee; its read-call allowance covers roughly 150 connected businesses. Beyond
  that, a paid tier (to be checked with Intuit).

## D8. Taking payment for the US$25 seats

- **Plan.** Enterprise, US$25 per person a month, as many people as needed (spec part B).
- **Defaults to confirm:**
  - billed **monthly**, in US dollars;
  - **the owner counts as a seat**;
  - **only active people count** (spec part B: "seats = active people"): paused, deactivated and sample people don't;
  - people added mid-month are charged for the rest of the month (prorated by the payment provider);
  - the wording never uses the word "free" in any language. If you want a trial, it is called "Try it for 14 days".
- **Payment provider.** Your choice, depending on where your company is registered: the provider Meet Conroy uses if it
  supports per-seat monthly subscriptions; otherwise a merchant-of-record service such as Paddle (it handles sales tax
  and VAT for you); or Stripe if your company is in a country Stripe supports. Card details go only to the provider,
  never through the CRM's server.
- **Until payments are set up:** the CRM runs as an invite-only pilot; pilot businesses are not billed, and Settings ›
  Plan shows the seat count and the monthly amount they would pay.

## D9. Legal texts and who runs the service

- **Needed:** Terms of service, Privacy policy (what is stored, where — US East — how long, D13 — and which outside
  services see what: Supabase, Render, the mail provider, Intuit, Anthropic, Have I Been Pwned), an end-user licence
  (Intuit requires its address), and a data processing agreement for businesses that ask.
- **Default.** In your company's name, with your company address and a support email (D14). A lawyer should review
  them; the build team drafts plain-language versions based on what the system really does.

## D10. Cloud computer for the tax website

- From Meet Conroy round 3. Not part of phases 1–6. **Default:** design it separately after phase 6, as an add-on.

## D11. Security choices

| Choice | Default | Why |
|---|---|---|
| Inactivity sign-out range the business owner can pick | 5, 15, 30 or 60 minutes; default 30 | NIST's limit for this level of security is 1 hour. Longer (for shop-floor tablets) would be a deliberate exception. |
| New staff passwords | Temporary password shown once to the person adding them, never emailed; works 3 days | Email can be read by others; showing once is safer. |
| Two-step sign-in | Each business owner decides whether to require it; strongly suggested on the owner's own account at sign-up | The spec lets the owner require it. |
| Email confirmation at sign-up | A 6-digit code emailed right after "Create my account", typed on the same page before the logo step (about 20 seconds) | Proves the email belongs to the person before a business exists under it, and lets sign-up answer the same way whether or not the email already has an account. You can change this back to a non-blocking link; the cost is that sign-up would then reveal which emails have accounts. |
| One email = one account | Yes. "Open another account" means signing up with another email; the device remembers your accounts for switching | Spec part B. Sign-up gives the same answer for an email that already has an account (that address gets an email instead), so nobody can find out who uses the CRM. |
| Inactivity | Signs the person out (the spec's words); no "welcome back" unlock screen | An unlock screen that takes only the password would let anyone who knows the password carry on for up to 12 hours. |
| The "fresh code" before downloads and settings | Every download asks for a new code. Settings changes ask once and then not again for 10 minutes. Signing in never counts. People without two-step get the code by email; a password is never accepted | Spec §3: "Ask for a fresh code before downloads or settings changes." The 10-minute settings window is a convenience you can shorten to "every change". |
| Two-step after many wrong codes | After 100 wrong codes in a row the authenticator is locked until a recovery code is used or two-step is reset; the password alone never signs anyone in. Everyone except you (and the last Full-access person) is also paused. For you: a recovery code, or platform support (D14). You and the person are emailed | Switching it off, or letting the lock run out, would hand the account to whoever has the password and keeps guessing. (Changed from "24 hours" after the review.) |
| Resetting someone's two-step sign-in | Always also gives them a new temporary password, handed over in person; they are emailed that it happened | Otherwise whoever stole the old password could set up their own authenticator. |
| "Trust this device" | Not offered; the code is asked at every sign-in. Devices are remembered only to warn about new ones | The spec asks for two-step sign-in; skipping it on some devices would weaken it. |
| Unusual-activity auto-pause | Off for new businesses; alert at 60 records an hour (up to 200 for heavy users) | The owner turns it on when they're ready. The owner and the last Full-access person are never paused automatically. |
| Leaked-password check | On (sends only the first 5 characters of a scrambled password to Have I Been Pwned) | Stops passwords known from other leaks. |
| Passkeys (sign-in with the phone's fingerprint or face) | Later add-on | NIST asks services to offer one phishing-resistant option; the spec asks for an authenticator app first. |
| Runtime | Deploy on Node 24 LTS | Node 22 stops getting security fixes on 30 April 2027. |

## D12. How some features behave

| Choice | Default |
|---|---|
| What sales managers see | Their departments' records (plus their own and unassigned ones); the business owner can switch to "all records" |
| What counts toward targets | Won deals and recorded sales; a sale made from a won deal counts once |
| Customer retention | At risk after 1½ times the customer's usual time between orders; Lapsed after 3 times; 30 days until a customer has 3 orders |
| Sales reps seeing what customers owe (QuickBooks) | Off; the business owner can turn it on |
| Customer details changed in QuickBooks | The CRM shows "QuickBooks has different details" on the customer and lets a person choose; invoices and payments always follow QuickBooks |
| Won deal in QuickBooks | The business owner chooses estimate, invoice, ask each time, or nothing; default "ask each time" |
| Won deal recorded with a sale | One invoice per deal: the sale's. "Invoice" → the sale's invoice is the deal's invoice. "Estimate" → the estimate, then the sale's invoice made from it. "Nothing" → the sale's invoice only. The reviewer suggested "estimate only" and "nothing at all" for the last two; we kept your spec's "sales recorded in the CRM become QuickBooks invoices" (spec §5), and the database refuses a second invoice for the same deal. Say if you want the reviewer's version |
| What Operations can do | Everything with customers, leads, deals, follow-ups and sales; no accounting, downloads, team or settings (spec §3). Seeing team names and changing products are Off; names still show in "looked after by" pickers. Please confirm |
| Default deal stages | New, Talking, Quote sent, Negotiating (then Won or Lost); renamable |
| Sample data | Offered on every new account; removable with one tap |

## D13. How long data is kept

| Data | Default |
|---|---|
| Recently deleted records | 30 days, then removed |
| Security log | 13 months |
| Assistant conversations | 30 days |
| Assistant photos and unconfirmed cards | 24 hours (unless kept with a record) |
| A closed business account | Sign-in stops at once. After 30 days (downloads offered first) its records, people, files and settings are removed by the platform's closure job; only the security log stays, unreadable by anyone, until its 13 months are up, so a dispute can still be checked |
| Backups | 35 days; monthly copies 12 months |
| Server logs (no personal data in them) | 30 days |

## D14. Support and owner account recovery

- **Support email** that you or a named person reads (for example `support@<your domain>`). It appears in emails and
  on the sign-in pages.
- **If a business owner loses both their phone and their recovery codes**, nobody in their business can reset their
  two-step sign-in. Default: platform support restores access only after identity checks (for example a video call
  matching the owner's ID to the account, and a confirmation from the account's email), and the action is written to
  that business's security log. Please name who does this.
- The same applies when an owner's authenticator is locked after 100 wrong codes and no recovery code is left (D11):
  only a recovery code or platform support opens it, never time alone.

## D15. Language and countries

- **Default.** English at launch. Every country, currency and time zone is available at sign-up, with Jamaica and the
  Caribbean near the top. Money shows in the business's currency and dates in its time zone.
- Translations can come later; the screens keep all words in one place to make that easy.

## D16. Two wording questions

- **Downloads for businesses without QuickBooks Online.** Spec §5 asks for "CSV export in QuickBooks' import layout",
  and the wording rule keeps the word "QuickBooks" for the real QuickBooks Online. **Default:** the buttons say
  "Spreadsheet to bring into QuickBooks Online" (it names Intuit's product the file is made for, and nothing else).
  The alternative is a neutral label, "Accounting spreadsheet (import layout)", which is harder to find. The reviewer
  asked for your OK; the spec wins until you choose.
- **The product name inside the app.** Part B shows the product name only on the sign-up page and in email footers.
  **Default:** the help guide and the assistant say "the CRM", and the neutral sign-in, reset and email-change pages
  show no product name. Say if you want the name in the guide.

## D17. Industry packs arrive in phase 2

- **Question.** When does a business's industry start shaping its CRM?
- **Default.** In phase 2. Sign-up asks "What kind of business is it?" after step 1 and its email code, before "Add
  your logo" (UI.md §21), and it can be skipped with **Something else**. The same choice is in Settings › Your
  industry. The choice sets what customers and deals are called, the default sales stages, the extra fields on each
  customer (you can turn each one off), the suggested follow-ups and the sample data. Changing industry later never
  removes data: fields are hidden, not dropped, and come back when you switch back. Details: INDUSTRIES.md §6.
- **Why.** Phase 2 builds the customers, stages, fields and sample data that the pack shapes, so doing it then avoids
  building those screens twice.
- **How to change it.** Tell the operator before phase 2 starts. Options: (a) move the industry question to after
  sign-up (a card on the dashboard) to keep sign-up at four steps; (b) move the whole pack to after phase 6, so every
  business starts with the plain words until then (sample data and the guide are then redone later); (c) make the
  question required (not recommended: **Something else** is for businesses that are not listed).

## D18. Industry tools become phase 7, after the assistant

- **Question.** When are the industry-specific tools built (appointment calendars, renewals, class lists, deposits, job
  sheets and the rest), and in what order?
- **Default.** A new phase 7 after phase 6, in five batches of five tools, the tools that serve the most industries
  first (batch 1: Group messages and special dates; Events and tickets; Deposits and payment plans; Quotes, prices and
  measurements; Policies, contracts and renewals). Each batch passes the gate and your demo before the next
  (PHASES.md, phase 7; the full order is INDUSTRIES.md §7.1). Your order for phases 1–6 is unchanged.
- **Messages.** Emails go from the CRM's mail service. WhatsApp goes one tap at a time from the person's phone, with a
  **Next person** button for a group. Sending WhatsApp or text messages in bulk needs a paid messaging service (the
  official WhatsApp Business Platform through a provider, or a text-message provider), with a charge per message and
  rules about who has agreed to receive messages. **Default:** not included.
- **How to change it.** (a) Name the industries you want served first (for example salons and barbers): their tools
  move to batch 1 and others move back. (b) Bring one tool in before phase 6: possible, but it changes your "build it in
  this order" rule, so say so in writing. (c) Choose a messaging service for bulk WhatsApp or text messages before batch
  1 starts; it adds a monthly cost and its own sign-up.

## D19. Health records and card details wait for a privacy review

- **Question.** Should the CRM keep health records (clinical notes, results, charts, X-rays, prescriptions, care and
  medicine records) or card details (card numbers, card holds)?
- **Default.** Not in phases 1–7. The features that need them are among the 32 marked "later" (INDUSTRIES.md §8.2).
  Health businesses use the CRM for contact details, bookings, follow-ups and reminders, and each industry's "Good to
  know" line says what stays in their own records system. Card payments go through a payment provider or a Whop
  checkout link; no card number is ever stored. Signed forms in phase 7 (batch 3, Forms, consent and waivers) leave out
  health questions unless the review below has said yes by then.
- **Why.** Health details are sensitive data under laws such as Jamaica's Data Protection Act, and card numbers fall
  under the card companies' security rules. Both need consent records, tighter access and a lawyer's review before
  anything is built.
- **How to change it.** Ask a privacy lawyer who knows Jamaica's Data Protection Act (and the rules in the other
  countries you sell to) to review the plan. If the review says yes, a later phase designs these records with consent,
  a log of who opened each one, and how long they are kept. Card numbers stay with the payment provider in any case.

## D20. The industry list lives in `docs/industries.json`

- **Question.** Where does the list of sectors, industries, features and Conroy extras live?
- **Default.** One file, [industries.json](industries.json) (version 1, 14 December 2026), is the single source of
  truth for both apps: the CRM reads it when it is built, and Meet Conroy uses a copy made from it (never edited by
  hand). Each change goes through review and must pass `industry.catalogue_valid` (INDUSTRIES.md §9.2). Each business
  keeps the version it chose from, so a newer list never changes its stages or fields without the owner saying so.
  The sample business names are made up; if one turns out to match a real business, it is renamed.
- **How to change it.** Adding, renaming or removing an industry, moving it to another sector, or changing its words,
  stages, fields, features, extras, follow-ups or sample business is cheap: tell the operator. Later, an admin screen
  and a database table could replace the file so you can edit industries without a new release (not planned before
  phase 7).

## D21. Conroy extras that live in Meet Conroy

- **Question.** Four of your extras (Conroy the salesperson, Money in one place, Digital first and Sell online through
  Whop) are in the Meet Conroy app, not in the CRM web app. How should the CRM show them?
- **Default.** Each industry's page labels them "in Meet Conroy", and the CRM web app does not promise them. The other
  ten extras arrive in CRM steps 1–6 and are labelled with their step.
- **How to change it.** Conroy the salesperson could join the CRM's assistant (phase 6 or later) to write follow-up
  messages and offers; Sell online through Whop could link from the CRM once the Whop server is finished. Each needs
  its own design and a place in the phases. Say which you want, before phase 6 for the salesperson.
