# 1. Roles and how each one signs in

Everything on this page is **demo behaviour**. There is no server: every "code sent by text or email" is generated in the browser and shown on screen in a pop-up banner, and every PIN below is hard-coded in the source. None of this is safe for real use (see `STAGE-1-AUDIT.md`, section E).

Source references are line numbers in `app.js`, which is the script between `<script>` and `</script>` in `source/ScholarHelm-JA.html`. Add 1471 to get the line in the full HTML file.

## 1.1 How the app decides who you are

- `ROLES` (app.js line 1499, plus `ROLES.security` on line 1511) defines the six roles and the bottom tabs for each.
- `ROLE_LOCK` (app.js line 5, i.e. HTML line 1476) is `null` in the main app. The six single-role builds set it to one role, which skips the welcome screen. See `source/build-role-versions.py`.
- The chosen role is remembered in `localStorage["sc-role"]`, so the next visit opens that role's sign-in screen directly. "Change role" on the sign-in screen (or "Back") clears it.
- Signing out returns to the welcome screen but keeps `sc-role`, so a reload opens the last role's sign-in again.
- Who is signed in is kept in memory only, in `S.auth.parent`, `S.auth.teacher`, `S.auth.driver`, `S.auth.admin`, `S.auth.security` and `S.stu.signedIn`. **A page reload signs everyone out** unless Face ID / fingerprint was turned on, which restores the session from local storage.

## 1.2 The welcome screen ("Who are you?")

Shown when no role is remembered. It contains, from top to bottom:

1. The ScholarHelm JA logo and "Learn · Track · Achieve".
2. **Welcome back** (only if this browser remembers Face ID accounts): one row per remembered person. Tapping a row runs Face ID and signs that person straight in.
3. **Who are you?**: six role cards (Parent, Student, Teacher, Bus Driver, School Admin, Gate Security). The last role used is outlined and marked "Last used".
4. **Or sign in straight away**: a phone number box with "Text Me a Code". The app works out from the number whether it belongs to a parent or a driver.
5. **Continue with Apple / Google / Email** (simulated; see 1.9).
6. **Use my own phone number & email** (see 1.10).
7. A footer: "A Smarter School Journey for Jamaica · Powered by Steven Scale Solutions & SynFurnTech".

## 1.3 Parent

| Method | What to type | What happens |
|---|---|---|
| Phone number + one-time code | `876-555-0101` (Marcia Williams, mother of Shanique Williams 11B and Jaden Williams at Kingston College) | A 6-digit code appears in a banner. Type it in and tap Sign In. |
| | `876-555-0102` (Andrew Brown, father of Tajay Brown 11B and Jaden Brown 10A) | Same. |
| | `876-555-0405` (Michael Forbes, two children at "Manning's" demo school WML-5) | Same. |
| | `876-555-0651` (Nadine Clarke, Savanna La Mar Primary, a primary-school child with no bus) | Same. |
| | Any phone in the seeded families list, `876-555-0101` to `876-555-0112` and `876-555-0401` to `876-555-0636` (app.js lines 553 to 627) | Same. |
| Guardian phone | `876-555-0190` (Joan Williams, grandmother, verified guardian of Marcia's children) | Signs in as a guardian. `876-555-0191` (Kerry-Ann Brown, aunt) is **not yet verified**, so sign-in is refused with an explanation. |
| Email code | `marcia.williams@gmail.com`, `michael.forbes@gmail.com` (the pattern is first.last@gmail.com of the parent) | Code shown on screen. |
| Face ID / fingerprint | After the first sign-in | See 1.8. |
| Optional two-step | Settings → Security & Privacy → Two-step verification switch | Adds a second code at sign-in. |

A parent whose number is linked to no child is refused ("No student is registered with this number"). A parent marked `blocked` by the school is refused.

## 1.4 Student

| Method | What to type | Notes |
|---|---|---|
| School ID + PIN | `STA-001-26-0001-1` (Shanique Williams, 11B), PIN `1234` | **The middle "26" is the current year.** In 2027 the same student's ID becomes `STA-001-27-0001-?` with a different check digit (see Known issues). |
| | `STA-001-26-0002-9` (Tajay Brown, 11B), PIN `1234` | Every seeded student's PIN is `1234`. |
| Sign up (first time) | Students marked inactive (Kemar Campbell, Alicia Thompson) use "Sign up": enter the school ID, then a code "texted to the parent's phone" (shown on screen), then choose a PIN. | `actSubmit`, app.js line 2455. |
| Register (new student) | Parish → school → name, parent name, parent phone, grade, class, PIN twice | Creates a new ID with a Luhn check digit (`makeNo`, line 473). |
| Email | `shanique.williams@gmail.com`, `daniel.forbes@gmail.com` | Code shown on screen. |
| Face ID | Offered after sign-in ("Turn On Face ID") | Stored in `localStorage["sc-bio"]`. |

Student ID format: `PARISH-SCHOOLNUM-YY-SEQUENCE-CHECK`, for example `STA-001-26-0001-1` (St. Andrew, school 001, year 26, student 0001, Luhn check digit 1). Validated by `validNo` (line 478).

## 1.5 Teacher, Dean of Discipline, Guidance Counsellor

All three use the Teacher role card.

| Who | Staff ID | PIN | Extra step |
|---|---|---|---|
| Form teacher of any Demo High class | `DHS-` + class name, e.g. `DHS-11B` (Mr. Campbell), `DHS-10A` (Mrs. Brown), `DHS-11C` (Ms. Grant), `DHS-8C`, `DHS-7A` (Mr. Reid) | `2468` (`STAFF_PIN`, line 6202) | None, unless the teacher turned on optional two-step |
| Dean of Discipline | `DHS-DEAN` (Mr. Barrington Hall) | `2468` | **Two-step code required** (shown on screen), with "Trust this phone for 30 days" |
| Guidance Counsellor | `DHS-GUIDE` (Mrs. Nadine Walters) | `2468` | **Two-step code required** |
| Teacher by email | `campbell.11b@demohigh.edu.jm`, `brown.10a@demohigh.edu.jm` (pattern: surname.class@demohigh.edu.jm) | n/a | Email code shown on screen |
| Substitute (cover) | "Covering a class? Enter your cover code" on the teacher sign-in screen | n/a | The code comes from a teacher's Substitute Cover tool or the principal's Temporary access form. It opens a read-only cover pack, not a full account. |

Demo High has 35 classes (grades 7 to 13, A to E). The form teachers are generated names (line 288 to 303), so every `DHS-<class>` ID works.

A teacher whose access the principal has switched off is refused: "Your access has been turned off by the school."

## 1.6 Bus driver

| Method | What to type |
|---|---|
| Phone + code | `876-555-0201` (Mr. Davis, Bus 12, Route 1 Portmore). Code shown on screen. |
| Driver ID + PIN ("Sign in with Driver ID and PIN instead") | `PE 4521` (Bus 12), PIN `1357` (`DRIVER_PIN`). Other plates: `PF 9310` (Bus 7, Miss Walters), plus the plates of every other seeded school bus. |
| Email | `davis.bus12@scholarhelm.jm`, `francis.bus9@scholarhelm.jm` (pattern: surname.busnumber@scholarhelm.jm) |

New drivers added by the admin must allow location and complete a test run first.

## 1.7 School admin / principal

| Who | Admin ID | PIN | Extra step |
|---|---|---|---|
| Mrs. Paulette Henry, Principal (owner) | `ADM-DHS-01` | `9753` (`ADMIN_PIN`, line 498) | **Two-step code required** |
| Mr. Desmond Clarke, Vice Principal | `ADM-DHS-02` | `9753` | Two-step |
| Ms. Tanesha Bryan, Office Administrator | `ADM-DHS-03` | `9753` | Two-step |
| By Google/Email | `principal@demohigh.edu.jm` | n/a | Code shown on screen (no two-step on this path) |

**Register your school** (link on the admin sign-in screen) runs a 4-step onboarding: pick the school, enter the principal's details, choose card or bank payment, "pay" J$50,000 (simulated), then sign in to the new school's console.

## 1.8 Gate Security

| Who | Gate ID | PIN |
|---|---|---|
| Mr. Leroy Grant, day shift | `GATE-DHS-01` | `1470` (`GATE_PIN`, line 5553) |
| Ms. Sharon Dixon, late shift | `GATE-DHS-02` | `1470` |

There is no email sign-in for this role.

## 1.9 Face ID and fingerprint (all roles)

- After any sign-in the app shows "Sign in with Face ID next time?" with **Turn On** and **Not Now**. Settings has an on/off switch.
- If the browser has a real platform authenticator and the page is allowed to use it, the app creates a **WebAuthn passkey** (`bioCreate`, `navigator.credentials.create`).
- Inside claude.ai the page is not allowed to use WebAuthn, so a **demo Face ID screen** appears for about 2 seconds and always succeeds. It is labelled "Demo".
- The remembered accounts and everything needed to restore the session are saved in `localStorage["sc-bio-acct"]` (staff and parents) and `localStorage["sc-bio"]` (students). **This is the most serious security problem in the demo**: anyone can write a fake entry there and sign in as anyone (tested; see the audit).

## 1.10 Simulated Apple / Google / Email and "Use my own details"

- **Continue with Apple / Google** opens a fake account picker. You type an email; if it matches a demo account for the chosen role, you are signed in. No real Apple or Google sign-in happens.
- **Continue with Email** asks for an email, then shows a 6-digit code in a banner.
- **Use my own phone number & email** saves the visitor's own name, phone and email in `localStorage["sc-mine"]` and links them to a demo account for the chosen role (a guardian of Shanique, the driver of Bus 12, a vice principal, Mr. Campbell, or Shanique). Codes still appear on screen.

## 1.11 Security behaviour around sign-in (all demo-only)

| Feature | How it is done now | Where |
|---|---|---|
| Lock after 5 wrong tries | Counter in `localStorage["sc-fails"]`, 15-minute lock, "alert" banner | `noteFail`, `lockedMsg` |
| Two-step verification | 6-digit code generated in the browser and shown in a banner; "Trust this phone" writes `localStorage["sc-trust"]` | `needTfa`, `tfaSubmit` |
| PIN reset | "Forgot your PIN?": ID → code (shown) → new 4-digit PIN; weak PINs (1234, 0000, years) refused; new PIN stored as a non-cryptographic FNV hash in `localStorage["sc-pins"]` | `forgotSheet`, `resetSubmit` |
| Backup password | Strength meter, a list of ~40 common leaked passwords, stored as SHA-256 (unsalted) in `localStorage["sc-pw"]`; it is never used to sign in | `pwSheet`, `pwSubmit` |
| Automatic sign-out | 15 minutes for staff, 5 minutes in counselling notes / child protection, 60 minutes for parents and students | `idleLimit` |
| New-device alert | "New sign-in on this iPhone. Was this you?" card the first time an identity signs in on this browser (`localStorage["sc-known"]`) | `newDeviceCheck` |
| Devices list | Two invented devices per identity in `localStorage["sc-devices"]`; "Sign Out" just removes the row | `devicesFor` |
