# Conroy CRM: end-to-end encryption (the CRM side)

Design, 15 December 2026, for the owner's round 4 request ("I want a end to end encryption"). The shared design for
both apps (what "end-to-end" means here, the key tree, the algorithms, recovery, devices, threats and the honest
wording) is **[apps/meet-conroy/docs/ENCRYPTION.md](../../meet-conroy/docs/ENCRYPTION.md)**. This page holds only what
is specific to the CRM web app: what it locks, where it fits in the phases, the new access switch, the tables, the
threat-model rows, the tests and the guide pages. Nothing here is built yet. Where it sits in the build order:
[PHASES.md](PHASES.md), phase 3, part B. The owner's choices, with defaults: [OWNER-DECISIONS.md](OWNER-DECISIONS.md)
D28 to D31.

Wording rules for every screen string below are the CRM's usual ones (`wording.*` tests): never "free" in any form,
plain words, and never "unhackable", "military-grade", "100% secure" or "nobody can ever get in".

---

## 1. What the CRM locks end to end, and what it doesn't

| Locked with the person's or the business's key (end-to-end) | Who can open it |
|---|---|
| **Business Vault**: the business's own papers (registration, licences, insurance, contracts, supplier agreements) and shared logins | The owner, and the people the owner switches **Open the Business Vault** on for (§3) |
| **Private notes** on a customer, lead or deal | The person who wrote it, the people they pick, and **the business** through its business notes key (on by default; the owner can turn it off; staff are told before their first private note) |
| **Team messages**, only if team chat is ever added (it is not in the spec) | The people in the conversation |
| **A person's own tax website login**, only if the owner later chooses to offer "Keep it in my Vault" (D30) | That person only; never the Business Vault |

Everything else stays **encrypted on the way and while stored**, behind row-level security and sealed secrets, because
the spec's features need the server to read it:

- customers, leads, deals, activities, follow-ups, sales, products, files on records;
- reports and retention, the dashboard, search, imports and downloads;
- QuickBooks Online documents and tokens, mail bodies, two-step secrets and recovery codes (sealed with server keys,
  T9, T11, T36: the right tool for data the server must use);
- the security log and the unusual-activity checks.

Locked items never feed reminders, reports, QuickBooks, the assistant, search or the server-built downloads
(shared design §4).

**Copies of customers' IDs** in a Business Vault are other people's personal data. The guide page says: keep them only
when the business really needs them, give each a keep-until date, and remove them when a customer asks. End-to-end
encryption does not remove the business's duties under data protection law.

**Private notes about customers are personal data too.** If only the writer could read them and the writer left or
lost access, the business would hold a customer's personal data it can't read, check, correct or hand over when that
customer asks for it. So by default each private note's own key is also locked for the **business notes key** (shared
design §5.1 and §9.5), held by the owner and the people with `vault.open`, never by the platform. Before a staff member
writes their first private note: *"Private notes are hidden from the rest of the team. {business} can still open them
if you lose access, or if a customer asks for their data."* The owner can turn this off in Settings › Business Vault
(OWNER-DECISIONS D30). **Question for the owner's lawyer:** under Jamaica's Data Protection Act, how must a business
answer a customer's request for their data when some of it is in end-to-end encrypted notes, and is writer-only privacy
for notes about customers allowed at all?

---

## 2. Where it fits: phase 3, part B

- The Business Vault needs phase 3's team, access levels, device list and "Sign out everywhere", and private notes need
  phase 2's records. So it comes **after phase 3's own tests pass**, as **phase 3, part B**, with its own tests and
  demo, before phase 4 starts ([PHASES.md](PHASES.md)).
- The owner's order stays: phase 3 part A (the spec's team, access and security) is unchanged and is finished first.
- Passkeys (OWNER-DECISIONS D11, "later add-on") are brought forward into part B **only as an extra way to open the
  Vault** where the browser supports the passkey's PRF extension; signing in with a passkey stays a later add-on
  (D31).
- Team messages wait until team chat itself is designed (not in the spec).

---

## 3. The new access switch

Added to Settings › Access rules ([PERMISSIONS.md](PERMISSIONS.md) §4.1) and to one person's access (§4.5):

| Permission key | Plain words on the switch | Operations | Sales manager | Sales rep |
|---|---|---|---|---|
| `vault.open` | Open the Business Vault (the business's papers and shared logins) | Off | Off | Off |

- Full access has it, as with every adjustable permission. The owner always has it.
- Switching it **off** for someone (or pausing or deactivating them) starts a key change (§5.3).
- Changing it needs a fresh code and is written to the security log (`settings.access_rules_changed`), like every
  other rule.
- Private notes are not governed by this switch: they belong to the writer.

---

## 4. Tables (added in a phase 3B migration; names are a starting point)

| Table | Holds | Row-level security |
|---|---|---|
| `crm.person_keys` | Each person's public keys (ECDH P-256 and ECDSA P-256), their fingerprint, the device they came from, when | Readable by people in the same business; written only by that person's session |
| `crm.account_key_copies` | The person's Account Key, locked: by each device (`device`), by the recovery key (`recovery`), by a passkey (`passkey`) | That person only; a `device` copy is released only to a session on that device |
| `crm.device_shares` | Per device: the random share that, mixed with the device's own secret, makes the device key; created, last used, removed | That person only, after two-step where required; deleted by "Remove this device" and "Sign out everywhere" |
| `crm.vault_keys` | The Business Vault key, version N, locked for each member with `vault.open` and for the Business recovery key | A member sees only the copy locked for them, and only while `vault.open` holds |
| `crm.vault_members` | The owner-signed member list: person, key fingerprint, Vault access, version, the owner's signature | Readable by members; written only with the owner's signature checked by the app |
| `crm.vault_items` | Envelopes (shared design §5.2): id, business, created by, size, dates, key version, locked bytes | Members with `vault.open` only |
| `crm.private_notes` | Envelopes on a customer, lead or deal: record type and id, writer, the people it is shared with, whether the business can recover it, locked bytes | The writer and the people picked; the owner and people with `vault.open` only for notes the business can recover, and only the copy locked for the business notes key; never by level or scope alone |
| `crm.business_notes_keys` | The business notes key, version N, locked for the owner, for each person with `vault.open` and for the Business recovery key | As `crm.vault_keys` |

- The assistant's role (`crm_ai_reader`) gets **no rights** on any of these tables; the downloads, search and
  report functions don't read them.
- The security log records that an item was added, opened, downloaded or removed and by whom, **never** its name or
  content (names are inside the locked bytes).
- Emails and alerts never carry an item's name: "A Vault item was added" at most.

---

## 5. Behaviour specific to the CRM

### 5.1 Setting up the Business Vault (owner)

Settings › Business Vault › **Set up the Business Vault**: the owner's own Vault key is made if they have none (with
their personal recovery key, shared design §7), then the Business Vault key, then the **Business recovery sheet**
("Print this and keep it with your business papers. If you and everyone with Vault access lose your devices, this is
the only way back in."), typed back in part like the personal key.

### 5.2 Adding someone

The person gets `vault.open`. The next time the owner (or another Full-access person with Vault access) opens the CRM,
their app checks the person's key against the owner-signed member list and locks the Business Vault key for them. Until
then the person sees *"Waiting for {owner} to open the Vault for you."* A changed key shows *"{name}'s security code
changed"* and nothing is shared until the owner confirms; both screens can show a short safety code to compare in
person or on a call.

### 5.3 Removing someone

At once: the server stops serving them Vault rows (row-level security) and the existing end-of-access trigger ends
their sessions. Next: the first person with Vault access who opens the CRM makes key version N+1, locks it for everyone
who remains and re-locks the item keys. Then the screen shows: *"{name} can’t open the Vault any more. Anything they
already opened or downloaded can’t be taken back. These logins were in the Vault while they had access; change their
passwords to be safe."* with the list.

### 5.3a "Forgot password?" and support restoring sign-in

A reset by email, or platform support restoring someone's sign-in (D14), gives back the account, never the Vault: the
server **deletes every device share** for that person and ends their sessions, so no device key can open their Account
Key. The Vault then opens with their passkey or recovery key (*"You’re back in. Your Vault is still locked. Open it with
your passkey or your recovery key."*), and the owner can re-lock the Business Vault key for their new keys as in 5.2.
Without this, anyone who can read the person's email could reset the password and open the Vault.

### 5.4 Downloads

The CRM's downloads are built by the server after a fresh code (T24) and never include Vault items or private notes. A
**"Lock this file with a password"** option encrypts the file in the browser before it is saved, with the honest line:
*"This protects the file after you save it. Our server prepared it, so it isn't end-to-end encrypted."*

### 5.5 Files in the Vault

The server can't check a locked file, so the browser does T28a and T28b's checks **before locking** (photos re-encoded
to JPEG with metadata dropped; the same strict PDF rules: scripts, forms and attachments refused, because other people
open these files; compressed object streams unpacked before the check), and a locked PDF is always downloaded, never
shown inside the app. (Meet Conroy's personal Vault allows forms; the Business Vault doesn't.)
Sizes count toward the business's storage as usual (D24's 2 GB).

### 5.6 Sign-out keeps the device key on purpose

`server/auth/signin.js` sends `Clear-Site-Data: "cache"` at sign-out (`SIGN_OUT_CLEARS`). That keeps IndexedDB, so the
device key survives sign-out and the person isn't asked for the recovery key every time. It is safe because the device
key is useless without the device share, which the server releases only to that person's signed-in session. T21 is
updated to say this, and that only keys and locked bytes are kept in the browser, never records.

---

## 6. Threat-model rows to add ([THREAT-MODEL.md](THREAT-MODEL.md), in the phase 3B brief)

| Id | Threat | Controls | Tests |
|---|---|---|---|
| T58 | A Vault item or private note changed or swapped in the database | AES-256-GCM tag; additional data binds app, kind, item id, owner, business and version; an item moved to another business or record fails to open | `vault.tamper_one_byte_fails`, `vault.aad_swap_fails` |
| T59 | A taken-over server hands out its own public key for a new member | The owner's devices sign the member list; apps lock keys only for signed fingerprints; safety codes; "security code changed" warning | `vault.unsigned_key_refused`, `e2e.vault_safety_code_change_warns` |
| T60 | A removed member keeps reading new Vault items | Row-level security stops serving them at once; key version N+1 for everyone who remains; new items use N+1 | `rls.vault_member_removed_no_rows`, `vault.rotation_after_removal` |
| T61 | A lost or stolen laptop opens the Vault | Device key needs the device share, released only to a signed-in session; "Remove this device" and "Sign out everywhere" delete the share | `vault.device_removed_cannot_unlock`, `session.sign_out_everywhere_deletes_shares` |
| T62 | Unsafe files hidden inside locked items | T28a and T28b's checks run in the browser before locking; locked PDFs are always downloaded, never shown inline | `vault.photo_reencoded_before_lock`, `vault.pdf_rules_before_lock`, `files.vault_download_headers` |
| T63 | The assistant, search, reports or downloads reach Vault items or private notes | No grants for `crm_ai_reader`; those functions never select from the Vault tables | `ai.no_vault_grants`, `rls.reader_no_vault`, `downloads.exclude_vault` |
| T64 | Names or contents leak through the log, emails or alerts | The log records actions and ids only; emails say "A Vault item was added" at most | `log.vault_no_names`, `email.vault_no_names` |
| T65 | A takeover of the web host sends changed code that copies keys | **Residual risk, stated on the security page.** Strict CSP (nonce, `strict-dynamic`, Trusted Types), Subresource Integrity, a published hash of each release | `headers.csp_strict`, `release.hash_published` |
| T66 | People lose every way back in | Recovery key compulsory and typed back in part; "Test your recovery key" every 90 days; the Business recovery sheet; said before set-up that we can't recover it | `e2e.vault_setup_requires_recovery_key`, `e2e.vault_test_recovery_key` |
| T67 | A password reset by email, or support restoring sign-in, opens the Vault | Every device share deleted and sessions ended on reset or restore; the Vault needs the passkey or recovery key (§5.3a) | `vault.reset_by_email_needs_recovery_key`, `vault.support_restore_needs_recovery_key` |
| T68 | A customer's personal data locked in notes the business can't read | Business notes key on by default for notes on customers, leads and deals; staff told before writing (§1) | `notes.business_can_recover_by_default`, `e2e.private_note_recovery_notice_before_first` |
| T69 | A seen recovery key plus an old locked download opens newer data | A new recovery key makes a new Account Key (shared design §7.3) | `vault.new_recovery_key_new_account_key` |

T21 (browser storage) gains: "IndexedDB keeps only keys and locked bytes; sign-out clears the cache only, on purpose
(ENCRYPTION.md §5.6)." T41 (the assistant) gains: "no rights at all on the Vault and private-note tables".

---

## 7. Tests (phase 3B; names for [PHASES.md](PHASES.md))

- **Unit:** `vault.aes_gcm_vectors`, `vault.iv_unique_10000`, `vault.envelope_roundtrip`, `vault.chunked_file_cut_short_fails`,
  `vault.recovery_key_format_and_check`, `vault.hkdf_info_per_purpose`, `vault.ecdh_wrap_roundtrip`,
  `vault.member_list_signature`, `vault.new_recovery_key_new_account_key`, `vault.pdf_scan_compressed_streams`.
- **API:** `vault.items_only_with_vault_open`, `vault.keys_only_own_copy`, `vault.device_share_after_two_step`,
  `vault.rotation_after_removal`, `vault.unsigned_key_refused`, `notes.private_only_writer_and_picked`,
  `notes.business_can_recover_by_default`, `vault.reset_by_email_needs_recovery_key`,
  `vault.support_restore_needs_recovery_key`,
  `downloads.exclude_vault`, `log.vault_no_names`, `email.vault_no_names`, `settings.vault_open_rule_logged`,
  `api.matrix_every_route_every_level` (extended to the Vault routes).
- **Row-level security:** `rls.vault_*` for every new table across all four levels and another business,
  `rls.reader_no_vault`, `rls.vault_member_removed_no_rows`, `rls.view_as_no_vault` (View as never opens the Vault).
- **End-to-end, phone and desktop:** `e2e.vault_setup_requires_recovery_key`, `e2e.vault_add_photo_pdf_login`,
  `e2e.vault_member_added_waits_then_opens`, `e2e.vault_member_removed_list_of_logins`,
  `e2e.vault_new_device_with_recovery_key`, `e2e.vault_safety_code_change_warns`, `e2e.private_note_on_customer`,
  `e2e.locked_download_honest_label`, `e2e.vault_test_recovery_key`, `e2e.private_note_recovery_notice_before_first`,
  `e2e.vault_opens_only_after_own_lock`, `e2e.layout_checks`.
- **Secrets crawl:** `secrets.leak_crawl` extended: no Vault item name, content or unwrapped key in any response, log,
  email or download.

---

## 8. Guide pages (phase 3B)

Your Business Vault · Setting up the Business Vault and its recovery sheet · Who can open the Vault · Adding and
removing people from the Vault · Safety codes · Private notes · Your recovery key · A new phone or computer · Locked
downloads · What's locked with your key (and what isn't, and why).

---

## 9. Changes other CRM documents need (with the phase 3B brief; not done here)

- `PERMISSIONS.md` §4.1 and §5.4: the `vault.open` row; §5.8: View as never opens the Vault.
- `THREAT-MODEL.md`: T58 to T69, T21 and T41 as in §6.
- `ARCHITECTURE.md`: the browser crypto module, the tables in §4, the device share in the sign-in flow.
- `schema.sql`: the tables and policies in §4 (a migration in phase 3B).
- `UI.md`: the Vault screens (shared design §14 for the words).
- `OWNER-DECISIONS.md` D28 to D31 (added 15 December 2026).
