# ScholarHelm JA: decisions

One list of every decision made by the owner, or made for them by Claude where they had not decided. Each one says the default in use, who decided, when, and how to change it.

- **Who:** "Owner" means the owner said it. "Claude default" means Claude chose it because nothing was decided; the owner can change it any time. "GUESS" means a number or wording nobody has checked yet.
- **Dates** are Jamaica time. 14 December is the day the owner set the four-role, calm-look direction.
- **How to change:** for most items, tell Claude in chat. Where a setting lives in the app or a file, it says where.
- The word-for-word requests behind these are in [`SPEC.md`](SPEC.md). Older detailed write-ups: [`stage-6/OWNER-DECISIONS.md`](stage-6/OWNER-DECISIONS.md), [`stage-6/OWNER-ANSWERS.md`](stage-6/OWNER-ANSWERS.md), [`design/V11-OWNER-PROMPT.md`](design/V11-OWNER-PROMPT.md), [`design/V12-MAKEOVER.md`](design/V12-MAKEOVER.md).

## A. Standing rules

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 1 | Business name | "Steven Scale Solutions", a sole trader. Never "Limited" or "Ltd". | Owner, launch prompt (5 Dec), repeated in v10 | Tell Claude. |
| 2 | Tagline | "A smarter school journey for Jamaica" and "Powered by Steven Scale Solutions". No "SynFurnTech" and no "S Automation"; the helper is just "Assistant". | Owner, 14 Dec | Tell Claude. The real app's text is on the sign-in screen (`app/src/auth/SignIn.tsx`); the demo's comes from `scripts/build-polished-demo.py`. |
| 3 | Spending | Free tools only, unless the owner approves a spend. Higgsfield: Plus plan, 981 credits, **nothing spent**. | Owner, launch prompt and every later prompt; 14 Dec asks to spend little Higgsfield credit | Owner names what to buy and a credit or money limit, in chat. |
| 4 | Hosting with Hostinger | Not now. | Owner, 14 Dec | Owner says when. |
| 5 | Demo data | Fake people only, with the "Demo data - not real" label on every screen. Real data only after the "Before real data" checklist and the attorney's review. | Owner, launch prompt | Only by finishing `BEFORE-REAL-DATA.md` and `docs/stage-7/LAUNCH-CHECKLIST.md`. |
| 6 | Facts | Never invent facts about law, the Ministry, schools or statistics. Never say the Ministry or any official uses, approves or recommends the app. Unknowns are marked "[Owner to fill in]" or "GUESS". | Owner, v5, v7, v8, v10 | Not to be changed. |
| 7 | Real schools | Real school names appear only in the school directory (name, parish, type, place). Demo people belong only to invented schools: Demo High School, Demo Primary School, Demo Westmoreland High. | Owner, v10 (10 Dec) | Only with written permission from a real school. |
| 8 | Formats | Dates like "Monday 14 December 2026"; times like "7:44 am", Jamaica time; money like "J$1,500"; British spelling (colour, programme, enrol). | Owner, 8 Dec (dates in Jamaica time) and v10 | Tell Claude. |
| 9 | Privacy wording | "Designed to support the Data Protection Act 2020, pending attorney review". Never "compliant". | Owner, v10 | After the attorney's review. |
| 10 | Secrets | No secret in the browser, the code or the chat. Only the Supabase address and the public key are in the app. Keys go in server settings. | Owner, launch prompt | Not to be changed. |
| 11 | Fee wording | Never "Auxiliary" fee. The demo fee is "School fee 2026-2027 (DEMO)". | Owner, 9 Dec | Tell Claude. |
| 12 | Lunch | Removed everywhere (sections, alerts, stats). The lunch break on the timetable stays. | Owner, 11 Dec (recorded in `design/DEMO-FILE-NOTES.md`) | Tell Claude. |
| 13 | Honesty | Never show a feature as working before it works. Report test results exactly. | Owner, every prompt | Not to be changed. |

## B. Roles and signing in

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 14 | Roles | Four only: parent, student, teacher, school admin. Gate security, bus driver, Ministry Reports and separate Dean and Guidance logins are gone. | Owner, 14 Dec | Tell Claude. |
| 15 | Dean and guidance | Kept as extra powers on a teacher's account, not separate logins. They see the whole school's early warning. | Claude default, 14 Dec | Tell Claude. |
| 16 | Students | High-school students only (grades 7 to 13). Primary children have no account; their parent sees everything. | Owner, v5 and 14 Dec | Tell Claude. |
| 17 | Parents with children at two schools | One parent account covers all their children, at any school. | Owner, 14 Dec | - |
| 18 | First screen | Only "Who are you?". Google, Apple and email choices come after. | Owner, 9 Dec | Tell Claude. |
| 19 | Apple sign-in | Hidden. It needs a paid Apple Developer account. | Claude default, 8 Dec | Owner says yes and pays; then the switch `VITE_APPLE_SIGN_IN=on`. |
| 20 | Google sign-in | Hidden until the owner makes a free Google sign-in key and adds it in Supabase. | Claude default, 8 Dec | Owner makes the key; then `VITE_GOOGLE_SIGN_IN=on`. |
| 21 | Authenticator code | Required for admins and teachers at every sign-in. | Owner, 7 Dec | Tell Claude. |
| 22 | Sign-out after no use | Admins 15 minutes, teachers 30 minutes, students 24 hours, families 7 days. | Owner, 7 Dec | Tell Claude; set by the server per school. |
| 23 | "Shared computer, don't save" | A tick box on both sign-in tabs, including students (lab computers). | Owner, 7 Dec | Tell Claude. |
| 24 | Saved copies on the phone | Encrypted, wiped on sign-out, cleared after 7 days for everyone. Attorney to confirm. | Owner, 7 Dec | Tell Claude. |
| 25 | Our own rate limits | 120 changes a minute per person, tighter for some actions. GUESS. | Claude default, 7 Dec | Change after the pilot. |
| 26 | Supabase plan | Free plan for the pilot. A paid plan is needed before going beyond the pilot schools. | Owner, 7 Dec | Owner sets a budget. |
| 27 | Dependabot alerts | Settings file added. The owner must switch the alerts on in GitHub. | Owner, 7 Dec | Steps in `stage-6/OWNER-ANSWERS.md`, section 5. |
| 28 | Build | The smaller Preact build. | Owner, 7 Dec | Tell Claude. |
| 29 | Font | The phone's own font. No web fonts. | Owner, 7 Dec | Tell Claude. |

## C. Academics

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 30 | Releasing marks | Marks stay hidden until the teacher taps "Release marks". The release is logged. | Owner, 7 Dec | Tell Claude. |
| 31 | How marks show | Percentage and letter, for example "85% · A". Each school's admin sets its own scale. | Owner, 7 Dec | School admin: More, School settings, Grading scale. |
| 32 | Standard grading scale | A from 80%, B from 70%, C from 60%, D from 50%, U below. GUESS. (The v10 report says the demo file uses a different A+ to F- default; not sure which the owner prefers.) | Claude default, 7 Dec | School admin, or tell Claude. |
| 33 | Incident types | A list the school admin edits. Now: Behaviour, Lateness, Bullying, Injury, Health, Uniform, Other. | Owner (editable list), 7 Dec; the seven words are a Claude default | School admin: More, School settings, Incident types. |
| 34 | Merit reasons | Six: Excellent work, Big effort, Helping others, Good conduct, Leadership, Most improved. 1, 2 or 3 points. Teachers give points; the admin sees totals by class. | Drafted by Claude, approved by owner, 14 Dec | Tell Claude. |
| 35 | Early warning: who sees it | School admin: the whole school. Teachers: their form class (or the classes they teach). Parents and students: no. | Owner (admin), 14 Dec; the rest Claude default | Tell Claude. |
| 36 | Early warning: attendance | Under 90% this term. Present and late count as attending; excused days are left out. | Claude default, 14 Dec | Tell Claude. |
| 37 | "Marks down" | A drop of 5 percentage points or more between a student's two latest released marks in the same subject. A student is listed when this happens in 2 or more subjects. | Owner asked Claude to pick "what is best", 14 Dec; Claude chose 5 points | Tell Claude. |
| 38 | SBA stages | 4 stages by default: Plan and topic, Collect information, First draft, Final copy. A teacher can rename, remove, or add up to 8. | Claude default, 14 Dec | Teacher, per SBA. |
| 39 | What to study | A test date, 1 to 12 topics, an optional note. Parents get one in-app alert. No email or text. | Claude default, 14 Dec | Tell Claude. |
| 40 | "This term" | The term that contains today; in a holiday, the term that ended last. | Claude default, 14 Dec | Tell Claude. |
| 41 | Term dates 2026-27 | 7 Sep to 18 Dec, 4 Jan to 31 Mar, 12 Apr to 2 Jul. GUESS, not checked against the Ministry calendar. | Claude default, 10 Dec | Owner gives the real dates. |
| 42 | Absence notes | Typed reason only. Photos off for every school. A school admin can switch photos on only after the attorney's sign-off is recorded. | Owner, 7 Dec | Steps in `stage-6/OWNER-ANSWERS.md`, section 9. |
| 43 | Class position | Hidden ("Class position 4 of 32" is not shown). | Claude default, 8 Dec | Owner says yes or no. |
| 44 | Offline games (Brain Break) | In the demo file only, not in the real app. | Claude default (owner asked for them on 2 Nov, for the old demo) | Owner says if the real app needs them. |

## D. Fees

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 45 | Online payments | Off. Payments are recorded at the office ("Pay at the bursary"). | Owner, 7 Dec | Owner picks a provider and budget. |
| 46 | Voiding a payment | School admin only, with a written reason, logged, and the principal is told. | Owner, 7 Dec | Tell Claude. |
| 47 | Receipts | Numbered in order per school (for example DHS-000016). Amounts kept exactly, in cents. | Claude default, 10 Dec | Tell Claude. |

## E. Bus and map

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 48 | Bus tab | Map only until buses have GPS trackers. No driver role. The tab opens the map of Jamaica on the user's parish, with their school and other schools, and says: "Live bus tracking will appear here once your school's buses have GPS trackers." | Owner, 14 Dec | Owner chooses a tracker and budget. |
| 49 | Bus is optional | Most students will not use it. | Owner, 12 and 14 Dec | - |
| 50 | Map pictures | Free OpenStreetMap for the pilot, within its usage rules. A provider is needed before many schools use it. | Owner, 7 Dec | One line in `app/src/lib/tiles.ts`, after the owner picks a provider. |

## F. Look and feel

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 51 | Colours | Neutral: white or true black, greys, thin lines. Colour only for status: green done or present, orange due soon or late, red overdue or absent. No gradients, no rainbow tiles. (16 Dec: the owner asked for some calm colour; see decisions 88 to 95. Status colours still mean only status; the Night page is no longer true black.) | Owner, 14 Dec | Tell Claude. |
| 52 | Accent | One green accent for main actions. | Claude default, 14 Dec (V12.1) | Tell Claude. |
| 53 | Dark mode | On. It follows the phone's setting. | Owner asked for it, 14 Dec; "follows the phone" is a Claude default | Tell Claude if a switch in the app is wanted. |
| 54 | Emoji | None on the screens; thin line icons instead. | Claude default from the owner's "old-fashioned emoji", 14 Dec | Tell Claude. |
| 55 | Timetable | A Monday to Friday strip, then that day's lessons as rows, the current lesson marked "Now". A plain week grid is still there. | Claude default from owner's feedback, 14 Dec | Tell Claude. |
| 56 | Layout | Titles, greetings, empty screens and sign-in centred. Lists left-aligned so they are easy to read. | Claude's reading of "center everything", 14 Dec | Tell Claude. |
| 57 | Motion | Short and calm, no bouncing lists. Reduce Motion on the phone is respected. | Claude default, 14 Dec | Tell Claude. |
| 58 | Logo | The current artwork is kept. Only a 384 px copy exists. | Owner, v10 | Owner sends a sharper file (at least 1024 px). |

## G. Messages, alerts and outside services

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 59 | Text messages (SMS) | Off. | Owner, 7 Dec | Owner picks a provider and budget. |
| 60 | Alerts | In-app alerts. WhatsApp share links that open the staff member's own WhatsApp. Lock-screen alerts built but off. | Owner, 7 Dec | Lock-screen set-up steps in `stage-6/OWNER-ANSWERS.md`, section 13. |
| 61 | Lock-screen wording | "You have a new alert" only, no names. Attorney to confirm. | Claude default, 7 Dec | After the attorney. |
| 62 | Email | No email service. The free built-in sender is for sign-in only. | Claude default, 9 Dec | Owner picks a provider. |
| 63 | AI help | Off in the real app until an AI provider and budget are chosen and the attorney agrees to student data going to it. (The owner asked for fully AI support on 1 Nov, with questions it cannot answer sent to info@stevenscalesolutions.com.) | Claude default, 8 Dec | Owner picks a provider and budget; attorney agrees. |
| 64 | Consent wording | Kept as written, marked "Attorney to confirm". | Owner, 7 Dec | After the attorney. |
| 65 | Data-request reply deadline | Left blank: "Attorney to confirm. [Owner to fill in]". No guessed number. | Owner, 7 Dec | After the attorney. |
| 66 | Hosting (when it is time) | The free guide is for Cloudflare Pages. | Claude default, 8 Dec (`stage-7/DEPLOY.md`) | Owner chooses; Hostinger is "not now". |
| 67 | Backups | Weekly while there is only demo data; daily once there is real data. GUESS. | Claude default, 8 Dec | Owner decides. |

## H. Replaced decisions (kept for the record)

| # | Old decision | Replaced by |
|---|---|---|
| 68 | Gate security role with a visitor log (owner, 1 Nov; v7 and v8 plans, 9 Dec) | Removed, owner, 14 Dec. |
| 69 | Bus driver role; live bus map for parents every 20 seconds; drivers' code once per phone for 30 days; drivers never signed out on route (owner, 7 Dec) | No driver, map only, owner, 14 Dec. |
| 70 | Ministry view (launch prompt) | Removed from sign-in, 14 Dec (four roles only). Some Ministry screens are still in the code; not sure if they will be deleted. |
| 71 | Six design choices: #8C8675 field borders, no dark mode, crest placeholder, quiet blue demo strip, 72 px driver buttons, no slogan (owner, 8 Dec) | Design v2 stopped the same day; dark mode added 14 Dec; tagline added 14 Dec. |
| 72 | "Keep my design": pastel blue and lilac, glass, drag-able glass tab bar (owner, v3 to v10, 8 to 10 Dec) | Neutral, calm look, owner, 14 Dec. |
| 73 | Emoji drawn by each phone (owner, 9 Dec) | No emoji on screens, 14 Dec. |
| 74 | Bus zone alert ("Set my zone", kept only on the phone) | On hold with live tracking, 14 Dec. Not sure if the code is still there. |
| 90, 91, 93, 96, 97, 98, 99, 100, 103 | One hue per area, solid role and shortcut colours, area washes, the sign-in wash, the hero's champagne rim and glow, and the V19 coloured light (16 to 23 Dec) | One flat page and one accent, owner's master prompt Stage 2, 25 Dec (decisions 126, 128, 130). |

## I. Plan approval (Tuesday 15 December 2026)

The owner replied "go" to the plan in `docs/PHASES.md` (step 0) with no changes. So the suggested default is in use for every open question until the owner answers it, including:
- Q28 look style: decided after seeing the three step 2a mock-ups (default A).
- Q29 school colour: no, green for every school.
- Q30 time-of-day tint and landscape lines: off.
- Q31 family sign-in: 7 days; on phones, PIN or Face ID after 5 minutes away.
- Q32 paid Supabase plan: no, stay free.
- Q33 email or text service: none; the admin hands over codes in person.
- Q34 Higgsfield: spend nothing.
- Q35 Turnstile key: off on the live app until the owner creates one; on in tests.
- Q36 downloads: none in this plan.
- Q37 PIN with no signal: off.
- Q28 answered Tuesday 15 December 2026: "mix B And C and continue". The mix is written down in `docs/design/STEP2-MIX-BC.md`. Because the owner said "continue", the Home check runs alongside the rest of step 2b rather than blocking it: Home pictures are sent first, and later screens are adjusted if the owner asks.

## J. Step 4c (Wednesday 16 December 2026)

The owner asked: "okay for the permission slips after they click yes or no there needs to be a section for them to sign digitally and whats not done yet do them" (word for word in `SPEC.md`).

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 75 | Signing a permission slip | After Yes or No, a "Sign" section: draw with a finger or mouse (optional), type your full name, tick "I am the parent or guardian of <child>", then "Sign and send". Nothing counts until signed. | Owner asked for signing, 16 Dec; the details are a Claude default | Tell Claude. |
| 76 | Signing without drawing | The typed full name alone is a signature, for everyone (not only keyboard or screen reader users), and the screen says so plainly. The teacher sees "Signed with the typed name (no drawing)". Making drawing required would shut out people who cannot draw. | Claude default, 16 Dec | Tell Claude if a drawing must be required for sighted mouse or touch users. |
| 77 | How the drawing is kept | As stroke data (whole-number points in a 320 by 120 box, at most 40 strokes, 1,200 points, 16 KB), checked number by number on the server; drawn back as lines. No picture file is made, uploaded or opened. Safer than an image: nothing to decode, and the server can check it exactly. | Claude default, 16 Dec | Tell Claude. |
| 78 | Changing a signed answer | Allowed up to the answer-by date, and only by signing again (the new signature replaces the old one; the audit log keeps every version). A first answer is still accepted after the answer-by date, up to the day itself, as before. | Claude default, 16 Dec | Tell Claude. |
| 79 | Old answers | Answers given before signing existed did not have a signature, so they were removed when signing was added (only demo and test data existed). | Claude default, 16 Dec | Not to be changed. |
| 80 | Calendar dot colour | The brand green (`accent`: #0b6b4f by Day, #3ccf8e by Night), 6.9:1 and about 10:1 against the card, so it passes the 3:1 rule for shapes. White on the chosen day. The dot is decoration only; the day's spoken name says how many things are on it. | Owner ("a little green dot"), colour token Claude default, 16 Dec | Tell Claude. |
| 81 | Excel files in the import | .xlsx files are read (the first sheet only), using fflate 0.8.3 (a small MIT zip library, pinned; 0.8.4 was only 9 days old, so not used) and our own sheet reading. The npm `xlsx` package is not used. Older .xls files are not read: save as .xlsx or CSV. A formula anywhere in the sheet refuses the file (paste values only). | Claude default, 16 Dec | Tell Claude. |
| 82 | Parents and children in one file | Allowed: a parent row may name a child from the same file. Students are made first, then parents, whatever order the rows are in. All or nothing: if one account fails, every account of that import is taken back and the admin is told to try again. | Claude default, 16 Dec | Tell Claude. |
| 83 | Term report download (Q36, for reports only) | A PDF for parents and for staff who teach the child (and the admin), after "Confirm it's you", released reports only, each download recorded. Students read and print only. Made by our own small PDF writer: no package. Class marks and people lists still have no download (the rest of Q36 is open). | Owner ("whats not done yet do them"), details Claude default, 16 Dec | Tell Claude. |
| 84 | Sharing a set-up code by WhatsApp | Each code (one at a time, and each slip after an import) has "Share by WhatsApp": a free wa.me link that opens WhatsApp with the message filled in; the admin chooses the chat and presses send. The message holds only the first name, the code, the set-up address and the last day (for a student also the school code, not the student number). With a Jamaican mobile number on the invite it opens that chat; without one WhatsApp asks which chat. ScholarHelm sends nothing itself. | Owner ("whats not done yet do them"), details Claude default, 16 Dec | Tell Claude. |
| 85 | Sending a set-up code by email | Through Resend, from the `send-setup-code` Edge Function, only to the address the account signs in with (never a student). Off until the owner sets the Edge Function secrets `RESEND_API_KEY` and `SETUP_EMAIL_FROM` (and `APP_ORIGINS` has the app's https address). While off, the button is hidden and the screen says codes are handed over in person, by WhatsApp or on a printed slip. No SMS: there is no free service. The code is never stored (only its hash) or logged. | Owner ("whats not done yet do them"), details Claude default, 16 Dec | Set the secrets to switch it on; remove `RESEND_API_KEY` to switch it off. |
| 86 | Jamaican phone numbers | +1 876 and +1 658 are both accepted in the people import and on invites (658 has been an overlay of 876 since 2018). Spaces, dashes, dots and brackets are fine; a missing +1 is added. Other area codes are refused there. Profile phone numbers already took any international number. WhatsApp links already took both. | Owner ("whats not done yet do them"), 16 Dec | Tell Claude. |
| 87 | Signing in the demo | The demo's permission slips use the same Sign section as the real app. The answer stays on the phone showing the demo; nothing is sent anywhere. | Owner ("sign digitally"), 16 Dec | Tell Claude. |

## K. A calm colour layer, V16 (Wednesday 16 December 2026)

The owner asked: "okay the file i sent so you can use things from it as example use it to add some colors to this app make sure its neutral and not over the place" (word for word in `SPEC.md`). The palette, contrast figures and pictures are in `design/COLOUR-V16.md`.

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 88 | Where the colour comes from | One direction from Jamaica's own world, muted and dusty: hill green (the brand green), sea teal, sun ochre, clay, sand. Only colour tokens and small tinted surfaces change; layout, logo and spacing stay as approved. Every colour is a named token, in the app and the demo. | Owner asked for colour, Claude chose the palette, 16 Dec | Tell Claude. |
| 89 | Colour roles | Named roles from the design file the owner sent: canvas `#f4f2ee` / `#0e100f`, panel `#fffdfa` / `#181a19`, accent `#0b6b4f` / `#3ccf8e`, accent hover `#095c44` / `#62dba4`, accent muted (the green at 16%), text primary `#14161a` / `#f2efe8`, text secondary `#5f6670` / `#9a9fa6` (Day / Night). | Claude default, 16 Dec | Tell Claude. |
| 90 | One hue per area | Marks and academics sun ochre, attendance hill green, homework and learning sea teal, messages and notices clay, calendar, slips and meetings sand. The same everywhere. Home, Settings, People, Fees and the Bus stay neutral. | Claude default, 16 Dec | Tell Claude. |
| 91 | Where an area's hue shows | Only on small icon chips (whisper tint, icon in the deeper shade) and on the small uppercase labels above a group. Never on text blocks, buttons or whole cards. At most about four hues on a screen. | Claude default, 16 Dec | Tell Claude. |
| 92 | Night page | A deep off-black tinted toward the hills (`#0e100f`), cards `#181a19`. Not pure black any more (the design file's rule). This replaces "true black" in decision 51. | Claude default, 16 Dec | Tell Claude. |
| 93 | The hero card | Stays black with the champagne rim in Day and Night; its faint glow low on the left is sea teal instead of green. | Claude default, 16 Dec | Tell Claude. |
| 94 | Accent muted and the focus ring | Accent muted sits behind the selected tab's icon and edges a tappable card under a mouse. The keyboard focus ring is the green accent itself (it was the ink colour), because a whisper-level ring would fall below the 3:1 a focus ring needs. | Claude default, 16 Dec | Tell Claude. |
| 95 | No page gradient | The page stays one flat colour. A faint warm gradient was allowed "at most", but it would sit behind text and the automatic contrast check cannot measure text on a gradient. | Claude default, 16 Dec | Tell Claude. |


## L. Colour you can see, V17 (Wednesday 16 December 2026)

After V16 the owner said: "and the app is still white and blank" (word for word). V17 keeps the V16 hues and makes them clearly visible, calm and premium. Palette, contrast and pictures: `design/COLOUR-V17.md`.

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 96 | How strong the colour is | Confident in icons, round actions, the sign-in header and a few summary cards; everything else stays neutral. This replaces "whisper tint only" in decision 91. | Owner asked, Claude chose, 16 Dec | Tell Claude. |
| 97 | Role colours on "Who are you?" | Solid chips with a white glyph: Parent clay, Student sea teal, Teacher sun ochre, School admin hill green. | Claude default, 16 Dec | Tell Claude. |
| 98 | Sign-in header | A soft sea-green wash (`#e2ede8` Day, `#15211d` Night) behind the logo, app name and tagline, flat behind the text and fading into the page below it. The only gradient in the app, and no text sits on it. This narrows decision 95 (no page gradient) to "no gradient behind text". | Claude default, 16 Dec | Tell Claude. |
| 99 | Quick actions on Home | Solid circles in their area's colour with a white glyph; actions with no area (Fees, Invite) are graphite. | Claude default, 16 Dec | Tell Claude. |
| 100 | Summary cards on Home | A light wash of their area (children's attendance cards, the admin's attendance tiles, the teacher's form class, a student's merit points). Numbers that are not a status take the area's deeper shade; status numbers keep red, amber or green. | Claude default, 16 Dec | Tell Claude. |
| 101 | Selected tab and chosen calendar day | The selected tab's icon is the green accent on a solid pale-green pill. The chosen day in the calendar is sand with white text (it was black); the green event dots stay. | Claude default, 16 Dec | Tell Claude. |
| 102 | The page itself | Unchanged: warm ivory by Day, deep hill-tinted off-black by Night. A tinted page as well would have put colour everywhere. | Claude default, 16 Dec | Tell Claude. |

## M. The light, and moving between screens, in the real app (V19 and V20, Wednesday 23 December 2026)

The owner approved V20 in the demo and said "Add to real app", then "EVERYTHING IM DOING YOU ADD TO THE APP" (word for word). Details: `CHANGES-2026-12-23.md`; pictures: `design/v20-app/`.

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 103 | The V19 light in the real app | The same four hues as the demo, but softer (about half to two thirds of the demo's strength; the demo's green and teal are also a fifth softer now), and the secondary text, the area shades and the status text (green, orange, red) a step deeper by Day, so every line of text stays at 4.5:1 or better where the light is strongest, by Day and by Night. | Claude default, 23 Dec | Tell Claude. |
| 104 | Glass cards are not blurred | Cards are translucent with a light edge and a soft shadow, but nothing behind them is blurred: the light is soft enough that a blur would not show, and scrolling stays smooth on low-cost phones. The bars and the back button are blurred. | Claude default, 23 Dec | Tell Claude. |
| 105 | Open from the card, close back into it | Every screen change that starts from a tap on a card, row, tile or round action opens out of it (640 ms); going back by any route shrinks into it (560 ms) with a short accent glow. Tabs, sign-out and typed addresses change without zooming. The full-screen bus map does not zoom. | Owner asked, Claude chose the details, 23 Dec | Tell Claude. |
| 106 | Where the back button is and what it does | Top left of the bar on every screen that is not a tab, on the sign-in steps after "Who are you?" and in sheets with only "Done". It does the screen's own back first, then the last screen of this visit, then the page above; it never leaves the app. Top back links that it repeats are hidden. | Owner asked, Claude chose the details, 23 Dec | Tell Claude. |
| 107 | A Reduce motion switch in Settings | Added to Display and data saver, as in the demo. With it on (or the phone's Reduce Motion), nothing zooms or slides and the light holds still; the back button stays. | Claude default, 23 Dec | Tell Claude. |
| 108 | The route line and bus on the real map | Not added. The real Bus tab is "map only for now" (owner, 14 December) and decision 48 keeps the live bus off until the buses have GPS trackers, so there is no route or bus position to draw. The demo keeps them as a picture of what is coming. | Claude default, 23 Dec | Say "show the routes on the real map" (needs the route stops opened to families) or "trackers are in". |
| 109 | **Standing rule: the real app and the demo together** | Every change the owner asks for goes into the real app as well as the demo, in the same round, unless the owner says it is for the demo only. Anything that cannot go into the real app yet is written down with the reason. | Owner, 23 Dec ("EVERYTHING IM DOING YOU ADD TO THE APP") | Tell Claude. |

## N. The preview at the school you pick (Friday 25 December 2026)

The owner asked for the preview to "function as if the app is live" at the school the student picked, with the bus mapped in that school's parish. Details: `CHANGES-2026-12-25.md`; checklist: `DEMO-COVERAGE.md`; pictures: `design/v21-live/`.

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 110 | The preview opens on "Find your school"; every role then uses that real school | The internal school records take the real school's name, crest initials, parish, address and level. The other school of the same level is the nearest one in that parish. Invented people belong to the picked school. This replaces the earlier rule that real schools carry no invented people, for the preview only | Owner, 25 Dec | Tell Claude. |
| 111 | The live bus in the preview | Routes are built from the bundled OpenStreetMap roads inside the school's parish and end at the school. The moving bus, My zone and the zone alert are on in the preview. This overrides "map only until GPS" for the preview only; the real app stays map only (decision 108) | Owner, 25 Dec | Tell Claude. |
| 112 | Sign-in in the preview matches the real app | Email or school code + student number, a password (15+ characters), a Test Inbox for links, set-up codes and an authenticator for staff. Every test account uses the password ScholarHelm-2027-JA. No automatic sign-out | Claude, from the audit, 25 Dec | Tell Claude. |
| 113 | Privacy notice in the preview | Shown as a "Before you start" card on Home until read, rather than blocking the app as the real app does, so testers can move between accounts | Claude default, 25 Dec | Tell Claude to block the preview as the real app does. |
| 114 | Tabs in the preview | Kept as they are for now (they differ from the real app's); the real app's screens are reached from Overview, Home and Settings. Changing the tab bars is next | Claude default, 25 Dec | Tell Claude. |
| 115 | The real app | No change: it already uses the person's own school and opens the map there | Claude, 25 Dec | – |

## O. The missing pieces, in the preview and the app (Saturday 26 December 2026)

The owner asked: "Build missing pieces". Details: `CHANGES-2026-12-26.md`; checklist: `DEMO-COVERAGE.md`; pictures: `design/v22/`.

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 116 | Tabs in the preview now match the real app | Parent: Today, Attendance, Bus, Messages, More. Student: Today, Timetable, Homework, Bus, Me. Teacher: Today, Register, Classes, Messages, More. Admin: Today, Attendance, People, Alerts, More. Primary parent: Today, Progress, Attendance, Messages, More. Primary teacher: Today, Register, Progress, Messages, More. Primary admin: Today, Overview, People, Alerts, More. Replaces decision 114 | Owner's request, Claude's layout, 26 Dec | Tell Claude. |
| 117 | Students keep a Bus tab in the preview | The real app's student tabs are Today, Timetable, Homework, Notices, Me. The coordinator asked to keep a Bus tab for high-school students, so in the preview Bus takes the Notices place and Notices moves into Me. The real app is unchanged | Owner's request, 26 Dec | Tell Claude to put Notices back as a tab (the preview), or to add Bus to the real app's student tabs. |
| 118 | Primary schools have no bus, so primary Alerts has no Bus SOS | Real app: the Alerts screen leaves out the Bus SOS section at primary schools. Preview: primary Alerts shows reported messages, data requests and absence notes waiting; the emergency broadcast goes to parents and staff only | Claude, from decision "primary has no bus", 26 Dec | Tell Claude. |
| 119 | Ideas not in the app yet | Billing, Transport, Gate, the Assistant, Brain Break and the other preview-only tools are no longer on the main tabs or Home. They are kept in the code and open from Settings, "Ideas not in the app yet" | Owner's request, 26 Dec | Tell Claude which idea to bring back onto a tab. |
| 120 | Term reports in the preview start in three states | In the form class of the teacher test account (11B), reports start as Released, Draft or Not started. The test family's children start Released, so the report PDF can still be opened. Every other class starts Released | Claude default, 26 Dec | Tell Claude. |
| 121 | "Opened by" in the preview | Counts the opens on the testing phone, plus the other families' opens as their phones would report them (a simulated share that grows over the first hours). Labelled as people or families, never names | Claude default, 26 Dec | Tell Claude. |
| 122 | Robot check (Turnstile) | The real app has the code, switched on only when `VITE_TURNSTILE_SITE_KEY` is set (open question 35). With no key it is off, and the preview does not pretend to show it | Claude, 26 Dec | Create the free Cloudflare key and give it to whoever hosts the app. |

## P. Launch answers and a clean, professional design, Stage 2 (Friday 25 December 2026)

The owner sent the master prompt of 25 December 2026 for the App Store and Google Play ("MAKE NO MISTAKE") and answered its Stage 1 questions, word for word: "1. Keep Bus Driver and Gate Security hidden on "Who are you?" for launch. 2. Keep "Ideas not in the app yet" hidden for launch. 3. Keep my real logo on the welcome screen, and make sure the other helper finishes cleanly before you edit so nothing clashes. Go ahead with Stage 2." The full prompt is in `SPEC.md`. Details: `CHANGES-2026-12-25-stage2.md`; pictures: `design/v23/`.

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 123 | Bus Driver and Gate Security on "Who are you?" | Hidden for launch, in the preview and the real app. Their code stays, so they can be switched on in an update once schools are on board | Owner, 25 Dec | Tell Claude to show them. |
| 124 | "Ideas not in the app yet" | Hidden for launch: the preview keeps them behind the one Settings row of that name (decision 119); none of them is in the real app | Owner, 25 Dec | Tell Claude which idea to build into the real app. |
| 125 | The logo on the welcome screen | The real ScholarHelm JA logo picture, as it is, with no gradient, tint or glow behind or around it (a neutral shadow only) | Owner, 25 Dec | Send a new logo file. |
| 126 | The page | One flat, slightly warm neutral: `#f5f5f3` by Day, `#0f1412` by Night, on every screen, sign-in and welcome included. No coloured light, no drift, no grain, no colour blobs. **Replaces the V19 light (decision 103 and the demo's V19 of 16 December), the sign-in wash (98), the page colours in 89, 92 and 102, and the light holding still in 107** (the Reduce motion switch itself stays) | Owner's master prompt, Stage 2, 25 Dec | Tell Claude. |
| 127 | Cards and bars | Cards stay frosted glass with a faint edge and a soft shadow, so they still read as cards on the flat page (decision 104 still stands). The tab bar and top bar stay frosted but are now nearly solid (90%) in the preview, so their labels read over anything scrolling beneath; the tab bar's white sheen is gone | Claude, from the prompt, 25 Dec | Tell Claude. |
| 128 | One accent | The brand green (`#0b6b4f` by Day, `#3ccf8e` by Night) is the only accent: primary buttons, the selected tab, links, focus rings, the role icons on "Who are you?", the round shortcuts on Home and the icon chips (green on its pale pill). In the real app the old ink colour for links, plain buttons and text box focus is now the green too. Small labels and big numbers are neutral grey or ink. **Replaces the area hues and their uses (decisions 90, 91, 96, 97, 99, 100 and the sand calendar day in 101)**; the green pill behind the selected tab (101) stays | Owner's master prompt, Stage 2, 25 Dec | Tell Claude. |
| 129 | Parish badges | One neutral style for all 14 parishes in the preview: soft grey (`#e7e7e4` Day, `#272c2a` Night) with ink text. The real app's parish list never had coloured badges | Owner's master prompt, Stage 2, 25 Dec | Tell Claude. |
| 130 | The hero card | One flat dark colour with a neutral hairline; no champagne rim, sheen or glow, and its small label is neutral grey, not gold. The school name under the greeting is neutral grey too. **Replaces decision 93** | Claude, from the prompt, 25 Dec | Tell Claude. |
| 131 | Status colours | Only for meaning: green good or present, orange late or warning, red absent or urgent. In the preview they are a step deeper by Day so the words read at 4.5:1 or better; count badges are a deeper red with white numbers (5.4:1). Grades in the preview: A and B green, C neutral, D orange, E and F red (no blue or teal) | Claude, from the prompt, 25 Dec | Tell Claude. |
| 132 | Contrast | Measured from the real pixels on the main screens of every role, Day and Night, preview and real app: body text 4.5:1 or better, large text 3:1 or better, text box edges 3:1 or better. To get there: grey text by Night in the preview is lighter (`#9a9fa6`), text boxes in the preview have a visible edge (`#858a91` Day, `#6b7278` Night), the real app's text box edge by Night is lighter (`#6b7278`), unselected tab names by Day are a step deeper. Buttons are told apart by their label and shadow, not an edge | Claude, from the prompt, 25 Dec | Tell Claude. |
| 133 | No decorative gradients | None on backgrounds, buttons, cards, badges or the hero. Kept because they do a job: the map's own drawing (roads, routes, zones), the fade at the edge of a row of chips that scrolls sideways, the loading shimmer, and the striped "cancelled" lesson | Claude, from the prompt, 25 Dec | Tell Claude. |
| 134 | Stage 3 go-ahead | The owner said "start" for Stage 3 ("Motion and micro-interactions") on 25 December 2026. Only Stage 3 was done; Stage 4 waits for "next" | Owner, 25 Dec | Tell Claude. |
| 135 | Two curves only | `--ease` = `cubic-bezier(0.32, 0.72, 0, 1)` for movement and fades; `--spring` = `cubic-bezier(0.34, 1.36, 0.64, 1)` for small pops (the selected tab's pill, checkmarks, badges, a pressed button returning, the segmented control's thumb). Every older curve (`ease`, `ease-out`, `linear`, `cubic-bezier(.22,.9,.24,1)` in V20, the old app spring `0.2, 0.8, 0.2, 1` and the rest) is changed to one of these, in the preview (a build step rewrites the older layers) and the real app. Endless loops (loading shimmer, the bus pulse) use `--ease` too | Claude, from the prompt, 25 Dec | Tell Claude. |
| 136 | Transform and opacity only | Only `transform` and `opacity` (and the separate `scale`, `translate`, `rotate`) are ever animated. Things that used to animate their colour, shadow, height or width now either change at once or fade a layer in or out: a pressed row fades in a grey layer; a switch fades in its green; the top bar's hairline fades in; the tab bar's pill fades and pops; rows that open in place fade in, and what is below slides down (transform) instead of the height growing; rings are uncovered by a turning mask instead of the line growing; bars grow by `scaleX`. Text colour on tabs and segments, hover colours on a computer, and a few positions (the preview's bus sheet moving up, the sheet-open page corner) now change at once | Claude, from the prompt, 25 Dec | Tell Claude if any of these should move. |
| 137 | V20 open-from-card keeps `clip-path` | The screen still opens out of the card you tapped and closes back into it. Its reveal stays a `clip-path` (the prompt allows this if it performs): measured in headless Chromium on the build machine (no graphics card), frames during open and close have a median of 16.7 ms at normal speed and at 4 times CPU slow-down, in the preview and the real app; the few long frames are the new screen being built at the tap, not the movement. Changed in it: the curve is `--ease`, the ghost no longer animates its corner radius, the screen behind no longer blurs, and the card you come back to settles with a small spring instead of a shadow glow | Claude, from the prompt, 25 Dec | Tell Claude. |
| 138 | Screen changes | A new screen fades and rises 8 px over 0.3 s; going back it settles down 8 px instead (the reverse). Its parts arrive 50 ms apart, at most 6 staggered (0 to 250 ms); 0.6 s later every delay is removed, so later taps never wait. In the preview the movement is on the screen's parts, not the screen itself, so the message composer and other fixed parts stay put | Claude, from the prompt, 25 Dec | Tell Claude. |
| 139 | Press | Rows (lists, settings rows, conversations, sheet buttons, roster rows) go grey while pressed: `#d1d1d6` by Day, `#3a3a3c` by Night, no shrinking. Buttons and cards scale to 0.97 over 0.12 s and return with `--spring`. With Reduce Motion nothing scales in the real app (as before) | Claude, from the prompt, 25 Dec | Tell Claude. |
| 140 | Numbers, rings and bars | Attendance percentages and marks count up once over 0.6 s on `--ease`, ending on the exact number, the first time their screen shows in a visit; rings and bars draw once. Screen readers hear only the final number | Claude, from the prompt, 25 Dec | Tell Claude. |
| 141 | Sheets | Sheets slide up from the bottom with `--ease` while the dim fades in, and close with a swipe down (in the real app from the handle or title bar; in the preview from anywhere on a bottom sheet that is scrolled to its top, not on a button or field, and full-screen panels from their title bar). In the real app every confirm box is now a bottom sheet on phones (it was a centred box); on a computer it stays centred. Bottom sheets sit clear of the home bar, and the top bar clears the phone's notch (`env(safe-area-inset-*)`) | Claude, from the prompt, 25 Dec | Tell Claude. |
| 142 | Reduce Motion | On when the phone asks for less motion or Settings > Reduce Motion is on, and it reacts at once when either changes. Final states show straight away, nothing loops, layout is unchanged. In the preview the Settings switch shows "On, because your phone asks for less motion" and cannot be turned off while the phone asks | Claude, from the prompt, 25 Dec | Tell Claude. |
| 143 | In the background | While the app is hidden, every looping animation is paused and nothing transitions; it carries on when the app is back. The preview's bus simulation keeps its clock running but does not animate while hidden | Claude, from the prompt, 25 Dec | Tell Claude. |
| 144 | Two fixes from the Stage 2 check | (a) After "Send to Every Parent's Phone" on the teacher's Register the tab bar no longer stays hidden (the message box kept the "typing" state after sending). The tab bar still hides while the keyboard is up, as the owner designed; tapping off the box brings it back. (b) The admin's "Directory problems" sheet now fits the screen: its list scrolls inside it, Cancel stays at the bottom, and it closes cleanly (also by a swipe down), so nothing is left over the tab bar | Claude, 25 Dec | Tell Claude. |

## Q. Parish, school and the real Jamaica map, Stage 4 (Saturday 26 December 2026)

The owner said "next" for Stage 4 of the master prompt ("PARISH, SCHOOL AND THE REAL JAMAICA MAP") on 26 December 2026. Details and tests: `CHANGES-2026-12-26-stage4.md`.

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 145 | Stage 4 go-ahead | The owner said "next" for Stage 4 on 26 December 2026. Only Stage 4 was done; Stage 5 (bus routes and stop names) waits for "next" | Owner, 26 Dec | Tell Claude. |
| 146 | The map stays as it is | The preview keeps its bundled offline Jamaica map; the real app keeps its free OpenStreetMap tiles (decision 19 in the open questions). No Google Maps, no switch to tiles in the preview | Owner's master prompt, 26 Dec | Tell Claude; a switch to tiles is asked first. |
| 147 | Every map opens on your own school | Centred on the school at street zoom (about 1,100 m across in the preview, zoom 16 in the real app) with the school's full name; pinching out shows the parish, then the whole island; only that school is drawn. In the preview the Bus tab no longer starts on the whole route and then follows the bus after 2 seconds: "Follow bus" does that when tapped. In the real app zoom now goes out to 7 (it stopped at 9) | Owner's master prompt, 26 Dec | Tell Claude. |
| 148 | Two schools | A parent with children at two schools switches between exactly those two (chips in the preview, a switch on the real app's Bus sheet); no other school can be chosen there | Owner's master prompt, 26 Dec | Tell Claude. |
| 149 | Picker steps in the real app | Parish, then "Primary or high school?", then the school. Primary includes all-age, primary and junior high, infant and prep schools; High includes high and secondary. A school with no recorded level is listed under both in an "Other schools" group, so nobody is locked out of signing in | Claude, from the prompt, 26 Dec | Tell Claude. |
| 150 | No pin and approximate pins | A school with no pin is listed with "Location not confirmed", gets no pin and no guessed position (preview: Cairn Curran Primary and Chantilly Primary, Westmoreland; its map shows the parish). Approximate pins (136 in the preview) say "Approximate location". In the real app a pin the school admin places is exact | Owner's master prompt, 26 Dec | Send the right position, or tell Claude a pin is exact. |
| 151 | School names fixed (only where the right name was clear) | Old name to new name: "port Antonio infant" to "Port Antonio Infant" (Portland); "Caribbean School Of Architecture" to "Caribbean School of Architecture"; "Fundaciones preparatory" to "Fundaciones Preparatory"; "Professional Development Institute (Girl's Town)" to "Professional Development Institute (Girls' Town)"; "time and patience basic school" to "Time and Patience Basic School" (St. Catherine); "Juan De Bolas Primary" to "Juan de Bolas Primary"; "Salvation Army school" to "Salvation Army School" (St. Elizabeth); "Junction Kinder-prep" to "Junction Kinder-Prep"; "St Christophers' School for the Deaf" to "St. Christopher's School for the Deaf" (St. Ann); "Georgia basic school" to "Georgia Basic School" (St. Thomas); "Mt Lebanus Basic school" to "Mt. Lebanus Basic School"; "Savanna La Mar Infant School" to "Savanna-la-Mar Infant School" and "Savanna La Mar Primary School" to "Savanna-la-Mar Primary School" (Westmoreland); "St Hope Preparatory School" to "St. Hope Preparatory School"; "N.E.S.T Prep" to "N.E.S.T. Prep" (St. James). Only capitals, full stops, apostrophes and the hyphens of Savanna-la-Mar (the town's own spelling) changed; the old name stays in the data | Claude, from the prompt, 26 Dec | Tell Claude a fix is wrong. |
| 152 | School names NOT fixed (the right name is not clear) | [Owner to fill in: the right name for each] "Mt. Lebanus Basic School" (Lebanus or Lebanon?); "Gimme-me-bit Primary" (Clarendon; Gimme-me-Bit?); "Shar-mar Prep" (St. Ann); "The EXCEED Schools" (St. Catherine; capitals as the school writes it?); "Guys Hill High" and "Guys Hill Primary" (St. Catherine; Guy's Hill?); "St. Johns Primary" (St. Catherine; St. John's?); "Kings Primary" (Westmoreland; King's?); "Johns Hall Primary" (Clarendon; John's Hall?); "Johns Town Primary" (St. Thomas); "Boys Town All-Age" (Kingston; Boys' Town?); "Wolmer's Boys" (Kingston; full name?); "St. Hope Preparatory School" (is that the school's real name?) | Claude, 26 Dec | Send the right names. |
| 153 | Entries hidden from parent and student pickers (not schools) | Alpha Institute (Kingston); Caribbean School of Architecture; Institute of International Recognized Qualifications; Institute of Management Science; Professional Development Institute (Girls' Town); Vector Technology Institute; Vocational Training Development Institute (St. Andrew); All American Institute of Medical Sciences (St. Elizabeth); an unnamed "Pre-School" (St. Andrew). Already hidden before: an unnamed "School Building" (St. Andrew) and a repeated "Solid Base School" (St. Catherine). They stay in the data, marked not a school | Claude, from the prompt, 26 Dec | Tell Claude which to show. |
| 154 | Schools of unknown level kept but not in the Primary or High lists | These are real schools whose level the list does not give, so they are not put in a list by guessing: [Owner to fill in: Primary, High or neither for each] Adastra Gardens School; All Saints School; Carberry Court Special School; Caribbean Christian Centre for the Deaf (St. Andrew and St. James); Lister Mairgilby School; Quest Pre-School; Randolph Lopez School of Hope; School for Deaf & Jamaica Association for the Deaf; Saint Theresa of the Child Jesus Catholic Church & School; Salvation Army School; Jamaica Christian School for the Deaf; St. Christopher's School for the Deaf; Catherine Hall Special Education; Montego Bay Autism Centre | Claude, 26 Dec | Tell Claude each school's level. |
| 155 | Pins just outside their listed parish | 30 pins sit outside the simplified outline of the parish they are listed in; none was moved (most are on a border; moving them would be guessing). School (listed parish, pin falls in): Port Royal Primary, Wolmer's Boys, Wolmer's High School for Girls, Boys Town All-Age (Kingston, St. Andrew); Clan Carthy Primary (Kingston, St. Andrew); Castleton Primary & Junior High School, King Weston Primary (St. Andrew, St. Mary); St. Andrew Technical High (St. Andrew, Kingston); Guys Hill High, Guys Hill Primary, Troja Primary & Junior High (St. Catherine, St. Mary); Hydel Prep, Cassava River Primary (St. Catherine, St. Andrew); Mount Rosser Primary, Tydixon Primary (St. Catherine, St. Ann); Kings Primary (Westmoreland, St. Elizabeth); Retrieve Primary (Westmoreland, St. James); Ginger Hill All-Age (St. Elizabeth, St. James); Beersheba Primary (St. Elizabeth, Westmoreland); Pepper Primary, Genesis Christian Academy (St. Elizabeth, Manchester); Quickstep Primary (St. Elizabeth, Trelawny); Rest Primary & Junior High (Clarendon, Manchester); Aenon Town All-Age, McNie All-Age, Anderson Town Primary (Clarendon, St. Ann); Free Town Primary, Simon Primary (Clarendon, St. Catherine); Mount Joseph Primary (St. Mary, Portland); Newstead Primary (St. Mary, St. Ann). [Owner to fill in: any that are in the wrong parish] | Claude, 26 Dec | Tell Claude which are wrong. |
| 156 | Map labels and credits | The parish name on the zoomed-out map is placed at the middle of the parish's area (it was at the average of its outline points, which near a coast could sit on top of the school's name). The credits stay exactly: "Roads © OpenStreetMap", "Borders: geoBoundaries (CC BY 4.0)", "School list and locations © OpenStreetMap contributors and the Ministry of Education school list." (the last was cut short in two places). The real app keeps "Map © OpenStreetMap contributors" only, as its school positions come from each school's office | Claude, from the prompt, 26 Dec | Tell Claude. |

## R. Apple fonts, locked tokens, solid grading colours and the Liquid Glass dock, Checkpoint 2 (Saturday 26 December 2026)

The owner said "start", then sent the four reference images with "Go ahead with Checkpoint 2", on 26 December 2026. Only Checkpoint 2 of the final locked design prompt was done. Details and tests: `CHANGES-2026-12-26-checkpoint2.md`.

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 157 | Checkpoint 2 go-ahead | "start", then "Go ahead with Checkpoint 2" with the four reference images (`design/reference/`). Checkpoint 3 (Home and the School Day Arc) waits for "next". The two Westmoreland pins the owner sent are kept for Checkpoint 6 (`design/reference/README.md`) | Owner, 26 Dec 2026 | Say "next" |
| 158 | Grading cut-offs | Good from 75%, Watch from 55%, Support under 55%, for marks AND for attendance (the prompt gives 75 / 55 for grades; attendance starts at the same numbers until the school changes them). Stored per school in `grade_colour_cutoffs`; only the school admin changes them, in School settings > Colours for marks and attendance | Claude, 26 Dec 2026 (prompt) | School admin, in School settings |
| 159 | Text shades for the grading colours in Day | The owner's fills are used exactly (#168A5F, #E07A16, #D6362B). As TEXT on the ivory page they are below 4.5:1 (4.09, 2.84, 4.47), so words and numbers use deeper shades of the same colours: #127A53, #A8580C, #C42F25 (5.0, 4.9, 5.2). Night uses the owner's values for both | Claude, 26 Dec 2026 | Owner: say if text must use the exact fills |
| 160 | Night glass, card shadow and capsule | The prompt gives the Liquid Glass and card shadow for Day only. Night uses the same recipe in dark: glass rgba(36,40,46,0.66) to rgba(20,23,27,0.52), the same 26 px blur and 1.7 saturate, a black shadow, an emerald capsule at 16% | Claude, 26 Dec 2026 | Owner |
| 161 | Text on the Night emerald | White on #34D399 is 1.9:1, so buttons on the Night emerald use the Night canvas #0B0D0F (10.1:1) | Claude, 26 Dec 2026 | Owner |
| 162 | Muted text #8A8272 | Kept as a token, but only for large or decorative text: it is 3.6:1 on the canvas (2.9:1 on the sunlight). Body text uses #6B665B (5.4:1) | Claude, 26 Dec 2026 | Owner |
| 163 | The deep hero card | The dark hero card on Home keeps the Night grading colours in Day and Night (green #30D158, orange #FF9F0A, red #FF453A), because the Day fills are too dark on it | Claude, 26 Dec 2026 | Owner |
| 164 | Bars that are not grades | Lesson-time bars (how far through the lesson) are always the solid Good green: time is not a grade. Poll answers and the weekday absence chart are counts, not percentages, and use one solid emerald. Completion rings (registers taken, homework handed in, plan progress) use the marks cut-offs | Claude, 26 Dec 2026 | Owner |
| 165 | Letter chips in the preview | The A to F chips no longer have their own colours (A green, C grey, D orange, F red); the colour comes from the percentage beside them, with the word. The full gradebook redesign is Checkpoint 5 | Claude, 26 Dec 2026 | Owner |
| 166 | A parent with children at two schools | Colours use the cut-offs of the school chosen in the top switcher. Checkpoint 5 can colour each child by their own school | Claude, 26 Dec 2026 | Owner |
| 167 | Haptics | `@capacitor/core` and `@capacitor/haptics` (free, MIT) are added; a light tap on tab changes and on signing in, and ready for "select a bus" and "Notify me". On the web it does nothing. The preview uses `navigator.vibrate(10)` where the phone has it. No iOS or Android project yet (Checkpoint 8) | Claude, 26 Dec 2026 (prompt) | Owner |
| 168 | PDF reports | Report PDFs keep the built-in PDF font Helvetica (it is part of every PDF reader, not a web or app font); every screen uses only the Apple system fonts | Claude, 26 Dec 2026 | Owner |
| 169 | Times on the redesigned screens | The owner's locked design writes times in capitals with a space: "10:15 AM", "3:15 PM". Parent Home (app and preview) uses that style. Other screens keep "10:15 am" until they are redesigned | Claude, 27 Dec 2026 | Owner |
| 170 | The time in the Present and Late pills | Nothing in the app records a gate check-in. The Present pill shows the time the register was taken (the mark's time, else the register's); the Late pill shows the time the late mark was saved. If no time is recorded the pill shows the word alone and never a made-up time. A gate check-in can replace this later | Claude, 27 Dec 2026 | Owner |
| 171 | Excused absence on Home | An absence the school has accepted is a calm grey state ("Off school today"), not red, because nothing needs the parent's attention | Claude, 27 Dec 2026 | Owner |
| 172 | "Checked out" | Only after dismissal ("School's out"). The app records no early sign-out, so that state is not shown. TODO: an early sign-out state when the school records one | Claude, 27 Dec 2026 | Owner |
| 173 | Demo teacher comments | Two demo pupils' marks got short demo comments in `supabase/seed/demo.sql`, so the note card has something real to show in the demo. They are marked as demo data like every name | Claude, 27 Dec 2026 | Owner |
| 174 | The parent's Notes tab | Teacher notes (comments on marks and report comments, newest first), then rows to Messages, Notices and Alerts | Claude, 27 Dec 2026 | Owner |
| 175 | Test controls in the preview | Settings in the preview has "Test controls: the school day on Home" (day, time and register chips), so the owner can see every state on the phone without waiting for a real day. Preview only; the real app has no such switch | Claude, 27 Dec 2026 | Owner |
| 176 | Where the old parent tabs went | Attendance, Marks, Timetable, Term report, Fees, Messages, Alerts and Settings and more are in the family sheet that opens from the child pill on Home; Sign Out is at the bottom of that sheet. The consent prompt, homework and SBA stages are in "Things to do" on Home | Claude, 27 Dec 2026 | Owner |
| 177 | The pill on a narrow phone | If "PRESENT · ON TIME | 7:52 AM" does not fit inside the arc (320 px phones, large text) the pill drops lower, gets smaller, then uses the short word ("PRESENT", "LATE") with the time, so it never touches the arc | Claude, 27 Dec 2026 | Owner |
| 178 | Map tab for families without a bus | Parents always have the Map tab. Without a bus it shows the school on the map (the bus row on Home only shows when the child has a bus) | Claude, 27 Dec 2026 | Owner |
| 179 | Bus row times | The real app shows the route's departure time from the database (the demo has only morning routes, so the demo row says "Departs 6:30 AM"). The preview's buses have no times, so the preview row shows the bus and route only. TODO: afternoon routes and their times. The Settings switch that hides the row comes in Checkpoint 4; the hooks are `busOnHome()` in `lib/prefs.ts` and `S.v27busHome` in the preview | Claude, 27 Dec 2026 | Owner |
| 180 | The two ends of the arc | From the child's timetable for that weekday: the first lesson's start and the last lesson's end. If the school has no timetable for that day, Home shows "Times not set yet" with an empty arc and never invents times. In the preview only the school with a timetable on that phone has times; other schools (and the primary demo) show the calm state | Claude, 27 Dec 2026 | Owner |
| 181 | Headline wording | Present "Safe in class" (the owner's), Late "Arrived late", Absent "Not in school today", Excused "Off school today", Before registration "Not at school yet", Register not taken yet "School has started", After dismissal "School's out", No school "No school today" (with the reason: weekend, holiday name or between terms, and the day school starts again), No times "Times not set yet" | Claude, 27 Dec 2026 | Owner |
| 182 | Which buses a family sees | The owner chose "Own school's buses" (27 December 2026), replacing "all active school buses across Jamaica". A family sees every active bus of the child's own school: the child's bus in emerald, the others as grey markers with only the bus number. No other school's buses. Staff see their own school's buses. A parent with children at two schools sees the school chosen in the switcher. The database enforces it (`school_buses` and row security on `bus_positions`); no child's name or which child rides which bus is ever shown | Owner, 27 Dec 2026 | Owner |
| 183 | Hardware GPS trackers replace drivers | The Bus Driver role is gone (app, preview, database, tests). A tracker fixed in the bus reports through the `bus-tracker` Edge Function to `tracker_report`. Each tracker has its own secret, shown once to the school admin who registers it (database function now; the admin screen is a TODO); the database keeps only its SHA-256. One report every 3 seconds, coordinates inside Jamaica only (17.60 to 18.60 N, 78.45 to 76.15 W), times no more than 10 minutes old | Claude, 27 Dec 2026 | Owner |
| 184 | Bus SOS and the driver's "delay" and "stopped" buttons | Removed with the driver role. School alerts and broadcasts still reach parents and staff as before. TODO if wanted: a panic button on the tracker itself, once the owner picks a tracker | Claude, 27 Dec 2026 | Owner |
| 185 | Moving to the per-bus positions table | `bus_positions` now holds one row per bus (bus, route, latitude, longitude, heading, speed, updated at). The old per-trip rows from the driver app were demo only and are dropped by the new migration; old migrations are not edited. Positions older than 1 day are removed by the existing retention clean-up | Claude, 27 Dec 2026 | Owner |
| 186 | The map engine (addendum of 27 December 2026) | The real app's Live Map uses MapLibre GL JS (free, BSD) with OpenFreeMap vector tiles (free, no key, no sign-up) in our own Apple-style daylight and obsidian night styles, with no text, POI or school layers from the tiles. This overrides "no tile switch" in Screen 2. If the tile host cannot be reached, the map falls back to the bundled offline map (coastline, parish borders, roads and street names from OpenStreetMap and geoBoundaries) and says "Offline map" in the credits. The tile host is blocked on the build machine, so only the fallback was tested here | Claude, 27 Dec 2026 | Owner |
| 187 | The preview's map | The preview keeps its own flat canvas map (no tilt), restyled to the cream daylight and obsidian night look. Tilt, glide and glows are in the real app only | Claude, 27 Dec 2026 | Owner |
| 188 | Glass on the map | The map's glass (top pill, buttons, sheet) uses the app's one Liquid Glass rule (blur 26 px, saturate 1.7), not the addendum's 1.75, because the locked design test allows exactly one glass rule. The map adds its own tint, rim and shadow | Claude, 27 Dec 2026 | Owner |
| 189 | The big time and the ride time | The big time is the start time of the route's afternoon run, as the school typed it (in the demo 3:15 PM). The ride time is the minutes from the start to the family's stop (the planned stop times the school typed). If either is missing the sheet says "Ride time not known yet" or "Time not set yet"; nothing is invented | Claude, 27 Dec 2026 | Owner |
| 190 | ETA | Distance along the route to the stop, divided by the tracker's speed (if the bus is moving faster than 3 km/h); otherwise the planned stop time | Claude, 27 Dec 2026 | Owner |
| 191 | Stops of other routes | A family sees the stops of their own child's route only. For the school's other buses the sheet says "Stops are shown only to the families on this route." (stops are near children's homes) | Claude, 27 Dec 2026 | Owner |
| 192 | "Last seen" | A position older than 3 minutes shows as "Last seen N min ago", never as Live | Claude, 27 Dec 2026 | Owner |
| 193 | Alerts are sent by the database | "Notify me when Bus N leaves" and "Bus N just entered your zone. Time to head out." are worked out in the database when the tracker reports (so they fire even with the app closed, as an in-app alert and a notification row). The app also shows them at once while open, and asks for system notification permission only when the parent taps Notify me | Claude, 27 Dec 2026 | Owner |
| 194 | My Bus Zone privacy | The zone pin is stored per account; only that account can read or change it (not other parents, students, staff or admins). It is left out of the audit log so school staff never see where a family lives | Claude, 27 Dec 2026 | Owner |
| 195 | Settings bus switch | "School Bus Tracking & Zone Alerts" is stored per account in the database (`bus_prefs`; local on the phone in the preview). Off: no bus or zone alerts, no bus row on Home, no buses on the Map (the school pin stays) | Claude, 27 Dec 2026 | Owner |
| 196 | Demo buses | Demo buses follow real OpenStreetMap roads into the demo school at 25 km/h (an ordinary town speed, not a measured one). In the real app `scripts/demo-buses.mjs` moves them, only for demo schools and only on a local database. Every demo bus says "Demo bus: not a real bus" | Claude, 27 Dec 2026 | Owner |
| 197 | Map data in the app | The offline map (coastline, parish borders, roads, street names) is split by parish in `app/public/map` and cached by the app, so a parish loads only its own roads | Claude, 27 Dec 2026 | Owner |
| 198 | Realtime | Supabase Realtime is switched on only for `bus_positions`, so row security still applies to every change sent. If Realtime cannot connect the app checks every 10 seconds instead | Claude, 27 Dec 2026 | Owner |
| 199 | R5 needs a tracker | The rule that a bus route needs a responsible adult on board (R5) now needs a working tracker on that bus instead of a named driver | Claude, 27 Dec 2026 | Owner |

## S. The Progress screen and grading everywhere, Checkpoint 5 (Sunday 27 December 2026)

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 200 | Term average | The average of the subject averages; a subject average is the average percentage of the child's released marks in that subject this term (the same way the term report works out a subject mark) | Claude, 27 Dec 2026 | Owner |
| 201 | "Up N% this term" | The term average now, minus the average of the work released in the first half of the term. Shown only when both halves have released work; otherwise the line leaves it out. The preview, which has no first-half data, compares with the first test of the term | Claude, 27 Dec 2026 | Owner |
| 202 | Attendance on Progress | This term's days marked Present or Late, out of the days marked (excused days left out), as on the Attendance page. Left out when no register has been taken this term | Claude, 27 Dec 2026 | Owner |
| 203 | Which term | The term today is in, else the latest term that has started (between terms that is the term just finished). New coursework defaults to the same term (it used to pick the last term in the list, which could be a future term) | Claude, 27 Dec 2026 | Owner |
| 204 | Teacher Spotlight | The newest teacher comment this term on a released mark in the Good band ("positive" is not recorded anywhere, so a comment on a Good mark stands in for it). No such comment: no card | Claude, 27 Dec 2026 | Owner |
| 205 | Topics | Coursework has an optional topic (up to 80 characters) that the teacher types when creating it. Work without a topic is grouped as "Other work". Weak topics are those in the Watch or Support band at the school's cut-offs | Claude, 27 Dec 2026 | Owner |
| 206 | Demo coursework with topics | Classes 7A and 9A at the demo high school got three demo pieces of work per subject, each with a topic and "(DEMO)" in the title, released 35 to 75 days ago, so Progress has topics and a trend to show. Clearly fake | Claude, 27 Dec 2026 | Owner |
| 207 | Whose cut-offs | Each child's Progress uses that child's own school's cut-offs, so two children at two schools can show different bands for the same percentage | Claude, 27 Dec 2026 | Owner |
| 208 | Where Progress lives | Parents: the Progress tab (it replaced the old Marks page at /marks). Students: More, then Marks (their dock is unchanged). Primary schools keep their own Progress page | Claude, 27 Dec 2026 | Owner |
| 209 | The word beside the colour | The ring, every subject, topic and piece of work, the teacher's mark entry, the report card, attendance and the early warning list show the number and the word (Good, Watch, Support) beside the colour. Register choices show Present, Late, Absent in green, orange and red | Claude, 27 Dec 2026 | Owner |
| 210 | Early warning list | Still lists pupils under the 90% attendance line, but the attendance figure now takes its colour and word from the school's attendance cut-offs (so a pupil at 85% can be listed and still read "Good" at the standard cut-offs). The list's own reason stays in words | Claude, 27 Dec 2026 | Owner |
| 211 | Subject sheet | One frosted glass sheet (the app's one glass rule, decision 188) with two heights you can drag between; dragging it well down closes it; Back and Escape close it too | Claude, 27 Dec 2026 | Owner |
| 212 | Hero size on Progress | 44 px for the term average (the top of the addendum's Hero range); the reference picture's number is larger, but 44 px keeps the 4-size scale | Claude, 27 Dec 2026 | Owner |


## T. Sign in with Google, Apple or email for everyone (Sunday 27 December 2026)

| # | Decision | Default in use | Who, when | How to change |
|---|---|---|---|---|
| 213 | Same sign-in for every role | After "Who are you?", Parent, Student, Teacher and School admin all see Continue with Apple, Continue with Google, then email and password with "Forgot your password?" (the Resend reset link). Face ID / fingerprint quick sign-in, "Shared computer, don't save", the 5 tries / 15 minutes lock (the admin can remove it), Turnstile and Devices signed in are unchanged. Authenticator code: required for staff and admins, optional for parents and students | Owner's message, 27 Dec 2026 | Owner |
| 214 | Apple kept | Continue with Apple stays next to Google, because Apple's App Store rule 4.8 asks for Sign in with Apple in an iPhone app that offers Google sign-in. It needs a paid Apple Developer account and the Apple keys in Supabase before it works | Claude, 27 Dec 2026 | Owner (removing it means removing Google from the iPhone app too) |
| 215 | Buttons shown by default | The Google and Apple buttons now show unless `VITE_GOOGLE_SIGN_IN` or `VITE_APPLE_SIGN_IN` is set to "off" (they were hidden until "on"). Until the keys are added in Supabase, tapping one opens the email form with a plain message. "Text me a code" stays hidden | Claude, 27 Dec 2026 | Owner |
| 216 | School-made accounts only | Sign-ups stay off. Google and Apple only sign in an email the school has already put on an account. Any other Google or Apple account is refused with "This Google account isn't linked to a school account yet. Ask your school to add this email." (Apple: the same with "Apple"), and the server refuses it too (the access token hook) | Claude, 27 Dec 2026, from decision 7 | Owner |
| 217 | Student sign-in by number removed | Sign-in by school code and student number, the old student PIN and the hidden student address are gone (the `student_login` database function was removed; the set-up and sign-in functions refuse the old address). The student number stays on report cards, fees, SBAs and exports. The PIN that opens the app on your own phone (Settings, everyone) is a different thing and stays | Owner's message, 27 Dec 2026 | Owner |
| 218 | Students already set up the old way | A student account that still has the old hidden student address cannot sign in ("Students now sign in with an email. Ask your school to add your email."). The school adds the student's email with "Add a student" (same name and number) to give them a new set-up code; the school record is kept | Claude, 27 Dec 2026 | Owner |
| 219 | A student's email is optional | "Add a student", the spreadsheet import and the preview's student forms take the student's email, or a parent's Gmail. It can be left empty: the student is put on the school list with no account, and People shows "No sign-in email yet" with an "Add email" button | Claude, 27 Dec 2026 | Owner |
| 220 | Pupils under 13 | Many primary pupils have no email of their own. For now the parent can give a Gmail, or the pupil uses the app through the parent's account. No separate parent-managed student accounts were built. **To confirm with the owner** (and the attorney, for children's data) | Claude, 27 Dec 2026 | Owner |
| 221 | School finder on student sign-in | The "Which school do you go to?" picker only filled in the school code for student sign-in, so it was removed from sign-in and set-up. The picker code stays in the app (not shown) in case it is wanted again. The preview's first "Find your school" screen is for everyone and stays | Claude, 27 Dec 2026 | Owner |
## Open questions (only the owner can answer)

Each has a suggested default that Claude will use until the owner answers.

1. **Higgsfield:** may Claude spend credits, and how many at most, and on what (pictures for the sign-in screen, an app preview video)? Suggested default: spend nothing until you name a limit.
2. **Look:** the owner said it "still looks like shit" after V12. Which two or three apps should it look most like? Suggested default: Apple's own apps for layout, X for colours, as in `design/V12-MAKEOVER.md`.
3. **GPS trackers on buses:** which device or service, and what budget? Suggested default: map only, no live bus.
4. **Pilot school:** which school, and who is the contact? Suggested default: none named; demo schools only.
5. **Grading scale** of each pilot school. Suggested default: A 80, B 70, C 60, D 50, U below.
6. **Incident types:** confirm the seven with the pilot school. Suggested default: keep the seven.
7. **Term dates and public holidays 2026-27** from the Ministry calendar. Suggested default: the GUESS dates in item 41.
8. **Grade ranges** for all-age, prep and infant schools, and the CSEC and CAPE years. Suggested default: all-age 1 to 9, prep 1 to 6, infant K1 to K3, CSEC grades 10 to 11, CAPE 12 to 13 (GUESS).
9. **Parish and school picker in the real app:** should the real app ask parish, then Primary or High school, then the school, like the demo? Suggested default: yes, at first sign-in.
10. **Offline games:** put Brain Break in the real app? Suggested default: later, after the pilot.
11. **Class position:** show "Class position 4 of 32" to families? Suggested default: no.
12. **Sharper logo file** (at least 1024 px). Suggested default: keep the 384 px copy.
13. **Apple sign-in** (paid Apple account): yes or no? Suggested default: no for the pilot.
14. **Google sign-in** (free): will you create the key? Suggested default: off until you do.
15. **Text messages:** provider and budget, if ever. Suggested default: off.
16. **Online payments:** provider and budget. Suggested default: off, record payments only.
17. **Email service** for invitations and password resets. Suggested default: none until the pilot needs it. (16 December 2026: set-up codes by email are built and wait for your Resend key and sender address; decision 85.)
18. **AI help:** provider and budget, and the attorney's view. Suggested default: off; show info@stevenscalesolutions.com as the contact.
19. **Map provider** before many schools use the map. Suggested default: OpenStreetMap for the pilot.
20. **Paid Supabase plan budget** for after the pilot. Suggested default: free plan during the pilot.
21. **Data protection officer:** name and contact. Suggested default: "[Owner to fill in]" stays on the Privacy screen.
22. **Who helps staff who lose their authenticator phone?** Suggested default: the school admin, with Steven Scale Solutions as back-up.
23. **Languages:** English only, or Jamaican Patois as well? Suggested default: English only.
24. **Excused absences:** should they count as school days? Suggested default: no (as now).
25. **Backups:** how often, and how many copies to keep. Suggested default: weekly now, daily with real data, keep 4.
26. **Attorney items:** consent wording, the data-request deadline, absence photos, lock-screen wording, staff using WhatsApp, encrypted saved copies. Suggested default: all stay off or blank until the attorney replies.
27. **Hosting:** when, and with whom (Hostinger later, or the free Cloudflare guide)? Suggested default: no hosting until you say.

Added Tuesday 15 December 2026, from the review of the build plan (`PLAN-REVIEW.md`, `PHASES.md`):

28. **Look direction (step 2a):** after seeing three styles on Home and Timetable (A calm cards like Apple Health, B bold summary like Revolut or Monzo, C friendly learning like Duolingo or Headspace), which one? Suggested default: A, calm cards, keeping decisions 51 and 52 (neutral, one green accent).
29. **School colour from the crest:** should each school's own colour replace the green accent? This changes decision 52. Suggested default: no; one green accent for every school, with the crest shown as a picture. If yes, the colour appears only on the crest chip, the main button and the active tab, one flat colour, and the server refuses any colour that is hard to read.
30. **Time-of-day tint and Jamaican landscape lines** on Home: this changes decision 51 (neutral, no gradients). Suggested default: no, both off.
31. **How long families stay signed in, and a lock after time away:** decision 22 says families 7 days. Suggested default: keep 7 days; on phones only, ask for the PIN or Face ID after 5 minutes away; no extra lock on computers. On the free Supabase plan the app enforces these times, not the server.
32. **Paid Supabase plan for stronger sign-in protection:** locking guessing on one account, and sign-out timers the server enforces, need a paid plan (about US$25 a month for session timers and about US$599 a month for the per-account sign-in hook, both GUESS, to be checked on Supabase's price page). Suggested default: stay on the free plan; use Turnstile, per-address limits and growing delays, and let the app enforce the timers.
33. **Email or text service for invitations, password reset codes and "confirm it's you" codes:** (16 December 2026: set-up codes can now go by WhatsApp, and by email through Resend once you set the key; see decisions 84 and 85. Text messages stay off.) suggested default: none. Set-up and reset codes are shown on the school admin's screen and handed over in person or on a printed slip; families confirm it's them with their password or Face ID; staff with their authenticator code. (Linked to questions 15 and 17.)
34. **Higgsfield spend for the new look:** may Claude spend up to 60 credits on abstract background textures and a short sign-in loop? Suggested default: spend nothing; hand-drawn SVG only. If yes, the cost is checked with Higgsfield's own estimate first, no people or scenery, and the video is skipped on low-data settings. (Linked to question 1.)
35. **Cloudflare Turnstile key** (free, needs your Cloudflare account): will you create one so the hosted app can block automated password guessing? Suggested default: off on the hosted app until you create it; on in local tests with Cloudflare's test keys.
36. **Downloads:** should teachers download class marks, or admins download the people list, as a spreadsheet? Suggested default: no downloads in this plan; the safety checks are built so any later download uses them. (The term report PDF was added on 16 December 2026; see decision 83.)
37. **Unlocking with the PIN with no signal:** suggested default: off; the app needs signal to unlock with the PIN, because a 6-digit PIN alone cannot protect saved copies on a stolen phone.

- Home approved, Tuesday 15 December 2026: after seeing the real-app pictures with the V14 luxury and iOS finish, the owner said "yes approve and go". Step 2b is accepted. Next: the screen-opening speed fix, then Step 3 (locks and keys).
- Tuesday 15 December 2026: the owner chose 30 minutes with no activity (with a 1-minute warning) as the sign-out time for everyone. This replaces the 7-day family session in decision 22 and the Q31 default. Password resets use Supabase Auth's own reset link sent through Resend SMTP, replacing the plan for our own emailed 6-digit code. Account lockout is built ourselves (5 wrong passwords in 15 minutes, 15-minute lock).
- Tuesday 15 December 2026 (later): the owner reversed the 30-minute sign-out. People stay signed in on a device until they sign out; no inactivity or time-box sessions. The app's own phone PIN is dropped in favour of the phone's Face ID, fingerprint or passcode. The authenticator code is asked only on the first sign-in on a new device (this replaces "every sign-in" for staff in decision 21). Lost-phone protection is the "Devices signed in" list and admin sign-out of staff.
