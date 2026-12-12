# Conroy CRM: how the owner can try each phase

Design, 12 December 2026. The owner asked that each part works before the next starts ([PHASES.md](PHASES.md)). That
means the owner needs to try each phase themselves, on their own phone and computer.

---

## 1. The real answer: a hosted staging site

**What it is.** A private copy of the CRM on the internet, for example `https://staging.crm.<your domain>`. It runs
the same code, the same database rules and the same security as the real site, with test data only.

**How it is set up** (ARCHITECTURE.md §15.2 step 7):
- Its own Supabase project (`conroy-crm-staging`, Micro size) and its own Render service. Separate from the real site,
  so nothing done on staging can touch real businesses.
- Its own secrets, its own data keys, development keys for Intuit (QuickBooks sandbox), and a separate Anthropic key
  with a small spend limit.
- **Sign-up only for listed emails** (`STAGING_SIGNUP_ALLOWLIST`): the owner and the testers they name. Everyone else
  gets "This test site is private."
- **Emails only to listed addresses** (`MAIL_RECIPIENT_ALLOWLIST`). The mailer delivers to the allow-list and holds everything else in the outbox,
  so a test can never email a real customer.
- Not shown in search engines (`X-Robots-Tag: noindex`), and a "Test site" ribbon on every page.
- A reset script (run by the operator, not a button in the app) can wipe staging and reload sample businesses.

**How a phase reaches it.** When a phase's tests all pass (the gate in PHASES.md), it is deployed to staging. The
owner gets the link, the phase's demo script, and the screenshots and video from §2. The owner tries it on their
phone and computer and sends comments. The next phase starts after the owner says to go on.

**Cost.** About US$17–35 a month: a Micro database (about US$10, inside the Supabase Pro plan shared with
production) and a Render service (about US$7 on Starter, or US$25 on Standard to match production). Mail and buckets
add a dollar or two. Prices to be checked on the providers' pages before buying (this session could not open them).

**What the owner must do first.** Create (or share) the Supabase and Render accounts and choose the web address
([OWNER-DECISIONS.md](OWNER-DECISIONS.md) D2 and D3). Until then, §2 is how the owner sees progress.

**What it needs per phase.**

| Phase | Staging needs |
|---|---|
| 1 Sign-up and branding | Accounts, domain, mail provider (D2, D3, D5) |
| 2 Core CRM | Nothing new |
| 3 Team and security | An authenticator app on the owner's phone |
| 4 Reports and retention | Nothing new |
| 5 QuickBooks | An Intuit developer account and a QuickBooks sandbox company (D7) |
| 6 Assistant | An Anthropic key for staging with a small monthly limit (D6) |

---

## 2. What can be shown from this cloud session

This build session runs in a private cloud container. It has no public address, and the owner cannot open the app
running inside it. Opening a tunnel to the internet from here would expose a development server without the
production protections, so it is not done. What the session **can** produce for every phase:

- **Screenshots of every screen** at phone size (390 × 844) and desktop size (1440 × 900), taken by the Playwright
  tests on the real code with sample data. The same screenshots illustrate the written guide.
- **Recorded walkthroughs.** Playwright records a video (`recordVideo`) while it runs the phase's demo script step by
  step: signing up, adding a logo, changing the colour live in a second window, and so on. One video per demo, phone
  and desktop.
- **A private review page per phase** (a claude.ai Artifact, private until the owner shares it) that collects the
  screenshots, the videos, the demo script, the test results summary and the open questions. The owner can comment on
  it.
- **The test report**: how many tests ran and passed, by kind (unit, API, row-level security, end-to-end), so "it
  works" is backed by evidence.

This lets the owner see each phase and redirect early, but it is not the same as tapping through it. Each phase is
also shown on staging as soon as staging exists.

---

## 3. Is an in-browser demo build worth it?

An in-browser demo would run the CRM entirely inside the browser (for example a fake server in a service worker and
an in-browser database), so it could be opened from a static link with no server.

**Recommendation: no.**

- **It would not be the real product.** The parts that matter most to this owner (keeping businesses apart, sign-in,
  sessions, step-up codes, the security log, access levels enforced on the server) only exist on the server and in
  PostgreSQL. A browser-only copy would have to fake them, so trying it would prove nothing about them.
- **It is a second app to build and keep in step.** Every phase would need its fake-server version too, roughly an
  extra 30–50% of the front-end work, and the two would drift.
- **It can mislead.** If the demo behaves differently from staging, the owner approves something that isn't what
  ships.
- **Screenshots and videos (§2) cover the gap** until staging exists, at almost no extra cost, because the tests make
  them anyway.

The one case where a lighter version makes sense: if the owner wants to show the sign-up and branding flow to
potential customers before launch, a short recorded video from §2 does that better than a fake app.
