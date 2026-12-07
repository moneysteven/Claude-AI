# Your answers of 7 December 2026 (round 2): what was built

Demo data only: the fake "Demo High School" and invented people. Nothing here has been tried with real data. "Tested" means tested on the local copy; it does not mean the app is secure. An independent review is still required before real data.

## 1. Authenticator code: required for admins and teachers; drivers once per phone
**Built (tested)**
- Admins, the Ministry and teachers type the 6-digit code at every sign-in. The "Not now" button is gone.
- The **database** enforces it, not just the screens. A teacher signed in without the code reads no pupil records and cannot change anything. This is tested in pgTAP file 13 and through real HTTP calls in the API suite.
- **Drivers type the code once per phone.** The phone is then remembered for 30 days, so the driver goes straight in at the bus.
  - The code screen tells drivers this.
  - Only a fingerprint of the phone's secret is kept on the server.
  - A driver can see their remembered phones in **More > Password and sign-in code** and tap **Forget remembered phones**.
  - **Sign out everywhere** also forgets every phone.
  - A computer ticked "Shared computer" is never remembered.
- Tested in the browser: a driver types the code, signs out, signs back in on the same phone with no code, and sees the route. A new phone (a fresh browser) is asked for the code.
- **Weakness, for the reviewer:** the phone's secret is stored in the browser, unencrypted. See SECURITY-REVIEW.

**What a driver or teacher must do once:** install a free authenticator app (Google Authenticator or Microsoft Authenticator) and scan the code shown at first sign-in. [Owner to fill in: who helps staff who lose their phone]

## 2. Sign-out after inactivity
- Admins: 15 minutes.
- Teachers: 30 minutes.
- Drivers: 30 minutes, but **never while their route is running**. The app asks the server at most once a minute. With no signal, the driver stays signed in.
- Students: 24 hours.
- Families: 7 days.

These are set by the server for each school and tested.

## 3. Consent wording
Kept as written, and marked **"Wording: Attorney to confirm."** on the Privacy screen.

## 4. Sign-in protection on the free plan, plus our own rate limits
- The free plan's protection is accepted for the pilot.
- **Added: our own limits on every server function.** Before any request that changes something, the database counts it:
  - at most **120 changes a minute per person**, counted per internet address before sign-in (GUESS: adjust after the pilot);
  - tighter limits on some functions, for example: SOS 5 per 10 minutes, voiding payments 20 a day, remembered-phone tries 10 an hour.
- Going over gives a polite "Too many tries, wait a minute".
- Tested with 125 real calls.
- **A paid Supabase plan is needed before rollout beyond the pilot schools.** That plan adds the per-account sign-in lockout, which is already built and switched off. [Owner to fill in: budget]

## 5. Dependabot
- The settings file is added: `.github/dependabot.yml`. It does a weekly check of the app's packages and of GitHub Actions, at most 5 pull requests at a time, and never merges anything by itself.
- **You must switch the alerts on.** This session is not allowed to change repository settings.
  1. Open github.com/moneysteven/Claude-AI.
  2. Click **Settings** (top bar), then **Code security** (left menu; in some accounts it is called **Code security and analysis**).
  3. Next to **Dependabot alerts**, click **Enable**.
  4. Next to **Dependabot security updates**, click **Enable**.
- Both are free.

## 6. Data-request reply deadline
Left blank. The Privacy screen says: "How long the school has to reply: Attorney to confirm. [Owner to fill in]". No number is guessed.

## 7. Families 7 days; "Shared computer, don't save" on the student sign-in
- Kept.
- The box is on both sign-in tabs, including **Student** for lab computers.
- A shared computer is never a remembered driver phone.

## 8. Map pictures: free OpenStreetMap for the pilot
Kept, staying within OpenStreetMap's tile usage policy:
- the "© OpenStreetMap contributors" credit is shown;
- map pictures are loaded only while the Bus screen is open and the bus is on route;
- there is no bulk download or pre-fetching, and the app's offline store never saves map pictures;
- zoom is at most 16;
- only the app's address is sent with each request.

The rules are written down in `app/src/lib/tiles.ts`. [Owner to fill in: provider and budget before scale-up]

## 9. Absence-note photos: school by school, after the attorney
- Off by default for every school.
- Photos can only be switched on after the attorney's sign-off has been recorded. Then **only that school's admin** can switch them on, in **More > School settings > Absence-note photos**.
- Before the sign-off, that card says "Waiting for the attorney's review" and has no switch.
- Withdrawing the sign-off turns photos off everywhere.
- Each change is in the audit log.
- Tested in the database and in the browser.

**How you record the attorney's sign-off** (only after the attorney approves in writing):
1. Open your project at supabase.com.
2. In the left menu, click **SQL Editor**, then **New query**.
3. Paste this line, putting the attorney's name in place of the brackets:
   ```sql
   update public.app_settings set absence_photos_attorney_signoff_at = now(), absence_photos_attorney_signoff_by = '[attorney name]';
   ```
4. Click **Run**.

This replaces the older instructions in OWNER-DECISIONS.md, section 5.

## 10. Grading scale
- Until a school saves its own scale, everyone sees a **standard scale**: A from 80%, B from 70%, C from 60%, D from 50%, U below (GUESS).
- School settings shows "Using the standard scale", ready to edit.

[Owner to fill in: each pilot school's scale]

## 11. Incident types
Kept editable by the school admin (More > School settings > Incident types). The current list is in OWNER-DECISIONS.md, section 7, for you to confirm with the pilot school.

## 12. Preact (the smaller build)
Kept. The check (`./scripts/compare-builds.sh`, which you can run again any time):
- Both builds were made from the same code. The same 19 screens were photographed from each, for the parent, teacher, admin, driver and student plus the sign-in page, with the clock frozen. The pictures were compared pixel by pixel.
- **The first run found one real difference, now fixed.** Right after sign-in, the Preact build moved the screen reader's focus to the page title, but the React build did not. React was slower to load the screen, so the title was not there yet.
  - This was a small accessibility gap in the React version. Screen-reader users were not told which screen they had arrived on.
  - The app now waits for the title before moving focus, so both builds behave the same.
- **After the fix:** 19 of 19 screens look the same. One screen has 5 pixels that differ by 1 shade out of 255 (edge smoothing on a rounded corner, invisible to the eye).
- All browser tests were also run on the React build (results below).
- Size: the Preact build's JavaScript is 418 KB, against 633 KB for React (uncompressed, all files). That is about a third less to download.

## 13. SMS off; in-app alerts, web push and WhatsApp links
- **In-app alerts:** as before.
- **WhatsApp links:**
  - each parent row in People has a **WhatsApp** button;
  - each broadcast has **Share on WhatsApp (optional)**.
  - These only open WhatsApp on the staff member's own phone with the text filled in. The staff member reads it and sends it themselves. The app sends nothing, and no WhatsApp account or service is used.
  - Attorney to confirm staff may use WhatsApp for school notices.
- **Lock-screen alerts (web push): built, switched off** until you create the keys.
  - The Alerts screen says "Not set up yet".
  - Once it is set up, people switch it on per phone.
  - The lock screen shows only "You have a new alert", never names or details. Attorney to confirm.
  - **Not tested end to end.** It needs real keys and a hosted project.
- [Owner to fill in: SMS provider and budget, if ever wanted]

**How you switch on lock-screen alerts (free), when you are ready:**
1. On your own computer, open a terminal and run `npx web-push generate-vapid-keys`. It prints a **Public Key** and a **Private Key**.
   - Keep the private key secret.
   - Never paste it in chat, in the app, or in git.
2. In your hosting settings (Stage 7), add the variable `VITE_VAPID_PUBLIC_KEY` with the **public** key only, then rebuild the app.
3. In supabase.com, open your project and click **Edge Functions** (left menu), then **Secrets**. Add each of these with **Add new secret**:
   - `VAPID_PUBLIC_KEY`: the public key.
   - `VAPID_PRIVATE_KEY`: the private key.
   - `VAPID_SUBJECT`: `mailto:` followed by the school's contact email.
   - `PUSH_WEBHOOK_SECRET`: a long random text. For example, run `openssl rand -hex 32` on your computer.
4. Deploy the function from the `scholarhelm` folder:
   ```bash
   npx supabase functions deploy send-push --no-verify-jwt
   ```
5. In supabase.com, click **Database**, then **Webhooks**, then **Create a new hook**, and fill it in:
   - Name: `send-push`.
   - Table: `notifications`.
   - Events: **Insert**.
   - Type: **Supabase Edge Functions**, function `send-push`.
   - Under **HTTP Headers**, add `x-webhook-secret` with the same random text as step 3.
   - Click **Create webhook**.

## 14. Online payments
Still switched off. Payments are recorded only. [Owner to fill in: provider and budget]

## Test results after these changes (all on the local copy, demo data)

| Check | Result |
|---|---|
| Type check (strict) | Passed |
| Unit tests | 63 passed |
| Browser tests, Preact build (the one that ships) | 43 passed (14 picture-taking tests skipped unless asked for) |
| Browser tests, React build | 43 passed |
| Preact vs React pictures | 19 of 19 screens the same |
| Accessibility (axe, WCAG 2.2 A and AA) | Passed (part of the browser tests) |
| Database tests | 26 schema checks and 539 pgTAP tests passed (58 new) |
| API tests, real HTTP | 34 passed (8 new) |
| `npm audit` (what reaches phones) | 0 vulnerabilities |
| `npm audit` (including build tools) | 4 moderate, in build-time tools only, unchanged |
| Main code, compressed | 74 KB |

## Still open

**Attorney to confirm**
- Consent wording.
- The data-request reply deadline. [Owner to fill in]
- Absence-note photos. Record the sign-off only after the attorney approves.
- Lock-screen alert wording: "You have a new alert" only.
- Staff using WhatsApp for school notices.
- The driver's remembered-phone secret being kept unencrypted on the phone.
- The rules for encrypted saved copies, and the driver's unsent bus taps (these are not encrypted).

**Owner to fill in**
- SMS provider and budget (off).
- Online payment provider and budget (off).
- Map provider and budget before scale-up.
- Each pilot school's grading scale.
- The incident list, once confirmed with the pilot school.
- Lock-screen alert keys and set-up: the steps are in section 13.
- Who helps staff who lose their authenticator phone.
- **A paid Supabase plan, needed before rollout beyond the pilot schools.**

**For you to do on GitHub:** switch on Dependabot alerts (steps in section 5).

**GUESSES to check after the pilot**
- 120 changes a minute per person.
- The other per-function limits.
- The standard grading scale.

**Not tested end to end**
- Lock-screen alerts. They need real keys and a hosted project.
- Anything on a hosted Supabase project (Stage 7).
- An independent security review or penetration test is still required before real data.
