# January 2027 launch checklist

Written Monday 28 December 2026. Plan: launch the **web app** (it opens in a phone browser and can be added to the home screen) with **one pilot school** in January, then the **iPhone and Android apps** once Apple and Google approve them.

The dates are targets, not promises. The attorney, the pilot school, Apple and Google set their own pace. Tick each box and add the date when it is done.

Who does it: **You** = the owner. **Claude** = the coding assistant. **Both** = Claude prepares it and you approve or click.

## Hard rule

No real student, parent or staff data goes into the app until every box in `BEFORE-REAL-DATA.md` is ticked. The app enforces this: live mode cannot be switched on before that, and only you can switch it on.

## Week 1: Monday 28 December to Sunday 3 January

| Done | Task | Who | Notes |
|---|---|---|---|
| [ ] | Book the attorney | You | Ask them to cover: registering with the Office of the Information Commissioner under the Data Protection Act, 2020; the privacy policy and terms; parent consent, especially for children under 13; where the data may be stored; what to do if there is a breach; and the agreement with the pilot school. |
| [ ] | Pick the pilot school and ask the principal | You | One school is enough for January. You need a yes, a contact person (usually the school admin) and a signed agreement covering who owns the data. |
| [ ] | Enrol in the Apple Developer Program | You | Paid each year. As a sole trader, enrol as an individual, which is usually quick. A business account needs a D-U-N-S number, which can take weeks. |
| [ ] | Open a Google Play developer account | You | One-time fee. As we understand Google's current rule, new personal accounts must run a closed test with at least 12 testers for 14 days before the app can go public. Start this early. |
| [ ] | Line up 12 or more testers for Google Play | You | For example parents and teachers at the pilot school. Each needs a Google account. |
| [ ] | Set up a support email address | You | Shown in the app stores and in the app, for parents to contact you. |
| [x] | Checkpoint 6: bug fixes, the 2 Westmoreland pins, the parent link slip | Claude | Done 28 December 2026 (`CHANGES-2026-12-28-checkpoint6.md`). |
| [x] | Checkpoint 7: Delete my account, privacy policy page, safe areas | Claude | Done 28 December 2026 (`CHANGES-2026-12-28-checkpoint7.md`). The privacy policy is a draft marked "Draft: awaiting attorney review" until the attorney's text arrives; the store address is in `STORE-LISTING.md`. |

## Week 2: Monday 4 January to Sunday 10 January

| Done | Task | Who | Notes |
|---|---|---|---|
| [ ] | Create the live Supabase project | Both | The paid tier (about US$25 a month) is safer for a real launch: the free tier pauses when idle and keeps fewer backups. Claude gives exact steps; follow `docs/stage-7/DEPLOY.md`. |
| [ ] | Choose hosting and a web address | Both | Hosting can be free (for example Cloudflare Pages). Decide the address, for example a page on stevenscalesolutions.com. |
| [ ] | Google sign-in key | Both | Free, in Google Cloud. Claude asks for it through the secure form only; never paste a key into chat. |
| [ ] | Cloudflare Turnstile key (the "I'm not a robot" check) | Both | Free. Secure form only. |
| [ ] | Resend key and domain check (password reset emails) | Both | Free tier to start. Secure form only. |
| [x] | Checkpoint 8: iPhone and Android app projects, icons, launch screen, store checklist | Claude | Done 28 December 2026 (`CHANGES-2026-12-28-checkpoint8.md`). Building and uploading needs your Mac: step by step in `APP-STORES.md`. |
| [ ] | Confirm the app id `jm.scholarhelm.app` (permanent once published) | You | `APP-STORES.md`, "Decisions only you can make first". |
| [ ] | Send a 1024 x 1024 original of the logo | You | For the App Store icon; the current one is stretched from 384 px. |
| [ ] | Add `jm.scholarhelm.app://sign-in` to the live Supabase project's Redirect URLs | You | So Google and Apple sign-in come back to the app (`APP-STORES.md`, step 3). |
| [ ] | Run the app on your iPhone from Xcode, then build the Android bundle and back up the upload key | You | `APP-STORES.md`, steps 4 and 6. Never put the key or its passwords in the repository. |
| [x] | App-wide design pass (27 December notes) | Claude | Done 30 December 2026 (`DESIGN-PASS-2026-12-30.md`, decisions 339 and 340): one set of text sizes, the 8-point spacing, one card surface with the thin bright edge, and one press, on every screen and in the preview. |

## Week 3: Monday 11 January to Sunday 17 January

| Done | Task | Who | Notes |
|---|---|---|---|
| [ ] | Attorney signs off the documents and Data Protection Act steps | You | Record it in `BEFORE-REAL-DATA.md` with the date and the document. |
| [ ] | Register with the Office of the Information Commissioner, if the attorney says to | You | |
| [ ] | Pilot agreement signed, and parent consent collected | You | |
| [ ] | Deploy the web app to the live address and run the launch checks | Both | Claude runs the deployment checker and the security and access tests against the live project. Backups and a restore test are done and recorded. |
| [ ] | Remove all demo logins and the demo school from the live project | Both | Required before live mode can be switched on. |
| [ ] | Google Play closed test starts (14 days) | Both | The testers install from the test link. |
| [ ] | Submit the iPhone app for TestFlight or review | Both | |

## Week 4: Monday 18 January to Sunday 24 January

| Done | Task | Who | Notes |
|---|---|---|---|
| [ ] | Load the pilot school's real data | Both | Only after every box in `BEFORE-REAL-DATA.md` is ticked. Students, parents and staff with their emails; the admin adds the rest in the app. |
| [ ] | You switch live mode on | You | By hand, as described in `BEFORE-REAL-DATA.md`. Nobody else may do this. |
| [ ] | Pilot launch on the web app | Both | Short training for the school admin and teachers; parents get the link and the parent link slips. |

## Week 5 and after: from Monday 25 January

| Done | Task | Who | Notes |
|---|---|---|---|
| [ ] | Fix what the pilot school reports | Claude | |
| [ ] | Google Play: move from the closed test to public, after the 14 days | Both | Late January or early February. |
| [ ] | App Store: public release once Apple approves | Both | |
| [ ] | GPS trackers, once a brand is chosen | Both | Admins add trackers in the app; the installer guide is `docs/BUS-TRACKER-SETUP.md`. Bus markers on the Map and the Home bus line come back with one switch. |

## Already done

- The whole app runs on demo data: sign-in for every role (Apple, Google, email), the Home school day, the real map of Jamaica, Progress and grading colours, student QR parent linking, the admin bus and tracker screens, and staff downloads switched off.
- Every change is tested; the GitHub checks run on each update.
- Deployment guide, backup drill, launch checklist and rollout plan: `docs/stage-7/`.
