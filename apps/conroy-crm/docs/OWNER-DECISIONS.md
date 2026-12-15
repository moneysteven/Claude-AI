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
live in Meet Conroy (D21). Revised again 14 December 2026 with phase 2's exact brief
([PHASE-2-BRIEF.md](PHASE-2-BRIEF.md)): six decisions taken by the build lead so phase 2 can start, each on a default
you can change (D22 to D27): how the industry pack works in detail, longer repeats, photos and PDF files on records,
phase 1's leftovers, the owner's "View as" in phase 3 and three more report groupings in phase 4.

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
| D22 | The industry pack in detail | In phase 2: asked in sign-up after the email code, before the logo, skippable as "Something else"; Settings › Your industry; sets words, stages, Won and Lost words, extra fields (each can be turned off: hidden, never deleted), suggested follow-ups, sample data; the list reaches phones as a small index plus one industry at a time | Phase 2 |
| D23 | Longer repeats for follow-ups | Every N weeks (1–52), every N months (1–24), every year; counted from the due date | Phase 2 |
| D24 | Photos and PDF files on records | Yes, on customers, leads and deals: photos made smaller and cleaned; PDFs up to 6 MB, checked, always downloaded; 50 per record; 2 GB per business; no health records | Phase 2 |
| D25 | Phase 1's leftovers | Finished in phase 2: real email sending, file and log-anchor storage for the live site; "Test site" ribbon and no search engines on staging; hourly clean-up of expired codes and links; a test that no database command is built from typed text | Phase 2 |
| D26 | "View as" for the owner | In phase 3: owner only, read-only, 15 minutes at most, after a code, written to the security log and shown to the person | Phase 3 |
| D27 | More report groupings | In phase 4: reports can also be grouped by tag, customer type and town | Phase 4 |
| D28 | End-to-end encryption: what is locked, and recovery | Lock end to end: the Business Vault (papers and shared logins), private notes on records, and team messages if team chat is ever added. Everything else stays encrypted on the way and while stored. Nobody can open or reset a Vault for someone, including you and platform support; a recovery key is compulsory ([ENCRYPTION.md](ENCRYPTION.md)) | Phase 3, part B |
| D29 | Where end-to-end encryption fits | Phase 3, part B: after phase 3's tests and demo, before phase 4, with its own brief | Before phase 3 ends |
| D30 | Staff private notes and the tax login | The business can recover private notes on its customers, leads and deals (on, staff told before their first note; the owner can turn it off); the tax website login stays never stored ("Keep it in my Vault" not offered) | Phase 3, part B |
| D31 | Passkeys for the Vault | Brought forward into phase 3, part B only as an extra way to open the Vault where the browser supports it; never the only way; passkey sign-in stays a later add-on | Phase 3, part B |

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

## D22. The industry pack in detail (phase 2)

- **Question.** D17 put industry packs in phase 2. How exactly do they work, and how does a list of 145 industries
  reach a phone without making it slow?
- **Default.**
  - Sign-up asks "What kind of business is it?" after step 1 and its email code, before "Add your logo"; **Something
    else** skips it and keeps the plain words (customers, deals) and the default stages. The same choice is in
    Settings › Your industry, where changing it asks for a code. A business made before phase 2 sees a one-time card
    on Home to choose.
  - The choice sets: the words for customers and deals; the board's stages (all but the industry's last two stages);
    the words on the **Won** and **Lost** buttons (the last two stages, for example "Collected" and "Cancelled" for a
    bakery; reports still count won and lost the same way); the extra fields on customers (each can be turned off:
    hidden, never deleted, and back with every value when turned on); suggested follow-ups (offered with one tap, never
    added by themselves); and the sample data (the industry's sample business).
  - Changing industry: you choose **Use the new stages** or **Keep my stages**; with new stages, a short screen shows
    where each stage's open deals will go before anything moves.
  - The list reaches the phone as a small index (about 70 KB: names, sectors, who each is for, the words) and then one
    industry's details (about 3.5 KB) when it is tapped, made from `docs/industries.json` by a build step that also
    checks they match. The server reads the same files, so the page and the server can never disagree.
  - Extra fields are on customers only in phase 2.
- **Why.** Fast on any phone, one source of truth, and no change to a business's data without the owner seeing it
  first.
- **How to change it.** (a) Extra fields on deals and leads too: possible in phase 7 with the industry tools, or
  earlier at the cost of a few more screens. (b) Keep the plain Won and Lost words for every industry: one setting. (c)
  Ask the industry after sign-up instead (D17 option a).

## D23. Longer repeats for follow-ups (phase 2)

- **Question.** Phase 2 planned weekly and monthly repeats. Birthdays, renewals and yearly services need more.
- **Default.** A follow-up can repeat every week, every N weeks (up to 52), every month, every N months (up to 24), or
  every year. The form offers: Does not repeat · Every week · Every 2 weeks · Every month · Every 3 months · Every
  year · Other. The next date is counted from the date it was due (so a birthday stays on the birthday); a monthly
  repeat on the 31st uses the last day of shorter months; a yearly one on 29 February uses 28 February in other
  years; if the next date has already passed when the follow-up is ticked off, the next one after today is used, so
  late ticks never pile up.
- **Why.** These cover the industries' birthday, anniversary, renewal and yearly-review reminders now, instead of
  waiting for phase 7 (5 features moved earlier, PHASE-2-BRIEF.md §12).
- **How to change it.** (a) "Every N years" (for example every 2 years): a small change. (b) Repeats by school term:
  needs the term dates, so it stays with the phase 7 tools. (c) Counting from the day it was ticked off instead of
  the due date: one rule, cheap to change before phase 2 ends.

## D24. Photos and PDF files on customers, leads and deals (phase 2)

- **Question.** Should people be able to keep photos and documents with a customer, a lead or a deal from phase 2?
- **Default.** Yes.
  - Photos: made smaller on the phone (at most 2048 pixels) and saved as JPEG, with the place and camera details
    removed; the server checks and cleans them again.
  - PDF files: up to 6 MB; refused if locked with a password or if they contain parts that run by themselves (scripts,
    actions, attached files); always downloaded to open in the phone's or computer's own viewer, never shown inside
    the CRM.
  - Up to 50 per record; 2 GB per business for all photos and files together (the business is told in plain words
    when it is full); removing one sends it to Recently deleted for 30 days; it needs the "Delete records" permission
    like removing a record.
  - Stored under each business's own folder: on the server's disk while testing, in a private S3 bucket on the live
    site.
  - No health records (D19): the panel says "Do not add medical records, ID cards or bank papers here."
- **Why.** Install photos, certificates, damage notes, drawings and advice records appear across many industries in
  the catalogue; with this, 9 of their features move from phase 7 to phase 2 (PHASE-2-BRIEF.md §12).
- **How to change it.** (a) A bigger or smaller room per business (2 GB is a guess): one setting per business, and
  part of the price question in D8. (b) Word or Excel files as well: not recommended (they can carry macros), but
  possible with checks of their own. (c) Small preview pictures for PDFs: a later step.

## D25. Phase 1's leftovers are finished in phase 2

- **Question.** Phase 1 was built with stand-ins for the live site and left a few known gaps. When are they closed?
- **Default.** In phase 2, before the staging site is shown to anyone outside:
  - real email sending through the provider in D5 (a Postmark-style web service), file storage in S3, and the
    write-once S3 store for the security log's anchors (in another account, locked so nothing can change or delete
    them), all written without any new software package and tested against local stand-ins;
  - the staging site tells search engines to stay away and shows a "Test site" ribbon on every page, and its emails
    start with "[Test]";
  - expired sign-in codes, step-up codes, half-finished sign-ins and old reset and email-change links are removed
    every hour (until now they were only ignored);
  - a test fails the build if any database command is ever built from typed text (only fixed text, and fixed lists of
    column names in the code, are allowed).
- **Why.** These are needed for the live site, and the clean-up keeps less data that could be misused.
- **How to change it.** Choose another email provider (D5) or file storage host (D3) before phase 2's staging demo;
  the adapters are small.

## D26. "View as" for the owner (phase 3)

- **Question.** Should the owner be able to see the CRM exactly as one of the staff sees it, to check their access?
- **Default.** Yes, in phase 3, with limits: only the owner (not other Full-access people); only after a code; at most
  15 minutes at a time; read-only (the database refuses every save, download and setting while it is on); a fixed bar
  "Viewing as Sam: read only · Stop" on every screen; written to the security log; and the person's own Account page
  lists each time it was used. It does not exist for Conroy's own staff (support never sees business data this way).
- **Why.** Owners can check that a sales rep sees only what they should, without asking for their password.
- **How to change it.** (a) Let every Full-access person use it: one switch, but it widens who can look. (b) Do not
  tell the person: not recommended (it hides access from the people it concerns). (c) Leave it out: phase 3 is then
  slightly smaller.

## D27. More report groupings (phase 4)

- **Question.** Phase 4 reports group by period and by person. Should they also group by tag, customer type and town?
- **Default.** Yes. Sales performance, where leads come from and retention can each be shown per tag, per customer
  type and per town (the town in the customer's address, matched without capitals or extra spaces). Customers with no
  tag, no type or no town get their own row; a customer with two tags counts under each, and the table says so.
- **Why.** It answers "which areas and kinds of customer buy most, and which are slipping away" with details phase 2
  already collects.
- **How to change it.** (a) Group by parish or state instead of town: the address has both, so it is a small change.
  (b) Add more groupings (for example by lead source, already in "Where leads come from", or by product): each is a
  small change once phase 4 is built.

## D28. End-to-end encryption: what is locked, and recovery

- **Question.** You asked for end-to-end encryption (Meet Conroy round 4). What should be locked so that only the
  person's or the business's own devices can open it, and what happens when someone loses every way back in?
- **Default.** Lock end to end: the **Business Vault** (the business's papers, such as registration, licences,
  insurance and contracts, and shared logins), **private notes** on customers, leads and deals, and **team messages**
  if team chat is ever added. Everything else (customers, deals, sales, reports, QuickBooks, the assistant, the
  security log) stays **encrypted on the way and while stored**, because the features you asked for need the server to
  read it. **Nobody can open or reset a Vault for someone: not you, not platform support (D14), not us.** Setting up a
  Vault needs a recovery key that the person writes down and types back in part; the owner also prints a Business
  recovery sheet. The words "end-to-end" appear only on the locked features.
- **Why.** This is how Apple, Signal, WhatsApp, Proton, Bitwarden and 1Password do it. Locking everything would switch
  off reminders, reports, QuickBooks and the assistant. Being able to recover a Vault ourselves would mean we hold a
  key, and then it isn't end-to-end. A password reset by email, or support restoring sign-in, gives back the account
  but never opens the Vault: it deletes the person's device shares, so the recovery key or a passkey is needed again
  ([ENCRYPTION.md](ENCRYPTION.md) §5.3a).
- **How to change it.** (a) Lock less (for example only private notes): smaller phase 3B. (b) Lock more records:
  each one loses search, reports, reminders and the assistant, so say which. (c) Keep a way for platform support to
  recover Vaults: possible only by holding a key, and the feature can then no longer be called end-to-end. Before
  advertising end-to-end encryption in any country, get legal advice there (Jamaica first).

## D29. Where end-to-end encryption fits in the build

- **Question.** When is it built?
- **Default.** **Phase 3, part B**: it needs phase 3's team, access levels, device list and "Sign out everywhere", and
  phase 2's records. Part B starts only after every phase 3 test passes and you've seen phase 3's demo, has its own
  brief, tests and demo ([PHASES.md](PHASES.md)), and phase 4 starts after it.
- **Why.** It is security work that depends on the team features, and putting it right after them keeps one security
  review for both.
- **How to change it.** Move it to its own phase after phase 7 (reports, QuickBooks and the assistant arrive sooner;
  the Vault waits), with the same scope and tests.

## D30. Staff private notes, and the tax website login

- **Question.** Can a business recover its staff's private notes if a staff member loses access? And should a person's
  tax website login be kept in their Vault?
- **Default.** **Yes** for private notes on customers, leads and deals: each note is also locked for the business's
  own notes key, which the owner and the people with Vault access hold (never us). Every staff member is told before
  their first private note: "Private notes are hidden from the rest of the team. {business} can still open them if you
  lose access, or if a customer asks for their data." **No** for the tax website login: it stays **never stored**, as
  Meet Conroy round 3 set it; the person types it inside the cloud computer each time.
- **Why.** Private notes about customers are those customers' personal data, which the business answers for. If only
  the writer could read them and the writer left, the business couldn't read, correct or hand over that data when a
  customer asks for it (a question for your lawyer under Jamaica's Data Protection Act is in
  [ENCRYPTION.md](ENCRYPTION.md) §1). The tax login opens someone's tax affairs; not storing it is the safest default.
- **How to change it.** (a) Turn recovery off ("Only you and the people you pick can read your private notes"): notes
  are lost if the writer loses every way back in, and your lawyer should agree first. (b) Offer "Keep it in my Vault"
  for the tax login: it would live only in that person's own Vault, never the Business Vault, and be typed into the
  cloud computer only when they tap Fill.

## D31. Passkeys for the Vault

- **Question.** D11 makes passkeys a later add-on. Should they come earlier for the Vault?
- **Default.** Yes, but only as an **extra** way to open the Vault in phase 3, part B, where the browser and the
  passkey support it (the WebAuthn PRF extension; support is uneven, so it is never the only way). Signing in with a
  passkey stays a later add-on as D11 says.
- **Why.** It lets people open their Vault on a new device with their face or fingerprint instead of typing the
  recovery key, which lowers the chance of losing it.
- **How to change it.** (a) Leave passkeys out of part B: the Vault then opens on a new device only by approving from
  another device or with the recovery key. (b) Bring passkey sign-in forward too: a larger change to sign-in.

