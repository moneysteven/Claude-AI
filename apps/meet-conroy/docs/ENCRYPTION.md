# End-to-end encryption: Meet Conroy and Conroy CRM

Design, 15 December 2026, for the owner's round 4 request (`docs/CHANGES-2026-12-15.md` item 1):

> I want a end to end encryption

This is the shared design for both apps. The CRM's own build items (its phase, tests, threat-model rows and the new
access switch) are in `apps/conroy-crm/docs/ENCRYPTION.md`. What the Meet Conroy prototype builds this round, screen by
screen, is in `docs/ROUND-4-PLAN.md` R4.1. Nothing here is built yet. The research behind it, with every source, is
summarised in section 17. Revised on 15 December 2026 after an independent review (the Vault gate, resets,
the `.zip` locked copy, new recovery keys, CRM private notes).

House rules apply to every line of app text below: plain words, never the word "free" or "no cost" in any form, never
"unhackable", "military-grade", "100% secure" or "nobody can ever get in".

---

## 0. In plain words (for the owner)

- **What it means.** Some things are locked on the person's own phone or computer with a key that only their devices
  hold. Our server only ever keeps a locked copy. Nobody else can open it: not Meet Conroy staff, not someone who steals
  our database, not Conroy's AI, not a person who gets a legal order served on us.
- **What it costs the person.** Anything locked this way is invisible to our server and to Conroy. The server can't
  search it, Conroy can't read it or remember it, it can't go into reports, reminders or QuickBooks, and **if the person
  loses every way back in (their devices and their recovery key), nobody can open it again, including us.** Apple,
  Signal, WhatsApp, Proton, Bitwarden and 1Password all work this way and all say so plainly.
- **So we don't lock everything.** Customers, deals, sales, invoices, Conroy's chats, the Storefront and payments stay
  readable by our server, because reminders, QuickBooks, reports, Conroy's help and the 3% fee need them. Those stay
  **"encrypted on the way and while stored"**, behind the strong protections both apps already have.
- **What we lock end to end:**

  | Meet Conroy | Conroy CRM |
  |---|---|
  | A new **Vault** for IDs and important papers (TRN card, passport, licence, business registration, insurance, contracts, bank letters) and private logins | A **Business Vault** for the business's papers and shared logins, opened only by the people the owner allows |
  | **Private notes** (a "Private" switch on a note) | **Private notes** on a customer, lead or deal |
  | A **private backup** of the Vault (real app) | **Team messages**, if team chat is ever added |
  | A **locked "Download all my data"** (the person picks a password) | A **locked download** option |

- **How people get back in:** "On a new phone or computer you need another device that's signed in, your passkey, or
  your recovery key. Lose all of them and your Vault is gone for good. We can't open it or reset it. Everything else
  in your account comes back with 'Forgot password?' as usual."
- **What the prototype builds now:** a real, working Vault on one device (the browser's own encryption, a compulsory
  recovery key, private notes, a locked download and a "What's locked with your key" page), labelled *"Prototype:
  your Vault is kept in this browser only."* Server backup, a new device, team sharing and passkey unlock come with the
  real servers.
- **Two things that must never happen:** the 6-digit app PIN must never be the lock on encrypted data kept on a server
  (section 6.3), and no app text may promise that nobody can ever get in. A web app can't fully protect against our own
  web host being taken over and sending changed code (section 11.2). We say so.

---

## 1. Three different promises

| Promise | Protects against | Who can still read it | Used for |
|---|---|---|---|
| **Encrypted on the way** (HTTPS) | Someone listening on the Wi-Fi or the internet | Our server, and anyone who breaks into it | Everything, always |
| **Encrypted while stored** (disk, backups; plus the CRM's sealed secrets) | A stolen disk, a leaked backup; for sealed fields, a stolen database without our key ring | Our running server, which must use the data | Customer records, chats, invoices, QuickBooks tokens, two-step secrets |
| **End-to-end encrypted** | All of the above, plus a stolen database **with** our keys, a curious employee, a legal demand to us, our AI | Only the person's own devices (and the people they share with) | Vault, private notes, private backup, team messages |

Both apps already have the first two (Meet Conroy `docs/SECURITY.md` 2.10; CRM `THREAT-MODEL.md` T9, T11, T31, T36).
Smart Notes already says "Encrypted on the way and while stored" (`js/views/notes.js`). That is honest and stays: the
words **"end-to-end" appear only on the locked features** and on the security page that lists them.

---

## 2. What is locked end to end, and why

### 2.1 Meet Conroy

| What | Why lock it | How it behaves |
|---|---|---|
| **Vault** (new): photos and PDFs of IDs and papers, private text items, private logins | These cause the most harm if leaked (identity theft, fraud) and need no server feature | Belongs to the **account**. Each item can be tagged with one of the account's businesses. "Delete everything" for a business removes the items tagged with it; removing the account removes the whole Vault and its keys |
| **Private notes** | Some notes are personal (health, family, money worries) | A "Private" switch on a note: no Conroy summary, never in Conroy's Brain, a lock icon, searched only on the device |
| **Private backup** (real app) | So a lost phone doesn't lose the Vault | Our server keeps locked copies only |
| **Locked "Download all my data"** and the Vault's **locked copy** | A ZIP left in Downloads, emailed or on a shared computer exposes everything | Saved as `meet-conroy-locked-{date}.zip` (section 7.4). The full download is opened by its password (the CRM's 15-character rules) **or** the recovery key; the Vault's own locked copy needs no password and opens with the recovery key. The Vault inside stays locked by its own keys unless the person chooses otherwise |
| **Tax website login**: stays **never stored** (default) | It opens the person's tax affairs | Unchanged from round 3 (`docs/SECURITY.md` 1.3, 2.13). An optional "Keep it in my Vault" is an owner decision (16, D-E5) and is not built this round |

### 2.2 Conroy CRM

| What | Who can open it | Notes |
|---|---|---|
| **Business Vault** | People the owner switches "Open the Business Vault" on for (a new access switch); the owner always | Copies of **customers'** IDs are other people's personal data: keep them only when the business really needs them, set a keep-until date. End-to-end encryption does not remove the business's duties under data protection law |
| **Private notes** on a customer, lead or deal | The writer, the people they pick, and **the business through its recovery key** (on by default, because these notes are about customers; staff are told before they write) | Never in search, reports, the assistant or downloads. The business can still read them to answer a customer's request for their data (section 9.5) |
| **Team messages** (only if team chat is added; it isn't in the spec) | The people in the conversation | Fits the existing promise "Business owners can't read their staff's conversations" (OWNER-DECISIONS D6) |
| **Personal tax login** (optional, as 2.1) | That person only | Never in the Business Vault |

---

## 3. What stays "encrypted on the way and while stored", and why

| What | Why it can't be end to end |
|---|---|
| Conroy's chat, Conroy's Brain, "Hey Conroy" and the Conroy button | Conroy's AI must read it; speech goes to a speech-to-text service. No sound is ever saved |
| Notes that aren't private, and their summaries | Conroy summarises them |
| Invoices, targets, Health check, the Monday report | Totals, reports and reminders need them |
| CRM and accounting (both apps): customers, leads, deals, activities, follow-ups, sales, products, files on records, reports, the security log, QuickBooks documents | Reminders, QuickBooks, reports, the assistant, search, imports, downloads and unusual-activity checks all need them |
| Storefront products, Whop orders, the 3% fee, the US$9 minimum, payouts | Public listings; the fee and prices are worked out on the server (`SECURITY.md` 2.5); Whop holds the payments |
| What people make in Create (images, video, 3D, clips, websites) | Made by AI and usually posted publicly |
| Auto Post and social connections | The server posts for the person with sealed tokens |
| Account email, plan, sign-in records | Needed to sign in, bill and send reset codes |
| Two-step secrets, recovery codes, QuickBooks tokens (CRM) | The server must use them, so they stay sealed with server keys (T9, T11, T36): the right tool for that job |
| QR contents, including a guest Wi-Fi password | Already kept on the phone only and never synced (`SECURITY.md` 1.3) |

---

## 4. What can't work on locked data, and what we do instead

| Feature | What we do instead |
|---|---|
| Server search | Search on the device after unlocking; names are decrypted into memory only (Proton's model) |
| Conroy or the CRM assistant reading it | Never automatic. "Ask Conroy about this" on one opened private note or text item sends that one item, after a clear confirm (section 10). Not on PDFs; photos only if the preview declares images |
| Conroy's Brain | Private notes and Vault items never enter it |
| Reminders by email or push (an ID about to expire) | Default: the app checks expiry dates on the device when the Vault is opened. Option (owner decision D-E6): keep only the date and a neutral label ("A Vault item expires soon") readable on the server, never the name |
| QuickBooks, reports, totals | Never lock records or numbers they use. The Vault can hold a copy of a paper; the record itself stays normal |
| Server file safety checks (CRM T28a, T28b: strip photo location, refuse risky PDFs) | Done **in the browser before locking**: photos re-encoded to JPEG without metadata; locked PDFs are always downloaded, never shown inside the app. **CRM Business Vault** (other people open the files): T28b's rules (scripts, forms, attachments refused). **Meet Conroy personal Vault** (only the person opens them): JavaScript, Launch actions and embedded files refused, forms allowed, after unpacking compressed object streams with `DecompressionStream` (a plain byte scan misses `/JavaScript` inside them) |
| Server-built downloads | Built on the device (Meet Conroy already does). Locked parts stay locked unless the person chooses |
| "Forgot password?" or "Forgot PIN?" restoring data | Gives back the account, not the Vault: a reset by email deletes the device's copy of the key, so the recovery key is needed again (section 7.5) |
| Support restoring access | Support restores sign-in only, never Vault contents. Said before set-up |
| Sharing with an outsider by email | Later: a link with the key after the `#` (never sent to the server), expiring and single use |
| Answering a legal demand for content | We can hand over only locked bytes and metadata. A business (as data controller) still answers its own customers' requests from its own devices |

---

## 5. Key design

### 5.1 The key tree

```
Person
  Account Key (AK) ............ random 256-bit key, made on the first device; never stored in plain form
    unlocked by (each holds its own locked copy of AK):
      · Device key ............ per device: a non-extractable key in IndexedDB; in the real apps mixed with a
                                "device share" the server releases only after this person signs in (6.1)
      · Recovery key .......... 128 random bits the person writes down (7)
      · Passkey (PRF) ......... per passkey that supports it: an extra unlock, never the only one (8.3)
    AK unlocks:
      · Identity keys ......... ECDH P-256 (to receive keys) and ECDSA P-256 (to sign); private halves locked by AK
      · Personal Vault key .... locks per-item keys → each Vault item and private note
      · Locked-file key ....... HKDF(AK, info "Meet Conroy locked file v1") → locks each locked file's own file key,
                                so the recovery key alone opens a locked copy (7.4)
    "Make a new recovery key" makes a new AK and a new Personal Vault key and re-locks the per-item keys (7.3)

Business (CRM)
  Business Vault Key (BVK, version N) ... random 256-bit key
      locked for each member with Vault access (ephemeral ECDH P-256 → HKDF-SHA-256 → AES-256-GCM)
      locked by the Business recovery key (printed by the owner at set-up)
      unlocks per-item keys → Business Vault items
  Business notes key (BNK) ... random 256-bit key, held like the BVK by the owner and people with Vault access
      each private note's own key is locked for its writer, the people they pick and, by default, the BNK, so the
      business can read notes about its customers if the writer leaves or a customer asks for their data (9.5)

Conversation (CRM team messages, later)
  Conversation key (version N) ... locked for each person in the conversation, the same way
```

### 5.2 Per-item keys and the envelope

- Every item has its own random key, locked by the Vault key. Sharing one item or changing a Vault key then means
  re-locking small keys, not re-encrypting whole files.
- **Envelope** (stored in IndexedDB now; on the server later):
  `{ v: 1, alg: 'A256GCM', kid: 'pvk:1' | 'bvk:2', iv, wrappedItemKey: { iv, ct }, ct, chunks? }`
- **Additional data** binds each item to where it belongs, so an item copied to another account, business or kind
  fails to open: `app | kind | itemId | ownerId | businessId | v` (the same idea as the CRM's sealed secrets, T11, T31).
- The name, type, tags, notes, expiry date and the file itself are all **inside** `ct`. Outside it: the id, the owner,
  the business tag, the size, the dates and the key version.
- **Large files** are split into 1 MiB pieces, each with its own IV and a "last piece" mark, so a phone never holds a
  whole video twice in memory and a cut-short file fails to open.

### 5.3 The building blocks (all built into browsers: WebCrypto)

| Job | Choice now | Later, if wanted |
|---|---|---|
| Lock data | AES-256-GCM, a random 96-bit IV every time (never reused with the same key), additional data, per-item keys | — |
| Split one secret into keys for separate jobs | HKDF-SHA-256 with a distinct `info` string per job | — |
| Lock a key for a person or a device | Ephemeral ECDH P-256 → HKDF → AES-256-GCM | X25519 or HPKE (RFC 9180) behind a version check |
| Sign member lists and messages | ECDSA P-256 with SHA-256 | Ed25519 |
| Password → key (locked download only) | PBKDF2-SHA-256, 600,000 rounds, 16-byte salt, 15+ characters (the CRM password rules, already in `js/password.js`) | Argon2id via WebAssembly: needs `'wasm-unsafe-eval'` in both apps' CSP, a new dependency and tests on low-end phones |
| Group keys | One key per conversation, made again when someone joins or leaves | MLS (RFC 9420) through a library with an independent review |
| Randomness | `crypto.getRandomValues` | — |

- **Why P-256:** it works in every browser and on older phones. The newer curves are reported in all three browser
  engines, but exact versions were not confirmed, so they wait.
- **Why no Argon2id now:** no human password is the main lock on the Vault. Its unlocks are random keys (device key,
  128-bit recovery key, passkey output), which need no slow hashing. Every record stores its algorithm, settings and key
  version, so any of these can be raised later without breaking old data.
- **Non-extractable keys:** the device key is made with `extractable: false` and kept as a `CryptoKey` object in
  IndexedDB (never in `localStorage`). A script injected into the page could *use* it while the page is open but could
  not copy it off the device. It does not protect against someone who can open the app on that unlocked device, or
  against malware on the device.
- The Account Key is unwrapped into a non-extractable key for everyday use. Only inside `js/vault.js`, for the moment it
  is locked again (a new recovery key, a new device), is it unwrapped in a form that can be re-locked.

### 5.4 Where things are kept (prototype)

- IndexedDB database **`meet-conroy-vault`** (its own database, so it never clashes with `made.js`'s `meet-conroy` and
  can be removed whole): store `keys` (per account: the device key, the Account Key locked by the device key, the
  Account Key locked by the recovery key, settings) and store `items` (envelopes).
- `localStorage 'mc-vault'`: only non-secret state per account (`{ setUpAt, testedAt }`), so the screens know whether a
  Vault exists before IndexedDB answers. Never a key, a name or any content.
- `navigator.storage.persist()` is asked at set-up, so the browser is less likely to clear it, and **its answer is
  read**: if the browser doesn't agree, set-up ends with "download a locked copy now" instead of offering it for later.
  In the preview a "no" is likely (8.4).
- If `mc-vault` says this account has a Vault but the database is empty or missing (cleared by the person, the browser
  or the preview frame), the Vault shows "Your Vault isn’t on this device any more" with **Bring back from a locked
  copy**, never an empty Vault.

---

## 6. Unlocking on a device

### 6.1 The everyday unlock is the device

- After the app's own lock (PIN, the CRM account's password, or Face ID / fingerprint, all unchanged), the device key
  opens the Account Key.
- **Real apps:** the device key is `HKDF(non-extractable local secret, salt = device share from the server)`. The
  server releases the share only to that person's signed-in session (with two-step where required). So a copied browser
  profile alone can't open the Vault, the server alone can't either, and **removing a device** (lost laptop, "Sign out
  everywhere") deletes its share and makes it useless.
- **Prototype:** no server, so the device key alone. Honest note in the app (section 14).
- Opening the Vault asks for **that account's own lock every time**, even when the app is already open (like banking
  apps), and the Vault closes again after the account's "Lock after" time. It uses a Vault-only gate (`vaultGate` in
  `js/vault.js`, with the existing PIN pad and password box) that never lets anyone through without a check. It does
  not reuse `confirmLock` in `js/lock.js`, which asks nothing for a lone PIN account because it was made for switching
  on Face ID.
- **Set-up needs an app lock.** An account with no PIN, password or Face ID gets "Your Vault needs a lock on the app
  first" and the existing PIN set-up. Without it, anyone who picks up the unlocked phone could open the Vault.

### 6.2 Several accounts on one device

The Vault belongs to one account. Each account has its own Account Key, device key and recovery key. Opening it asks
for **that account's** own lock (the round-4 password rules in `docs/CHANGES-2026-12-13.md` stay as they are): the
device PIN never opens a CRM account's Vault, and a CRM account's password never opens a PIN account's Vault.

### 6.3 Why the 6-digit PIN is never the key

A 6-digit PIN has 1,000,000 possibilities. If a copy of the Account Key locked only by the PIN sat on our server and
leaked, a thief could try every PIN away from our rate limits. At Meet Conroy's 210,000 PBKDF2 rounds that is about
4 × 10^11 hash steps: **minutes to hours on one gaming graphics card** (rough estimate, not measured). Signal and
WhatsApp get round this with special hardware that counts wrong tries, a large specialist build. So the PIN stays what
it is today: **the gate that opens the app on the person's own phone.** It never makes or unlocks a key.

### 6.4 Why the sign-in password is not the key (yet)

Both real designs send the password to the server at sign-in (the CRM checks it with scrypt there). If the Vault key
came from the same password, our server would see the very thing that opens the Vault. Bitwarden and 1Password avoid
this by rebuilding sign-in so the plain password never leaves the browser. **Recommendation:** don't tie the Vault to
the sign-in password now. Revisit only if the owner later wants "unlock my Vault with my password on any computer",
which means rebuilding CRM sign-in first.

---

## 7. Recovery

### 7.1 The recovery key

- 16 random bytes plus a 4-byte check, written as **8 groups of 4 letters and numbers** in Crockford base32 (no 0/O or
  1/I mix-ups), for example `7KQM-3XRT-9WHD-…`. Typing accepts small letters, reads O as 0 and I or L as 1, and ignores
  spaces and dashes. The check catches typos before anything is tried.
- Wrap key = `HKDF-SHA-256(recovery bytes, salt "Meet Conroy recovery v1", info = account id)`. 128 random bits can't
  be guessed, so no slow hashing is needed.
- **Real apps:** the copy of the Account Key locked by the recovery key is released only after sign-in, so a
  photographed recovery key alone is not enough, and sign-in alone is not enough.

### 7.2 Compulsory at set-up

Apple requires a recovery method before Advanced Data Protection; so do we. Set-up shows the key once; the person types
two of the groups back (chosen at random) to show they kept it; a print sheet is offered (the app already has jsPDF),
with no account email on it, and after printing: *"If you saved the PDF, delete it now."* **Copy** and **Save as a text
file** are offered too, behind one warning (*"Put it in a password manager or on paper. Don't keep it in notes or chats
that sync."*), because a blind or low-vision person can't easily hand-write 32 characters and many people have no
printer. Warning on the sheet and the screen: *"Don't keep it only on this phone."*

### 7.3 Test it, and make a new one

- Every 90 days the Vault offers "Test your recovery key" (all 8 groups typed, checked on the device).
- **Make a new recovery key** needs the Vault open. It also makes a **new Account Key and Personal Vault key** and
  re-locks every item's own key (small keys, quick; files aren't re-encrypted). The old recovery key stops opening the
  Vault at once. Locked copies made earlier still open with the old key, but only with what was in the Vault then: an
  old key and an old copy can't open anything added after the change. The screen says: *"If someone saw your old key,
  remove the locked copies you made before today."*

### 7.4 Locked downloads as a second way back (prototype and real)

- **The file:** `meet-conroy-locked-{date}.zip`, a plain ZIP holding one encrypted member, `locked.mclock`, and a short
  README. It is a `.zip` because the preview can save only a fixed list of file types and `.mclock` isn't on it (the
  preview would fall back to a text view, useless for an encrypted file).
- **Inside `locked.mclock`:** 1 MiB pieces under a random file key. The header carries that file key locked more than
  once, so **either** way opens it:
  - the **recovery key**: the header holds the Account Key locked by the recovery key, and the file key locked by a
    key made from the Account Key (HKDF-SHA-256, info "Meet Conroy locked file v1"). Making a copy needs no typing; the
    recovery key alone opens it later;
  - the **password** (only on a full "Download all my data" with the lock on): the file key locked by PBKDF2-SHA-256
    of the password (600,000 rounds, 16-byte salt).
  So forgetting the password never loses the Vault inside. The Vault's own **Download a locked copy** has no password
  at all.
- **On a new device or after the browser cleared it:** Account › My data › **Open a locked file** (the `.zip` or a bare
  `.mclock`) → the file's password **or** the recovery key → **Bring back my Vault** (the recovery key, if not typed
  already). This is the prototype's only way to move a Vault; the real app adds the private backup and new-device
  approval (section 8).

### 7.5 "Forgot password?" and "Forgot PIN?"

They give back the account, never the Vault (Proton's model). This has to be built in, not just said: the reset code
goes to the person's email, which is usually on the same phone, and in the preview "Forgot PIN?" shows the code on
screen. So **any reset by email deletes the device-locked copies of the Account Key**:
- **Prototype:** the reset hook (`docs/ROUND-4-PLAN.md` §8 item 11) tells `js/vault.js`, which deletes that account's
  device-locked copy at once and keeps only the copy locked by the recovery key. *"You're back in. Your Vault is still
  locked. Type your recovery key to open it here."* Changing the PIN or password with the current one deletes nothing.
- **Real apps:** the server deletes every device share for that person (so no device key can open the Account Key) and
  ends their sessions; support restoring sign-in (CRM D14) does the same. *"You're back in. Your Vault is still locked.
  Open it with your passkey or your recovery key."* The Vault then makes a new device copy on each device as it is
  opened.

### 7.6 When everything is lost

*"Your Vault can't be opened without one of these. Your other data is fine."* Nobody can open it: not the person, not
support, not the owner. This is the price of the promise and it is said **before** set-up.

---

## 8. Devices

### 8.1 A new phone or computer (real apps)

1. Sign in as usual.
2. Choose one: **Approve from another device** (both screens show the same 6-digit code; tapping Approve on the old
   device locks the Account Key for the new device's public key, the Signal and WhatsApp linking pattern), **Use my
   passkey**, or **Type my recovery key**.
3. If none is available: *"Your Vault can't be opened without one of these. Your other data is fine."*

### 8.2 Removing a device

Account › Security › Devices › **Remove this device** (or "Sign out everywhere") deletes that device's share on the
server, so its device key can no longer open the Account Key. Removing a device does not change the recovery key.

### 8.3 Passkeys as an extra unlock

A passkey can return a secret value (the WebAuthn PRF extension) that can unlock a key. Support is real but uneven
(Chromium browsers and recent Safari; Safari's cross-device flow reported failing), so a passkey is **an extra unlock
where it works, never the only one**. It does not run in the claude.ai preview at all. The CRM lists passkeys as a later
add-on (OWNER-DECISIONS D11), which this would bring forward (owner decision D-E4 in section 16).

### 8.4 Storage can disappear

Safari has deleted all of a site's saved data after 7 days of use without a visit (WebKit, 2020; home-screen apps keep
their own count). Clearing site data and private browsing lose it too. Installed web apps can lose it as well. The
preview runs inside claude.ai, each artifact on its own origin, so browsers treat its storage as a third party's:
partitioned, and in Safari more limited still, and `persist()` is likely refused there (expected, not tested). So a
key kept only in the browser can vanish: **every Vault needs a second way in**, the prototype says *"kept in this
browser only"*, reads `persist()`'s answer (5.4) and handles an emptied database (5.4).

### 8.5 Shared office computers

In the real apps another person signed in on the same browser can't use your device key, because the server releases
your device share only to your session. The CRM's sign-out clears only the cache (`server/auth/signin.js`
`SIGN_OUT_CLEARS = '"cache"'`), so the device key survives sign-out on purpose; if that ever changed to clear storage,
every sign-out would force the recovery key.

---

## 9. Teams (CRM)

### 9.1 Adding a member

Someone who already holds the Business Vault key (the owner, or a Full-access person with Vault access) locks it for
the newcomer's public key. Until then the newcomer sees *"Waiting for {owner} to open the Vault for you."* It happens
automatically the next time that person opens the CRM.

### 9.2 Checking it's really them

A taken-over server could hand out its own public key instead of the newcomer's. Defences:
- the owner's devices **sign the member list** (person, key fingerprint, Vault access); apps refuse to lock keys for a
  key the owner hasn't signed;
- both screens can show a short **safety code** to compare in person or on a call (Signal's safety numbers);
- a changed key shows *"{name}'s security code changed"* and nothing is shared until the owner confirms.

### 9.3 Removing a member (pause, deactivate, Vault access switched off)

1. At once, the server stops serving them locked items and keys (row-level security; the existing end-of-access
   trigger ends their sessions).
2. The next person with Vault access who opens the CRM makes Business Vault key N+1, locks it for everyone who remains,
   and re-locks the per-item keys. New items use N+1.
3. **The honest part:** anything they already opened or downloaded can't be taken back. The app lists the logins they
   could see and suggests changing those passwords: *"{name} can't open the Vault any more. Anything they already opened
   or downloaded can't be taken back. These logins were in the Vault while they had access; change their passwords to
   be safe."*

### 9.4 Staff who lose everything, and the owner who loses everything

- **Staff:** the Business Vault belongs to the business, so the owner re-locks the Business Vault key for the person's
  new keys. Their **private notes** about customers, leads and deals are also locked for the business notes key by
  default (9.5), so the owner can give them back; notes for which the business turned recovery off are gone.
- **Owner:** another Full-access person with Vault access can give access back; otherwise the **Business recovery
  sheet** printed at set-up. Without either, the Business Vault is gone. Platform support (OWNER-DECISIONS D14) restores
  sign-in only.

### 9.5 Can a business recover its staff's private notes?

**On by default for private notes on a customer, lead or deal.** These notes hold a customer's personal data, which
the business is responsible for: if only the writer could read them and the writer left, the business would hold
personal data it can't read, check, correct or hand over when that customer asks for their data. So each note's own
key is also locked for the **business notes key** (5.1), held by the owner and the people with Vault access, never by
us. Every staff member is told before they write their first private note: *"Private notes are hidden from the rest of
the team. {business} can still open them if you lose access, or if a customer asks for their data."* (Bitwarden's
account-recovery model.) The owner can turn recovery off for the business; staff are then told *"Only you and the
people you pick can read your private notes."* Notes stay end-to-end encrypted as far as Meet Conroy and the platform
are concerned. Owner decision D-E3; a lawyer question on Jamaica's Data Protection Act and customers' requests for
their data is in the CRM's `ENCRYPTION.md` §1.

### 9.6 Team messages and MLS

- **Start simple** (only if team chat is added): one key per conversation, locked for each person, a new version when
  anyone joins or leaves and every 30 days; each message has its own IV and the sender's signature. Honest limit:
  someone who steals a conversation key can read that version's history.
- **MLS** (RFC 9420) is the standard for group keys, with forward secrecy and recovery after a break-in. It is the right
  tool only if team chat grows into real-time group messaging with many members and devices, and only through a library
  with an independent security review (`ts-mls`'s own README asks for one). Never hand-built.

---

## 10. Conroy and locked items

- Conroy never sees Vault items or private notes on its own. Nothing from them goes into Conroy's Brain.
- **"Ask Conroy about this"** appears only on one opened item, and in the prototype only on **private notes and text
  items**: `js/ai.js` sends text only; PDFs can't be sent to the AI at all; photos need the preview to declare
  `sample: {images: true}`, which changes the consent question for every viewer and asks again anyone who already
  allowed it, so photos show *"Conroy can’t read photos in this preview."* unless the owner chooses otherwise. Confirm:
  *"This sends this one note to Conroy so it can read it. For this question it isn't end-to-end encrypted. Send it?"*
  **Send it** · **Cancel**.
- The voice features (round 4 R4.3) can open the Vault screen but never read or speak a Vault item, and never unlock it.
- CRM: the assistant's database role gets no rights at all on the Vault and private-note tables, enforced by
  row-level security, not only by tool code.

---

## 11. Threats

### 11.1 What end-to-end encryption protects against

| Threat | Protected? |
|---|---|
| A stolen database or leaked backup, even with our server keys | Yes: only locked bytes |
| A curious employee or a contractor with database access | Yes |
| A legal demand served on us for the contents | Yes: we can hand over only locked bytes and metadata |
| Our AI provider reading Vault items | Yes, unless the person sends one item on purpose (section 10) |
| A stolen phone that is locked | Yes, behind the phone's lock, the app's lock and the device key |
| A stolen phone that is unlocked, with the app open and the Vault open | **No**: the Vault closes after "Lock after", but an open Vault is open |
| Malware on the person's device, a keyboard logger, a screen recorder | **No**: no app can protect against that |
| A full takeover of our web host (section 11.2) | **Weaker** |
| Someone watching the recovery key being written down | **No**: the real apps also need sign-in, which narrows it |

### 11.2 The web-app catch (stated in the design and on the security page)

Meet Conroy and the CRM are web apps: the browser downloads the app's code from our server. If an attacker took over
the server that sends the code, they could send changed code that copies keys the next time a person opens their Vault.
End-to-end encryption in a web app is therefore strong against **a stolen database, a leaked backup, an insider and a
legal demand for stored data**, and weaker against **a full takeover of the web host**. We narrow it with:
- the strict Content-Security-Policy both apps already have (CRM: nonce, `strict-dynamic`, Trusted Types);
- Subresource Integrity on every script;
- the installed app's service worker serving versioned files;
- publishing a hash of each release;
- later, the iPhone and Android app wrappers.

Every browser-based end-to-end product has this limit. We name it instead of hiding it, **in the preview too**: there,
the code is whatever the owner publishes next, so the first screen never says an absolute "Meet Conroy can't open it";
it says *"Meet Conroy doesn't have your key, so it can't read your Vault from our side."*, and the "What's locked with
your key" sheet carries the web-app catch line (section 14).

### 11.3 What the server still sees

Who has an account, how many items, their sizes, when they were made and changed, who shares with whom, and the IP
address of each visit. Sizes and timing can't be hidden without heavy padding. Push notifications never carry an
item's name or a message's text.

---

## 12. Protecting the people who use it

| Risk | Who it hurts | Protection |
|---|---|---|
| **Permanent loss**: phone and recovery key both lost, and with them the business papers | Small owners with no IT help | Recovery key compulsory; a second way in encouraged; "Test your recovery key" every 90 days; a locked download offered after set-up; said before set-up that we can't recover it. Never lock records the business relies on every day |
| **A false sense of safety** from "end-to-end" on things that aren't | Everyone | The phrase appears only on the four locked features; the security page lists what is not locked |
| **Logins kept for someone else to use** | Owner and staff | Vault logins are for the person's own reference. **Bank, broker (for example IC Markets or TradingView) and tax logins are never kept for Conroy, the AI browser or the cloud computer to use**, locked or not: Conroy never watches or places trades for anyone (the safety rule kept when the owner removed the trading guide on 23 December 2026, round 4 R4.5) |
| **Staff turnover**: a removed member saw shared logins | Businesses | Key rotation plus the "change these passwords" list (9.3) |
| **Customers' ID copies** in a Business Vault | The business's customers; the business's legal duties | Keep only what's needed, with keep-until dates; delete on request. Jamaica's Data Protection Act asks for appropriate security and, per secondary legal sources, breach reports to the Information Commissioner within 72 hours (owner to confirm with a lawyer) |
| **Laws that limit end-to-end encryption** | The business and the owner's company | Apple withdrew Advanced Data Protection for UK users in 2025 after a government order, and the case is still in court. Get legal advice in each country before advertising it. Design so new Vault set-ups can be switched off in one country without destroying existing locked data |
| **App store export questions** | The owner's company | App stores ask whether an app uses encryption. Not researched: owner to check when publishing the phone apps |
| **Cost** | Owner | No new service: the browser's encryption is built in; a locked item takes about 28 bytes more than a plain one. Argon2id or MLS would add dependencies, not bills |

---

## 13. What the Meet Conroy prototype builds now

Screens, wording and checks are in `docs/ROUND-4-PLAN.md` R4.1. In short:

1. **`js/vault.js`**: the crypto core (section 5), the `meet-conroy-vault` database, the device key, the recovery key
   (make, check, encode, unlock), `vaultGate()` (the account's own lock, every time), the reset handling (7.5),
   `available()` with a plain message where the browser can't keep a Vault, `navigator.storage.persist()` at set-up
   with its answer read, and the locked-file format inside its `.zip`.
2. **`#vault`**: set-up with the compulsory recovery key (two groups typed back, a print sheet, Copy and a text file
   behind a warning); add a photo (re-encoded to JPEG without location), a PDF (scripts, Launch actions and embedded
   files refused), a private note, a login; a list with names decrypted in memory; search on the device; open,
   download, edit, remove; an expiry date with an in-app reminder; "Ask Conroy about this" on private notes and text
   items, with its confirm; "Test your recovery key"; "Make a new recovery key" (new Account Key too); the Vault closes
   after "Lock after"; "Your Vault isn't on this device any more" and "Needs your recovery key".
3. **Smart Notes:** the **Private** switch.
4. **Download all my data:** **Lock this download with a password** (saved as a `.zip`), the Vault inside still
   locked, and **Open a locked file** with the password or the recovery key, and **Bring back my Vault**.
5. **Account › Security:** the Vault block and the table "What's locked with your key".
6. **`js/purge.js`:** "Delete everything" removes the business's tagged Vault items; removing the account removes the
   Vault and its keys; the start-up sweep clears leftovers.
7. **QA (`node tools/qa.js --r2=vault`):** a test text put in the Vault, a private note and a locked download is never
   found as plain text in `localStorage`, `sessionStorage` or IndexedDB; one changed byte makes opening fail; a wrong
   recovery key fails and the right one works after the device key is deleted (locked copy → wipe → bring back);
   the locked copy saves as a file, never a text view; a locked download opens with the password alone and with the
   recovery key alone; the Vault always asks a lock; a reset by email needs the recovery key; an old key and an old
   copy can't open newer items; 1,000 encryptions have 1,000 different IVs; no unwrapped key in any download;
   "end-to-end" appears only on the Vault, private-note and security screens; no "free" or "no cost"; the CSP is
   unchanged. The full list: `docs/ROUND-4-PLAN.md` R4.1 QA.

**Not in the prototype (the screens say "In the real app"):** a server copy and restore, approving a new device, device
shares and removing a lost device, sharing with a team and removing members, team messages, passkey unlock (WebAuthn
doesn't run in the claude.ai preview), email or push reminders, Argon2id.

---

## 14. Honest app wording (English; every line goes through `t()` and into the 19 dictionaries)

| Where | Words |
|---|---|
| Vault, first screen | "Your Vault keeps your IDs and important papers locked with a key only your devices hold. Meet Conroy doesn’t have your key, so it can’t read your Vault from our side." |
| Before set-up | "Before you add anything, you’ll get a recovery key. Keep it somewhere safe, away from this phone. If you lose this phone and this key, your Vault can’t be opened again, by anyone, including us." |
| Needs an app lock | "Your Vault needs a lock on the app first. Set up your app PIN, then come back." |
| Recovery key screen | "This is your recovery key. Write it down, print it, or put it in a password manager." · "Don’t keep it only on this phone." · behind **More ways to keep it**: "Put it in a password manager or on paper. Don’t keep it in notes or chats that sync." · after printing: "If you saved the PDF, delete it now." |
| Typing it back | "Type groups {a} and {b} to show you’ve kept it." · error: "That doesn’t match group {n}. Look at your recovery key again." |
| Done | "Your Vault is ready." · if the browser won't promise to keep it: "Your Vault is ready. This browser didn’t agree to keep it for sure, so download a locked copy now." |
| Opening the Vault | "Type your PIN to open your Vault." · "Type your password to open your Vault." |
| Prototype label | "Prototype: your Vault is kept in this browser only. Clearing the browser’s data erases it. Keep your recovery key, and download a locked copy." |
| Can't keep a Vault here | "This browser can’t keep a Vault (private browsing or blocked storage). Try a normal browser window." |
| Vault data gone | "Your Vault isn’t on this device any more. Your browser may have cleared it. A locked copy and your recovery key bring it back." |
| Closed after "Lock after" | "Your Vault locked itself after {n} minutes." |
| Private note switch | "Private: only you can read this note. Conroy won’t summarise it or remember it." |
| Private note, Vault closed | "Private note. Open your Vault to read it." |
| Ask Conroy about this | "This sends this one note to Conroy so it can read it. For this question it isn’t end-to-end encrypted. Send it?" · on a photo: "Conroy can’t read photos in this preview." |
| Downloading an item | "This saves an unlocked copy on this device. Anyone who can open this device can open the file." |
| Login item | "For your own reference. Conroy and the cloud computer never use the logins in your Vault." |
| Test the key | "That’s your recovery key. Keep it safe." · "That isn’t your recovery key. Check each group, or make a new one while your Vault is open." |
| New key | "Make a new recovery key? Your old one stops opening your Vault at once. Locked copies you made before still open with the old key, but only with what was in your Vault then." · then "If someone saw your old key, remove the locked copies you made before today." |
| After a reset by email (prototype) | "You’re back in. Your Vault is still locked. Type your recovery key to open it here." |
| After a reset by email (real app) | "You’re back in. Your Vault is still locked. Open it with your passkey or your recovery key." |
| Everything lost (real app) | "Your Vault can’t be opened without one of these. Your other data is fine." |
| Locked download | "Lock this download with a password" · "Your Vault goes in still locked. Your recovery key opens it, and so does this file’s password." · Vault copy: "This file is locked. Only your recovery key opens it." |
| Unlocked Vault in a download | "Include an unlocked copy of my Vault" (only with a locked download) · confirm: "This puts your IDs and papers in the download unlocked. Anyone who gets the file and its password can read them." |
| Security page heading | "What’s locked with your key" |
| Column 1 | "Locked with your key (end-to-end): your Vault, private notes, locked downloads. In the real app, your private backup too." |
| Column 2 | "Protected by us (encrypted on the way and while stored): Conroy chats and Conroy’s Brain, notes that aren’t private, invoices, customers and your CRM, the Storefront, orders and payments, what you make in Create, your account email and plan." |
| The difference | "End-to-end means only your devices hold the key. “Protected by us” means it’s encrypted on the way and while stored, and our server can use it to do its job, like reminders, reports and Conroy’s answers." |
| The web-app catch (security page and the preview's "What's locked with your key" sheet) | "Meet Conroy runs in your browser. If someone ever took over the place that sends the app, they could change it. We guard against that, and we tell you about it rather than hide it." |
| CRM private note, before the first one | "Private notes are hidden from the rest of the team. {business} can still open them if you lose access, or if a customer asks for their data." |
| Removing someone (CRM) | "{name} can’t open the Vault any more. Anything they already opened or downloaded can’t be taken back. These logins were in the Vault while they had access; change their passwords to be safe." |
| Never | "unhackable", "military-grade", "impossible to get in", "100% secure", "free", "no cost", "always can", an absolute "can’t open it" |

---

## 15. Changes other documents need (for the build stages; not done here)

- `docs/SECURITY.md`: 1.3 (the Vault keeps locked bytes and a non-extractable key in IndexedDB, never plain text), 1.3a
  ("Delete everything" and downloads with the Vault), 2.10 (end-to-end items beside "at rest"), a new 2.18 "The web-app
  catch" (11.2 here), the checklist.
- `docs/VIEW-CONTRACT.md`: `#vault` in §1, `meet-conroy-vault` and `mc-vault` in §11, a §16 entry for `js/vault.js`, the
  `vault` QA step.
- `js/views/notes.js` and `js/views/account.js`: normal notes keep "Encrypted on the way and while stored".
- CRM: see `apps/conroy-crm/docs/ENCRYPTION.md` §6 (THREAT-MODEL rows, PERMISSIONS switch, PHASES, guide pages).

---

## 16. Owner decisions (defaults; each can be changed)

| # | Decision | Default |
|---|---|---|
| D-E1 | Scope | Lock end to end: Meet Conroy Vault, private notes, private backup (real app), locked download; CRM Business Vault, private notes, team messages if team chat is added. Everything else stays "encrypted on the way and while stored" |
| D-E2 | Recovery by us | Never. Meet Conroy staff and platform support can't open or reset a Vault. The recovery key is compulsory |
| D-E3 | CRM: the business recovering its staff's private notes | On by default for private notes on customers, leads and deals (the business answers for that personal data); staff are told before their first private note; the owner can turn it off |
| D-E4 | Passkeys in the CRM | Brought forward to the CRM's end-to-end part (phase 3, part B) as an extra Vault unlock; still never the only one |
| D-E5 | Tax website login | Stays "never stored". "Keep it in my Vault" not built this round |
| D-E6 | Vault expiry reminders | On the device only, when the Vault is opened. No readable dates on the server |
| D-E7 | Where it fits in the CRM | Phase 3, part B, after phase 3's own tests pass (CRM `PHASES.md`) |
| D-E8 | Argon2id and MLS | Not now. Each only with a reason, a reviewed library and (Argon2id) the CSP change |
| D-E9 | Legal check | Before advertising end-to-end encryption in any country (Jamaica first); the Vault can be switched off for new set-ups per country |
| D-E10 | A reset by email | Gives back the account, never the Vault: it deletes the device copies of the key, and the recovery key (or, in the real apps, a passkey) is needed again |
| D-E11 | Locked copies | A `.zip` holding the locked file; opened by the recovery key, or for a full download also by its password; a new recovery key makes a new Account Key |

The same decisions appear in `docs/ROUND-4-PLAN.md` §10 and, for the CRM, in `OWNER-DECISIONS.md` D28 to D31.

---

## 17. Sources, and what could not be verified

The full research, with every source and every open point, was written on 15 December 2026 to
`/tmp/claude-0/-home-user-Claude-AI/3afce3c9-23e8-5837-96dd-a422a77520cb/scratchpad/r4/research-encryption/findings.md`
(a temporary work folder that may be cleared; everything the design relies on is repeated here). Main sources:

- Apple: https://support.apple.com/102651 · https://support.apple.com/guide/security/sec973254c5f ·
  https://apple.com/legal/privacy/data/en/advanced-data-protection
- Signal: https://signal.org/blog/introducing-secure-backups/
- WhatsApp: https://engineering.fb.com/2021/09/10/security/whatsapp-e2ee-backups/ ·
  https://about.fb.com/news/2025/10/making-it-easier-to-encrypt-whatsapp-chat-backups/
- Proton: https://proton.me/support/search-message-content · https://proton.me/blog/data-recovery-end-to-end-encryption
- Bitwarden: https://bitwarden.com/help/bitwarden-security-white-paper/ · https://bitwarden.com/help/account-recovery/
- 1Password: https://agilebits.github.io/security-design/revoke-access.html ·
  https://agilebits.github.io/security-design/1Password_Security_Design.pdf
- MLS: https://www.rfc-editor.org/rfc/rfc9420.html · https://www.rfc-editor.org/rfc/rfc9750.html
- WebCrypto: https://w3c.github.io/webcrypto/ · https://developer.mozilla.org/en-US/docs/Web/API/CryptoKey
- Passkey PRF: https://developer.apple.com/documentation/safari-release-notes/safari-18-release-notes ·
  https://bitwarden.com/blog/prf-webauthn-and-its-role-in-passkeys/
- Browser storage: https://webkit.org/?p=14403
- Password hashing: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- Law: https://chambers.com/practice-guides/guides/data-protection-privacy-2026/jamaica/law-and-practice ·
  https://www.macrumors.com/2025/02/21/apple-pulls-encrypted-icloud-security-feature-uk/

**Not verified (treat as open):** full official pages from Apple, Bitwarden and OWASP were not opened (facts come from
search summaries); Bitwarden's Argon2id defaults; OWASP's Argon2id and PBKDF2 figures (secondary sources); exact browser
versions for X25519, Ed25519 and passkey PRF; Safari PRF in practice; Safari's 7-day deletion today and whether
`persist()` exempts an installed app; Apple's category counts and UK status today; Jamaica's 72-hour breach rule (the
Regulations' text was not read); MLS library maturity; the AES-GCM limit per key with random IVs and the PIN guessing
time (memory and a rough estimate); app store encryption export rules; whether 1Password's newest documents still say
removal is not enforced by cryptography. **Added by the review:** whether `navigator.storage.persist()` is refused in
the preview frame (expected, not tested); the preview's saveable file types and the `dictation`, `tts` and `sample`
rules were read in the runtime's own type files (contract 0.2.110), not on a web page.
