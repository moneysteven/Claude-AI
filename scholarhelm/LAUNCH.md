# ScholarHelm JA: launch-readiness checklist

The living checklist from Part 9 of the rebuild brief (v11). Each item's status is updated at the end of every stage. Nothing is ticked without evidence.

Target launch date: [Owner to fill in: target launch month in 2027]

**Last updated:** Saturday 12 December 2026, still Stage 0 (with your changes: the intro where the logo becomes the Sign In background, buses limited to the child's school and parish, "Continue with Email" on Sign In, every button working in demo form with invented accounts, and the platform overview built as one connected demo school: see DECISIONS.md, decision 5).
**Ticked so far:** none. Stage 0 is the design system and the six mockup screens, now with a working demo of every role (SIMULATED, invented data). No item below can be finished by demo work alone.

How to read a status:

- **Not started**: no work done yet.
- **Started**: some work exists; what is missing is listed.
- **Holding**: a "stay off" rule that the current build keeps; it stays open until launch.
- **Done**: only with evidence named next to it.

---

## Legal and privacy (nothing real goes in before these are signed off)

- [ ] Attorney review of the privacy notice, terms of use, parent consent forms, staff notice (audit log, gate watermark) and visitor notice. [Owner to fill in: attorney name and review date]
  - Status: **Not started.** No notices are drafted yet. The Stage 0 build holds invented demo data only.
- [ ] Data Protection Act 2020 (Jamaica) review by the attorney: lawful basis for each kind of data, children's data, retention periods, data-subject rights process, breach procedure, and whether registration with the Information Commissioner is required. The app is "designed to support compliance, pending attorney review" until then. [Owner to fill in: attorney's findings]
  - Status: **Not started.**
- [ ] Data-sharing agreement template between Steven Scale Solutions and each school (who is the controller, who is the processor). [Owner to fill in: attorney to draft]
  - Status: **Not started.**
- [ ] Cross-border data: the Supabase hosting region confirmed, and the attorney's view on data stored outside Jamaica. [Owner to fill in: region and attorney's view]
  - Status: **Not started.** No Supabase project exists yet (Stage 1).
- [ ] Business registration status reflected correctly in the terms (sole trader, or a company once registered). [Owner to fill in: registration status at launch]
  - Status: **Not started.** No terms are drafted yet. The build names the business only as Steven Scale Solutions.

## Pilot

- [ ] A pilot school agreed in writing, with the principal's sign-off. [Owner to fill in: pilot school name and contact]
  - Status: **Not started.**
- [ ] Written permission from any real school before its name is shown with data. [Owner to fill in]
  - Status: **Not started.** The Stage 0 build shows invented schools only (Demo High School, Demo Primary School, Demo Westmoreland High). A unit test checks that every demo school name starts with "Demo".
- [ ] The pilot school's term dates, grading scale, attendance rules, start time and lateness cut-off, bus routes and gate procedures entered. [Owner to fill in]
  - Status: **Not started.**
- [ ] Training sessions for admin, teachers, drivers and gate officers, using the printable one-page guides.
  - Status: **Not started.** No guides are written yet.
- [ ] Parent onboarding plan (link codes, a help line). [Owner to fill in: support phone and email]
  - Status: **Not started.**
- [ ] Pilot success measures agreed with the school (for example registers taken on time, parent sign-ups), with no promised numbers. [Owner to fill in]
  - Status: **Not started.**

## App stores

- [ ] Apple Developer Program account (paid, annual) in the right legal name. [Owner to fill in: enrolment status; Claude checks the current price and date before I pay]
  - Status: **Not started.** Nothing has been signed up for or bought. The price will be checked and dated before you are asked to pay.
- [ ] Google Play Console account (one-time fee). [Owner to fill in: status; price checked first]
  - Status: **Not started.** Same as above.
- [ ] Store listings: name, description, screenshots from the final build, the privacy policy URL, age rating, and Apple's privacy "nutrition label" and Google's Data safety form filled in truthfully.
  - Status: **Not started** (after Stage 6).
- [ ] Sign in with Apple configured (required on iPhone when Google sign-in is offered).
  - Status: **Not started.** The "Continue with Apple" button opens the demo accounts (SIMULATED). It signs no one in with Apple.
- [ ] TestFlight and Play internal testing with the pilot school's staff.
  - Status: **Not started.** The project is web only; there are no android or ios folders yet.
- [ ] A gate-device plan: a school-owned Android device, kiosk set up per the printed guide.
  - Status: **Not started** (Stage 4).

## Technical

- [ ] All Stage 7 checks are green: zero mismatches, zero AA violations, every RLS test passing, the every-button test passing, no secrets in the build.
  - Status: **Started.** Evidence from Stage 0:
    - The every-button test has a first demo version (11 December 2026, not yet in `scripts/`): signed in through the Sign In screen as each of the five demo accounts, it tapped all 380 controls on every screen and tool those accounts reach. Every tap had a visible effect, apart from tapping "Present" for a student already marked present, and nothing showed a "not built yet" message. The main forms were also filled in and sent end to end, with no page errors.
    - The single-file app was opened in a sandboxed frame stricter than the hosted page (scripts only: no forms, no hash changes, no clipboard). All five demo accounts signed in and used their screens. That is why the app now routes itself and sends forms their submit event directly.
    - axe-core 4.14.1 (WCAG 2.2 AA tags) finds no violations on all 112 routes (every screen, tool and message thread, two student records, and the design page), at 390×844 and 1280×800, in light and dark mode (448 checks): `npm run a11y`. A second run checked 19 screens again after a morning of actions across all five accounts (filled notification lists, the bell count): no violations.
    - Text over the Sign In logo background, which axe cannot judge, is measured against the real pixels behind every line: 72 lines, lowest 4.52:1 (`npm run a11y`). The intro's springs are tested in `tests/unit/spring.test.ts`.
    - A unit test searches `src`, `scripts`, `public` and `index.html` and finds no demo PINs, no PIN keys, no browser storage and no raw HTML injection: `tests/unit/security.test.ts`.
    - A search of the built files (`dist/` and the single-file design page) finds no demo PINs, PIN keys, browser storage, private keys, tokens or passwords: `npm run search:build`.
    - Every headline on the six screens is computed from its rows and tested: `tests/unit/views.test.ts`.
  - Still missing: the RLS tests, the every-button test and the full mismatch table. These come in Stages 1 to 7, and every check is re-run on the final build.
- [ ] Backups and restore tested on Supabase (and the plan limits understood: free tier pauses and limits). [Owner to fill in: whether to move to a paid Supabase plan before launch; price checked first]
  - Status: **Not started.**
- [ ] Error monitoring with a free tool, with no personal data in the logs.
  - Status: **Not started.**
- [ ] Domain and hosting for the PWA. [Owner to fill in: domain]
  - Status: **Not started.** A web app manifest exists (built from the tokens). There is no service worker yet, and the only install icon is the 152-pixel stand-in crop until the original logo file arrives.
- [ ] A security review of the gate system on real devices (FLAG_SECURE, screenshot detection, revoke, offline limit).
  - Status: **Not started** (Stage 4 and Stage 6).
- [ ] SMS and WhatsApp stay off until a provider is chosen and costed. [Owner to fill in: provider, if any]
  - Status: **Holding.** The Stage 0 build has no SMS or WhatsApp code. Wording says "told", never "texted".
- [ ] Payments stay off until a provider is chosen. [Owner to fill in: payment provider]
  - Status: **Holding.** The Stage 0 build has no payment code.

## Government conversations (only with facts)

- [ ] A one-page fact sheet from the real pilot: what the app does, the privacy protections and the attorney sign-off status. No endorsements, no invented figures.
  - Status: **Not started.** It needs the real pilot first.
- [ ] The Ministry viewer demo using demo schools only.
  - Status: **Started.** Five proposal screens (Overview, Attendance, Transport, Safety, Reports) are on the Stage 0 design page. They show totals only from three demo schools, label every screen "Demo figures", and show any count under 5 children as "fewer than 5" (GUESS 5). They wait for your yes (Part 6.1) before they become part of the app.
- [ ] [Owner to fill in: which Ministry office or official to approach, and when]
  - Status: **Not started.**
