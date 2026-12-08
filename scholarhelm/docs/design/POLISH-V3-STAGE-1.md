# Polish prompt v3, Stage 1: your look restored

8 December 2026. This follows "POLISH MY DESIGN (DO NOT REDESIGN)", Stage 1.

## What I restored

The build at 9b19caf used a green and gold look that was never in your demo. I brought the original demo's look across to the build. I copied it from the demo (`scholarhelm-handover/source/parts/02-styles.css.html` and `docs/05-design-and-brand.md`). I did not invent a new one.

**Every screen (shared colours and parts):**

- **Colours:**
  - grey page #f2f2f7;
  - white cards with 16 px corners and no borders;
  - blue accent. It is #0066d6 on text and buttons: your #007aff, one shade deeper so it passes the contrast check, as section 2i asks.
  - Status colours: green, orange and red, also one shade deeper for text (#1f7a3a, #b45309, #c0281e). Grey secondary text is #6a6a72.
- **Font:** the phone's own font (San Francisco on iPhone, Roboto on Android). Nothing is downloaded.
- **Page titles:** large and bold (34 px), as in the demo.
- **Buttons:** 14 px corners. Second-choice buttons are soft blue with blue text, as in the demo.
- **Bottom tab bar:** the floating frosted pill (30 px corners, 14 px above the bottom, at most 520 px wide). The selected tab is blue on soft blue.
- **Top bar:** frosted glass.
- **Logo:** your app icon from the demo, at `public/brand/logo-384.jpg`. It replaces the placeholder helm drawing.

**Sign-in (same wording and buttons as the demo):**

- The soft blue, lilac and orange background, drifting slowly. It stays still when the phone is set to reduce motion.
- Small logo and name at the top left. Your 96 px logo, then "Sign In" and "to ScholarHelm JA for Parents".
- "Signing in as **Parent**. This phone remembers. Change role". "Change role" opens the role list.
  - The remembered role only changes the wording on this screen.
  - What a person can see is still decided by the server from their account.
- Black "Continue with Apple", white "Continue with Google" and white "Continue with Email", each 52 px tall.
- Then "or", "Or sign in with your phone number" (876-555-0000) and the blue "Text Me a Code".
- **What works today:**
  - **Email works.** It opens the email and password form, unchanged underneath.
  - **Students** pick "Student" under "Change role" and get school code, student number and password, as before.
  - **Apple, Google and Text Me a Code** show a plain note saying they are not set up yet. Nothing pretends to sign in. See the decisions below.
- The other sign-in screens use the same background and logo: forgot password, authenticator code, privacy notice and first-run guide.

**Parent home (the one home screen redone in the demo's layout):**

- A greeting card: the day and date ("TUESDAY, 8 DECEMBER 2026"), "Good afternoon, name" in large bold, and "N things need your attention". It has a sky, sun and hills drawn in code, not a photo.
- "Needs you": consent requests and low attendance.
- "Today": one card per child with status dots for today's register, this term's attendance and the bus.
- Then "Alerts from the school".

## What I kept from after 9b19caf

- **Dates:** every date shows as "7 December 2026" in Jamaica time.
- **Bus photo fix:** a broken photo is hidden.
- No security, permission or database logic changed.

## What is not done yet (Stage 3)

- Every other home screen still uses its old layout: student, teacher, admin, driver and Ministry. They now have the new colours, cards, fonts, tab bar and titles, but not the demo's arrangement (greeting card, grouped lists). That is Stage 3, role by role.
- The demo has gate security, dean and guidance. The build has no gate security role. Dean and guidance are extra powers on a teacher or admin account. See the decisions below.
- Dark mode and the accent picker are not in the build (section 2k).

## Test changes

- On sign-in, Email is now behind "Continue with Email" and Student is behind "Change role", as in the demo.
- So 6 lines were added to the browser tests (`e2e/`), each one extra click. No check was removed or weakened.
- The selected tab first failed the contrast check (blue on the see-through bar). It is now blue on solid soft blue, and the check passes.

## Audit of sections 2 to 5

The full table is in `POLISH-V3-AUDIT.md`. It was taken before this restore, so rows that say "green" or "different design" describe the old build.

**Security, the real app:**

- **Another family's data:**
  - no leak found;
  - fees and bus details are checked on the server;
  - 539 database tests and 34 API tests passed.
- **No PINs.**
- **Offline copy:**
  - encrypted;
  - fees, people and Ministry data are never saved;
  - wiped on sign-out.
- **No pdf.js, xlsx or qrcode.**
- **No zoom lock.**

**Security, the demo only:**

- **PINs:**
  - printed on the sign-in hints and on Transport;
  - one PIN is shared by all drivers.
- **Fees:** every family's fees are held in the browser.
- **Offline copy:** stored as plain text.
- **Libraries:** pdf.js, xlsx and qrcode load with no integrity check, and pdf.js runs without the setting that blocks CVE-2024-4367.
- **Student bus screen:** it shows the wrong bus. The cause is a default bus "wbus5", and the screen has no student case.

The build's student has no bus screen, and the server refuses other children.

**Gaps that matter for later stages:**

- no gate security role;
- dates have no weekday ("Tuesday 8 December 2026");
- the absence-note photo field is the browser's plain file button, though photos are switched off;
- there is no test that a student cannot read the bus rider list. The database rule blocks it, but no test proves it.

## What you need to decide

1. **Apple sign-in.**
   - It needs an Apple Developer account, which has a yearly fee.
   - [Owner to fill in: yes or no]
   - Until then the button stays and says "not set up yet". Or I can hide it.
2. **Google sign-in.**
   - It is free. You create a Google sign-in key in Google Cloud and paste it into Supabase. You never paste it in chat.
   - [Owner to fill in: yes or no]
   - If yes, I'll write the exact steps.
3. **Text Me a Code.**
   - Text messages cost money.
   - [Owner to fill in: SMS provider and budget]
   - It stays switched off until then.
4. **Gate security, dean, guidance.**
   - Should gate security become a role in the real app? Dean and guidance would stay as extra powers on a staff account.
5. **Accent picker (2k).** Choose one:
   - keep blue only;
   - add the demo's 8 colours;
   - a few checked colours.
6. **Logo.**
   - The only file is 384 px.
   - [Owner to fill in: high-resolution logo]
7. **Class position (section 3).** Should families see "Class position 4 of 32"? [Owner to fill in]

## Test results (8 December 2026)

- Type check: passed.
- Unit tests: 63 passed.
- Browser tests, full run on fresh demo data: 43 passed, 22 skipped (the usual skips). After the last two small changes, the sign-in, per-role and accessibility tests were re-run: 15 passed.
- Not re-run, because no database code changed: pgTAP (539) and API (34).

The side-by-side screenshots are in `POLISH-V3-STAGE-1-compare.html`.
