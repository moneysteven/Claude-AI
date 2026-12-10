# v7 Stage 0: Digital gate security (plan only)

Date: Thursday 10 December 2026. Status: **plan for the owner to approve. Nothing new is built in this stage.**

Key: **GUESS** = my default, not decided by you. **[Owner to fill in: ...]** = your decision. **Attorney** = needs the attorney before it is switched on.

---

## 0. Where the gate role exists today

| | Demo file | Real app |
|---|---|---|
| Gate Security role | Yes: two tabs, **Gate** and **Log** | **No.** There is no gate role yet (v5 question 4) |
| "Log a visitor", "Refuse Entry", "On the compound now" | Yes, on the Gate tab | No |
| Early pickup | Yes: the parent's "Early pickup" tool, with approved adults | No |
| Gate PIN | **Hard-coded PIN 1470** for gate IDs GATE-DHS-01 and GATE-DHS-02, and the PIN is printed on screen | None |

**Plan:**
- **Demo file:** keep the Gate and Log tabs and extend them. The PIN 1470 and the printed hint come out of the code. Demo gate logins stay only on the "Demo accounts" sheet, marked as invented. They are simulated, because a demo file has no server.
- **Real app:** add the gate role with the same two tabs, Gate and Log, matching the demo. This adds a role; it doesn't move anything existing.

---

## 1. My understanding (10 lines)

1. The paper logbook goes. The guard uses one phone or tablet with the app, and each guard has their own account, working only on a device the admin registered.
2. Expected visitors are booked by staff and get a QR pass. It's signed on the server, holds no personal data, and works only in its time window, at its gate, and once.
3. The guard scans the pass: green Allowed, amber Outside the time, or red Denied with a plain reason. A typed short code works when the camera can't scan.
4. Walk-ins are typed by the guard. The host approves or declines on their phone. No answer moves it to the office, then the principal.
5. Parents request early pickup; the office approves. The guard checks the adult against the approved list, then releases the child or holds them.
6. Late students scan a card that holds only a random ID. The register is marked late, and the parent gets one short line.
7. Everyone is scanned out. The on-campus list is always current and becomes the roll call in an emergency.
8. Emergency mode takes two steps. Only the admin or principal can alert parents, and the all-clear is logged.
9. Flagged people trigger a red "Do not admit. Call the office." The guard never sees the reason.
10. Everything works offline from an encrypted cache and a queue that never duplicates. Logs are kept for a set time, then deleted, and every change is audited.

---

## 2. Flows (text diagrams)

**Expected visitor**
```
Staff books visit (name, phone/email, type, host, reason, date, window, gate)
  -> server makes visit + signed pass token (no personal data)
  -> staff taps "Share on WhatsApp" (wa.me link opens on staff phone) or "Email"
  -> visitor opens pass page (QR + short code + window + school + host)
  -> GATE: scan QR / type short code
       -> check signature with cached PUBLIC key, window (+grace), gate, used?, revoked? (cached list)
       -> GREEN Allowed | AMBER Outside time -> [Ask host] / [Host or office extends] | RED Denied (reason)
  -> scan-in logged (device queue if offline) -> on-campus list
  -> on the way out: scan again / tap Sign Out -> scan-out logged
```

**Walk-in**
```
Guard: Walk-in -> name, phone, type, host (search staff), reason, [ID shown? per school setting]
  -> flag check (phone hash exact / name "possible match")
  -> push to host: Approve / Decline (+ note)
       no answer 5 min (GUESS) -> office; 10 min (GUESS) -> principal
  -> guard sees answer at once
       Approved -> pass shown on guard screen (or sent to visitor phone) -> on campus
       Declined / Refuse Entry (reason) -> logged
  Offline: stored in queue, banner "The host has not been told yet", guard follows school rule
```

**Early pickup**
```
Parent: Early pickup tool -> child, time, adult (from authorised list), reason
  -> office Approves / Declines (+ note) -> class teacher told
  -> GATE "Pickups waiting": first name, class, adult name + relationship (photo only if attorney-approved and ON)
  -> adult shows ID (+ one-time pickup code if school requires)
       match -> [Release] -> who + when recorded -> parent notified "released to <name> at <time>"
       not on list -> [Not on the list] -> office alerted at once, child NOT released
```

**Late student**
```
Student card QR (random ID only) -> scan / type card code
  -> cached gate roster: first name + class
  -> time after start + cut-off? -> LATE -> attendance register updated (late)
  -> parent: "Shanique arrived at 8:12 am (late)" (nothing more)
  Reissued card -> old ID rejected
```

**Sign-out**
```
Scan pass again OR tap Sign Out in list -> scan-out logged
  Still inside after window -> amber in list
  End of day -> office sees "not signed out" list
```

**Emergency**
```
Admin/principal (guard only if school allows) -> [Emergency] -> confirm (2 steps)
  -> Lockdown push to all staff + drivers, banner on every staff screen (school's wording)
  -> Roll call checklist: missing at top (visitors, staff, today's register students), tick as found
  -> [Alert parents] admin/principal only, editable template, push (+email if set up), SMS OFF
  -> [All-clear] -> everything logged (who, what, when, device)
  Offline: runs from cached on-campus list, syncs after
```

**Flagged person**
```
Admin flags: name, phone, reason (admin + principal only), end date
  -> guard device cache: salted phone hashes + normalised names (no reason)
  Walk-in or pass matches:
     exact phone -> RED "Do not admit. Call the office."
     similar name -> "Possible match" -> guard calls office -> office decides
  -> office + principal notified at once -> match + decision logged
```

**Offline sync**
```
Each action -> queue item with device-made unique ID (UUID) -> stored encrypted
Signal back -> send in order -> server: "insert if this ID is new" (retry = no duplicate)
  -> conflicts: keep both events; earliest scan-in, latest scan-out win; real conflict -> admin flag
  -> second use of a single-use pass from another gate -> flagged, admin alerted
  Drop mid-sync -> resume from first unconfirmed item
Status chip: Online | Offline (n waiting) | Syncing; "Cached data from 7:42 am"
```

---

## 3. Screens: extended, and the few new ones

No new tab for any role, and the Gate and Log tabs keep their names and order.

| Need | Extends | New piece | Under |
|---|---|---|---|
| Scan, walk-in, expected today, on campus, pickups waiting | Gate tab | Scanner sheet (camera, short code, torch, sunlight mode); result card | Gate |
| Gate log, daily log, export | Log tab | Search, day picker | Log |
| Online/offline status | Gate tab top line | Small status chip | Gate |
| Book a visit and share the pass | Teacher tools; admin Gate tool | "Book a visit" form, "Share on WhatsApp" and "Email" buttons | Teacher More/tools; admin Gate tool |
| Approve a walk-in | Notifications | Approve/Decline sheet | Every staff role |
| Pass page for the visitor | (none) | **New page** with no sign-in: QR, short code, window, school, host, privacy notice | Link only |
| Devices and guard accounts | People | Devices list (register with a one-time code, revoke) | Admin, People |
| Student ID cards | People / class list | Print cards (PDF), reissue | Admin, People |
| Flagged persons | Admin Gate tool | Flag list (admin and principal only) | Admin |
| Early pickup | The parent's existing "Early pickup" tool; office approvals | Office approve/decline list | Parent; admin |
| Emergency and roll call | The existing emergency broadcast | Roll call checklist | Admin; gate (if allowed) |
| Gate settings | School settings | Gate card (grace minutes, start time, escalation, photos OFF, ID rule, stickers or lanyards, retention) | Admin, More |
| Reports | Admin reports | Daily and monthly gate report | Admin |

**In writing:** no existing layout, tab, tab order or screen will move, be removed or be reordered. Two things are added: the real app gets the gate role, with the same two tabs as the demo, and the PIN hint is removed from the demo's gate sign-in. The demo shows the PIN hint today, so removing it is a visible change, but v7 asks for it.

---

## 4. How the security works (honest notes)

- **Pass signing:**
  - ECDSA P-256, signed in a Supabase Edge Function (free tier).
  - The private key is kept only as a server secret, never in a browser. Guard devices store only the public keys.
  - P-256 rather than Ed25519, because every phone browser can check P-256, and Ed25519 support is newer and patchier (GUESS based on what I know; not tested on real phones here).
  - Keys rotate (a key set with IDs), so old passes still verify during the change.
  - I agree with you: no shared secret (HMAC) on devices.
- **What the QR holds:**
  - Visit ID (random), gate, window start and end, expiry, key ID and signature. Roughly 150 characters, which is easy to scan.
  - It holds no name, phone or child.
- **The short code is weaker than the QR:**
  - It's 8 characters with no look-alike letters, and it is not signed.
  - The device checks it against the cached list of today's visits.
  - Failed tries are rate-limited and logged: 5 per minute per device, then a 1-minute pause (GUESS).
- **Single use across gates while offline:** this can't be guaranteed. Each device marks the pass used locally. On sync, the server sees a second use, keeps both scans, flags it and alerts the admin. That is exactly what you described.
- **Revocations while offline:** a device that is offline only knows what it last downloaded. It updates every 2 minutes when online (GUESS), and the screen shows the age of the cache.
- **Device binding:**
  - A web app can't read a hardware ID.
  - Instead, the device makes its own key, which can't be copied out, and the admin approves it with a one-time code. Each sign-in on that device must prove it holds the key.
  - The server ties the sign-in session to the device, and every gate rule checks that tie. Revoking the device ends its sessions at once. This uses the same mechanism as the "remembered phones" already built.
- **Encrypted cache:**
  - The cache is encrypted with a key the server hands out only after the guard signs in on an approved device.
  - A revoked device gets no key, and is told to wipe the cache the next time it connects.
  - Limit: someone holding the phone while a guard is signed in can still see that day's gate data on screen.
- **QR decoder:**
  - Android Chrome has a built-in scanner, so nothing extra is loaded there.
  - iPhone Safari has none, so a small free decoder is loaded only when it's needed. The smallest well-known one, jsQR, may be larger than 15 KB gzipped. I will measure it in Stage 2 and tell you. Either way it is bundled with the app, never loaded from another site.
- **Screen and vibration:**
  - The screen is kept awake while scanning where the phone allows it (Android Chrome does).
  - Scanning can't work with the screen locked.
  - iPhones don't vibrate from web apps.
- **Email:** the free tier has no general email sender (the same point as v5 question 12). Until you choose one, notifications are push only, plus the WhatsApp share link. [Owner to fill in: free email option]
- **Retention:** a scheduled database job (pg_cron, free tier) deletes or anonymises visitor logs after 90 days (GUESS), and logs each deletion.

---

## 5. Defaults chosen (GUESS unless you decide)

| Item | Default |
|---|---|
| Pass grace minutes | 15 before and after [Owner to fill in: grace minutes] |
| Escalation | 5 min to the office, then 10 min to the principal [Owner to fill in: escalation minutes] |
| Visitors must show ID | Shown, not recorded [Owner to fill in, attorney to confirm] |
| Visitor and ID photos | OFF (attorney) |
| Authorised-adult photos | OFF (attorney) |
| One-time pickup code | ON (required) [Owner to fill in] |
| School start and late cut-off | 7:30 am start, late after 7:45 am [Owner to fill in] |
| Guard session | Signs out after 10 hours or at end of shift; 15 min idle lock (PIN-free: re-enter password or Face ID) |
| Guard may press Emergency | OFF [Owner to fill in] |
| Stickers / lanyards | Both OFF; digital pass is the default [Owner to fill in: lanyards or printed stickers] |
| Multi-entry passes for contractors | Allowed only when the admin ticks it, per booking |
| Visit retention | 90 days [Owner to fill in: retention days] |
| Late/pickup records | Follow attendance retention [Owner to fill in] |
| Cache refresh when online | Every 2 minutes |
| Lockdown wording | Placeholder "[Owner to fill in: the school's lockdown and evacuation wording]" |
| Visitor privacy notice | Placeholder for the attorney |

---

## 6. Edge cases handled

- **Visitor early or late:** an amber result. The guard asks the host, or the host or office extends the window. All of it is logged.
- **Host absent:** the booking and walk-in requests go to the host's named backup, or else the office.
- **Several gates:**
  - Each device has a gate name, and a pass can be limited to one gate or valid at any gate.
  - After sync the on-campus list combines all gates.
  - A pass used twice at two gates while offline is flagged on sync.
- **Shift handover:** the outgoing guard signs out and the incoming guard signs in on the same device. The on-campus list and open items stay, and the log shows who was on duty for each action.
- **Network drop during sync:** each queued action has its own ID, and the server ignores repeats, so a resumed sync never counts twice.
- **Lost device:** the admin revokes it. Its sessions end at once, and on its next connection it wipes its cache.
- **Lost student card:** the admin reissues it, and the old ID stops working once devices refresh.
- **A flagged parent:** their child's rights don't change. The school's policy decides what happens at the gate. [Owner to fill in: policy for flagged parents, attorney to confirm]
- **Primary schools:** gate cards for children only if the school turns them on. The cards never sign anyone in.

---

## 7. Questions for you

1. **Real-app gate role:** add the gate role to the real app now (with the same Gate and Log tabs as the demo)? It is needed for everything in v7.
2. **Email:** do you want email at all? It needs a sending service (free options have small limits). Until then, push and the WhatsApp share link only.
3. **Order of work:** v5, v6 and v7 each have Stages 1 to 6. Which first? My suggestion:
   - first v6 Stage 1 (glass), because it's visual and quick for you to judge;
   - then v5 Stage 1 (school types and accounts), because gate security depends on accounts and roles;
   - then v7 Stage 1.
4. **The open items above:** grace minutes, escalation minutes, ID rule, start time and cut-off, pickup code, lockdown wording, crest file, stickers or lanyards, retention, and the attorney items.

---

## 8. End of Stage 0

- **What changed:** this plan only.
- **Still open:** Stages 1 to 5.
- **For you to decide:** questions 1 to 4.

Say "go" for Stage 1: data model, RLS, pass signing and tests.
