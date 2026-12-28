# Checkpoint 7: Delete my account, the Privacy Policy, safe areas (Monday 28 December 2026)

The owner said "next" (recorded in `SPEC.md`). This is Checkpoint 7 of the final locked design prompt: "7. Delete my account, privacy policy route, safe areas. Stop." Decisions 272 to 282 in `OWNER-DECISIONS.md`. Pictures in `design/ck7/`.

## 1. Delete my account (Apple requires it)

**Where:** Settings, for every role (parent, student, teacher, school admin, and the primary school roles), under "Delete my account". The same in the preview.

**The steps:**

1. **What happens.** The sheet says, in plain words:
   - **Deleted at once:** your sign-in account, so you can no longer sign in; the phones and computers you are signed in on, and any Face ID, fingerprint or PIN set up to open the app; push alerts; your personal settings, My Bus Zone and bus notify-me requests; for a parent, the links to their children (the school is told); for a student, the sign-in on their student record (their parents are told).
   - **Kept by the school:** "School records such as attendance, marks, reports and messages belong to the school and are kept under the school's own retention rules. Where they name you, they will show "Deleted account"." **[Awaiting attorney]**: this wording, and how long the school keeps records, need the attorney.
   - You will be signed out on every phone and computer.
   - A link to the Privacy Policy.
2. **Confirm it's you.** Always asked here, even straight after signing in: the password (and the authenticator code where the account has one). People who sign in only with Google or Apple sign in with Google or Apple again and come back to the sheet; if they have an authenticator, the code works too.
3. **Type DELETE** (in capitals). The button stays off until it matches.
4. **Last confirm:** "Yes, delete my account".
5. **Done:** the account is deleted at once and the person is signed out everywhere, with the message "Your account was deleted. You have been signed out everywhere." Nobody needs to email anyone.

**Special cases:**

- **The only school admin of a school** cannot delete their account. The sheet says so first: "You are the only school admin at [school]. Add another school admin first, then delete your account." The server refuses too.
- **Students:** the login goes; the student record, attendance and marks stay with the school. Linked parents and the school admins get a notice.
- **Parents:** their links to their children end (marked "account deleted"), and the school admins get a notice with the parent's name and the children's names. **[Awaiting attorney]**: whether names belong in that notice.
- **Staff:** the other school admins get a notice.
- **Demo accounts:** the whole sheet works, then it says "Demo account: nothing was deleted". The server refuses to delete a demo account even if asked directly, and writes the attempt to the audit log. The seeded demo logins the tests use are never deleted.
- **Too many tries:** 5 an hour per person.
- **A dropped connection** half way: asking again finishes the job and never does anything twice.

**How it works (for a developer):** the app calls the new Edge Function `delete-account`, which runs the database function `delete_my_account` as the person (it checks who they are, the 5-minute "confirm it's you", the rate limit, the demo and last-admin rules, removes what is theirs alone and writes one audit row per school with ids only), then deletes the Supabase Auth user with the service key, which ends every sign-in. The person's profile is kept as "Deleted account" (no phone, no email) because school records point at it. Details in `API.md`, "Delete my account".

## 2. The Privacy Policy

- **In the app:** `/privacy-policy`, which opens signed out too.
- **For the store listings:** `/legal/privacy-policy.html`, a plain web page that reads with JavaScript switched off (`app/public/legal/privacy-policy.html`). The address to use is in `STORE-LISTING.md`.
- **Why a `legal` folder:** a file called `privacy-policy.html` at the top would take the place of the app's own `/privacy-policy` page on hosts that drop ".html" from addresses (the screen audit caught this in the test server), so the static file lives at `/legal/privacy-policy.html`, and a browser test checks that a fresh load of `/privacy-policy` opens the app's page.
- **Linked from:** the sign-in and welcome screens (footer), Settings, the Privacy screen, and the Delete my account sheet. The same in the preview.
- **What it says:** only facts from this repository, in plain words: who runs ScholarHelm JA (Steven Scale Solutions, a sole trader); what is kept and why; who sees it (only people at the school who need it, enforced by the database's row rules); children's information; where it is stored (Supabase; the region is "[Owner to fill in]"); how long it is kept; your rights under Jamaica's Data Protection Act, 2020 (to see, correct and object) and how to ask; deleting your account in the app; security; contact; changes.
- **Every page carries the banner "Draft: awaiting attorney review"**, and placeholders where only the owner or the attorney can answer: the support email, the data protection officer, the effective date, the storage region, retention periods, and whether anything is shared or sold. No certifications, registration number or legal claims were made up.
- **One source:** the words live in `app/src/legal/privacy-policy.json`. The app page, the static file and the preview are all made from it, and a test fails if the static file falls behind.
- **Terms:** not added. There is no terms text in the repository, and writing one would mean inventing legal promises. It is on the attorney list.

## 3. Safe areas, the Dynamic Island, the home indicator, 44pt

- Every inset now goes through one set of values (`--sh-safe-top`, `-right`, `-bottom`, `-left`): the phone's real inset, or a stand-in the browser tests set to mimic an iPhone with a Dynamic Island (59 points at the top, 34 at the bottom; 59 at each side and 21 at the bottom in landscape).
- **Fixed:**
  - the back buttons on the sign-in screens sat under the Dynamic Island;
  - in landscape the page, the top bar and the Map's buttons and cards ran under the notch side and the rounded corners;
  - in landscape the QR scanner's "Type code instead" sat on the home indicator (the scanner now scrolls and its frame fits the height).
- **New test (`e2e/ck7-safe-areas.spec.ts`):** every main screen of every role, signed out too, portrait and landscape, and the sheets (the family sheet, Delete my account): nothing you can tap sits in the inset bands, and every tap target is at least 44 by 44.
- **The preview** reads every inset the same way and has the same test (`e2e/ck7-preview.spec.ts`). To pass it, the preview's small buttons grew to Apple's 44-point minimum: the round header buttons (notifications, settings, search, new message, back) went from 36 to 40 points up to 44, and small buttons, chips, segment buttons and fields are at least 44 points tall. The real app already met this.

## Tests

- New: database test 36 (64 checks), the Edge Function test (9), the API test `scripts/api-ck7-delete-account-test.mjs` (24, with a throwaway account made for the test), unit tests for the sheet (7) and the policy (6), and browser tests `ck7-delete-account` (3), `ck7-safe-areas` (6) and `ck7-preview` (8).
- Changed: `e2e/audit-all.spec.ts` now also opens `/privacy-policy` with the signed-out screens. The audit fails on any route it never opens, so the new page had to be added.

## For the owner

- [ ] **[Awaiting attorney]** The Privacy Policy text, which replaces the draft and its banner.
- [ ] **[Awaiting attorney]** The words about what the school keeps when an account is deleted, and the retention periods.
- [ ] **[Awaiting attorney]** Whether the admins' notice about a deleted parent account should name the parent and children.
- [ ] Support email address (the policy, the stores).
- [ ] Terms of use, if wanted (with the attorney).
- [ ] Try Delete my account and the Privacy Policy on your iPhone, in portrait and landscape, when the app is hosted.
