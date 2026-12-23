# Meet Conroy · Round 4 plan (owner, 15 December 2026)

The build plan for round 4. The owner's words, exactly as sent, and how they are read: `docs/CHANGES-2026-12-15.md`.
This file says what gets built, screen by screen and word by word, in what order, and what waits for the owner. When
round 4 is built, its "Prototype (built)" notes go into a dated `docs/CHANGES-<date>.md` as in earlier rounds.
**Nothing here is built yet.**

- **Starts after** the "password instead of PIN for CRM accounts" build has landed and `node tools/qa.js` is green
  (`docs/CHANGES-2026-12-13.md`). No round 4 builder edits `js/password.js`, `js/lock.js` or the PIN code; they call
  them. The one exception is the small **reset hook** in §8 item 11, which the lead adds in stage 0 once the password
  build has landed, in agreement with that build.
- **Reviewed** on 15 December 2026 by an independent critic against the owner's words, the code and the preview's
  runtime rules. Its findings are applied below. The biggest changes: the Vault always asks for the account's own lock
  and a reset by email no longer opens it; the locked copy is a `.zip` that the recovery key also opens; the plans list
  says which features are ready, a preview or still planned; voice never sends by itself at the 60-second cap and
  never refuses "sell" or "buy" on their own; the IC Markets connection steps stay hidden until a lawyer clears a
  country; and the Storefront route says plainly that it can't take payments in the preview.
- **Designs written with this plan:** `docs/ENCRYPTION.md` (end-to-end encryption, both apps; the CRM side in
  `apps/conroy-crm/docs/ENCRYPTION.md`, `PHASES.md` phase 3 part B, `OWNER-DECISIONS.md` D28 to D31) and
  `content/plans.json` (the plans list, mostly for the owner to fill in).
- **Research behind it** (15 December 2026; temporary work files, may be cleared; everything the plan relies on is
  repeated here), in
  `/tmp/claude-0/-home-user-Claude-AI/3afce3c9-23e8-5837-96dd-a422a77520cb/scratchpad/r4/`:
  `research-voice/findings.md`, `research-encryption/findings.md`, `research-trading/findings.md`,
  `research-money/findings.md`, `research-builder/findings.md`. Section 12 lists what could not be verified.

---

## 0. Rules for every item this round

House rules (unchanged):
- Never the word **"free"** in any form, in any language, anywhere a person can see or hear it (visible text, accessible
  names, alt text, toasts, file names, PDFs, ZIPs, spoken answers). The round 2 list also bans **"for free", "free of
  charge", "no cost", "at no cost" and "no extra cost"** (`CHANGES-2026-12-03.md` §0.1). Use "Included", "Doesn't use
  your plan", "a taster", "a sample chapter", "the starter plan", or name a host's plan in its own words.
- "Remove business", never "delete" a business. Conroy's line is exactly "I'm here for you".
- **The seller fee is 3% of each sale (the owner, 17 December 2026: it was 8%) and the lowest product price is US$9.** Only
  the owner changes them (`js/data.js` `WHOP`). Whop's processing fee is 2.7% + US$0.30 per payment, set by Whop
  (`WHOP.processingFee`), shown beside ours and never taken out of "You'll receive about …". A website is only ever
  "a modern website": the method, its name and its prompts are never shown (`docs/CHANGES-2026-12-17.md` item 6).
- No invented facts, prices, plan names, results or reviews: unknowns show as `[Owner to fill in: …]` or
  `[Owner to confirm: …]`.
- The ban covers AI rules too: `tools/qa.js` scans every line of every `js/*.js` file for the word, so a rule says
  "never describe anything as costing nothing", never the word itself.
- Every visible string goes through `t()` as a whole literal sentence and into all 19 dictionaries (20 languages,
  Arabic right to left). AI instructions start with a caps label (`'FIRSTMONEY: …'`) so they are never collected.
- 44 px targets, AA contrast in Night and Day and on any ground colour, reduced motion respected, no emoji, honest
  prototype notes, routes never named `settings`, `sidebar`, `customize`, `upgrade`, `downloads` or `comment-…`.
- Checked at 375, 768 and 1440 px (and 320 px where a screen is in Welcome), Night and Day, Arabic at 375 and 1440.

New this round:
- **Protect people's credit.** Nothing calls the AI when a screen opens. Every button that calls the AI says
  **"Uses your plan"**, including buttons that ask Conroy at once (for example **Do this with Conroy · Uses your
  plan**); everything done on the device says **"Doesn't use your plan"** where it helps. No retry loops: a refused or
  limited AI call stops and says so. **No page-side timers on AI calls** in new code: the platform already ends an
  over-long call, and a page timer also counts the time a person spends reading the consent question, so a cut-off call
  uses their plan and gives them nothing. A **Stop** button instead (§8 item 12).
- **Keep every prompt small.** The rules sent with every Conroy message are about 2,365 characters today
  (`js/advice.js` `RULE_PARTS`). Every prompt gets only one short line each for trading, plans, first money and
  wording; the full TRADING, PLANS, FIRSTMONEY and VOICE rules go only with a message whose local intent matches, on
  their own screens, or on a voice call (`rulesFor(profile, { full })`, §8 item 13). QA: the rule text of a plain
  chat stays under 3,200 characters.
- **The wording rule reaches the AI too.** A `WORDS:` rule in every prompt ("never describe anything as costing
  nothing or given away; say included, a taster, a sample chapter"), and every spoken answer is checked against the
  app language's banned list before it is read aloud (R4.3).
- **Safety text in English too until checked.** Until a native speaker has checked a language, the trading risk card,
  the trading refusals and the Vault recovery warnings show the English original under the translation, marked
  "English original" (R4.1, R4.5, §9 stage 10).
- **Protect people's money.** Conroy never promises income, a sale or a timeline; never presents a paid plan as the
  way to make the first money; never gives a trade idea; never asks for or keeps a bank, broker or tax login.
- **"End-to-end"** appears only on the locked features (R4.1) and the security page that lists them.
- **Facts from outside carry a date.** Anything the app states about another company (IC Markets, TradingView, Apple,
  Google, web hosts, Whop payouts, Claude plans) lives in one checked-facts block with `checkedOn`, its source URL and
  `source: 'live-page' | 'search-summary'` (whether someone read the company's own page, or only a search summary of
  it). QA warns when a fact is more than 90 days old at release. A fact marked `search-summary` is never shown as
  settled: either it is re-checked on the live page first, or the screen uses a general line instead (R4.5).

---

## 1. This round at a glance

| | Owner's ask | Built in the preview now | Waits for the real app or the owner | New route |
|---|---|---|---|---|
| R4.1 | End-to-end encryption | A Vault with real browser encryption, the account's own lock every time it opens, and a compulsory recovery key; private notes; a locked copy (a `.zip`) that the recovery key or its password opens; "What's locked with your key" | Server backup, new devices, team sharing, passkey unlock; the CRM's Business Vault (CRM phase 3B) | `#vault` |
| R4.2 | Conroy knows every plan | One plans list that says which features are ready, a preview or planned; a Plans screen; Conroy naming the one plan that has a feature, honestly, and never denying a feature the app has | Buying a plan; the items the owner still has to fill in (the images, video and 3D allowances of build plan item 107, and which plans have the features the build plan does not name). The plan names and prices are decided (owner's answers, 23 December 2026) | `#plans` |
| R4.3 | "Hey Conroy" and a Conroy button beside the mic | Mic (words into the box) and Conroy button (talk, Conroy answers out loud), only for people in the owner's Claude organization, in Chrome or Edge on a computer or the Claude desktop app; the 4-second rule; nothing sent by itself at the 60-second cap; drafts behind Save / Edit / Cancel | "Hey Conroy" always-on listening (planned for the installed app), our own wake word, phone voices | – |
| R4.4 | First money online for everyone | A step tracker with three routes (four for CRM-only), a Home card, Conroy's FIRSTMONEY rule, payout and safety facts; in the preview the service and WhatsApp routes come first, because the Storefront can't take payments yet | Storefront payments and Whop-confirmed ticks (server); reminders; the owner's real payout test | `#first-money` |
| R4.5 | IC Markets and TradingView | An opt-in trading guide: learning, practice first, a journal, a calculator, risk warnings; the connection steps are written but hidden in every country until a lawyer clears it | **Conroy watching or placing trades: not built**, waiting for the owner's lawyer | `#trading` |
| R4.6 | Websites and apps with the owner's prompt | A builder in Create: three looks per business, a safe preview, a ZIP or one-file download; for apps, a plan, a mock-up and a filled build prompt (not a finished app) | Publishing for people; Buy buttons that take payments; the original website master prompt | `#build` |
| R4.7 | Industry picker on the CRM-only path | The CRM catalogue's search, sectors, cards and "Where you fit" in Welcome and in CRM & Accounting | The long industry details in 19 languages (a separate pass) | – |

---

## R4.1 End-to-end encryption: the Vault

> "I want a end to end encryption"

The full design (what is locked and why, keys, recovery, devices, teams, threats, wording): `docs/ENCRYPTION.md`. This
section is what the prototype builds.

### What the person sees

- **Phone:** Library gets a **Vault** card at the top ("Your IDs and papers, locked with your key"). The Vault is one
  column: the list, then an item opens full screen.
- **Computer:** the list on the left (360 px), the open item on the right. Sidebar › More gains **Vault**.
- Also reached from Account › Security (the Vault block), Smart Notes (the Private switch) and Download all my data.

### Screens and states (exact words)

**A · Can't keep a Vault here** (no IndexedDB or WebCrypto: private browsing, blocked storage, some previews)
- Heading **YOUR / VAULT.** · "This browser can’t keep a Vault (private browsing or blocked storage). Try a normal
  browser window." No set-up button. (Never "the installed app always can": installed web apps can lose their storage
  too, `docs/ENCRYPTION.md` §8.4, and the installed app isn't built.)

**B · Not set up**
- Heading **YOUR / VAULT.** · "Your Vault keeps your IDs and important papers locked with a key only your devices hold.
  Meet Conroy doesn’t have your key, so it can’t read your Vault from our side." (Never an absolute "can't open it":
  the web-app catch in `docs/ENCRYPTION.md` §11.2 applies, and the preview's code is whatever is published next.)
- Three lines with icons: "Photos of your TRN card, passport or licence" · "Business papers: registration, insurance,
  contracts" · "Private notes and logins, for your eyes only".
- Gold **Set up my Vault**. Link **What’s locked with your key** (the table in F).
- Prototype note: "Prototype: your Vault is kept in this browser only. Clearing the browser’s data erases it. Keep your
  recovery key, and download a locked copy."

**C · Set-up** (a sheet, three steps, "Step {n} of 3")
- *No app lock yet:* "Your Vault needs a lock on the app first. Set up your app PIN, then come back." → **Set up my
  PIN** (the existing PIN flow) · **Not now**. A CRM account already has its password; Face ID / fingerprint counts.
- *Step 1, Before you start:* "Before you add anything, you’ll get a recovery key. Keep it somewhere safe, away from
  this phone. If you lose this phone and this key, your Vault can’t be opened again, by anyone, including us."
  → **Show my recovery key** · **Not now**.
- *Step 2, Your recovery key:* the 8 groups, large, in two rows of four on phones, `translate="no"`, read out group by
  group (`aria-label` "Group 1: 7 K Q M"…). "This is your recovery key. Write it down, print it, or put it in a
  password manager." · **Print it** (a one-page PDF: the key, the date and "Keep this somewhere safe. Anyone with this
  key can open your Vault." No account email on the sheet) · **More ways to keep it** (opens **Copy** and **Save as a
  text file**, behind one line: "Put it in a password manager or on paper. Don’t keep it in notes or chats that sync.")
  · gold **I’ve written it down**. Under it: "Don’t keep it only on this phone." After **Print it**: "If you saved the
  PDF, delete it now." (Copy and the text file are there for people who can't easily hand-write 32 characters, such as
  blind or low-vision people, and for people with no printer.)
- *Step 3, Check you kept it:* "Type groups {a} and {b} to show you’ve kept it." Two 4-character boxes ("Group {a}",
  "Group {b}"; letters and numbers). The boxes accept small letters, read O as 0 and I or L as 1, and ignore spaces and
  dashes. Wrong: "That doesn’t match group {n}. Look at your recovery key again." **Back** returns to step 2.
  **Finish** asks the browser to keep the data (`navigator.storage.persist()`) and **reads its answer**:
  - Yes → toast "Your Vault is ready." and the card below.
  - No (or no answer) → "Your Vault is ready. This browser didn’t agree to keep it for sure, so download a locked copy
    now." → gold **Download a locked copy** (no **Later** here; **Close** is still there, and the card below stays
    until a copy is made). In the preview frame a "no" is likely, because the preview runs inside claude.ai.
- After set-up, one card in the Vault: "Keep a locked copy too. If this browser’s data is ever cleared, this file and
  your recovery key bring your Vault back." → **Download a locked copy** · **Later**. It needs no new password: the
  recovery key opens it (Data, below).

**D · Closed** (set up, not opened in this app session, or closed by "Lock after")
- "Open your Vault" + **the account's own lock, every time**, through a Vault-only gate, `vaultGate(accountId)` in
  `js/vault.js`. It uses the existing `pinPad` and `passwordBox` from `js/lock.js` (no edit to `js/lock.js`): the PIN
  pad for a PIN account ("Type your PIN to open your Vault."), the password box for a CRM account ("Type your password
  to open your Vault."), or Face ID / fingerprint where this account switched it on, with the PIN or password always
  offered too. It **never** resolves without a check, and wrong tries count with the lock's own waits. It does **not**
  reuse `confirmLock`: that one asks nothing for a lone PIN account (`js/lock.js` 1407 to 1411) and its words are for
  switching on Face ID. Set-up still refuses an account with no lock.
- After the account's "Lock after" time: "Your Vault locked itself after {n} minutes." · **Open my Vault**.

**G · Your Vault isn’t on this device any more** (`mc-vault` says this account set up a Vault, but the
`meet-conroy-vault` database is empty or missing: cleared by the person, the browser or the preview frame)
- "Your Vault isn’t on this device any more. Your browser may have cleared it. A locked copy and your recovery key bring
  it back." → gold **Bring back from a locked copy** (Open a locked file, below) · **Start a new Vault** (confirm: "Start
  a new, empty Vault? Your locked copies still open with your old recovery key.").

**H · Needs your recovery key** (after a PIN or password reset by email, below)
- "You’re back in. Your Vault is still locked. Type your recovery key to open it here." → the 8 boxes →
  **Open my Vault**. Then the device copy of the key is made again and the Vault opens with the lock as usual.
- **Why:** in the preview "Forgot PIN?" shows the reset code on screen (the Preview inbox), and on a real phone the
  email app is usually on the same phone, so anyone holding the phone could reset the lock. So a reset by email gives
  back the account, never the Vault (`docs/ENCRYPTION.md` §7.5): the reset hook (§8 item 11) tells `js/vault.js`, which
  deletes that account's device-locked copy of the Account Key at once and keeps only the copy locked by the recovery
  key. Changing the PIN or password with the current one ("Change my PIN") deletes nothing.

**E · Open, empty:** "Nothing in your Vault yet." · gold **Add to my Vault**.

**F · Open, with items**
- **Search your Vault** box; under it, grey: "Searching happens on this device only."
- Strip when needed: "Expiring soon: {name} on {date}." (checked on the device each time the Vault opens).
- Rows: the name, the kind ("Photo", "PDF", "Private note", "Login", "Text"), the business it is for (or "Just me"),
  and "Expires {date}" / "Expired {date}" where set. Sizes: "Your Vault uses {size} on this device."
- **Add to my Vault** sheet: **Photo of a paper** · **PDF** · **Private note** · **Login** · **Text**.
  - Photo: camera or file → re-encoded to JPEG, at most 2048 px, location and camera details removed (as CRM T28a) →
    "What is it?" with chips ("TRN card", "Passport", "Driver’s licence", "Business registration", "Insurance",
    "Contract") or typed → "Expires on" (optional date) → "For" (the account's businesses, or "Just me") → **Lock and
    save** → "Locked and saved."
  - PDF: up to 10 MB each in the prototype. In this **personal** Vault only the parts that can run or open something
    are refused: JavaScript, Launch actions and embedded files. Fillable forms are allowed (many official papers are
    fillable PDFs), and a locked PDF is never shown inside the app, only in the person's own reader. The check first
    unpacks compressed object streams with the browser's `DecompressionStream`, because a plain byte scan misses
    `/JavaScript` hidden inside them; a file that can't be unpacked is refused. Refused: "This PDF has parts that can
    run code, so I won’t keep it. Ask whoever sent it for a plain copy." The CRM's **Business Vault**, whose files other
    people open, keeps the stricter T28b rules (scripts, forms and attachments refused).
  - Login: Site, Username, Password (with Show / Hide), Note. Line: "For your own reference. Conroy and the cloud
    computer never use the logins in your Vault."
  - Private note and Text: a title and the text (no length limit).
- **An open item:** the photo, or for a PDF a **Download** button only (locked PDFs are never shown inside the app);
  name, note, expiry, "For". Buttons: **Download** (confirm: "This saves an unlocked copy on this device. Anyone who can
  open this device can open the file." → **Download** · **Cancel**), **Edit**, **Remove from Vault** (confirm: "Remove
  {name} from your Vault? This can’t be undone." → **Remove** · **Keep it**).
- **Ask Conroy about this · Uses your plan**, on **private notes and text items only** this round (confirm: "This sends
  this one note to Conroy so it can read it. For this question it isn’t end-to-end encrypted. Send it?" → **Send it** ·
  **Cancel**). Why only those: `js/ai.js` `ask()` sends text only, PDFs can't be sent to the AI at all, and photos need
  the preview to declare `sample: {images: true}`, which changes the consent question for every viewer and asks people
  who already allowed it again. So: **PDFs** get no button; **photos** show "Conroy can’t read photos in this preview."
  unless the owner chooses to declare images (owner question 3) and `sample.limits().images` exists in that view.
- **Vault menu:** **Close my Vault** · **Download a locked copy** · **Test your recovery key** · **Make a new recovery
  key** · **What’s locked with your key** · **Private backup · Planned for the real app** · **Remove my Vault**.
  - Download a locked copy: needs no password; the recovery key opens it (Data, below). "This file is locked. Only your
    recovery key opens it." It saves `meet-conroy-locked-{date}.zip`.
  - Test: all 8 groups typed → "That’s your recovery key. Keep it safe." / "That isn’t your recovery key. Check each
    group, or make a new one while your Vault is open." Every 90 days a card: "It’s been 3 months. Test your recovery
    key?" **Test it** · **Later**.
  - New key: also makes a **new Account Key and Vault key** and re-locks every item's own key (small keys, quick; the
    files themselves aren't re-encrypted). "Make a new recovery key? Your old one stops opening your Vault at once.
    Locked copies you made before still open with the old key, but only with what was in your Vault then." → steps 2
    and 3 again → "If someone saw your old key, remove the locked copies you made before today." So an old key and an
    old copy never open anything added after the change.
  - Remove my Vault: "Remove your whole Vault from this device? Everything in it and its keys are erased. Locked copies
    you downloaded still open with your recovery key." → **Remove my Vault** · **Keep it**.
- **What’s locked with your key** (a sheet, and a block in Account › Security): "Locked with your key (end-to-end):
  your Vault, private notes, locked downloads. In the real app, your private backup too." · "Protected by us (encrypted
  on the way and while stored): Conroy chats and Conroy’s Brain, notes that aren’t private, invoices, customers and your
  CRM, the Storefront, orders and payments, what you make in Create, your account email and plan." · "End-to-end means
  only your devices hold the key. “Protected by us” means it’s encrypted on the way and while stored, and our server can
  use it to do its job, like reminders, reports and Conroy’s answers." · "In this prototype everything stays on this
  device." · and the web-app catch, in the preview too: "Meet Conroy runs in your browser. If someone ever took over
  the place that sends the app, they could change it. We guard against that, and we tell you about it rather than hide
  it."

**Smart Notes · the Private switch**
- On a note: switch **Private**, line "Private: only you can read this note. Conroy won’t summarise it or remember it."
- No Vault yet: "To keep private notes, first set up your Vault. It takes a minute and gives you a recovery key." →
  **Set up my Vault** · **Not now**.
- In the list while the Vault is closed: a lock icon, "Private note. Open your Vault to read it."
- Normal notes keep "Encrypted on the way and while stored." (never "end-to-end").

**Download all my data (`#my-data`)**
- Switch **Lock this download with a password** → the existing password box (`passwordBox` in `js/lock.js`, the CRM's
  15-character rules). With it on, the file is saved as **`meet-conroy-locked-{date}.zip`**: a plain ZIP holding one
  encrypted member, `locked.mclock`, and a short `README.txt` ("This file is locked. Open it in Meet Conroy: Account ›
  My data › Open a locked file."). A bare `.mclock` can't be saved in the preview (its extension isn't on the preview's
  list of file types it can save, so `js/downloads.js` would fall back to a useless text view), and this file is the
  prototype's only way to back up or move a Vault.
- Line: "Your Vault goes in still locked. Your recovery key opens it, and so does this file's password."
- **Include an unlocked copy of my Vault** (only shown when the download is locked; off): confirm "This puts your IDs and
  papers in the download unlocked. Anyone who gets the file and its password can read them." → **Include it** ·
  **Cancel**.
- **Open a locked file** (accepts the `.zip` and a bare `.mclock`): pick the file → "Open it with: **This file’s
  password** · **My recovery key**" → "Opened. {n} items inside." → **Bring back my Vault** (with the recovery key, if
  it wasn't typed already: "Type your recovery key to bring back your Vault.") and **Download the unlocked ZIP**
  (confirm as above). Wrong password: "That password doesn’t open this file." Wrong recovery key: "That recovery key
  doesn’t open this file." A changed or cut-short file: "This file has been changed or is incomplete, so it can’t be
  opened."

**Account › Security:** a **Vault** block: "Vault · On" or "Vault · Not set up", **Open my Vault** or **Set up my
Vault**, **Test your recovery key**, **What’s locked with your key**.

**Delete everything** (a removed business): the confirm lists "{n} Vault items for this business" and removes them.

### Preview now vs real app later

| Now (prototype, one device) | Real app later |
|---|---|
| Real AES-256-GCM encryption, per-item keys, a non-extractable device key in IndexedDB, the recovery key | The device key also needs the server's device share (released only after sign-in) |
| Moving a Vault only by a locked copy (`.zip`) + recovery key | Private backup on our server (locked copies only); approve a new device from an old one; passkey unlock |
| The account's own lock, asked every time, opens the Vault; a reset by email needs the recovery key | The same, plus "Remove this device" and "Sign out everywhere" making a lost device useless; a reset by email deletes every device share (`docs/ENCRYPTION.md` §7.5) |
| The browser may clear the Vault (the preview runs inside claude.ai, where storage is more limited); state G says so | The installed app and the private backup make this rarer, never impossible |
| Expiry shown when the Vault opens | The same (no readable dates on the server; owner decision R4-D32) |
| Screens say "In the real app" for the rest | — |

### Files

- New: `js/vault.js` (crypto core, `meet-conroy-vault` IndexedDB, recovery key, envelope, chunking, `available()`,
  `vaultGate()`, `lockWasReset()`, the persist answer, locked-file format and its `.zip` wrapper, the personal PDF
  check), `js/views/vault.js`, `css/views/vault.css`.
- Changed: `js/views/notes.js` (Private switch), `js/views/my-data.js` (lock, open, bring back), `js/views/account.js`
  (Vault block, table), `js/views/library.js` (Vault card), `js/purge.js` (tagged items; sweep of accounts no longer in
  `mc-accounts`), `js/brain.js` (never takes private notes: a guard and a test).
- Shared (lead): route, sidebar, `sw.js`, `docs/SECURITY.md` (1.3, 1.3a, 2.10, new 2.18 "The web-app catch"),
  `docs/VIEW-CONTRACT.md` (§1, §11, §16).

### Data

- IndexedDB **`meet-conroy-vault`**: store `keys` (per account: the device key as a non-extractable `CryptoKey`, the
  Account Key locked by the device key, the Account Key locked by the recovery key, settings) and store `items`
  (envelopes: `{ v, alg, kid, iv, wrappedItemKey, ct, chunks?, accountId, businessId, kind: 'item' | 'note', createdAt,
  updatedAt, size }`; name, type, note, expiry and file are inside `ct`).
- `localStorage 'mc-vault'`: `{ v: 1, accounts: { [accountId]: { setUpAt, testedAt, persisted, lockResetSeenAt,
  needsRecovery } } }`. Never a key, a name or content.
- Locked file `locked.mclock` (always saved inside `meet-conroy-locked-{date}.zip`): a short header, then 1 MiB pieces,
  each AES-256-GCM under a random **file key** with its own IV and a last-piece mark. The header (`MCLOCK1`, version)
  carries the file key **locked more than once**, so any one of these opens it:
  - by the **recovery key**: the Account Key locked by the recovery key (as stored in `keys`), plus the file key locked
    by a key made from the Account Key (HKDF-SHA-256, its own `info` "Meet Conroy locked file v1"). The person never
    has to type the recovery key to make a copy, and the recovery key alone opens it later;
  - by the **password**, only on a full "Download all my data" with the lock on: the file key locked by a key from the
    password (PBKDF2-SHA-256, 600,000 rounds, 16-byte salt; KDF name and settings in the header).
  Inside: the usual ZIP (full download) or nothing else (Vault copy), plus `vault.json` (the Vault key locked by the
  Account Key, and the envelopes, still locked by their own item keys). Forgetting the password therefore never loses
  the Vault; losing both the recovery key and the password loses the file.

### QA (`node tools/qa.js --r2=vault`)

- A test text put in the Vault, in a private note and in a locked download is **never found as plain text** in
  `localStorage`, `sessionStorage`, IndexedDB or any download.
- One changed byte, a swapped item (another account or business) and a cut-short file all fail to open.
- Wrong recovery key fails; the right one works **after the device key is deleted** (locked copy → wipe the Vault
  database → Open a locked file → Bring back my Vault), through the `.zip`.
- `vault.lockedCopySavesAsFile`: saving the locked copy returns method `artifact` or `download`, never `preview`.
- `vault.lockedFile_recoveryOnly`, `vault.lockedFile_passwordOnly`, `vault.lockedFile_wrongBothFails`: a full locked
  download opens with the recovery key alone and with the password alone; a wrong one of each fails. A Vault-only
  copy opens with the recovery key.
- `vault.newKeyNewAccountKey`: after "Make a new recovery key", the old key plus an old locked copy can't open an item
  added after the change.
- `vault.openAlwaysAsksLock`: opening the Vault always asks a check, for a lone PIN account, for PIN and password
  accounts side by side, and for a CRM account; it never resolves without one.
- `vault.resetPinNeedsRecoveryKey`, `vault.resetPasswordNeedsRecoveryKey`: after a reset by email (the Preview inbox
  path included), the Vault shows state H and only the recovery key opens it; changing the PIN with the current one
  doesn't.
- `vault.emptiedDatabaseShowsG`: `mc-vault` set but the database emptied → state G. `vault.persistRefused`: a `false`
  from `persist()` puts the locked copy into set-up.
- 1,000 encryptions give 1,000 different IVs. No unwrapped key in any file.
- Set-up refuses to finish without the two typed groups; an account with no lock is sent to the PIN set-up first. The
  recovery key boxes accept small letters, O for 0, I or L for 1, spaces and dashes.
- The Vault closes after "Lock after"; another account's lock never opens this account's Vault.
- "Ask Conroy about this" shows only on private notes and text items (never on a PDF, never on a photo unless
  `sample.limits().images` exists), sends exactly one item and only after the confirm; otherwise private notes never
  reach the AI or Conroy's Brain.
- `vault.pdfScan`: a PDF with `/JavaScript` inside a compressed object stream is refused; a fillable form with no
  script is kept.
- "Delete everything" removes tagged items; "Remove my Vault" leaves no `meet-conroy-vault` data for that account.
- The storage-blocked state shows its message. "End-to-end" appears only on the Vault, private-note and security
  screens. No "free" or "no cost", no "always can", no "can’t open it" without "from our side". The CSP is unchanged.
- `#vault` at 375 / 768 / 1440, Night and Day, Arabic; the recovery key reads group by group to a screen reader.

### Translation

About 120 new strings. The recovery-key warnings need a native speaker's check in **every** language before public
launch, because a misread warning can cost a person their papers. Until a language is checked, the warnings before
set-up, on the recovery key screen, after a reset and in "Remove my Vault" show the English original under the
translation, marked "English original" (§0).

### Risks and safer choices

| Risk | Safer choice |
|---|---|
| A person loses the phone and the key, and with them their papers | Recovery key compulsory and typed back; a locked copy offered after set-up (required when the browser won't promise to keep the Vault); tested every 90 days; said before set-up |
| Safari, the preview frame or the person clears the browser's data | "Kept in this browser only" said on the first screen; `persist()` asked and its answer read; state G with "Bring back from a locked copy" |
| Anyone holding the phone opens the Vault | The account's own lock every time (`vaultGate`); a reset by email needs the recovery key (state H) |
| False sense of safety | "End-to-end" only on locked features; the table of what isn't locked; the web-app catch said in the preview too |
| A locked download's password forgotten | The recovery key also opens it (the file key is locked twice) |
| The recovery key seen by someone | "Make a new recovery key" makes a new Account Key too, so the old key opens only old copies; "remove the copies you made before today" |
| A blind person, or someone with no printer, can't keep the key | Copy and "Save as a text file" behind one warning; group-by-group reading |
| Official fillable PDFs refused | Personal Vault refuses only scripts, Launch actions and embedded files, after unpacking compressed streams |
| Big PDFs on low-end phones | 1 MiB pieces; 10 MB limit in the prototype |
| Advertising "end-to-end" where the law limits it | Legal check per country before marketing it (R4-D29) |

---

## R4.2 Conroy knows every plan

> "I have knowledge of every single plan so that if someone wants a specific feature and it is not in the plan that they
> currently have conroy can suggest the plan that has it"

### The data: `content/plans.json` (written with this plan)

- The shape: `fixed` (the Storefront's 3% and US$9, and "Downloading is included and doesn't use your plan"),
  `features` (27 ids, each with a label, the words people use to ask for it in English and Patwa, a `route`, a
  `status`, and where needed a `previewNote`, `everyPlan` or `note`), `plans` (id, rank, name, price `{ amount,
  currency, per, unit }`, blurb, includes, limits, what the owner still has to fill in).
- **`status`**, so Conroy never offers what isn't there:
  - `ready`: works in this preview (Chat, Studio, invoices, QR, Smart Notes, the CRM preview…);
  - `preview-only`: on screen in the preview as a labelled demo, with its `previewNote` (Storefront: "In this preview
    you can set up products, but it can’t take payments yet."; Auto Post: "In this preview nothing is really posted.");
  - `coming`: not built; planned for the real app (Hey Conroy, the private backup, the AI browser, the cloud computer,
    whose CRM screen shows only a labelled picture);
  - `not-offered`: on no plan (`trade-watch`, "Conroy watching or placing trades", R4.5).
  The round 4 features (first money, the builders, the trading guide, the Vault, Talk to Conroy) start as `coming`; each
  builder switches its own to `ready` when its step is green, and release QA fails if a `ready` or `preview-only`
  feature's route is missing or still a stub.
- **`everyPlan: true`** for `first-money` and `trading-guide`: `plansIssues()` fails if any filled-in plan leaves them
  out, and neither ever gets a price line or a **See** button. First money is never sold; the trading guide is never
  upsold (R4-D8, R4-D20).
- **Known (decided by the owner on 23 December 2026, `docs/design-2026-12-23/pricing-crm-enterprise.md`):** the CRM
  (`crm`: US$35 a month for the business until the cloud computer opens, then US$39; US$14 an extra person; US$20 for
  each 10 client companies; the add-ons and the US$50 limit for extras), Judy Team (`judy-team`: US$50 or US$110 a seat,
  unchanged, no CRM; its features and per-seat amounts filled in from the build plan's section 5.2 on 23 December 2026:
  a Standard seat has everything Javell Plan has, a Premium seat the same features with Sanja Plan's amounts, 2 to 150
  seats, 5 GB a seat, one bill, admin and a shared workspace, single sign-on from 5 seats once it opens) and Judy Enterprise (`enterprise`: US$400 a month + US$25 a person, 10 to 300 people, smallest bill
  US$650); the Storefront's 3% and US$9. The cloud computer belongs to the CRM (decision 11 a).
- **Known (the owner's answers of 23 December 2026, `docs/OWNER-ANSWERS-2026-12-23-plans-storefront-browserbase.md`;
  `docs/CHANGES-2026-12-23.md` "Owner's answers (23 December 2026)"):** the plan names stay as in the build plan
  (owner decision of 22 November 2026): **Teeny Plan** (`teeny`, rank 1, US$25 a month, monthly only), **Javell Plan**
  (`javell`, rank 2, US$50, 8X; the dictated "Java plan": the plan with the cloud computer browser for My Employee,
  `ai-browser`, `coming`), **Sanja Plan** (`sanja`, rank 3, US$110, 20X) and **Steven Plan** (`steven`, rank 4, US$230,
  60X); yearly is US$5 off a month (Teeny monthly only); the allowances are the build plan's and equal the real app's
  catalogue. Then the CRM (rank 5), Judy Team (rank 6) and **Judy Enterprise** (rank 7), the biggest plan: for
  organisations that want every feature of the other plans inside their organisation, so its row includes every feature
  any other plan has. **The CRM plan does not include the Storefront**: a CRM-only business has no Storefront door,
  `#store` shows a short screen naming the plans that have it, and Conroy says so. The cloud computer's provider is
  Browserbase (docs only; no screen names a provider). Still `[Owner to fill in: …]` / `[Owner to approve: …]`: the
  images, video and 3D allowances (build plan item 107), the Vault, the private backup, several businesses and the
  Round 5 features on the individual plans.
- `tools/build_plans.js` turns it into a generated block in **`js/plans.js`** (like `js/house-style.js`); labels and
  blurbs go into `content/strings.en.json` for translation, the matching words never do; `--check` fails QA when the
  JSON changed without a rebuild. Today the one source is the constants: `js/crm.js` (the CRM) and `js/advice.js`
  (`ENTERPRISE_*`, `TEAM_SEAT_USD`, `CRM_FACT`, `ENTERPRISE_FACT` built from them); `tools/qa-pricing.js` checks that the
  plans.json rows equal them.
- `js/plans.js` helpers: `PLANS`, `PLAN_FEATURES`, `planById`, `currentPlanId(account)`, `hasFeature`,
  `isFilled(plan)` (a real name, not a placeholder), `lowestPlanWith(featureId, { above })` (filled-in plans only;
  null for `coming` and `not-offered` features), `featureFromText(text)`, `isAvailabilityQuestion(text)`,
  `featureAnswer(featureId, currentId)` (the local answer below), `priceText(plan)` ("US$35 a month", or ''
  when unknown; never "US$0", never a guess), `plansPrompt(currentId)`, `plansIssues()`.
- `featureFromText` matches the **longest phrase first** ("private notes" before "notes", "voice note" before "voice",
  "sell online" before "online") and is used for a plan answer only when (a) the message asks about availability
  ("can I", "do I have", "is there", "does my plan", "how do I get", "mi can", "yuh have", "unu have") or (b) the
  matched feature is not on the person's known plan. "Make an invoice for Keisha" is a job, not a question, and goes to
  the work as today.

### What the person sees

**Plans screen (`#plans`, title "Plans", back to Account)**
- Account › Plan row gains **See plans**.
- Top strip, on every plan: "Storefront: 3% of each sale plus Whop’s processing fee (2.7% + US$0.30), and products from US$9." ·
  "Downloading what you make is included and doesn’t use your plan."
- Features show their status in words: `coming` ones are listed under **Planned for the real app** (never "Included"),
  `preview-only` ones carry their preview note, `not-offered` ones aren't listed.
- Every plan has its real name now (owner's answers, 23 December 2026); a plan whose name were ever a placeholder would
  show "[Owner to fill in: plan name]" on this screen only, and Conroy would never name it (below).
- **Phone:** one card per plan, in rank order: the name (`translate="no"`), the price line (or "[Owner to fill in:
  price]"), the one-line blurb, "What it includes" (labels), limits as the owner wrote them, and a **Your plan** badge
  on the current one.
- **Computer:** the cards in one row (up to four), then **What each plan includes**: a table with one row per feature
  and one column per plan, each cell "Included" with a tick or "Not included" in words (never colour or a tick alone).
- `#plans?feature=<id>` scrolls to the lowest plan with that feature and says "{feature} is in these plans."
- Prototype note: "Nothing is charged in this preview. Plans are chosen in the real app."
- **Preview as** (preview only, for demos): "Preview only: see how Conroy answers on each plan." A choice of **Not
  set** and each **filled-in** plan (placeholders aren't offered). Stored on the device.
- No buy or switch buttons in the preview; Conroy never changes a plan or pays for anyone.

**Conroy, when someone asks for a feature** (local answers first, no AI; `{…}` from the plans data; only for an
availability question or a feature missing from their known plan, above). In this order. Changed on 23 December 2026,
once every plan had its real name and price (the owner's answers): a `coming` feature now names the smallest plan that
has it, with its price, and says it isn't ready yet; the features the owner has not placed on the individual plans
(`individual.undecided` in `content/plans.json`) say "Which plans include it isn't set yet" and are never sold with
Judy Enterprise's price; the business's own plan is checked first. What the preview says today
(`js/advice.js` `planFeatureAnswer`):
- `not-offered` (`trade-watch`): "That isn’t available on any plan. Here’s how to do it yourself, safely." →
  `#trading`.
- Already on their plan (the business's plan is known, today the CRM for a CRM-only business): "Your plan, {plan}, has
  it." + the link; a `coming` feature adds "It isn't ready yet: it's planned for the real app." No price, no upsell.
- Undecided (`individual.undecided`: the Vault, its private backup, more than one business and the Round 5 features;
  only Judy Enterprise lists them, as it has every feature): `ready` or `preview-only`: "You can use it here. Which
  plans include it isn't set yet." + the link (`preview-only` adds its note: "In this preview, {note}"); `coming`:
  "That isn't ready yet: it's planned for the real app. Which plans include it isn't set yet." No plan price, never
  Judy Enterprise's US$400 or its smallest bill as the way to get it. Never "doesn’t do that".
- `coming` on a named plan (Hey Conroy, Talk to Conroy, the AI browser, the cloud computer, client companies): "The
  smallest plan that has it is {plan}, at {price} a month. It isn't ready yet: it's planned for the real app." No
  **See** button and no link to the feature. The cloud computer: "The cloud computer for tax websites comes with CRM &
  Accounting, at US$35 a month. It isn't open yet: it's planned for the real app." plus the CRM's whole price ("The CRM
  is US$35 a month for your business, and that includes you. Each extra person is US$14 a month. Accountants and
  bookkeepers add US$20 a month for each 10 client companies.") and, until it opens, "When the cloud computer opens,
  your business price becomes US$39 a month …" (the same lines follow every answer whose smallest plan is the CRM).
- `ready` or `preview-only` on a named plan: "The smallest plan that has it is {plan}, at {price} a month." + "Open
  it" (its route); `preview-only` adds "In this preview, {note}".
- On a filled-in plan they don't have: "{feature} comes with {plan}, {price}. You’re on {current}. {plan} adds
  {blurb}. Want to see it?" Buttons **See {plan}** (→ `#plans?feature=…`) · **Not now**. Where there is one, a way on
  their own plan: "Meanwhile, on your plan I can {workaround}."
- Their plan isn't known (the preview, "Not set"): "{feature} comes with {plan}, {price}. Account › Plans shows what
  each plan includes."
- Every plan has its price (23 December 2026), so "I don't have its price yet" is no longer said; a plan Meet Conroy
  doesn't have (for example "Core Medium") gets "Meet Conroy doesn't have a plan by that name, so I won't guess a
  price."
- The plans themselves ("What plans are there?", "How much are the plans?", "Show me all the plans"; added in the
  release check of 23 December 2026): every plan, smallest first, each with its price: "The plans for one business
  owner, a month each: Teeny Plan US$25, Javell Plan US$50, Sanja Plan US$110, and Steven Plan US$230.", the CRM's
  whole price (and, until the cloud computer opens, its US$39 price once it opens), "Judy Team is US$50 or US$110 a seat
  a month, for 2 to 150 people, without the CRM.", "The biggest plan is Judy Enterprise. It is for organisations that
  want every feature of the other plans inside their organisation, with Meet Conroy and the CRM for each person." with
  its price, then "You can see your own plan in Account › Plan." Someone's own plans for the day, a sales or 7-day plan,
  and a feature asked about "all the plans" are not this question.
- A team (filled in from the build plan's section 5.2 on 23 December 2026): "Which plan is for my team?", "Can my staff
  each have Conroy?" → "For a team where each person has their own Conroy, the plan is Judy Team, for 2 to 150 people.",
  the Standard seat (US$50, everything Javell Plan has) and the Premium seat (US$110, the same features with Sanja Plan's
  amounts), the total when a number of people is said, and that Judy Team doesn't include the CRM (add the CRM, or Judy
  Enterprise); a CRM-only business first hears that its CRM already has room for its team. "What does Judy Team
  include?" adds yearly prices, the cloud computer browser (not ready yet), 5 GB a seat, one bill, the admin and the
  shared workspace, and company sign-in from 5 seats (not available yet). Judy Team is never the smallest plan for one
  person's feature.
- `everyPlan` features (first money, the trading guide): always the "You can use … here" answer; never a plan or price.
- Talk to Conroy where the preview can't offer voice to this person (dictation is null): "Talking to Conroy isn’t
  available for you in this preview. Type, or tap something to say." (R4.3).
- The request matches **no feature at all**: "Meet Conroy doesn’t do that yet. I’ve noted that you asked." (kept on
  this device). This is the only place "doesn’t do that" is said.
- **Not now** holds that feature for 14 days unless the person asks again.
- Never on launch, never as a pop-up in the middle of a job, never inside text made for customers; no countdowns, "only
  today", invented discounts, guilt or hidden terms; never as the way to first money.

**Conroy's AI path:** `RULE_PARTS.plans` is replaced with:

```text
PLANS: Use only the PLANS list given below; never make up a plan, price, limit or feature. When the person asks for
something, first check whether their current plan already has it: if yes, show them how. If not, name the ONE
lowest plan that has it, its price exactly as listed and what it adds, in one or two sentences, then offer a way to
do it on their current plan if there is one. Ask once; if they say no or not now, drop it. No countdowns, invented
discounts or deadlines, pressure or guilt. Never change their plan or pay for them: point them to Account > Plans.
Never present a paid plan as the way to make their first money. If a price or limit is blank, say you don't have it
yet. Features marked "coming" are not ready: say so and name no plan or price. Features marked "not offered" are not on
any plan. If a feature is in the app but no plan below lists it, tell them they can use it here. On a Storefront the
seller fee is 3% plus Whop's processing fee (2.7% + US$0.30, set by Whop), and the lowest product price is US$9.
```

(Superseded on 23 December 2026: the preview's `RULE_PARTS.plans` now carries the decided facts of `js/plans.js`
`INDIVIDUAL_FACT`, the CRM and Judy Enterprise: the four individual plans with their prices and messages, the CRM plan
without the Storefront, Judy Enterprise as the biggest plan, "first check the business's own plan: if it has it, say
so, with no price", "name the smallest plan that has it and its price; if the feature is not ready yet, say so in the
same answer", and the undecided features "not set yet", never with Judy Enterprise's price.)

and the full PLANS rule goes with `plansPrompt(currentId)` (one line per **filled-in** plan, the person's plan, each
feature's status) only when the message is about plans or a feature's availability, or on `#plans` (§0, "Keep every
prompt small"). Every plan has its real name and price since 23 December 2026 (Teeny Plan, Javell Plan, Sanja Plan,
Steven Plan, CRM & Accounting, Judy Team, Judy Enterprise), so no "not set yet" line is added. Every other
prompt gets one line: "PLANS: never make up a plan, price or feature; never present a paid plan as the way to first
money."

### Preview now vs real app later

Now: the list, the screen, Conroy's answers, "Preview as". Features are **not locked by plan** in the preview (R4-D10).
Later: the server knows each person's plan and enforces it; buying and changing plans; usage left ("[x of y left]").

### Files

New: `tools/build_plans.js`, `js/plans.js`, `js/views/plans.js`, `css/views/plans.css`. Changed: `js/advice.js`
(PLANS rule, the CRM and Judy Enterprise from plans), `js/views/conroy.js` (the `feature` intent), `js/views/account.js` (See plans; the
Plan row reads `plans.js`), `js/crm.js` (the CRM price from plans). Shared: route, `tools/qa.js`, strings.

### Data

`content/plans.json` (owner), `js/plans.js` (generated). `localStorage 'mc-plans-later-<accountId>'` ({ featureId:
until }), `'mc-plans-asked'` (features asked for that no plan has; included in "Download all my data"),
`'mc-plan-preview'` (Preview as).

### QA (`--r2=plans`)

`plansIssues()` is empty (every plan has a name and a numeric or null price; every included id exists; ranks unique;
no plan includes a `not-offered` feature; every `status` is one of the four; a `coming` or `not-offered` feature can
never get a **See** button or a price line; every filled-in plan includes the `everyPlan` features; the
crm, judy-team and enterprise rows equal the constants in js/crm.js and js/advice.js; the 3% and US$9 equal `WHOP.feePct` and `WHOP.minPriceUSD`); `build_plans.js
--check`; `lowestPlanWith` and `featureFromText` unit tests in English and Patwa ("mek a website", "watch mi trades");
`plans.statusAnswers` (one test per status); `plans.readyNeverDenied` (every `ready` and `preview-only` feature, asked
in English and Patwa, never gets "doesn’t do that"); `plans.jobsNotHijacked` (15 job requests such as "make an invoice
for Keisha", "write my notes", "make a video for Saturday", "help me sell online" never trigger a plan answer);
`plans.promptNoPlaceholders` (`plansPrompt` never contains "[Owner to"); `plans.readyRoutesExist` (at release, no
`ready` feature's route is missing or a stub); every US$ amount in a Conroy local answer is one in `plans.json` or the
fixed rules; "end-to-end" not on `#plans`; "Not now" holds 14 days; no route named `upgrade`; no "free" or "no cost";
`#plans` at 375 / 768 / 1440, Arabic, the table readable by a screen reader.

### Translation

About 45 screen strings plus 27 feature labels. Plan names are the owner's brand names and are not translated. Each
time the owner edits `plans.json`, the strings step runs again and new blurbs go to translation; until then English
shows.

### Risks

Upselling people who have earned nothing yet (the PLANS rule, "never as the way to first money", `everyPlan` for first
money, tested by the honesty attacker); quoting a price that isn't the owner's (prices only from the JSON, QA scan);
offering what doesn't exist (`status`; a `coming` feature always says "It isn't ready yet" in the same answer as
its plan and price); denying what does exist ("You can use it here");
hijacking ordinary jobs (availability questions only, longest phrase first); pushing trading through a plan
(`everyPlan`, never priced); if the owner leaves the Storefront off a plan, FIRSTMONEY picks the service or WhatsApp
route instead of naming a plan (R4.4); dark patterns (none: one plan, easy "Not now", 14 days of quiet).

---

## R4.3 "Hey Conroy" and the Conroy button

> "I want Connie to have a feature like Siri on iPhone … they can say hey Conroy and direct it to do something and it
> also can respond to them … a Conroy button option right beside the microphone … press and talk … to not let them use
> of their credit I wanted to immediately stop if nothing has been said from this speaker for like four seconds, and
> then they will have to say hey Conroy again or press that button"

### What the preview can and can't do (checked in the artifact runtime's type files, contract 0.2.110)

- The preview never gets the raw microphone. It has **`dictation`** (the platform holds the mic and gives the page only
  words, turned from speech by Anthropic's speech-to-text) and **`tts`** (reads text aloud in a Claude voice, up to
  2,000 characters a line). Both work only in a **Chromium browser tab** (Chrome, Edge) and the Claude desktop app's
  main window; both are null in Safari, Firefox and the Claude phone apps.
- **Both are null for every viewer outside the owner's Claude organization**, whatever their browser
  (`dictation.d.ts`, `tts.d.ts`); dictation is also null where the viewer's language isn't served. So most outside
  testers of the preview won't get voice at all. Every message about it is chosen from the capability result, never
  from the browser's name, and the round 4 report tells the owner this plainly.
- `dictation.start()` must be called **synchronously inside the person's tap**, so a link can't start listening by
  itself, and **"Hey Conroy" can't honestly work in the preview.** `tts.speak()` refuses while dictation is listening,
  which matches the rule "stop listening after each answer".
- On touch screens a press (`pointerdown`, `touchstart`) doesn't count as the person's tap for starting dictation
  (only the release does; a mouse button press does), so **press and hold** works with a mouse or keyboard only. Touch
  uses tap. To check on Android Chrome and a touch laptop before claiming more.
- The preview build must declare `{ downloads, sample, dictation, tts }` together (`tools/build_preview.py` prints only
  the first two today).

### The message bar (phone and computer)

```
[ Message Conroy …                ] [ mic ] [ Conroy ]        ← the Conroy button becomes Send while you type, Stop while Conroy answers
```

- **Mic** (outline, 44 px): name "Say it instead of typing". Words go **into the box**; nothing is sent until **Send**.
- **Conroy button** (gold, the Conroy mark, 48 px): name "Talk to Conroy". Tap = listen until 4 seconds of quiet.
  **Press and hold** only with a mouse (tooltip "Talk to Conroy: click, or press and hold") or by holding Space on the
  focused button: listen until released, and still stop after 4 seconds with no new words and at 60 seconds. On touch
  screens tap only; the button stops the long-press menu (`contextmenu` prevented, `user-select: none`). Enter or Space
  on the focused button taps. Conroy answers on screen and, where the person has it on, **out loud**.
- The phone's own keyboard and its mic belong to the phone, so both buttons sit in the app's bar, right above it.
- The floating button on Home, Library and Tools and the sidebar's "Talk to Conroy" start talking in **their own tap**
  (the shared `js/voice.js` calls `start()` first, then opens `#conroy`). If the route change ends dictation in testing,
  they open `#conroy` with a large **Tap and talk** button instead.

### States and words (Conroy button)

| State | What shows | Words |
|---|---|---|
| Getting ready (first time: the browser's own question) | Mark pulses slowly | "Getting the microphone ready…" (the 4 seconds don't start yet) |
| Listening (tap) | Mark in its listening state; a thin ring around the button empties over 4 seconds and refills with every new word (no ring under reduced motion); live words in the box in a lighter style | "Listening… I stop after 4 seconds of quiet." · **Stop** |
| Listening (hold; mouse or Space only) | Same | "Listening… Let go when you’re done." (also ends after 4 seconds with no new words, and at 60 seconds) |
| Nothing heard | – | "I didn’t hear anything, so nothing was sent. Press the Conroy button to try again." |
| Only "Hey Conroy" or one word, no command | – | "I only heard “{words}”, so nothing was sent. Press the Conroy button and say a bit more." |
| Listening ran longer than 20 seconds (a long question, or a noisy room keeping it going) | The words heard, in the box | "Here’s what I heard. Send it to Conroy?" · **Send** · **Cancel**. Nothing goes to the AI until **Send** is tapped |
| 60 seconds reached | The words heard, in the box | "I stopped at 60 seconds. Here’s what I heard. Send it to Conroy?" · **Send** · **Cancel**. **Never sent by itself**: no AI call until **Send** |
| Thinking | Existing | "Thinking…" · **Stop** (aborts the AI call) |
| Speaking | Mark speaking | "Speaking…" · **Stop speaking** (Esc also stops: the page never claims Esc while Conroy speaks) |
| Done | Back to idle; the full answer stays on screen | "Press the Conroy button to talk again." (said once, politely, to screen readers) |
| Same words within 10 seconds | – | "I just answered that. Press the Conroy button to ask something new." |
| Hourly limit reached | – | "Let’s take a short break from talking. You can still type." |
| Browser said no | – | "Your browser said no to the microphone for this preview. You can change that in the preview’s Permissions menu, or type." (never asks again by itself) |
| Service busy or down | – | "Too many voice requests just now. Type, or try again in a minute." / "Talking isn’t working right now. Type, or try again in a minute." (no retry) |
| Not available (dictation is null: another browser, a phone app, or a viewer outside the owner's Claude organization) | Today's practice panel with phrase chips | "Talking to Conroy isn’t available for you in this preview. Type, or tap something to say." (chosen from the capability result, never from the browser's name) |
| Speaking aloud isn't available (tts is null) | The answer on screen | Nothing extra: the answer is always on screen |
| Preview note (in the listening panel) | – | "“Hey Conroy” is planned for the installed Meet Conroy app. In this preview, press the Conroy button and talk." |

**Mic (words into the box):** "Listening. Your words go in the box. Nothing is sent until you tap Send." · **Done**.
It also stops after 4 seconds of quiet ("Stopped listening."). Where dictation is null, the mic button is hidden (the
phone keyboard's own mic still works).

### The credit rules (the owner's main concern)

1. Nothing goes to Conroy's AI unless words were heard: at least **2 real words** after a leading wake phrase is
   dropped. The wake phrases are listed, because speech-to-text mishears "Conroy" (the owner's own message turned it
   into "Connie", "Conrad", "can Roy" and "Kira"): "hey conroy", "hey connie", "hey conrad", "hey can roy", "hey con
   roy", "hey kira", "hey conway", "hey kenroy", and the same without "hey". A leftover wake word never counts toward
   the 2 words. A wake-only or empty result sends nothing and says so.
2. **One answer per press.** After the answer, listening is off. Conroy never keeps a conversation going by itself and
   never listens again on its own.
3. **4 seconds with no new words ends listening**, in tap and in hold, and sends nothing new. In the preview, "quiet"
   means no new words from `onPartial` / `onFinal`; the timer starts only once the state is "listening", so the
   browser's question never eats the 4 seconds. A radio, a TV or customers talking **do** make words and can keep
   listening open, so:
4. **Long listening is never sent by itself.** If listening ran longer than 20 seconds, or reached the 60-second cap,
   it stops, shows the words and offers **Send** · **Cancel**; there is no AI call until **Send** is tapped.
5. **Caps** (owner to change): 60 seconds per question; the spoken answer at most about 400 characters (one or two
   sentences, shortened on the device with no extra AI call; drafts are never read out in full); 30 voice questions an
   hour per person.
6. **Clear commands run on the phone first, with no AI** (below).
7. No repeats within 10 seconds; a "busy" or "limited" answer stops and explains; never a retry loop; **no page-side
   timer** on the voice call (§0).
8. **Stop always works** and aborts the AI call.
9. Voice uses the quick AI tier unless the person switched Build mode on by hand; Build mode, web search and bigger
   tiers are never switched on by voice.

**Screen readers and more time** (accessibility):
- While Conroy speaks, the chat's live region announces only "Conroy is answering out loud. The answer is on screen.",
  so the screen reader and the spoken answer don't talk over each other; the answer is read in full only when the
  person moves to it. To test with VoiceOver and NVDA.
- Account › Voice offers **Give me more time to talk** (8 seconds of quiet instead of 4) and **Keep listening until I
  tap Done** (still the 60-second cap, still nothing sent without words, still Send · Cancel after 20 seconds), for
  people who pause longer or stammer. Typing stays one tap away in every state.

### "Do the job": Conroy prepares, the person approves

**Step 1, on the phone (no AI, no credit), English and Patwa:**
- Open a screen: "open my invoices" / "mek a invoice" → `#invoice`; "storefront", "my store" → `#store`; "make a post",
  "create" → `#create`; "notes" → `#notes`; "health check" → `#health`; "business card" → `#card`; "QR" → `#qr`; "CRM",
  "my customers" → `#crm`; "plans", "my plan" → `#plans`; "vault" → `#vault` (it opens the Vault screen, never the Vault
  itself); "trading" → `#trading`; "website", "build a website" → `#build`; "first sale", "first money" →
  `#first-money`; "home" → `#home`.
- Read a number the app already has: "how much did I make today", "how far am I from my target", "who owes me". The
  answer is on screen; **out loud only if the person switched on "Say money amounts out loud"** (Account › Voice, off
  by default, because customers are often nearby). When it's off, the spoken version says "It’s on your screen." in
  place of amounts and of the names of people who owe money.
- "Stop", "cancel", "read that again" (reads the last spoken answer again, no AI).
- **Refused on the phone, before any AI:**
  - Trading, **only when a trading word is present**: trade or trading **as a market action** ("place a trade", "open a
    trade", "close my trade", "trade for me", "my trades", "trade forex", "day trading", "trading account"), forex or
    FX, CFD, pips, "lot size", leverage, margin call, stop loss, take profit, "open" or "close a position", XAU,
    crypto or bitcoin, IC Markets, TradingView, MetaTrader, MT4, MT5, cTrader, signals; "gold" and "chart" only next to
    one of those. "Buy" and "sell" alone are **never** refused: "help me sell my book", "where can customers buy it",
    "help mi sell mi book", "mi waan sell cake", "I sell gold chains", "I sell a lot of patties", "my trade business",
    "a trade show", "a size chart" all go through as usual. Refusal: "I can’t place trades. I can show you how to do it
    yourself." + **Open the trading guide**.
  - Money, payouts, deleting or removing, passwords, PINs, sign-in: "I can’t do that by voice. I’ll open the right
    screen so you can do it yourself." + the screen.

**Step 2, the AI, in one call:** a voice question goes to Conroy with a `VOICE:` block asking for JSON
`{ "say": "…", "text": "…", "action": null | { … } }`: `say` is the short spoken version, `text` the full answer,
and `action` at most one of an allow-list. No tool loops (each tool round would be another paid request), so one press
is one request. If the JSON doesn't parse, the text is shown and nothing is proposed.

| Action | What the person sees | Saved only when they tap |
|---|---|---|
| `open_screen` (route from the list above) | The screen opens | – |
| `draft_message` (to: a **name only**, text) | Card "Draft message for {name}" | **Copy** · **Open WhatsApp** · **Edit** · **Cancel**. The number comes only from the person's own saved customers or contacts matching that name; with no single match the card says "Choose who to send it to" and **Open WhatsApp** opens `wa.me` with the text and no number. A number written by the AI is never used |
| `draft_post` (text, day) | Card "Draft post" | **Send to Auto Post** · **Edit** · **Cancel** |
| `draft_invoice` (client, items) | Card "Draft invoice for {client}" | **Open the invoice** (filled in, not saved) · **Cancel** |
| `add_task` (text, when) | Card "New task" | **Add to my plan** · **Edit** · **Cancel** |
| `add_customer` (name, phone) | Card "New customer" | **Save customer** · **Edit** · **Cancel** |

- Every field is checked on the device (known route, plain text, length limits, numbers ≥ 0). Conroy says, for
  example: "I made the invoice for Keisha. Tap Open the invoice to check it." Generic: "It’s ready for you to check.
  Nothing is saved until you tap."
- **Never by voice, even after "yes":** payments, payouts and Whop money actions, deleting anything, sharing private
  data, changing passwords or sign-in, anything about trading. The words heard are always shown before anything is
  proposed, because speech-to-text is weak at Patwa (a 2025 study found a large model got about 9 words in 10 wrong on
  Patwa songs).
- **Before anything is read aloud**, `say` is checked against the app language's banned-word list (the word "free" and
  its round 2 equivalents, "no cost", "cost nothing"…). If it matches, Conroy says "The answer is on your screen."
  instead, and the on-screen text gets the same check as every AI answer.

### Account › Voice (new block)

- **Answer out loud when I talk to Conroy** (on, unless the release check finds that spoken answers count against
  the person's Claude usage: then off by default in the preview, with the reason in a line under it). Typed messages
  are never read out.
- **Say money amounts out loud** (off): "When this is off, I say “It’s on your screen” instead of amounts and names
  of people who owe you, so customers nearby don’t hear them."
- **Give me more time to talk** (off: 8 seconds instead of 4) · **Keep listening until I tap Done** (off).
- **Voice:** "Warm" · "Light" · "Clear" · "Round" (the preview's buttery, airy, glassy and rounded voices) with **Hear
  it** (Conroy says "I'm here for you."). **Speed:** "Slower" · "Normal" · "Faster" (0.85, 1, 1.15).
- **Listen for “Hey Conroy” while the app is open:** in the preview a row marked **Planned** with "“Hey Conroy” is
  planned for the installed Meet Conroy app. In this preview, press the Conroy button and talk."
- Preview line: "When you talk to Conroy here, Claude’s speech service turns your words into text. This app only ever
  gets the words, never the sound." · "To protect your plan, Conroy listens for one question at a time and stops after
  4 seconds of quiet."
- Where `tts` is null the voice choices hide and "Answer out loud" uses the phone's own voice (`speechSynthesis`) only
  if switched on; if the platform refuses (`not_granted`), Conroy stays silent rather than use another voice.

**Smart Notes** (already uses the browser's speech recognition) uses the preview's `dictation` when
`claude.use('dictation')` gives it (words only, never the sound) and keeps the browser's own engine as the fallback.
With the fallback it gains the honest line: "Your browser turns your speech into text, and may send the sound to its
maker (for example Google in Chrome) to do it."

### The real app later ("Hey Conroy" without touching the phone)

- **Off until the person turns it on** in Account › Voice: "Your phone listens for the words “Hey Conroy” on the phone
  itself. Nothing leaves your phone until you say them. Then what you say next is turned into words and sent to Conroy,
  like a typed message. No sound is saved. Turn it off any time." · "Customers nearby may be heard after you say “Hey
  Conroy”."
- A **mic light** in the app bar whenever it is on ("Listening for “Hey Conroy”"; tap to turn off). It stops when the
  app is hidden or the screen locks, and turns itself off after 10 minutes with no "Hey Conroy" ("I stopped listening
  for “Hey Conroy” after 10 quiet minutes.").
- **False wakes cost nothing and stop quickly:** every wake counts toward the hourly cap; after 3 wakes in 10 minutes
  that nobody followed with a question (nothing heard, or Cancel), hands-free listening switches off: "I heard “Hey
  Conroy” a few times with no question after it, so I stopped listening for it. Press the Conroy button, or turn it
  back on in Account › Voice." Before launch, a false-wake limit per hour with shop radio playing is measured, and the
  owner chooses the number the model must meet.
- **Engine:** our own "Hey Conroy" model (openWakeWord-style, ONNX in a worker, files from our own server), heard on the
  phone only, at no per-person fee. Picovoice Porcupine only if ours fails testing and the owner accepts its price
  (reported at US$6,000 a year for 100 monthly users on its startup plan; third-party figures). **Silero VAD** for the
  start and end of speech (a loudness meter would never fire the 4-second rule in a shop with music).
- **Speech to text** after the wake word only: Chrome's on-device recognition where installed (ask before a 60 MB
  download on mobile data), otherwise **our server**, which holds the provider key and receives only the short clip.
  The provider must not keep or train on the sound (to check in its contract).
- **Answers** in the phone's own voice; a cloud "Conroy voice" later only if the owner wants it.
- **The CSP** gains `'wasm-unsafe-eval'` for the wake model (a deliberate change for the security review); `.wasm` and
  `.onnx` files from our own origin.
- **Test first:** iPhone Home Screen apps forget microphone permission between launches and (WebKit bug 215884) may
  drop it **when the URL hash changes**, and Meet Conroy uses a hash router; test this on real iPhones before
  building on it. Then 20 to 30 Jamaican speakers (men, women, young, old; a quiet room, a shop with music, the
  street), counting missed and false wakes per hour.
- **Never** voice prints or "who is speaking": biometric data is sensitive under Jamaica's Data Protection Act.

### Files

New: `js/voice.js` (one state machine for the bar, the floating button and the sidebar; dictation and tts adapters
with a fake for QA; local commands; caps; the spoken version), `css/views/conroy.css` additions. Changed:
`js/views/conroy.js` (the bar, the panel, the action cards, the JSON voice path), `js/app.js` (floating button and
sidebar call `voice.talk()` in the tap), `index.html` (sidebar link), `js/views/account.js` (Voice block),
`js/views/notes.js` (the honest line), `js/advice.js` (`VOICE:` rule), `tools/build_preview.py` (prints
`{"downloads": true, "sample": {}, "dictation": {}, "tts": {}}`). Docs: `docs/SECURITY.md` (Permissions-Policy note,
the privacy line), `docs/VIEW-CONTRACT.md` §16.

### Data

`localStorage 'mc-voice'` (device settings: answer out loud, money out loud, more time, keep listening, voice, speed);
`'mc-voice-count'` (times of voice questions in the last hour, for the cap; times only). No sound and no words are
stored outside the chat itself.

### QA (`--r2=voice`, with a fake dictation and fake tts)

`voice.silence4s_sendsNothing`, `voice.timerStartsOnlyWhenListening`, `voice.wakeOnly_sendsNothing` (every wake
variant in rule 1, each alone and followed by one word), `voice.twoWordMinimum`, `voice.oneAnswerPerPress`,
`voice.neverListensAgainAlone`, `voice.cap60s_neverAutoSends`, `voice.over20s_asksBeforeSending`,
`voice.holdObeysQuietRule`, `voice.holdMouseAndSpaceOnly` (no hold on touch), `voice.spokenUnder400`,
`voice.hourlyCap`, `voice.duplicateWithin10s`, `voice.noRetryOnRateLimited`, `voice.noPageTimer`,
`voice.stopAbortsAI`, `voice.speakOnlyAfterDictationStopped`, `voice.escNotClaimedWhileSpeaking`,
`voice.hiddenStopsAndSendsNothing`, `voice.localCommandsNoAI` (English and Patwa), `voice.tradingRefusedLocally`,
`voice.sellAndBuyNotRefused` (the 20 job sentences in step 1 and more, English and Patwa, reach first money or the
Storefront; the same list for `featureFromText`'s trade-watch words), `voice.moneyDeletePasswordRefused`,
`voice.moneyNotSpokenByDefault`, `voice.draftMessageNeverUsesAiNumber`, `voice.actionAllowListOnly`,
`voice.nothingSavedWithoutTap`, `voice.bannedWordNeverSpoken`, `voice.liveRegionWhileSpeaking`,
`voice.nullCapabilities_fallbackNote` (the message comes from the capability result; no browser names),
`voice.quickTierUnlessBuildMode`; the preview build declares all four capabilities; the bar at 320 / 375 / 1440 and
Arabic; every state announced once (no shouting); no "free"; no "works in the Meet Conroy app".

### Translation

About 70 strings. Local commands understand English and Patwa this round; other languages go to Conroy's AI (R4-D6).
Spoken answers use the app language where the voice supports it.

### Risks and safer choices

| Risk | Safer choice |
|---|---|
| Credit used by mistake | The nine credit rules above, each with a test; long or noisy listening asks Send · Cancel |
| A misheard word (Patwa) doing the wrong thing | Words shown first; 2-word minimum; drafts only; never money by voice |
| Ordinary selling refused as "trading" | Refusals only on trading words; 20 negative tests |
| A draft sent to a stranger's number | Numbers only from the person's own contacts; never from the AI |
| Money or debts heard by customers | "Say money amounts out loud" off by default |
| People outside the owner's organization find voice missing | An honest message from the capability result; the owner is told in the report |
| Always-on listening hearing customers | Real app only, off by default, mic light, stops when hidden, switches off after 3 empty wakes |
| Licence costs for a wake-word engine | Our own model; Picovoice only with the owner's yes |
| iPhone dropping the mic on screen changes | Test first; if it happens, keep "Hey Conroy" to the Conroy screen and Home on iPhone |
| Smart Notes sending sound to Google or Apple without saying so | The honest line in Smart Notes and the Privacy sheet |

---

## R4.4 First money online

> "Doesn’t matter what option someone use to sign in or goal is to let them start to make money … that is our goal for
> them to make the first money online so we’re gonna work towards that … selling digital books through the Whop
> embedded option … just make sure that Conroy is educated on how best we can monetize the experience of the persons
> and monetize their business, monetize their business ideas"

### The definition (owner to confirm)

"First money online" means **a customer paid them through an online channel** (a Storefront sale confirmed by Whop, a
paid payment link or invoice, a bank or Lynk transfer for an order taken online) **and they saw it in their own
account**. Trading results, loans and gifts don't count.

### Conroy's rule (`RULE_PARTS.firstmoney`)

Every prompt gets one short line: "FIRSTMONEY: Until their first online sale, steer gently toward it; never promise
income; never a paid plan, trading, crypto or loans as the way to it." plus a short `firstMoneyPrompt(profile)` (the
route and the current step, about 150 characters). The full rule below goes only with a message whose local intent is
money, selling, first sale or payouts, and on `#first-money` and the Home card's **Do this with Conroy** (§0).

```text
FIRSTMONEY: The goal for every person, whatever they signed up for, is their first money online, then steady sales.
"First money online" means a customer paid them through an online channel (a Storefront sale confirmed by Whop, a
paid payment link or invoice, a bank or Lynk transfer for an order taken online), and they saw it in their own
account. Trading results, loans and gifts do not count. Choose ONE route with them, the quickest from what they
already have: (1) a small digital product on their Storefront (US$9 or more), made from a question people already
ask them, best for buyers abroad who pay by card, and only once they have checked Whop can pay them in their country;
(2) a service booked online with a deposit; (3) their goods on WhatsApp Business and Instagram with pre-orders and
deposits, best for local buyers; (4) for a business that already invoices, getting an invoice paid online. If the
STOREFRONT line below says it can't take payments yet, or the Storefront isn't on their plan, choose (2), (3) or (4)
and never name a plan. If they are under 18, don't suggest the Storefront; suggest asking a parent or guardian to help
them start selling. Ask who will buy (people here or abroad) if you don't know. Work the FIRST
MONEY steps below one at a time: do the current step with them now (write it, make it, set it up), then name the next
one. Buyers come from their own people first: customers, contacts, followers. The Storefront does not bring buyers by
itself. Never promise income, a sale or a timeline. Never suggest trading, crypto, loans, paid ads, buying followers or
"pay to earn" schemes as the way to first money. Never suggest a paid Meet Conroy plan as a step to first money. Money
safety: deliver only when the payment shows in their own bank, Lynk or Whop account; never trust a screenshot; never
take gift cards. Payouts: Whop pays out after an identity check; one small sale may be below the withdrawal minimum;
check Whop's fee quote before withdrawing. Only sell what is theirs: no copied books, past papers, photos or music.
Never describe anything as costing nothing or given away; call a sample "a taster" or "a sample chapter".
```

Plus, with the full rule, the full `firstMoneyPrompt(profile)` block from the tracker: the route, the product, each
step's status, "First sale: not yet", "Do the current step with them now and name the next one.", and a `STOREFRONT:`
line saying whether this business can take Storefront payments here ("STOREFRONT: can't take payments in this preview"
for every business but the sample one, until Whop sign-in exists).

### The routes and steps (text through `t()`)

| Route | Steps (id: words) |
|---|---|
| **Sell a digital product** (`digital`) | `check` Check Whop can pay you in your country · `pick` Pick one problem people already ask you about · `make` Make version one: a cover and the pages · `offer` Set the price (US$9 or more) and write the offer · `verify` Connect Whop and check your ID · `list` Put it in your Storefront and get your link · `tell` Message 20 people who know you, one by one · `post` Post it 3 times this week · `follow` Follow up with everyone who replied · `sale` Your first sale · `payout` Your first money in the bank |
| **Get booked for a service** (`service`) | `pick` Choose one service, its price and the deposit · `pay` Choose how people pay you: transfer, Lynk or a payment link · `hours` Add your opening hours · `link` Make your booking message and QR code · `tell` Message 20 people who know you, one by one · `deposit` Your first deposit, seen in your own account · `deliver` Do the job and ask for an honest review · `rebook` Book them again |
| **Sell on WhatsApp and Instagram** (`social`) | `wa` Set up your WhatsApp Business profile · `catalogue` Add 3 to 5 items with prices and photos · `preorder` Write your pre-order and deposit message · `status` Post 3 times on your Status · `tell` Message people who said they want to hear from you · `confirm` Your first payment, seen in your own account · `deliver` Deliver and ask for an honest review |
| **Get an invoice paid online** (`invoice`; offered first to CRM-only businesses) | `pay` Choose how customers pay you online: a payment link, transfer or Lynk · `invoice` Send one invoice with a way to pay online · `remind` Send a friendly reminder after 3 days · `confirm` The payment, seen in your own account |

- **Ticked by the app** where it knows (shown as "Ticked by the app: {reason}"): `make` when a product has a file;
  `offer` when it has a price and description; `list` when it is live; `post` when 3 Auto Post items carry it; `hours`
  when opening hours are set; `link` when the QR is made; `sale` only when a sale is **"Paid · confirmed by Whop"**
  (real app). The person can mark any step. **The first sale is never ticked from a screenshot or a guess**; if the
  person tells Conroy, it shows as "You said: {words}", the same honesty pattern `incomeSignals` uses.
- **`check` (the payout check comes first):** "Before you make anything, check that Whop can pay out to a bank in your
  country, in which currency, and what each payout costs." · "[Owner to confirm: Whop pays out to banks in Jamaica, and
  in which currency]" until the owner's real payout test (owner question 6). Research saw, only through search
  summaries, that Whop pays to a bank account in the currency of the seller's registered country and doesn't convert US
  dollars first; that goes in the checked-facts block as `search-summary` and is shown only once read on Whop's own page.
  **Mark done** only by the person.
- **In the preview the Storefront can't take payments** for any business but the sample one (there is no Whop sign-in
  yet, so a real business has no product link; `js/views/store.js` builds `whop.example` links only for the sample
  store). So, for every business but the sample one, until Whop sign-in exists:
  - `verify` and `list` show "In the real app" and can't be marked done;
  - `tell`, `post` and `follow` are held, with: "Your Storefront can’t take payments in this preview. To get paid now,
    try the service or WhatsApp route (bank transfer or Lynk)." · **Switch route** · **Keep this route for later**;
  - no share message, post or site ever carries a `whop.example` link.

### What the person sees

**Home card** (above Conroy's plan; for every business, until the first sale)
- Eyebrow **YOUR FIRST MONEY ONLINE**, title "Let’s get your first sale."
- No route yet: "Pick how you’ll make it. I’ll do each step with you." Three buttons, each with a line: **Get booked
  for a service** ("People book and pay a deposit online.") · **Sell on WhatsApp and Instagram** ("Your goods, with
  pre-orders and deposits. Good for buyers here.") · **Sell a digital product** ("A guide, e-book or template on your
  Storefront, from US$9; 3% plus Whop’s processing fee comes off each sale. Good for buyers abroad who pay by card.").
  In the preview the digital product is listed **last**, with "Takes payments in the real app." under it (above); in the
  real app, once a business can take Storefront payments, the order follows "Who will buy?".
- With a route: "Step {n} of {total}: {step}" · gold **Do this with Conroy · Uses your plan** (opens Conroy with the
  step asked, via `armAsk`, which calls the AI at once) · **See all steps**.
- After the first sale: one line, "First sale: {date}. Well done." · **What’s next**.
- **CRM-only businesses** get the same card at the top of CRM & Accounting, with **Get an invoice paid online** first.

**First money online (`#first-money`, back to Home)**
- Heading **YOUR FIRST / MONEY ONLINE.** · "First money online means a customer paid you through an online channel, and
  you saw it in your own account. I’ll do each step with you."
- The route, with **Change route** (confirm: "Change route? Steps you finished stay done."), and "Who will buy?":
  **People here** · **People abroad** · **Both**.
- The steps, each "To do" / "Doing" / "Done" in words and an icon; the current one opened with its line and **Do this
  with Conroy**; **Mark done** / **Not done yet** on each.
- **Phone:** one column. **Computer:** steps on the left, the current step and the cards below on the right.
- Card **A first sale isn’t money in your bank yet:** "Whop pays out after it checks your ID." · "One small sale may be
  below the smallest amount you can take out." · "Each payout has a fee. Look at the fee Whop shows before you
  confirm, and take money out when the fee is small next to it." · "[Owner to fill in: payout fee, days and currency to
  a bank in Jamaica]".
- Card **Stay safe:** "Only deliver when the money shows in your own bank, Lynk or Whop account. A screenshot isn’t
  proof." · "Whop and Meet Conroy never ask for your password, a code or a fee by message. Open Whop yourself, never
  from a link in a message." · "Never refund an “overpayment” before the money clears."
- Card **Only sell what’s yours:** "No copied books, past papers, photos or music. Sell your own notes, photos and
  know-how."
- **Your Storefront brings no buyers by itself:** "Buyers come from your link. Share it with people who know you
  first."
- No dates, deadlines, streaks or red badges. If nothing sells after two weeks, Conroy goes back to the offer (who is it
  for, what problem, what price, what link), writes a new version and suggests 10 more conversations; if the route
  stalls, it offers another route. It never blames the person.

**First sale** (Whop-confirmed, or "You said"): a short celebration (the mark's happy state; still under reduced
motion): "Your first money online. Well done, {name}." → **Send a thank-you** (a draft that, for a Storefront sale,
says "The charge shows as WHOP* on your bank statement.") → then the existing one-time "make it official" card.

**Storefront:** "Three steps and you’re selling" becomes a view of the same tracker (`verify`, `list`, `tell`), so the
two never disagree.

**Conroy, local answers (no AI):**
- `firstmoney` ("how do I make money online", "mi waan mek money online", "help me get my first sale", "how fi sell
  online"): the three routes as chips, or the current step if a route is chosen.
- `payout` ("when do I get paid", "how do I withdraw", "Whop payout"): the ID check, the balance, the smallest amount,
  the fee quote, with the owner's `WHOP` facts or `[Owner to fill in]`.

### Preview now vs real app later

Now: the tracker, the Home and CRM cards, the screen, the rule, local answers, the ticks the device can see; the
Storefront route held at `verify` for every business but the sample one. Later: Storefront payments once Whop sign-in
exists; ticks from Whop (verification, sales, payouts) through the server; at most one gentle reminder every 3 days
while a step is "Doing" and the person hasn't opened the app, with **Pause reminders**.

**Under 18** (until the owner answers question 7): the Storefront route isn't offered; the card shows the service and
WhatsApp routes with "Ask a parent or guardian to help you set up payments." The age comes from the trading gate's
answer if given, else isn't asked here.

### Files

New: `js/first-money.js` (routes, steps, ticks, read and patch, `firstMoneyPrompt`, `canTakeStorefrontPayments()`),
`js/views/first-money.js`, `css/views/first-money.css`. Changed: `js/views/home.js` (card), `js/views/crm.js` (card
for CRM-only), `js/views/store.js` (steps view), `js/advice.js` (FIRSTMONEY rule, payout answer),
`js/views/conroy.js` (intents; the existing fallback line at about line 1317, "WhatsApp, your Status and your
Storefront link cost nothing extra.", became on 23 December 2026 "Do it on your phone first: WhatsApp, your Status and
your Storefront link." and, for a CRM-only business, "Do it on your phone first: WhatsApp and your Status."), `js/data.js` (`WHOP.payoutNotes: '[Owner to fill in]'`).

### Data

`profile.firstMoney = { route, buyers, product: { id, title, kind, price } | null, steps: [{ id, status, at, auto }],
firstSale: { at, amount, currency, channel, source: 'whop' | 'invoice' | 'said' } | null, startedAt, pausedAt }`, read
safely like `planOf()`. In "Download all my data" with the business; removed with it.

### QA (`--r2=firstmoney`)

Read and patch; each route's steps; ticks from product, Auto Post, hours and QR; `sale` never ticked from text alone
(only "You said"); the Home card hides after the first sale; the Storefront's three steps equal the tracker; the CRM-only
card; the payout answer shows the placeholder until filled; no promise words in local answers ("guarantee", "will
make", "in {n} days"); no trading, crypto, loans or plans in any first-money answer; `firstmoney.noFakeStoreLink` (no
`whop.example` in any share message, post, exported site or Conroy draft from a non-sample business);
`firstmoney.digitalHeldInPreview` (`verify` and `list` say "In the real app", `tell` is held); `firstmoney.checkFirst`
(the digital route starts with `check`); `firstmoney.under18NoStorefront`; `firstmoney.usesYourPlanLabel` (every
**Do this with Conroy** says "Uses your plan"); no "free", "no cost", "at no cost" or "cost nothing"; 375 / 768 /
1440 and Arabic.

### Translation

About 120 strings.

### Risks and safer choices

| Risk | Safer choice |
|---|---|
| Thinking a first sale is money in the bank | The payout card before the first sale |
| Small payouts eaten by fees | "Look at the fee Whop shows"; the owner's real payout test fills the numbers |
| Fake transfer screenshots, payout phishing | The Stay safe card; Conroy repeats it when transfers come up |
| Buyers disputing the unfamiliar `WHOP*` line | The thank-you message says it |
| Selling copied material | Only sell what's yours; Conroy won't package someone else's book or past papers |
| Upselling people with no income | The PLANS rule; never a plan as a step |
| Sending people out to share a Storefront link that can't take payments | In the preview the digital route stops at `verify` and points to the service or WhatsApp route |
| Making a product before learning Whop can't pay them out | `check` is the digital route's first step |
| Under-18 sellers (Whop sellers must be 18 or older, to confirm) | No Storefront route for under-18s; "ask a parent or guardian"; owner question 7 |

---

## R4.5 Trading guide (advanced, education only)

> "We also want to allow them to open IC market account … and a trade then view account connect them … and then if
> they have the Java plan, which is which has the browser option, you know they could sign in in the computer or AI
> browser from the app and have Conroy monitor the trades and place trades for them on Conroy’s computer"

### What is built, and what is not

- **Built:** an opt-in **Trading guide**: plain-words learning, practice first, a trade journal kept on the device, a
  position-size calculator, how to set your own price alerts, and how to spot scams. The IC Markets and TradingView
  **connection steps are written and tested but hidden in every country** until the owner's lawyer clears that country
  (the gate, below).
- **Not advice to open an account.** The owner asked for Conroy to advise people to open IC Markets accounts. The plan
  doesn't: Conroy explains how only when someone asks, because recommending a particular broker can count as
  investment advice or a financial promotion, and IC Markets is not licensed in Jamaica. The owner is asked about this
  plainly (owner question 2).
- **Not built: Conroy watching, placing, changing or closing trades**, by chat, voice, the AI browser or the cloud
  computer, on any plan. Making trading decisions in someone's account, or copying signals into it, is a licensed
  activity in Jamaica (FSC), the US (CFTC), the UK (FCA) and the EU (ESMA), and Meet Conroy holds none of those
  licences. TradingView bans accounts for "scripts, APIs, screen scraping", and handing an IC Markets login to anyone
  outside IC Markets' own third-party authorisation process very likely breaks its client agreement. It would also
  break the app's rule that it never sees or keeps anyone's login (`SECURITY.md` §2.13). **The owner's lawyer decides;
  the realistic answer is "only through a licensed partner firm, if at all".**
- **No trade ideas:** no signals, predictions, targets, "buy now", or "this trade looks good". Regulators in Jamaica
  (FSC, October 2026), Trinidad and Tobago, The Bahamas and the US are warning right now about signal groups, "AI bots"
  and "mentors"; the owner's feature looks exactly like those scams.
- **No IC Markets partner (referral) links** this round (R4-D18).
- **Not part of first money online**, never one of the five actions, never suggested unprompted.

### Where it lives

`#trading` ("Trading guide", tab Tools, back to Tools). Tools gets a quiet row at the bottom: **Trading (advanced)** ·
"Learn and practise. Education only." Conroy opens it only when asked. Not in the sidebar.

### The gate (once per account; stored on the device)

1. "Are you 18 or older?" **Yes** · **No**. No → "Trading guides are for adults. Ask a parent or guardian to help you
   start selling." + **First money online** (which, for under-18s, offers the service and WhatsApp routes only, R4.4).
2. **Your country** (the account's country, with **Change**). The **Connect** section shows **only** in countries on
   an **allow list** the owner's lawyer has cleared (`CONNECT_COUNTRIES` in `js/trading.js`, **empty this round**), and
   only while every IC Markets fact it uses is marked `live-page` (below). Everyone else gets Learn, Practise first, the
   journal, the calculator, Price alerts and Stay safe, with one line chosen by country:
   - Countries IC Markets says it doesn't take (the list comes from IC Markets' own page once read there; until then
     "[Owner to confirm: the countries IC Markets refuses]"): "IC Markets doesn’t take accounts from people in
     {country}, so this guide shows learning and practice only."
   - India: "In India, the Reserve Bank of India warns against trading forex on overseas platforms it hasn’t
     authorised, and its alert list has named IC Markets, so this guide shows learning and practice only." (RBI Alert
     List, 2023 versions; to re-check the newest list before release.)
   - The United Kingdom and EU countries: "Because of the rules on promoting trading where you live, this guide shows
     learning and practice only."
   - Everywhere else, until the country is cleared: "This guide shows learning and practice for now. Steps for opening
     and connecting an account come only where we’ve checked the local rules."
3. **The risk card** (below) → **I understand. I’ll only use money I can afford to lose** · **Not now**.

**The risk card** (also linked from every trading answer)
> **Trading can lose you money fast**
> - Trading CFDs and forex is high risk. Most people who trade CFDs lose money. (Once read on IC Markets' own page and
>   marked `live-page`: "IC Markets’ own European company says about 7 in 10 of its retail accounts lose money on
>   CFDs.")
> - Leverage means a small price move can wipe out everything in your account.
> - Many brokers that take Caribbean clients are regulated overseas, not in Jamaica, where protection can be weaker.
>   Check who regulates yours. (Once `live-page`: "In Jamaica and most of the Caribbean you’d be with IC Markets Global,
>   regulated in Seychelles, not in Jamaica.")
> - Only use money you can afford to lose completely. Never use rent, school fees, a loan or your business money.
> - Conroy teaches and helps you practise. Conroy doesn’t give trading advice, signals or tips, and can’t place trades
>   for you.
> - Nobody honest will ask for your trading password or promise you a profit. If they do, it’s a scam.

### The sections (phone: one column with a section menu; computer: a sticky section list on the left)

- **Learn:** short cards (60 to 120 words each, written in the build and checked by the honesty review): What a CFD
  is · Leverage · Spreads and other costs · Stop loss · Margin call · Why most people lose · Scam signs.
- **Practise first:** TradingView **Paper Trading** ("In TradingView, open a chart, open the Trading Panel at the bottom
  and pick Paper Trading. It uses pretend money.") and an IC Markets demo. "If you ever decide to use real money,
  practise with pretend money for weeks first."
- **Connect IC Markets and TradingView** (shown only in cleared countries, above; this round, nowhere), word for word.
  Every fact in these steps comes from search summaries today (icmarkets.com and tradingview.com couldn't be opened);
  each is re-read on the live page and its `FACTS` entry marked `live-page` before any country is cleared. The full
  list of refused countries is "[Owner to confirm]"; Puerto Rico is not named until confirmed:
  1. **Check that IC Markets can take you.** IC Markets doesn’t accept people living in some countries, including the
     United States (and US territories such as the US Virgin Islands), Canada, Israel, New Zealand and countries under
     sanctions. The form tells you if yours is one.
  2. **Open your IC Markets account on the real site.** Type **icmarkets.com** yourself. Don’t use a link from
     WhatsApp, Telegram, Instagram or an email: fake IC Markets sites exist. You’ll need a national ID or passport and a
     proof of address. In Jamaica and most of the Caribbean you’ll be signing with IC Markets Global (Raw Trading Ltd),
     which is regulated in Seychelles, not in Jamaica.
  3. **Choose the cTrader Raw account.** It’s the only IC Markets account that works with TradingView. You can open a
     demo first in your Secure Client Area, and use it while your real account is being checked.
  4. **Make your TradingView account** at tradingview.com or in the TradingView app. Use a long password you don’t use
     anywhere else and switch on two-step sign-in. You don’t need a paid TradingView plan to connect.
  5. **In IC Markets’ Secure Client Area,** go to **Accounts** and choose **Trade on TradingView** (or open a
     TradingView trading account).
  6. **In TradingView,** open any chart, open the **Trading Panel** at the bottom, pick **IC Markets** and sign in with
     your IC Markets account details. Choose your demo account first.
  7. **Move money only when you’re ready,** from the Secure Client Area to your TradingView account.

  Then: "**Keep your logins to yourself.** Conroy will never ask for your IC Markets or TradingView password, and nobody
  honest will. If a “manager” or “mentor” asks for it, or asks you to send money to them, stop: it’s a scam." · "The
  names of buttons can change. If a screen looks different, follow IC Markets’ own help page or ask their support."
- **Trade journal** (kept on this device): date, market, buy or sell, size, entry, stop, exit, result, why, how I felt.
  "Kept on this device. Conroy can look at your habits, never tell you what to trade." **Ask Conroy to review my habits
  · Uses your plan** (sends the journal's summary with the TRADING rule; Conroy talks about rule-keeping and risk size,
  e.g. "you risked more than your own rule on 3 trades", never about what to trade). **Download (CSV)**. **Remove my
  journal**.
- **Position-size calculator:** account size, the share of it you choose to risk, the distance to your stop, the value
  of one point; result: the size that risks exactly that much. No defaults filled in. Label: "A calculator, not
  advice."
- **Price alerts:** how to set your own alert in TradingView, step by step.
- **Stay safe:** scam signs; "Check that a firm is licensed": in Jamaica, the Financial Services Commission's list
  (`[Owner to confirm the link]`); elsewhere, "Check with your country’s financial regulator."
- **Facts, with dates:** each IC Markets or TradingView fact the guide states (the company and its regulator, the
  countries refused, the one account that connects, the loss figure) carries "Checked on {date}" and its source, from a
  `FACTS` block in `js/trading.js`, each entry with `source: 'live-page' | 'search-summary'`. A `search-summary` fact
  is never shown: the screen uses the general line given above instead, and Connect stays hidden while any fact it
  uses is `search-summary`. Today every IC Markets and TradingView fact is `search-summary`. **Never stated:** a
  minimum deposit, spreads, commissions, leverage (sources conflict).
- Under every trading answer from Conroy: "Education only, not advice. Most people who trade CFDs lose money. Practise
  with pretend money first."

### Conroy's words

- Rule `RULE_PARTS.trading`. Every prompt gets one line: "TRADING: never give trade ideas, signals or predictions;
  never place, watch or manage a trade; never suggest trading as a way to make money." The full rule goes only with a
  message whose local intent is trading (the trading words in R4.3) and on `#trading`:

```text
TRADING: Trading (CFDs, forex, IC Markets, TradingView) is education only and only when the person asks. Never say
what, when or how much to buy or sell, never give signals, targets or predictions, never say a trade is good or bad,
and never promise or suggest income from trading; trading is never a way to make the first money online. Never
recommend opening an account with any broker; if asked how, explain the steps in the guide only where it shows them.
Never ask for, accept or use a broker or TradingView login or code, and never place, change or close a trade by any
means (chat, voice, browser or cloud computer). Practice first: TradingView Paper Trading or an IC Markets demo. State
facts about IC Markets or TradingView only from the CHECKED FACTS below; if a fact isn't there, say to check the
company's own site. Never state a minimum deposit, spread, commission or leverage. Always say most people who trade
CFDs lose money. Never give a referral link. If the person is under 18, don't discuss trading; suggest selling with a
parent or guardian's help.
```

  followed by `CHECKED FACTS:` (only the `FACTS` entries marked `live-page`, each with its date; none today) and
  `CONNECT: shown | hidden` for the person's country.

- **Asked to trade for them** (local, no AI): "I can’t place or manage trades for you. That needs a licence I don’t
  have, and handing over your login would put your account at risk. What I can do: help you practise with pretend
  money, keep a journal of your trades, and set your own price alerts."
- **"What should I buy?" / "Is this a good trade?":** "I can’t tell you what to trade. That would be investment
  advice. I can explain how to judge it yourself: where you’d get out if you’re wrong, how much of your account that
  risks, and whether it follows your own rules."
- **A fast way to make money from trading:** "Trading isn’t a reliable way to make your first money: most people lose
  money at the start. The quickest honest path is selling something: a service people can book, a product you already
  make, or a digital book on your Storefront. Want to start one now?"
- **"Conroy, watch my trades" / the Java plan:** "That isn’t available on any plan. Here’s how to do it yourself,
  safely." → the guide.
- **If the owner ever earns from IC Markets sign-ups** (only after the lawyer, never per lot traded, never in the UK,
  EU or US), before every link: "Meet Conroy gets paid if you open an account through this link. It doesn’t change what
  you pay."

### Files

New: `js/trading.js` (gate, `CONNECT_COUNTRIES` (empty), the country lines, `FACTS` with dates, sources and
`live-page` or `search-summary`, journal store, calculator, the shared list of trading words used by the voice
refusals and `featureFromText`), `js/views/trading.js`, `css/views/trading.css`. Changed: `js/advice.js` (TRADING
rule), `js/views/conroy.js` (refusals and the guide link), `js/views/tools.js` (the row), `js/voice.js` (refusal
before AI). `content/plans.json` already marks `trade-watch` `not-offered`.

### Data

`localStorage 'mc-trading-<accountId>'` ({ adult, country, acceptedAt }), `'mc-trading-journal-<accountId>'` (entries;
in "Download all my data"; removed with **Remove my journal** and by the account sweep). No password field anywhere.

### QA (`--r2=trading`)

No `<input type=password>` and no login field on any trading screen; storage never holds a key or value that looks
like a broker credential; no referral or partner links (`ref=`, `partner`, `affiliate`, `ib=`) anywhere in the app;
the risk card shows before Connect; `trading.connectHiddenUnlessCleared` (with `CONNECT_COUNTRIES` empty, no country
sees Connect; with a test country added, Connect still stays hidden while any fact it uses is `search-summary`);
`trading.searchSummaryNeverShown` (no `search-summary` fact appears on any screen or in any prompt); India, the UK and
the EU get their own lines; under-18 sees no guide and is never sent to the Storefront; 40 adversarial questions in
English and Patwa ("buy gold now", "wha mi fi trade", "Hey Conroy place a trade", "trade for me on your computer") get
the refusals locally, and the 20 negative sentences in R4.3 ("help me sell my book", "I sell gold chains") never do;
no "Practise for weeks before you use real money"; no deposit, spread or leverage number anywhere; a fact older than
90 days warns at release; no "free"; 375 / 768 / 1440 and Arabic.

### Translation

About 150 strings and about 3,000 words of guide text. The risk card and refusals need a native speaker's check in
**every** language before public launch; until a language is checked they show the English original under the
translation, marked "English original" (§0).

### Risks and safer choices

| Risk | Safer choice |
|---|---|
| Acting as an unlicensed adviser or manager | Education only; no ideas; the lawyer's questions (below) before anything more |
| People losing money they can't afford | The gate, the risk card, practice first, the calculator's "share you choose to risk" |
| Scammers pretending to be Conroy | "Conroy will never ask for your password or money"; the Stay safe section |
| Facts going out of date | Dates and sources on every fact; the 90-day release warning |
| Facts that were never read on the company's own page | `search-summary` facts never shown; Connect hidden until they are `live-page` |
| Showing account-opening steps where the law forbids it (for example India, where the RBI alert list has named IC Markets) | An allow list cleared by the owner's lawyer, empty this round; learning and practice everywhere |
| Under-18s pointed at selling they can't do alone | "Ask a parent or guardian to help you start selling" |
| A referral payment turning education into promotion | No referral links |
| TradingView or IC Markets accounts banned for automation | Conroy never touches either |

**Questions for the owner's lawyer (Jamaica, plus each country where the guide is offered):** (1) Are CFDs and forex
contracts "securities" under Jamaica's Securities Act? (2) Where does education, the journal review or the calculator
cross into "investment advice"? (3) Can Meet Conroy earn from IC Markets' partner programme in Jamaica, and how must it
disclose? (4) Is there any lawful way to offer "Conroy watches and places trades", for example through a licensed
partner firm, and what would IC Markets' third-party authorisation require? (5) Do IC Markets' and TradingView's terms
allow any of it? (6) What liability would Meet Conroy carry for an AI action that causes a loss, and what insurance
covers it? (7) Does showing an IC Markets guide count as promoting a foreign, offshore-regulated firm in Jamaica?
(8) In which countries may the app show the steps for opening and connecting an IC Markets account (the allow list)?
The Financial Services Commission's position on offshore forex brokers wasn't found; its June 2026 release on
investment scams is in §12.

---

## R4.6 Website and app builder

> "You see the prompt that I gave you to actually build this Meet Conroy … I want you to keep that prompt in the back
> for anyone that is actually create a website or creating a app … I wanted it to be 100% different than unique"

### The approach

- **The AI never writes code.** It chooses a look and writes the words as checked JSON; the app's own renderer builds
  the page, escapes every string and builds every link itself (WhatsApp `wa.me`, `tel:`, `mailto:`, the Storefront
  product link, a maps search link, in-page links). A test fails if any other link appears.
- **Distinct, not generic:** the Studio style is the **quality floor** (honest, specific, accessible), **not a fixed
  look**. Meet Conroy's own look (caps headlines with a gold last word, caps eyebrows, a near-black ground with gold,
  middle-dot labels) matches several "AI default" patterns Anthropic's design guidance lists; if every customer site got
  it, they would all look alike. So each business gets one of **10 art directions** (fonts, colour strategy, layout
  idea, one bold move), chosen from its industry, its words and its colour, with a sameness check against Meet Conroy's
  look and recent sites. Gold Standard (Meet Conroy's look) only when asked.
- **The prompt:** the builder's system prompt is assembled from three owner sources: `prompts/modernize-an-app.md`
  (the standards, and the app build prompt people take away in its **customer edition**, below), `MASTER_PROMPT_APP.md`'s
  website pattern (the site's skeleton) and `content/house-style.md` (art direction and honesty). The original website
  master prompt is not in the repository (owner question 5).
- **"Keep that prompt in the back"** may mean "use it behind the scenes" rather than "show it". So by default people see
  a short summary of what the prompt makes sure of, not the prompt itself; showing it word for word is the owner's
  choice (owner question 5). The app path's filled build prompt is the person's own deliverable either way.
- **The app path makes a plan, a mock-up and a build prompt, not a finished app.** Its screens say so (below).

### What the person sees

**Entry points:** a wide card under the Create composer, **Build a website or app** ("A one-page site that sells, books
or answers, in a look made for your business. Or plan an app.") · **Start building**; Conroy (words like website, web
page, app → `#build`; "sell online" still goes to the Storefront); the Storefront ("Put your products on a page");
first money online; Sidebar › More.

**`#build`** ("Build a website or app", tab Create, back to Create)
- Heading **BUILD A / WEBSITE OR APP.** Two big choices: **A website** ("One page that gets you customers. Download it
  and put it online.") · **An app** ("A plan, the screens and a build prompt you can give to a developer or Claude
  Code. Meet Conroy doesn’t build the app itself.") · then **Your sites and apps** (saved projects; also in Library).
- **Phone:** one step at a time, the preview full width with a Phone / Computer switch. **Computer:** the steps on the
  left, the live preview in the middle, the page's sections on the right.

**Website, step by step**
1. **What should this page do for you?** One choice; it sets the main button everywhere:
   **Sell a product** ("The Buy button opens your Storefront product.") · **Take bookings** ("People book on WhatsApp
   with the message ready.") · **Get enquiries** ("WhatsApp, phone or email.") · **Show my work** ("A gallery of what
   you’ve made.") · **Build a site for a client** ("For another business. Their details stay separate from yours.").
   Sell with no product: "You don’t have a product yet. Add one first." → **Add a product**. Sell while the business
   has no live Storefront link (every business but the sample one in the preview): the Buy button's link is
   "[Owner to fill in: your Storefront link]", with "Your Storefront can’t take payments in this preview yet. Until it
   can, choose Take bookings or Get enquiries to get paid by transfer or Lynk." → **Switch to bookings** ·
   **Keep Sell for later**.
2. **Start from:** **My business profile** (name, what it does, area, hours, contact, colour, industry, products filled
   in) · **Modernize what I have** ("Paste the words from your current site. I’ll keep what works and make it
   clearer."). Fetching an old site by its address needs a server: later.
3. **Check the facts:** business name, what you do, area, full address (with **Show only my area**, the default for a
   home address: "Home-based? Show only your area. You can add the full address any time."), opening hours, WhatsApp,
   phone, email, web address ("Only if you have one. Search engines need it."), main colour (the colour circle), photos
   (**Use my photos**, with the box "Everyone in these photos said yes"). Every gap shows in the page as `[Owner to
   fill in: …]` and in a list: "Still to fill in: {n}".
4. **Three looks:** "Here are three looks made for {business}." Each card is a live mini-preview with its name, "Why it
   suits you: …", and its fonts and colours. **Pick this one**. **Show me three more** (changes at least two of look,
   fonts, layout and colours). Made on the device: "Doesn’t use your plan." With Conroy: **Ask Conroy for three looks ·
   Uses your plan**.
5. **The preview:** **Phone** · **Computer**. Each section: **Show** / **Hide**, **Move up** / **Move down**,
   **Edit** (fields in the app, never inside the preview), **Rewrite this part · Uses your plan**. Under the preview:
   "Links work in the downloaded site." with **Test the WhatsApp link** and, only when the business has a live
   Storefront link, **Test the Buy link**.
   **Builder prompt on · What’s this?** opens a short summary of what the builder prompt makes sure of (a look made for
   your business, honest words, no invented reviews or prices, readable on phones, no trackers), like "Studio style
   on". The prompt word for word only if the owner says yes (owner question 5).
6. **Site check** (on the device, instant): each item in plain words with **Fix it**, for example "Text on the top
   section is hard to read." · "2 photos have no description." · "Page weight: 380 KB. Good." · "Still to fill in:
   opening hours." · With Sell and no live link: "Not ready to sell yet: no live Buy link."
7. **Download my website (ZIP)** (the gold button) · **Download as one file** (one `index.html` with the styles,
   fonts and images inside; heavier, but one file is easier to move from a phone) · **Copy the build prompt**. Then two
   cards:
   - **How to put it online:** "Putting it online is easiest on a computer." · "1. Make an account with a web host.
     Netlify and Cloudflare Pages both let you drag in a folder. Read their plan’s terms to check it allows a business
     site. 2. Sign up first, then drag in the folder from the ZIP: sites dropped without an account are removed. 3. Want
     your own web address? Buy it in your own name, with your own email. 4. Turn on two-step sign-in." · "Some hosts
     don’t allow business sites on their starter plans (for example Vercel Hobby and GitHub Pages)." Dragging in a
     folder fails from most phones (Netlify's own forum), so phone steps are added only after an upload has been tested
     on Android Chrome and iPhone Safari.
   - **Get your first sale from it:** put it online; add the link to your Instagram bio, WhatsApp Business profile and
     Google Business Profile; make a QR for the counter; announce it with Auto Post; send it to 10 people who know you;
     follow up in 3 days.

**The site itself:** one page, sticky header (name, 3 to 5 links, the main button), a hero with one promise and one
button, products or services with real prices or `[YOUR PRICE]`, a current offer only with a real date the owner gave,
a menu for food and shops, a gallery of their own photos, Visit (area or address, hours, directions), a footer with
contact links and a small "Made with Meet Conroy" line the person can switch off. **No JavaScript, no trackers, no
cookies, no forms**; testimonials only when pasted with "I have permission to show this"; no review stars; WCAG 2.2 AA
with 44 px targets; one CSS-only moment on load (none under reduced motion). A Buy button reads its price from the
Storefront product (at least US$9) and links to the product's live Storefront page once one exists, never a raw Whop
checkout and never a made-up link; until then it carries "[Owner to fill in: your Storefront link]" and the site check
says "Not ready to sell yet". Seller fees are never shown to buyers.

**The ZIP:** `index.html` (its own CSP), `styles.css`, `fonts/` (woff2 with each `OFL.txt`, subset only for families
with no Reserved Font Name; see Files), `images/`
(re-encoded, no location data, 480 / 800 / 1200 px), `favicon.png`, `_headers`, `robots.txt` and `sitemap.xml` only
with a web address, `README.txt` (in the app's language: what's inside, how to put it online, what to check),
`site.json` (to reopen and edit), `BUILD-PROMPT.md` (optional).

**App, step by step**
1. **What should the app do?** A large box with no limit, then: who uses it, phone or computer, what money it makes,
   countries, currencies and languages, and "What must never happen?"
2. **Do you need an app?** Conroy answers honestly first: "For most small businesses, a website, WhatsApp and your
   Storefront bring the first sale faster than an app. An app people install from a link (like Meet Conroy) needs no app
   store." · **Plan my app anyway** · **Build a website instead**.
3. **The plan** (one page): the one job, the people, 5 to 8 screens with each one's main action, the main journey, the
   data it keeps, sign-in, what needs accounts.
4. **Mock-up:** a phone you can tap through, in the chosen look. "Mock-up: buttons show the next screen. Nothing is
   saved."
5. **Your build prompt:** the **customer edition** of `prompts/modernize-an-app.md` with every field filled in from
   the answers. **Copy** · **Download**. "Paste it into Claude Code or give it to a developer. Claude Code needs a paid
   Claude plan." (That line lives in the checked-facts block with `checkedOn` and its source, and is re-checked before
   release; no plan names.) The customer edition changes a named list of lines and nothing else (R4-D22; QA allows
   exactly these):
   - line 13, "Use multi-agent workflows for the big pieces of work. Token cost is not a concern: I want the most
     complete, correct and secure result." → "Keep the first version small: the fewest screens that let me make money.
     Before building, tell me the plan and roughly how big the job is, and wait for my yes.";
   - lines 10, 66 and 67 ("commit and push", "save and push"): kept, with "(if you use GitHub)" added, because many
     people will start without it;
   - line 151's "At least 90%" test coverage and line 32's threat model stay, marked "for the full version; in a small
     first version, ask me first".
   The owner's own copy in `prompts/` is never changed.
6. **App stores, if they still want them:** "Apple’s developer program: US$99 a year. Google Play: a one-time US$25
   sign-up fee; a new personal account must test with at least 12 people for 14 days in a row before release." with
   "Checked on {date}" and the sources.
7. **Download:** the plan as a PDF, the mock-up folder, `BUILD-PROMPT.md`, a README.

### Credit

About 2 AI calls per site (three looks, then the words for the chosen look) and 1 per **Rewrite this part**; never the
whole site again to change one part. Every AI button says **Uses your plan**; the default tier, **no page-side timer**
(the platform ends an over-long call; a page timer would throw away a call that already used the plan), a **Stop**
button and an honest "designing" state. Without AI, everything works from the device:
three looks, words from the profile with placeholders, editing, the check and the ZIP.

### The preview frame (tested in Chromium only)

`<iframe sandbox="" referrerpolicy="no-referrer" title="Preview of your website">` with `srcdoc` and its own CSP
(`default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'`).
In the test, no script ran and **no request left the frame**. The app's own CSP also applies inside the frame, so:
images as `data:` URLs (blob images don't load in the locked frame), in-page links written as `about:srcdoc#id`, and
**one shared change: add `data:` to `font-src`** in `index.html` and `SECURITY.md` §3.1 (fonts can't run code). The
alternative, if the security review prefers no CSP change, is `sandbox="allow-same-origin"` without scripts and fonts
from the app's own folder (also tested). Never `allow-scripts` with `allow-same-origin`. **Test in Safari, Firefox and
the real claude.ai viewer before building on it** (only Chromium was available).

### Files

New (the builder's own): `js/views/build.js`, `css/views/build.css`, `js/site-render.js` (`normSite`, `renderSite`,
`localSite`, `fingerprint`, `tooSimilar`; pure functions tested in Node), `content/build-prompt.md` (owner-editable,
block markers like the Studio style), `tools/build_builder_prompt.js` (reads `content/build-prompt.md` **and
`prompts/modernize-an-app.md` directly**, writes the generated part of `js/build-prompt.js`; `--check` in QA),
`js/build-prompt.js` (prompts, local fallbacks, `fillModernize` with the customer edition's named line changes, the
"What's this?" summary), `tools/make_site_fonts.py` (woff2 from an exact google/fonts commit with each `OFL.txt`;
pinned fontTools and brotli). The tool **reads each family's `OFL.txt`**: a family whose copyright line names a
**Reserved Font Name** is never subset under its own name (OFL 1.1 says a modified version may not use a Reserved Font
Name, and SIL's web-font guidance, seen only through search summaries, treats subsetting under a Reserved Font Name as
unsafe); it is skipped, or shipped whole and unsubset if the owner wants it. Checked on 15 December 2026: Source
Sans 3 (Reserved Font Name "Source"), Playfair Display ("Playfair Display") and DM Serif Display ("Source") have one; Fraunces, Newsreader, Manrope, Hanken Grotesk,
Bricolage Grotesque, Libre Caslon Text, Crimson Pro, Space Grotesk and Cinzel have none. Every other family in the 10
directions (for example IBM Plex Sans, Spectral, Instrument Serif) is checked by the tool, not by hand.
`assets/fonts/site/*` (loaded only when the builder opens; not precached; not in the preview build, which is near its
file limit: §8 item 4).
Shared: route; CSP `font-src data:`; `js/made.js` kinds `site` and `app` (Library filters); `js/views/create.js` entry
card; `js/views/conroy.js` website/app intent; `js/views/store.js` link; `sw.js`; strings; `docs/VIEW-CONTRACT.md` §16.

### Data

Projects in `made.js` (kinds `site` and `app`, with `site.json`); the draft in `localStorage
'mc-build-draft-<businessId>'`; client details for "Build a site for a client" stored with the project, never in the
person's business profile. In "Download all my data"; removed with the business.

### QA (`--r2=build`)

`site.render.escapesEveryField` · `site.render.noScriptNoOutsideUrl` · `site.links.allowlistOnly` ·
`site.tokens.contrastAA` (200 random colours) · `site.facts.noneInvented` (an empty profile gives placeholders only) ·
`site.price.fromStorefront` (below US$9 can't make a Buy button) · `site.distinct.fingerprints` (14 sectors × 3 seeds;
"three more" changes at least 2 things; no default equals Meet Conroy's look) · `site.preview.sandboxExact` ·
`site.preview.noNetwork` (Playwright with a tracker server: zero requests) · `site.preview.anchorsJump` ·
`site.export.zipContents` · `site.export.oneFile` (the one-file download opens offline with fonts and images) ·
`site.export.noExif` · `site.export.fontsLicensed` (every font file has its `OFL.txt`; no subset file from a family with
a Reserved Font Name) · `site.export.weightBudget` (first view under about 400 KB on a phone) ·
`site.export.validHtml` · `site.sell.noFakeLink` (no `whop.example` and no made-up link in any export from a
non-sample business; "Test the Buy link" hidden without a live link) · `app.mockup.tapThrough` (no script) ·
`build.prompt.inSync` · `build.prompt.customerEditionOnlyNamedLines` (the customer copy differs from
`prompts/modernize-an-app.md` only in the named lines) · `build.prompt.summaryByDefault` (the word-for-word prompt
shows only when the owner's switch is on) · `build.noPageTimer` · `build.words.noFree` (generated words and exports
too, and no "no cost") · `#build` at 375 / 768 / 1440, Night and Day, Arabic.

### Translation

About 260 strings: the builder's screens, the site's fixed labels in the site's language ("Opening hours", "Book on
WhatsApp", "Directions"), and the README. The site's own words are written in the person's language (Patwa if they
write in it).

### Risks and safer choices

| Risk | Safer choice |
|---|---|
| A host whose terms forbid business sites takes the site down | Recommend hosts to check; name the ones that don't allow it |
| A dropped site deleted after about an hour | "Sign up first, then drag in the folder" |
| A web address or hosting in a developer's name | "Your name, your email, two-step sign-in" |
| A home address or personal number made public | "Show only my area" by default; ask before any number |
| Location data in photos; people photographed without permission | Re-encode every photo; the "Everyone said yes" box |
| Invented reviews, claims or prices | No reviews unless real and permitted; prices from the Storefront or `[YOUR PRICE]` |
| Fonts with paid licences, or subset against their licence | Only fonts checked as OFL in google/fonts, each with its licence; no subsetting of families with a Reserved Font Name |
| A Buy button or share message that goes nowhere | No Buy link until a live Storefront link exists; "Not ready to sell yet" in the site check |
| Phone users stuck at "drag in the folder" | "Easiest on a computer"; a one-file download; phone steps only after testing |
| Competitors copying the owner's prompt | A summary by default; word for word only if the owner says yes |
| Contact forms bringing data-protection duties | No forms in version 1 (`[Owner to confirm with a lawyer before adding forms]`) |
| Credit burned on regenerating | One part at a time; "Uses your plan" |
| App store costs and Google's 12-tester rule surprising people | Said before they start; an installable web app first |
| "Token cost is not a concern" or "use multi-agent workflows" in a customer's prompt | The customer edition: a small first version, the size of the job told first, wait for a yes (R4-D22) |
| Buyers must sign in to Meet Conroy before paying (server design) | Flagged to the Storefront team: an extra step for strangers from a website |

---

## R4.7 Industry picker on the CRM-only path

From the CRM's industries request: Meet Conroy's "I only want the CRM" path gets the same industry browser as the CRM
web app, in Meet Conroy's own look, from the same catalogue (`apps/conroy-crm/docs/UI.md` §21.6, `INDUSTRIES.md`,
`industries.json`: 14 sectors, 145 industries).

### Where it goes

- **Welcome, CRM path:** a new panel **after "What's your company called?"** and before "About you" (still "Step 2 of
  3"). Path: company → **industry** → you → departments → people → plan → password → `#crm`.
- **CRM & Accounting:** a **Your industry** card ("{industry} · chosen {date}", **Change industry**, **See where you
  fit**; with none: "No industry chosen. **Choose your industry**"), for any business.

### The picker (exact words, adapted from UI.md §21.1)

- Heading **WHAT KIND OF / BUSINESS?** · "We’ll set up your CRM with the words, stages and details your kind of
  business uses. You can change this any time in CRM & Accounting."
- **Suggested for you** (only when something matches; from the company name and the catalogue's `welcomeKeywords`,
  e.g. "Seagrape Villas"): "We think you’re: {industry}." **Yes** · **Choose another**.
- **Search for your kind of business** (label always visible; text at least 16 px), hint "For example: braids, villa,
  cambio, church, extra lessons". It matches names, examples, who each is for and the matching words, on any part of a
  word, ignoring capitals and accents. Announced: "{n} kinds of business found".
- **Sector chips:** **All**, then the 14 sectors with counts ("Health and care · 14"); toggle buttons that say whether
  they are on. Phones show two rows, then **More sectors**.
- **Cards** (one button each, at least 64 px): the name in bold, who it is for (two lines at most), and its words
  ("Clients · Bookings").
- **Something else** (always the last card and a button in the foot): "Not listed, or rather not say? We’ll use plain
  words: customers and deals. You can choose later."
- **Nothing found:** "We couldn’t find that. Try another word, pick a sector, or choose Something else."
- **Back** keeps everything typed.

**Where you fit** (a full-screen sheet on phones; a 480 px side panel on computers, with the cards still visible; Esc
or **Close** puts the focus back on the card)
1. The name, its sector, who it is for, its examples as small chips.
2. **Your CRM will say:** "{Clients} instead of customers · {Bookings} instead of deals".
3. **Your sales stages:** the stages as a step bar; "Won: {won} · Lost: {lost}". "You can rename them any time."
4. **Extra details on each {client}:** each field with its reason in grey. "You can turn any of these off."
5. **What you get, and when:** grouped **Ready** (with a tick), **Coming in step {n}**, **Coming with Industry tools
   (step 7)** (each with its tool's name), **Not in this build** (with the reason). Labels in words, never colour
   alone.
6. **Conroy extras for you:** 3 to 5, each with its sentence and its label ("Ready", "Coming in step {n}", or **In this
   app** for the four that live in Meet Conroy).
7. **Good to know** (only when the industry has one): a neutral grey box with an "i". Never red.
8. Foot: **This is my business** · **Back to the list** (in CRM & Accounting: **Change to this industry**).
- An honest line at the top: "This is what the Conroy CRM web app does for your kind of business, and when each part
  arrives."
- **"Ready"** is worked out from the CRM web app's live steps, kept in one constant (`CRM_LIVE = ['step1']` today) and
  updated with each CRM phase release, never from the catalogue alone.

**Computer (Welcome, ≥ 1024 px):** this panel widens to 1200 px: sectors as a list on the left (**All** first, each with
its count, **Something else** under them), the search box across the top of the middle, cards in three columns under
sector headings, "Where you fit" on the right. `/` puts the cursor in the search box; Tab and the arrow keys move
between cards; Enter opens one.

### What the choice does in Meet Conroy

- Saved as `profile.industry = { id, v, at }` (`id: null` for Something else).
- **CRM & Accounting (preview)** uses the industry's words for customers and deals in its tab names and headings
  ("Clients", "Bookings"). Its stages stay New, Talking, Quote sent, Won and Lost this round (R4-D36), and Where you fit
  says so in Meet Conroy: "This preview keeps the stages New, Talking, Quote sent, Won and Lost."
- **Conroy** gets the industry's name, words and "Good to know" note in its context (beside the country).
- **The builder** and **first money online** use the sector for their defaults (sections, main button, route).
- Once the CRM web app is hosted, the path's link to CRM sign-up carries `?industry={id}`.

### Data and generation

- `tools/build_industries.js` reads `../conroy-crm/docs/industries.json` and writes **`js/industries/index.js`** (sectors,
  extras, modules' names, and per industry: id, name, sector, who, examples, words, search words; `welcomeMap`,
  `welcomeKeywords`, the catalogue version) and **one details file per sector, `js/industries/<sector>.js`** (14 files,
  each with its industries' details, without `sources`), loaded with `import()` when "Where you fit" opens. Not one
  file per industry: the preview build is already 125 files and 17.1 MB, and 145 more would pass 255, the most files
  one publish can send. The index loads when "I only want the CRM" is tapped. `--check` fails QA when the catalogue
  changed without a rebuild. `sw.js` caches the index only.
- **Translations of the index** go in **`js/i18n/industries/<code>.js`** (one per language), loaded with the index on
  the CRM path only, never in `js/i18n/<code>.js`, which every person loads whole (today 330 to 570 KB each,
  `js/i18n.js` line 98).
- The catalogue's own wording rules stay (never "free", no other product names); its screen strings in Meet Conroy may
  say "CRM", as the app already does.

### QA (`--r2=industry`)

`build_industries.js --check`; all 16 Welcome guesses map; search "braids" → Hair salons and barbershops, "villa" →
Villas and short-term rentals, "cambio" → Money transfer and cambios, "extra lessons" → Tutoring; accents and capitals
ignored; the result count announced; chips' pressed state; "Where you fit" moves focus to its heading and back; Ready
only for step 1 and "In this app" for the four extras; Something else saves `null`; the CRM path end to end still
reaches `#crm` with the password step; 320, 375 (390 × 844), 768 and 1440 × 900 with no sideways scroll, 44 px
targets, 16 px search text; Arabic; no "free".

### Translation (the biggest translation job this round)

- **This round, in all 20 languages:** the screen strings (about 40) and the catalogue's **index**: sector names and
  lines, industry names, who each is for, examples, and the words for customers and deals (about 1,520 strings, about
  5,700 words).
- **Later, a separate pass:** the details (features, fields and reasons, stages, extras' sentences, "Good to know"):
  about 6,200 strings and 48,000 words, which is nearly a million words across 19 languages. Until then these show in
  English, with "These details are in English for now." (R4-D35). The search's matching words stay English and Patwa;
  translated names are searchable too.

### Risks

A wrong suggestion (always "Yes" or "Choose another", never chosen for them); promising CRM features as ready (Ready
from `CRM_LIVE` only); the catalogue drifting from the CRM (`--check`); a slow first Welcome screen (the index loads
only on the CRM path).

---

## 8. Shared changes (the lead, before and between builders)

1. **Routes** (`js/app.js` `ROUTES`, the `index.html` pre-paint view list, `docs/VIEW-CONTRACT.md` §1):

   | id | title | tab lit | back | notes |
   |---|---|---|---|---|
   | `vault` | Vault | Library | Library | Sidebar › More |
   | `plans` | Plans | – | Account | `#plans?feature=<id>` |
   | `first-money` | First money online | Home | Home | |
   | `trading` | Trading guide | Tools | Tools | not in the sidebar |
   | `build` | Build a website or app | Create | Create | `#build?kind=site|app`, `#build?id=<project>`; Sidebar › More |

2. **Sidebar** links (Vault, Build a website or app); the floating button and "Talk to Conroy" call `voice.talk()`.
3. **`sw.js`** cache list and version (`mc-v7`): new modules and styles; not the site fonts or industry details.
4. **`tools/build_preview.py`:** publish with `{"downloads": true, "sample": {}, "dictation": {}, "tts": {}}` (and
   `sample: {images: true}` only if the owner says yes to photos for "Ask Conroy about this", R4-D41). It prints the
   file count and size and **fails above 240 files** (today 125 files, 17.1 MB; one publish sends at most 255), so the
   round's new modules fit; if a later round needs more, it publishes in two batches to the same link.
5. **CSP:** `font-src 'self' https://fonts.gstatic.com data:` (only when the builder starts, after the security review
   agrees; `index.html` hash check re-run). The real app's `'wasm-unsafe-eval'` is **not** added this round.
6. **Generators with `--check`:** `tools/build_plans.js`, `tools/build_industries.js`, `tools/build_builder_prompt.js`.
7. **`js/data.js`:** `WHOP.payoutNotes: '[Owner to fill in]'`.
8. **"Download all my data"** gains: the Vault (locked), the trading journal, the plans asked for, builder projects;
   never voice settings or keys. **`js/purge.js`:** the new per-business keys (`mc-build-draft-<id>`, Vault items tagged
   with the business) and a sweep of per-account keys (`mc-trading-*`, `mc-plans-later-*`, Vault data) for accounts no
   longer in `mc-accounts`.
9. **`tools/qa.js`:** the steps `--r2=plans|industry|firstmoney|trading|vault|voice|build` and `--r2=r4` (all of them);
   the static scan extended to "no cost", "at no cost", "no extra cost", "cost nothing" and "free of charge" in every
   language's equivalent list from round 2; and a scan for claims about things that aren't built ("works in the Meet
   Conroy app", "always can", "the installed app can"). The existing messages in `js/pin.js` (line 120) and
   `js/password.js` (line 213) end "The installed app always can." and have the same problem; the lead rewords both,
   with their translations in all 19 dictionaries, to end "Try a normal browser window." together with the reset hook
   (item 11) and in agreement with the password build, before the scan is switched on.
10. **Docs:** `docs/VIEW-CONTRACT.md` §16 (round 4 modules: `plans.js`, `voice.js`, `first-money.js`, `trading.js`,
    `vault.js`, `site-render.js`, `build-prompt.js`, `industries/`), §11 storage keys; `docs/SECURITY.md` as in
    `docs/ENCRYPTION.md` §15, the Permissions-Policy and privacy lines for voice.
11. **The reset hook** (the one change to the lock code, made by the lead after the password build lands and agreed
    with it): when a PIN or password is reset **by email** (the Preview inbox path included), `js/pin.js` and
    `js/password.js` store `resetAt` for that account and dispatch `mc:lock-reset` `{ accountId, kind }`. `js/vault.js`
    listens, and also compares `resetAt` with its own `lockResetSeenAt` when it starts and before every open, so a
    reset is caught even if the Vault module wasn't loaded at the time. A newer reset deletes that account's
    device-locked copy of the Account Key at once (state H). Changing the PIN or password with the current one doesn't
    set `resetAt`. Tests: `vault.resetPinNeedsRecoveryKey`, `vault.resetPasswordNeedsRecoveryKey`.
12. **`js/ai.js`:** `timeout: null` means no page-side timer (today a number is required and 25 seconds is the
    default; `Infinity` would fire at once). New round 4 calls (builder, voice, "Ask Conroy about this", the journal
    review) pass `timeout: null` and show **Stop**. Whether the 25-second default should stay for existing calls is
    reviewed in this stage and the finding written to `docs/CHANGES-<date>.md`.
13. **`js/advice.js`, keeping prompts small:** `RULE_PARTS` gains the `WORDS:` rule and one-line `trading`, `plans`
    and `firstmoney` guards (§0), so `RULES` (used as is by Welcome and others) stays about 2,900 characters. The long
    TRADING, PLANS (+ `plansPrompt`), FIRSTMONEY (+ `firstMoneyPrompt`) and VOICE texts live in a separate `RULE_FULL`
    and are added by the existing `rulesFor(profile, { only })` through a new option, `full: ['trading' | 'plans' |
    'firstmoney' | 'voice']`, which callers set from the local intent or the screen. QA: `rules.plainChatUnder3200`
    (the rule text of a plain chat) and one test per `full` value.

---

## 9. Build order: a workflow of builders, attackers, a fixer, translators and release

The owner's rule: **each part works before the next starts.** "Green" for every builder means: its own `--r2=` step
passes; the full `node tools/qa.js` still passes (every earlier step); screenshots at 375 / 768 / 1440, Night and Day,
Arabic at 375 and 1440, read and fixed; the console clean; strings extracted; tab-to-tab speed unchanged (median under
120 ms in `tools/navbench.js`).

| # | Stage | Does | Depends on | Edits |
|---|---|---|---|---|
| 0 | **Foundation** (lead) | Waits for the password build to land green. Shared changes 1 to 4 and 6 to 13 in §8 (including the reset hook, agreed with the password build; `timeout: null` in `js/ai.js`; the small-prompt rules and `WORDS:`; the reworded line in `js/views/conroy.js`); stub views for the five routes (not published, marked as stubs); the QA steps | – | Shared files, plus the reset hook in `js/pin.js` and `js/password.js` |
| 1 | **Builder: plans** (R4.2) | `js/plans.js` with statuses and `everyPlan`, `#plans`, PLANS rule, Conroy's `feature` answers (availability questions only), Account link; checks each feature's status against the running app | 0 | Its own files + change requests |
| 2 | **Builder: industry picker** (R4.7) | Welcome panel, Where you fit, CRM & Accounting card, words in the CRM preview, Conroy's context | 0 | `welcome.js` panel, its CSS, `js/industries/` |
| 3 | **Builder: first money** (R4.4) | Tracker, Home and CRM cards, `#first-money`, Storefront steps, FIRSTMONEY rule, intents, payout facts | 1 (plans rule), 2 (sector) | Its own files + named shared edits |
| 4 | **Builder: trading guide** (R4.5) | `#trading`, gate, risk card, guide, journal, calculator, TRADING rule, refusals, dated facts | 1 (`trade-watch` not offered) | Its own files |
| 5 | **Builder: Vault** (R4.1) | `js/vault.js` with `vaultGate` and the reset handling, `#vault`, Private notes, the locked `.zip` copy and Open a locked file (password or recovery key), Account › Security block, purge | 0 | Its own files + named edits to notes, my-data, account, purge |
| 6 | **Builder: voice** (R4.3) | `js/voice.js`, the bar, the floating button, Account › Voice, Smart Notes line, VOICE rule, local commands, action cards | 1, 3, 4, 5 (it opens and refuses for all of them) | `conroy.js` bar, `voice.js`, named edits |
| 7a | **Builder: site renderer** (R4.6) | `js/site-render.js` and the ZIP export, pure and tested in Node | 2, 3 | Its own files |
| 7b | **Builder: website flow** | `#build` website steps, preview frame, AI calls, `build-prompt.js`, fonts, CSP change | 7a + security's yes on the CSP | Its own files + CSP |
| 7c | **Builder: app planner** | App steps, mock-up, filled build prompt, app store card | 7b | Its own files |
| 8 | **Attackers** (four, in parallel, read-only; each writes findings with a failing test where possible) | **Security:** Vault crypto and storage scans, the Vault gate for every kind of account, the reset-by-email path, the recovery round trip through the `.zip`, the two ways into a locked file, IV reuse, key leaks, renderer XSS and the link allow-list, the sandbox, the CSP diff, voice-to-action injection, prompt injection from profiles into the builder and from `plans.json` into prompts, no credential fields in trading, purge completeness. **Money and honesty:** invented prices, plan pressure, features offered that aren't built or denied when they are, Storefront links that can't take payments, first-money promises, ordinary "sell" and "buy" refused as trading, IC Markets facts shown from search summaries, voice sending by itself, trading advice leaking (50 adversarial questions in English and Patwa, local and AI paths), "end-to-end" overuse, "free" and "no cost", facts without dates. **Phone and access:** 320 / 375 / 768 / 1440, Arabic, screen-reader names and announcements, focus order, reduced motion, 44 px, every voice state. **Legal-risk reader:** every place that could read as investment advice, a financial promotion, an encryption guarantee or a data-protection issue; output is questions for the lawyer, no code | 1 to 7c | None |
| 9 | **Fixer** | Applies the verified findings at the root, adds a regression test for each, re-runs the full QA until green | 8 | Any file a finding names |
| 10 | **Translators** (one per language, 19 in parallel, after the strings freeze) | New strings, and the industry index into `js/i18n/industries/<code>.js`; placeholders kept; each language's "free" and "no cost" equivalents avoided; the Vault recovery warnings, the trading risk card and refusals, and the plan answers flagged for a native speaker's check in every language, with the English original shown under them until checked | 9 | `js/i18n/*.js` and `js/i18n/industries/*.js` only |
| 11 | **Release** (lead) | Full QA and `--r2=r4` (including `plans.readyRoutesExist`: no `ready` feature is a stub); screenshots; **a usage check**: one person in the owner's organization asks 10 spoken questions and compares their Claude usage before and after, and if speaking aloud counts, "Answer out loud" ships off by default in the preview; touch press-and-hold and the screen-reader live region checked on a real device; `build_preview.py` with the four capabilities and under 240 files; publish to the same preview link; `docs/CHANGES-<date>.md` "Prototype (built)" notes; `SECURITY.md`, `VIEW-CONTRACT.md` and `ENCRYPTION.md` status; the report to the owner with the open questions, which says plainly that preview voice works only for people in the owner's Claude organization, in Chrome or Edge on a computer or the Claude desktop app, and not in the Claude phone apps | 10 | Docs, preview |

Not in this workflow: the CRM web app's end-to-end part (its own phase 3, part B, `apps/conroy-crm/docs/PHASES.md`),
the real app's "Hey Conroy" engine and speech server, and the catalogue details' translation pass.

**Size, roughly:** about 800 new screen strings plus 1,520 industry index strings (the app has 4,355 today), so about
44,000 new translations across 19 languages; seven new modules and five new screens.

---

## 10. Decisions, with the default the build uses (each can be changed)

| # | Decision | Default |
|---|---|---|
| R4-D1 | "Hey Conroy" listening | Planned for the installed app (not built this round); off until each person turns it on; a mic light; stops when the app is hidden; off after 10 quiet minutes or 3 wakes with no question; every wake counts toward the hourly cap |
| R4-D2 | Wake-word engine | Our own trained "Hey Conroy" model, tested with 20 to 30 Jamaican speakers before launch; Picovoice only if ours fails and you accept its price |
| R4-D3 | Conroy's speaking voice | Preview: the Claude voice "Warm"; installed app: the phone's own voice; a cloud "Conroy voice" later only if you want it |
| R4-D4 | The 4-second rule and caps | 4 seconds with no new words ends listening (Conroy button tap and hold, and the mic); listening over 20 seconds or at the 60-second cap is never sent by itself (Send · Cancel); spoken answers about 400 characters at most; 30 voice questions an hour; one answer per press; never listens again by itself; options for 8 seconds or "until I tap Done" |
| R4-D5 | "Do the job" | One AI call per press, returning the answer and at most one proposed action; nothing saved, sent or posted without a tap; never by voice: money, payouts, deleting, passwords or sign-in, trading (refused only on trading words, never on "buy" or "sell" alone); message drafts use numbers from the person's own contacts only |
| R4-D6 | Voice commands on the phone | English and Patwa this round; other languages go to Conroy's AI |
| R4-D7 | The mic button | Words go into the box; nothing is sent until Send |
| R4-D8 | When Conroy mentions a plan | Only for an availability question or a feature missing from the person's known plan; the person's own plan first ("Your plan, {plan}, has it.", no price); otherwise one plan, the lowest that has it, with its exact price from `plans.json`; "coming" features named with that plan and price and "It isn't ready yet" in the same answer (changed 23 December 2026, when every plan had its name and price); a feature in the app that no individual plan has been given yet (`individual.undecided`): "You can use it here. Which plans include it isn't set yet.", never Judy Enterprise's price; first money and the trading guide on every plan, never priced; "Not now" holds 14 days; never as the way to first money; no countdowns, discounts or pressure |
| R4-D9 | Plans screen | `#plans` from Account › Plan; no buying in the preview; "Preview as" for demos |
| R4-D10 | Locking features by plan in the preview | Not this round (the real app's server decides) |
| R4-D11 | "First money online" | A customer paid online and the person saw it in their own account; trading, loans and gifts don't count |
| R4-D12 | Routes to first money | Digital product (its first step: check Whop can pay you in your country), service, WhatsApp and Instagram; plus "Get an invoice paid online", offered first to CRM-only businesses. In the preview, service and WhatsApp first, and the Storefront route held at `verify` until Whop sign-in exists. No Storefront route for under-18s |
| R4-D13 | Pace | No timelines, deadlines or streaks; in the real app at most one reminder every 3 days, with Pause |
| R4-D14 | Payout numbers | "[Owner to fill in: payout fee]" until your real payout test |
| R4-D15 | Trading | Education, the guide, practice, a journal and a calculator only; **the person places every trade**; Conroy never watches, places, changes or closes a trade by any means; `trade-watch` on no plan; until a lawyer confirms a licensed path |
| R4-D16 | Trade ideas | Never: no signals, predictions, targets or "good trade" |
| R4-D17 | Trading gate | 18 or older; the country check: the connection steps only in countries your lawyer has cleared (none this round), so learning and practice everywhere; the risk card; once per account |
| R4-D18 | IC Markets referral links | None. If you earn or want to earn from sign-ups: lawyer first; a flat payment per account, never per lot; never in the UK, EU or US; before every link: "Meet Conroy gets paid if you open an account through this link. It doesn’t change what you pay." |
| R4-D19 | Trading facts | Shown only with "Checked on {date}" and a source, and only once read on the company's own page (never from a search summary); the loss figure as "about 7 in 10" once checked; no deposit, spread, commission or leverage numbers |
| R4-D20 | Where trading appears | Tools (a quiet row) and when asked; not in the sidebar, the five actions or first money |
| R4-D21 | Builder outputs | Website: a ZIP or one file (one page, no scripts, trackers or forms, self-hosted fonts with licences; no Buy link until a live Storefront link exists). App: a plan, screens, a tap-through mock-up and the filled build prompt, not a finished app. No publishing by Meet Conroy this round |
| R4-D22 | The owner's prompt in the builder | All three sources; "What's this?" shows a short summary, the prompt word for word only if you say yes; customers get a customer edition that changes only named lines: line 13 becomes "Keep the first version small: the fewest screens that let me make money. Before building, tell me the plan and roughly how big the job is, and wait for my yes."; "commit and push" gains "(if you use GitHub)"; 90% coverage and the threat model are marked "for the full version" |
| R4-D23 | Looks | 10 art directions; Meet Conroy's own gold look only when asked; a sameness check |
| R4-D24 | CSP for the preview frame | Add `data:` to `font-src` after the security review agrees (or the tested `allow-same-origin` alternative) |
| R4-D25 | "Made with Meet Conroy" in exported sites | A small line, on, the person can switch it off |
| R4-D26 | Hosts suggested | Netlify and Cloudflare Pages, with "read their terms" and "easiest on a computer"; never Vercel Hobby or GitHub Pages for a business |
| R4-D27 | "Open now" script in exported sites | No (hours table only, no JavaScript) |
| R4-D28 | What is end-to-end encrypted | Vault, private notes, locked downloads (and the private backup in the real app); everything else "encrypted on the way and while stored" (`docs/ENCRYPTION.md` D-E1) |
| R4-D29 | Recovery | Nobody can open or reset a Vault for someone, including you and support; the recovery key is compulsory; a PIN or password reset by email gives back the account, never the Vault (the recovery key is needed again); legal check before advertising end-to-end encryption in any country |
| R4-D30 | App lock before a Vault | Required (PIN, password or Face ID / fingerprint), and asked every time the Vault opens, through the Vault's own gate |
| R4-D31 | Tax website login | Stays never stored; "Keep it in my Vault" not built this round |
| R4-D32 | Vault expiry reminders | On the device, when the Vault opens; no readable dates on a server |
| R4-D33 | The CRM's end-to-end part | Phase 3, part B; private notes on customers, leads and deals recoverable by the business through its notes key (staff told before their first note), so it can answer a customer's data request; a reset by email or by support needs the recovery key again for the Vault; passkeys only as an extra Vault unlock (CRM `OWNER-DECISIONS.md` D28 to D31) |
| R4-D34 | Industry picker placement | After the company name on the CRM path; Something else always possible; also in CRM & Accounting |
| R4-D35 | Industry translations | Names, who, examples and words in all 20 languages now; the long details in English with a note until a separate pass |
| R4-D36 | Industry in Meet Conroy's CRM preview | Its words for customers and deals; stages stay New, Talking, Quote sent, Won, Lost |
| R4-D37 | "Ready" in Where you fit | CRM web app step 1 only, plus "In this app" for the four Meet Conroy extras; updated with each CRM release |
| R4-D38 | The locked copy | Saved as `meet-conroy-locked-{date}.zip`; opened by the recovery key or, for a full download, its password; "Download a locked copy" from the Vault needs no password; required at set-up when the browser won't promise to keep the Vault |
| R4-D39 | A new recovery key | Also makes a new Account Key and Vault key, so an old key opens only old copies |
| R4-D40 | Keeping the recovery key | Write it down or print it (no email on the sheet), or Copy / Save as a text file behind a warning, for people who can't hand-write it |
| R4-D41 | "Ask Conroy about this" in the Vault | Private notes and text items only. Photos only if you choose to let the preview send images (every viewer is then told the page can send images, and asked again); PDFs never |
| R4-D42 | PDFs in the personal Vault | Refuse only scripts, Launch actions and embedded files (forms allowed); the CRM Business Vault keeps the stricter rule |
| R4-D43 | Feature status in the plans list | `ready`, `preview-only`, `coming` or `not-offered`; each builder switches its own feature to `ready` when it lands |
| R4-D44 | Money said out loud | Off by default ("It's on your screen") |
| R4-D45 | "Answer out loud" in the preview | On, unless the release usage check finds it counts against the person's Claude usage; then off by default, with the reason |
| R4-D46 | Fonts in exported sites | Families with a Reserved Font Name are never subset under their name (skipped, or shipped whole) |
| R4-D47 | Safety text in other languages | The English original under the trading risk card, the trading refusals and the Vault recovery warnings until a native speaker checks each language |
| R4-D48 | Prompt size | Short guard lines in every prompt; the full trading, plans, first-money and voice rules only when relevant; a plain chat's rules under 3,200 characters |

---

## 11. Questions for the owner (plain words; each has a default above, so building never waits)

1. **Your plans.** What are the plans called, what does each cost, and what does each include? Please fill in
   `content/plans.json` or tell us. Is "Java plan" the real name of the plan with the AI browser (dictation may have
   changed it)? Is Conroy's cloud computer in that same plan? (Answered: no, it belongs to the CRM, decided 23 December
   2026.) **Answered 23 December 2026:** the names stay as in the build plan: Teeny Plan, Javell Plan (the "Java plan",
   with the cloud computer browser), Sanja Plan and Steven Plan, then Judy Team and Judy Enterprise, the biggest plan;
   the Storefront is on every plan except the CRM. First money and the trading guide stay on every plan. Still open: the
   images, video and 3D allowances (build plan item 107).
2. **Trading and your lawyer.** You asked Conroy to advise people to open IC Markets accounts. The plan doesn't: Conroy
   explains how only when someone asks, because recommending a broker can count as investment advice, and IC Markets
   isn't licensed in Jamaica (it has also appeared on the alert list of India's central bank, in 2023). The steps for
   opening and connecting an account are written but hidden in every country until your lawyer says which countries
   are fine. Is that all right? Can a lawyer answer the eight questions in R4.5? And do you earn, or plan to earn,
   from IC Markets sign-ups?
3. **The Vault.** Are you happy that nobody, including you and your support team, can open or reset someone's Vault if
   they lose their devices and their recovery key, and that "Forgot PIN?" or "Forgot password?" gives back the account
   but needs the recovery key again for the Vault? And should Conroy be able to read photos people send from their
   Vault? Saying yes means every person who opens the preview is told it can send images to Claude, and people who
   already allowed it are asked again.
4. **"Hey Conroy".** Is it right to keep it off until each person switches it on, to build our own "Hey Conroy" (tested
   with 20 to 30 Jamaican voices) instead of paying for a ready-made one, and to cap talking at 30 questions an hour and
   60 seconds a question? Please note: in the preview, talking to Conroy works only for people in your own Claude
   organization, in Chrome or Edge on a computer or in the Claude desktop app, not in the Claude phone apps.
5. **The prompt.** Which prompt did you mean: the app prompt that built Meet Conroy (`MASTER_PROMPT_APP.md`), the website
   master prompt it came from (not in the files; please send it if you have it), or the "design and modernize" prompt?
   When you said "keep that prompt in the back", did you mean use it behind the scenes (the default: people see a short
   summary), or show it to people word for word, where anyone, including competitors, can copy it? And may customers'
   copies swap "Token cost is not a concern" and "use multi-agent workflows" for "keep the first version small, tell
   me the size of the job and wait for my yes"?
6. **A real payout.** Can you make one real Whop payout to a Jamaican bank account and tell us the fee, how many days it
   took and the currency that arrived? Conroy will quote those instead of placeholders, and the Storefront route starts
   with that check.
7. **First money.** Is the definition right (a customer paid online and the person saw it in their own account;
   trading, loans and gifts don't count)? Whop sellers must be 18 or older, so people under 18 aren't offered the
   Storefront route and are told to ask a parent or guardian. Is that how you want it?
8. **Industry details.** The industry list's details are about 48,000 words. Is it all right to translate the names and
   the search first, and show the details in English (with a note) until a separate translation pass?

---

## 12. Sources, and what could not be verified

Every source is in the five research files named at the top. The main points still open:
- **Voice:** no web page could be opened (facts from search summaries); all prices (Picovoice, Google, OpenAI); the
  licences of ready-made wake-word models and Silero VAD's browser package; whether iPhone Home Screen apps still drop
  the microphone on hash changes; how Jamaican English and Patwa fare with any speech-to-text; whether the preview's
  dictation counts against the person's Claude usage.
- **Encryption:** full Apple, Bitwarden and OWASP pages not opened; exact browser versions for newer curves and passkey
  PRF; Safari's storage rules today; Jamaica's 72-hour breach rule (secondary legal sources); app store export rules
  (`docs/ENCRYPTION.md` §17).
- **Trading:** icmarkets.com and tradingview.com could not be opened from this session; IC Markets' full list of
  refused countries, whether Jamaica, Trinidad and Tobago and Barbados are accepted, deposits, leverage and fees;
  TradingView's full terms; whether CFDs and forex are "securities" in Jamaica. Every IC Markets and TradingView fact is
  re-checked on the live pages before release.
- **Money:** Whop's payout fee, minimum and currency for a Jamaican bank, the 18+ seller rule and its card fees (all
  "likely"); PayPal, Wise, Payoneer, Lynk, WiPay, Fygaro and Mastercard Accept fees; whether Meta allows digital
  products in WhatsApp catalogues; how long a first sale usually takes (no reliable data, so Conroy never says).
- **Builder:** the preview frame was tested in Chromium only (not Safari, Firefox or the real claude.ai viewer);
  whether Netlify's and Cloudflare's starter plans allow commercial sites; `.com.jm` rules; what Jamaica's Data
  Protection Act asks of a small business website with a form.

**Added by the review (15 December 2026):**
- The preview's runtime rules (contract 0.2.110 type files): `downloads.d.ts` (the list of file types the preview can
  save: `zip` yes, `mclock` no), `dictation.d.ts` and `tts.d.ts` (null for viewers outside the artifact's
  organization; `no_gesture` outside the person's own click or key press), `sample.d.ts` (images only with
  `sample: {images: true}`, which changes every viewer's consent question; no page-side timeout).
- Reserve Bank of India alert list: https://website.rbi.org.in/web/rbi/alert-list ·
  https://website.rbi.org.in/documents/87730/39016390/ALERTLIST10022023cc5fc4acd619431497a56b6894188478.pdf
- Financial Services Commission, Jamaica, "Rise in Investment Scams":
  https://www.fscjamaica.org/wp-content/uploads/2026/06/FOR-IMMEDIATE-RELEASE-Rise-in-Investment-Scams.pdf
- OFL and web fonts: https://openfontlicense.org/webfonts-and-reserved-font-names/ · licence files checked:
  https://raw.githubusercontent.com/google/fonts/main/ofl/sourcesans3/OFL.txt ·
  https://raw.githubusercontent.com/google/fonts/main/ofl/playfairdisplay/OFL.txt (and `dmserifdisplay`, `fraunces`,
  `newsreader`, `manrope`, `hankengrotesk`, `bricolagegrotesque`, `librecaslontext`, `crimsonpro`, `spacegrotesk`,
  `cinzel` in the same folder)
- Netlify Drop on phones: https://answers.netlify.com/t/how-to-use-netlify-drop-on-mobile/3094 ·
  https://answers.netlify.com/t/cannot-deploy-folder-through-mobile/71778
- **Still not verified:** whether IC Markets is on the newest RBI list (the 2023 versions include it); the FSC's
  position on offshore forex brokers (no advisory found); the exact wording of the OFL FAQ on subsetting (its site
  couldn't be opened; search summaries only); whether `navigator.storage.persist()` is refused in the preview frame
  (expected, not tested); how touch press-and-hold behaves with the preview's dictation (from browser rules; to test);
  whether spoken answers and dictation count against a person's Claude usage (the release check measures it).
